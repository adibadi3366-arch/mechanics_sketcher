"""Formulas in LaTeX, read into SymPy.

The parser (latex2sympy2_extended) reads the arithmetic: fractions, roots,
functions, matrices. It is never shown a name. Before it sees a formula,
every name is swapped for a placeholder, and the placeholders are swapped
back for the names' keys afterwards. Left alone, the parser takes I for the
imaginary unit, loses the subscript of I_p and stops at \\gamma.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

import sympy as sp
from latex2sympy2_extended import latex2sympy
from latex2sympy2_extended.latex2sympy2 import ConversionConfig

from .names import Name, read_name

_CONFIG = ConversionConfig(
    interpret_as_mixed_fractions=False,
    interpret_simple_eq_as_assignment=False,
    interpret_contains_as_eq=False,
    lowercase_symbols=False,
)


class MathError(Exception):
    """What is wrong with a formula, in words for whoever wrote it."""


# Commands that change nothing about the value.
_DROP = re.compile(
    r"\\(?:left|right|bigl|bigr|Bigl|Bigr|biggl|biggr|big|Big|bigg|Bigg|displaystyle|textstyle|nonumber|notag|quad|qquad)(?![A-Za-z])"
    r"|\\[,;:! ]"
)
_DROP_ARG = re.compile(r"\\(?:label|tag|text|intertext|hspace|vspace|phantom)\*?\s*\{")
_RESULT = re.compile(r"\\(?:val|rawval|sol|qty|num|SI|si|unit|ang)(?![A-Za-z])")
"""Printed results: a part of a formula holding one of these is left out of the maths."""


def _skip_group(s: str, i: int) -> int:
    """Index just past the braced group whose { is at s[i]."""
    depth = 0
    while i < len(s):
        if s[i] == "\\":
            i += 2
            continue
        if s[i] == "{":
            depth += 1
        elif s[i] == "}":
            depth -= 1
            if depth == 0:
                return i + 1
        i += 1
    raise MathError("a { is never closed")


def clean(tex: str) -> str:
    """The formula without spacing, sizing, labels and text."""
    out, i = [], 0
    while True:
        m = _DROP_ARG.search(tex, i)
        if not m:
            out.append(tex[i:])
            break
        out.append(tex[i : m.start()])
        i = _skip_group(tex, m.end() - 1)
    tex = "".join(out)
    tex = tex.replace("\\\\", "\x00")  # rows of a matrix: kept apart from \, and the like
    tex = _DROP.sub(" ", tex)
    tex = tex.replace("\x00", "\\\\")
    tex = re.sub(r"\\\\\s*\[[^\]]*\]", r"\\\\", tex)  # \\[2pt]
    tex = re.sub(r"(\d)\{,\}(\d)", r"\1.\2", tex)  # 2{,}5
    tex = re.sub(r"(\d),(\d)", r"\1.\2", tex)  # 2,5 (icomma)
    tex = re.sub(r"\^\s*\{\s*\\circ\s*\}|\^\s*\\circ|\\degree(?![A-Za-z])|°", r"^{\\circ}", tex)
    tex = re.sub(r"\\[dt]frac(?![A-Za-z])", r"\\frac", tex)
    tex = re.sub(r"\\frac\s*([0-9A-Za-z])\s*([0-9A-Za-z])", r"\\frac{\1}{\2}", tex)  # \frac12
    tex = tex.replace("~", " ")
    return tex


def split_top(tex: str, sep: str) -> list[tuple[str, int]]:
    """The formula split at `sep` where it isn't inside braces or an environment, each part with its offset."""
    parts, depth, env, start, i = [], 0, 0, 0, 0
    n = len(tex)
    while i < n:
        c = tex[i]
        if tex.startswith(sep, i) and depth == 0 and env == 0:
            parts.append((tex[start:i], start))
            i += len(sep)
            start = i
            continue
        if c == "\\":
            if tex.startswith("\\begin", i):
                env += 1
            elif tex.startswith("\\end", i):
                env -= 1
            i += 2
            continue
        if c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
        i += 1
    parts.append((tex[start:], start))
    return parts


def strip_align(tex: str) -> str:
    """The formula without the & of an aligned block (those inside matrices stay)."""
    return "".join(p for p, _ in split_top(tex, "&"))


def segments(line: str) -> list[str]:
    """The sides of a chain a = b = c, with any printed result (= \\val{B}, \\approx ...) left out."""
    line = re.split(r"\\approx(?![A-Za-z])", line)[0]
    sides = [p.strip() for p, _ in split_top(line, "=")]
    return [s for s in sides if s and not _RESULT.search(s)]


@dataclass
class Read:
    """A formula read: the SymPy expression, and the names in it."""

    expr: sp.Basic
    names: dict[str, Name]


def read(tex: str, known: set[str]) -> Read:
    """
    One formula (or one side of an equation) as a SymPy expression over the
    keys of its names. `known` are the keys that are names here: a bare e
    that isn't one of them is Euler's number.
    """
    tex = clean(tex)
    found: dict[str, Name] = {}
    index: dict[str, int] = {}
    out: list[str] = []
    i, n = 0, len(tex)
    while i < n:
        c = tex[i]
        got = read_name(tex, i) if (c == "\\" or c.isalpha()) else None
        if got and not (got[0].key == "e" and "e" not in known and got[0].spelling == "e"):
            name, j = got
            found.setdefault(name.key, name)
            k = index.setdefault(name.key, len(index))
            out.append(f" v_{{{k}}} ")
            # A name just before a bracket is multiplied by it, not called with it.
            m = re.match(r"\s*[\(\[]", tex[j:])
            if m:
                out.append(r"\cdot ")
            i = j
            continue
        if c == "\\":
            m = re.match(r"\\([A-Za-z]+|.)", tex[i:])
            assert m
            out.append(m.group(0))
            i += m.end()
            if m.group(1) in ("begin", "end", "operatorname"):
                # Its argument is a word, not a product of names.
                k = i
                while k < n and tex[k] == " ":
                    k += 1
                if k < n and tex[k] == "{":
                    j = _skip_group(tex, k)
                    out.append(tex[k:j])
                    i = j
            continue
        out.append(c)
        i += 1
    text = "".join(out)
    try:
        expr = latex2sympy(text, conversion_config=_CONFIG, convert_degrees=True)
    except Exception as e:  # the parser raises many kinds
        raise MathError(f"can't read '{tex.strip()}'") from e
    if isinstance(expr, (list, tuple, set)) or isinstance(expr, sp.Set):
        raise MathError(f"can't read '{tex.strip()}' as one formula")
    back = {sp.Symbol(f"v_{k}"): sp.Symbol(key) for key, k in index.items()}
    try:
        expr = expr.xreplace(back)
    except AttributeError as e:
        raise MathError(f"can't read '{tex.strip()}'") from e
    stray = {str(s) for s in getattr(expr, "free_symbols", set())} - set(index_keys(index))
    if stray:
        raise MathError(f"can't read '{tex.strip()}': it was read with the stray name(s) {', '.join(sorted(stray))}")
    return Read(expr, found)


def index_keys(index: dict[str, int]) -> list[str]:
    return list(index)


def read_equation(lhs: str, rhs: str, known: set[str]) -> tuple[list[sp.Expr], dict[str, Name]]:
    """lhs = rhs as expressions that are zero, one per row when the sides are matrices."""
    a, b = read(lhs, known), read(rhs, known)
    names = {**a.names, **b.names}
    left, right = a.expr, b.expr
    mat = (sp.MatrixBase, sp.MatrixExpr)
    if isinstance(left, mat) or isinstance(right, mat):
        left = sp.Matrix(left.doit()) if isinstance(left, mat) else left
        right = sp.Matrix(right.doit()) if isinstance(right, mat) else right
        if not (isinstance(left, sp.MatrixBase) and isinstance(right, sp.MatrixBase)):
            raise MathError("one side is a matrix and the other isn't")
        if left.shape != right.shape:
            raise MathError(f"the sides don't match: {left.shape[0]}×{left.shape[1]} against {right.shape[0]}×{right.shape[1]}")
        return [e for e in (left - right)], names
    return [left - right], names
