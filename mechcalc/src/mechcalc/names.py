"""Names, as they are written in LaTeX and as they are kept everywhere else.

A name is written in the document as LaTeX: ``a``, ``\\alpha``, ``A_x``,
``F_{AB}``, ``\\dot{x}``. Everywhere else (in Python, in the params file, in
Mech Sketch) it goes by its *key*, the same name written plainly: ``a``,
``alpha``, ``A_x``, ``F_AB``, ``x_dot``.

LaTeX looks values up by a third spelling, the *TeX key*: what was written,
with backslashes, braces and spaces taken out (``\\dot{x}`` gives ``dotx``).
TeX can work that out by itself, so the values are written under the TeX key
of every spelling the document uses.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

GREEK = {
    "alpha", "beta", "gamma", "delta", "epsilon", "varepsilon", "zeta", "eta",
    "theta", "vartheta", "iota", "kappa", "lambda", "mu", "nu", "xi", "rho",
    "varrho", "sigma", "varsigma", "tau", "upsilon", "phi", "varphi", "chi",
    "psi", "omega", "Gamma", "Delta", "Theta", "Lambda", "Xi", "Sigma",
    "Upsilon", "Phi", "Psi", "Omega",
}
"""Greek letters that are names. ``\\pi`` is not: it is the number."""

MODIFIERS = {"dot", "ddot", "bar", "hat", "tilde", "vec"}
"""Accents that make a name of their own: ``\\dot{x}`` is ``x_dot``."""

FONTS = {"mathrm", "mathit", "mathbf", "boldsymbol", "mathsf", "bm"}
"""Font commands around a name, which don't change which name it is."""


@dataclass
class Name:
    """A name found in a formula."""

    base: str
    sub: str = ""
    mods: list[str] = field(default_factory=list)
    primes: int = 0
    spelling: str = ""

    @property
    def key(self) -> str:
        k = self.base
        if self.sub:
            k += "_" + self.sub
        for m in self.mods:
            k += "_" + m
        k += "_prime" * self.primes
        return k


def tex_key(spelling: str) -> str:
    """What TeX looks a value up by: the spelling without backslashes, braces and spaces."""
    return re.sub(r"[\\{}\s]", "", spelling)


def _clean_sub(text: str) -> str:
    """A subscript as it goes into a key: letters and digits only."""
    text = re.sub(r"\\(?:" + "|".join(sorted(FONTS | {"text", "operatorname"})) + r")\b", "", text)
    return re.sub(r"[^A-Za-z0-9]", "", text)


def _group(s: str, i: int) -> tuple[str, int]:
    """The argument starting at s[i]: a braced group (without its braces) or one token."""
    n = len(s)
    while i < n and s[i] == " ":
        i += 1
    if i >= n:
        return "", i
    if s[i] == "{":
        depth, j = 0, i
        while j < n:
            if s[j] == "\\":
                j += 2
                continue
            if s[j] == "{":
                depth += 1
            elif s[j] == "}":
                depth -= 1
                if depth == 0:
                    return s[i + 1 : j], j + 1
            j += 1
        raise ValueError("a { is never closed")
    if s[i] == "\\":
        m = re.match(r"\\([A-Za-z]+|.)", s[i:])
        assert m
        return m.group(0), i + m.end()
    return s[i], i + 1


def read_name(s: str, i: int) -> tuple[Name, int] | None:
    """The name starting at s[i], and where it ends; None if no name starts there."""
    start = i
    name: Name | None = None
    if s[i].isalpha() and s[i].isascii():
        name, i = Name(s[i]), i + 1
    elif s[i] == "\\":
        m = re.match(r"\\([A-Za-z]+)", s[i:])
        if not m:
            return None
        cmd = m.group(1)
        j = i + m.end()
        if cmd in GREEK:
            name, i = Name(cmd), j
        elif cmd in MODIFIERS:
            arg, j = _group(s, j)
            inner = read_name(arg.strip(), 0) if arg.strip() else None
            if not inner or inner[1] != len(arg.strip()):
                return None
            name, i = inner[0], j
            name.mods.append(cmd)
        elif cmd in FONTS:
            arg, j = _group(s, j)
            letters = re.sub(r"[^A-Za-z0-9]", "", arg)
            if not letters or not letters[0].isalpha():
                return None
            inner = read_name(arg.strip(), 0)
            if inner and inner[1] == len(arg.strip()):
                name = inner[0]
            else:
                name = Name(letters)
            i = j
        else:
            return None
    if name is None:
        return None
    # What follows the name and belongs to it: a subscript and primes.
    n = len(s)
    for _ in range(3):
        k = i
        while k < n and s[k] == " ":
            k += 1
        if k < n and s[k] == "_" and not name.sub:
            arg, i = _group(s, k + 1)
            name.sub = _clean_sub(arg)
        elif k < n and s[k] == "'":
            name.primes += 1
            i = k + 1
        elif s.startswith("^\\prime", k) or s.startswith("^{\\prime}", k):
            name.primes += 1
            i = k + (7 if s.startswith("^\\prime", k) else 9)
        else:
            break
    name.spelling = re.sub(r"\s+", "", s[start:i])
    return name, i


def parse_name(text: str) -> Name:
    """A name written on its own, as in \\param{\\alpha}... or \\val{A_x}."""
    t = text.strip()
    got = read_name(t, 0) if t else None
    if not got or got[1] != len(t):
        raise ValueError(f"'{text}' isn't a name: write a letter or a Greek letter, with a subscript if wanted (A_x, F_{{AB}}, \\alpha)")
    return got[0]


def default_tex(key: str) -> str:
    """LaTeX for a key that was never written in the document (a name made in pycalc)."""
    parts = key.split("_")
    base, rest = parts[0], parts[1:]
    mods = []
    while rest and rest[-1] in MODIFIERS | {"prime"}:
        mods.insert(0, rest.pop())
    tex = "\\" + base if base in GREEK else base
    if rest:
        sub = "".join(rest)
        tex += "_" + (sub if len(sub) == 1 else "{" + sub + "}")
    for m in mods:
        tex = tex + "'" if m == "prime" else f"\\{m}{{{tex}}}"
    return tex
