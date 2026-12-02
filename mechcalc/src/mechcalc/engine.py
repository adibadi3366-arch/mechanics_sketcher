"""Working out the values: parameters first, then the blocks in the order they come."""

from __future__ import annotations

import math
import re
import traceback
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
import sympy as sp

from .mathparse import MathError, read, read_equation, segments, split_top, strip_align
from .names import Name, default_tex, parse_name
from .scan import Block, Document, Param, ScanError

SYMBOLIC_MAX = 6
"""Systems with more unknowns than this are solved for numbers only: their symbolic solutions are too long to print."""

_DEG_UNITS = re.compile(r"^\s*(\\degree|\\deg|°|\^\\circ|\^\{\\circ\})\s*$")


@dataclass
class Value:
    key: str
    tex: str
    value: float
    unit: str = ""
    deg: bool = False
    """Declared in degrees: worked with in radians, printed in degrees."""
    sol: str | None = None
    """The symbolic solution, as LaTeX."""
    result: bool = False
    where: tuple[Path, int] | None = None


@dataclass
class Outcome:
    values: dict[str, Value] = field(default_factory=dict)
    errors: list[ScanError] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    spellings: dict[str, str] = field(default_factory=dict)
    """The first way each key was written, for printing."""


def _num(x) -> float:
    try:
        return float(x)
    except TypeError:
        v = complex(sp.N(x))
        if abs(v.imag) > 1e-9 * max(1.0, abs(v.real)):
            raise MathError(f"the value is complex: {v}")
        return v.real


def _chop(v: float, scale: float) -> float:
    return 0.0 if abs(v) < 1e-11 * max(1.0, scale) else v


def _tidy(e: sp.Expr) -> sp.Expr:
    """A solution written as briefly as it reasonably can be."""
    e = sp.cancel(sp.together(e))
    if sp.count_ops(e) < 80:
        try:
            s = sp.simplify(e)
            if sp.count_ops(s) <= sp.count_ops(e):
                e = s
        except Exception:
            pass
    return sp.factor_terms(e)


def _options(text: str) -> dict[str, str]:
    out: dict[str, str] = {}
    for part, _ in split_top(text, ","):
        part = part.strip()
        if not part:
            continue
        k, _, v = part.partition("=")
        v = v.strip()
        if v.startswith("{") and v.endswith("}"):
            v = v[1:-1]
        out[k.strip()] = v
    return out


class Engine:
    def __init__(self, doc: Document):
        self.doc = doc
        self.out = Outcome()
        self.failed: set[str] = set()

    # --- helpers -----------------------------------------------------------

    @property
    def values(self) -> dict[str, Value]:
        return self.out.values

    def known(self) -> set[str]:
        return set(self.values)

    def numbers(self) -> dict[sp.Symbol, float]:
        return {sp.Symbol(k): v.value for k, v in self.values.items()}

    def spell(self, names: dict[str, Name]) -> None:
        for k, n in names.items():
            self.out.spellings.setdefault(k, n.spelling)

    def tex_of(self, key: str) -> str:
        if key in self.values:
            return self.values[key].tex
        return self.out.spellings.get(key) or default_tex(key)

    def latex(self, e: sp.Expr) -> str:
        names = {s: self.tex_of(str(s)) for s in e.free_symbols}
        return sp.latex(e, symbol_names=names, fold_func_brackets=True, full_prec=False)

    def error(self, file: Path, line: int, msg: str) -> None:
        self.out.errors.append(ScanError(file, line, msg))

    def check_names(self, names: dict[str, Name], allowed: set[str], file: Path, line: int) -> bool:
        stray = [k for k in names if k not in allowed]
        if not stray:
            return True
        hidden = [k for k in stray if k in self.failed]
        if hidden and len(hidden) == len(stray):
            return False  # an earlier block failed; its error is reported already
        k = [k for k in stray if k not in self.failed][0]
        self.error(file, line, f"{names[k].spelling} is neither a \\param, an earlier result nor an unknown of this block")
        return False

    # --- the work ----------------------------------------------------------

    def run(self) -> Outcome:
        for p in self.doc.params:
            try:
                self.param(p)
            except (MathError, ValueError) as e:
                self.error(p.file, p.line, f"\\param{{{p.name}}}: {e}")
        for b in self.doc.blocks:
            try:
                {"calc": self.calc, "solve": self.solve, "pycalc": self.pycalc}[b.kind](b)
            except ScanError as e:
                self.out.errors.append(e)
        return self.out

    def param(self, p: Param) -> None:
        name = parse_name(p.name)
        if name.key in self.values:
            first = self.values[name.key].where
            raise ValueError(f"{p.name} is declared twice" + (f" (first on line {first[1]})" if first else ""))
        deg = bool(_DEG_UNITS.match(p.unit))
        text = p.value.replace("{,}", ".").strip()
        if re.fullmatch(r"[-+]?\d+(?:[.,]\d*)?(?:[eE][-+]?\d+)?", text):
            v = float(text.replace(",", "."))
        else:
            r = read(text, self.known())
            stray = {k for k in r.names if k not in self.values}
            if stray:
                raise MathError(f"{r.names[sorted(stray)[0]].spelling} in its value isn't a \\param declared before it")
            v = _num(r.expr.subs(self.numbers()))
        if deg:
            v = math.radians(v)
        self.out.spellings.setdefault(name.key, p.name)
        self.values[name.key] = Value(name.key, p.name, v, p.unit, deg, None, False, (p.file, p.line))

    def lines(self, b: Block) -> list[tuple[str, int]]:
        """The lines of a block, each with its line number in the file."""
        out = []
        for part, off in split_top(b.body, "\\\\"):
            text = strip_align(part)
            if text.strip():
                lead = len(part) - len(part.lstrip())
                out.append((text, b.line + b.body.count("\n", 0, off + lead)))
        return out

    def calc(self, b: Block) -> None:
        for text, line in self.lines(b):
            segs = segments(text)
            if not segs:
                continue
            if len(segs) < 2:
                self.error(b.file, line, "a calc line is name = formula")
                continue
            try:
                name = parse_name(segs[0])
            except ValueError:
                self.error(b.file, line, f"a calc line starts with the name it defines, not {segs[0]!r}")
                continue
            try:
                r = read(segs[1], self.known())
            except MathError as e:
                self.error(b.file, line, str(e))
                self.failed.add(name.key)
                continue
            self.spell(r.names)
            if not self.check_names(r.names, self.known(), b.file, line):
                self.failed.add(name.key)
                continue
            if name.key in self.values and not self.values[name.key].result:
                self.error(b.file, line, f"{segs[0]} is a \\param, so a calc line can't define it")
                continue
            try:
                v = _num(r.expr.subs(self.numbers()))
            except MathError as e:
                self.error(b.file, line, f"{segs[0]}: {e}")
                continue
            self.out.spellings.setdefault(name.key, name.spelling)
            self.values[name.key] = Value(name.key, self.tex_of(name.key), _chop(v, abs(v)), "", False,
                                          self.latex(r.expr), True, (b.file, line))

    def unknowns(self, b: Block) -> list[tuple[Name, str]]:
        out = []
        for part, _ in split_top(b.unknowns, ","):
            part = part.strip()
            if not part:
                continue
            m = re.fullmatch(r"(.*?)\s*\[(.*)\]", part, re.S)
            unit = ""
            if m:
                part, unit = m.group(1).strip(), m.group(2).strip()
            try:
                out.append((parse_name(part), unit))
            except ValueError as e:
                raise ScanError(b.file, b.line, str(e)) from None
        return out

    def solve(self, b: Block) -> None:
        listed = self.unknowns(b)
        opts = _options(b.options)
        for n, _ in listed:
            if n.key in self.values and not self.values[n.key].result:
                raise ScanError(b.file, b.line, f"{n.spelling} is a \\param, so it can't be an unknown")
        unknown_keys = [n.key for n, _ in listed]

        eqs: list[sp.Expr] = []
        where: list[int] = []
        names: dict[str, Name] = {}
        guess_known = self.known() | set(unknown_keys)
        for text, line in self.lines(b):
            segs = segments(text)
            if not segs:
                continue
            if len(segs) < 2:
                raise ScanError(b.file, line, "this line of the solve block has no =")
            for lhs, rhs in zip(segs, segs[1:]):
                try:
                    rows, nm = read_equation(lhs, rhs, guess_known)
                except MathError as e:
                    raise ScanError(b.file, line, str(e)) from None
                names.update({k: v for k, v in nm.items() if k not in names})
                eqs.extend(rows)
                where.extend([line] * len(rows))
        if not eqs:
            raise ScanError(b.file, b.line, "this solve block has no equations")
        self.spell(names)

        if not listed:
            # No unknowns named: they are the names that aren't known yet.
            unknown_keys = [k for k in names if k not in self.values]
            listed = [(names[k], "") for k in unknown_keys]
            if not listed:
                raise ScanError(b.file, b.line, "every name in this block is known already: name the unknowns, \\begin{solve}{A_x, B}")
        for n, _ in listed:
            self.out.spellings.setdefault(n.key, n.spelling)
        allowed = self.known() | set(unknown_keys)
        if not self.check_names(names, allowed, b.file, where[0]):
            self.failed.update(unknown_keys)
            return
        missing = [n.spelling for n, _ in listed if n.key not in names]
        if missing:
            self.failed.update(unknown_keys)
            raise ScanError(b.file, b.line, f"{', '.join(missing)} {'is' if len(missing) == 1 else 'are'} named as unknown but never used in the equations")

        try:
            values, sols = self.solve_system(eqs, unknown_keys, opts, b)
        except ScanError:
            self.failed.update(unknown_keys)
            raise
        for (n, unit), k in zip(listed, unknown_keys):
            if k in self.values and self.values[k].result:
                self.out.warnings.append(f"{b.file.name}:{b.line}: {n.spelling} was worked out before, and is worked out again here")
            self.values[k] = Value(k, self.tex_of(k), values[k], unit, False, sols.get(k), True, (b.file, b.line))

    def solve_system(self, eqs, keys, opts, b: Block):
        syms = [sp.Symbol(k) for k in keys]
        nums = self.numbers()
        try:
            A, rhs = sp.linear_eq_to_matrix(eqs, syms)
            linear = True
        except (sp.polys.polyerrors.PolynomialError, ValueError, NotImplementedError):
            linear = False
        if linear and any(A.has(s) for s in syms):
            linear = False

        if not linear:
            return self.solve_nonlinear(eqs, syms, keys, opts, b), {}

        m, n = A.shape
        try:
            An = np.array(A.subs(nums).evalf(), dtype=float)
            bn = np.array(rhs.subs(nums).evalf(), dtype=float).reshape(-1)
        except (TypeError, ValueError):
            raise ScanError(b.file, b.line, "a coefficient didn't come out as a number: is every name in it a \\param or an earlier result?") from None
        rank = np.linalg.matrix_rank(An)
        if rank < n:
            raise ScanError(b.file, b.line,
                            f"the equations don't fix the unknowns: the matrix is singular (rank {rank} for {n} unknowns)")
        if m == n:
            x = np.linalg.solve(An, bn)
        else:
            x, *_ = np.linalg.lstsq(An, bn, rcond=None)
            resid = np.abs(An @ x - bn).max()
            if resid > 1e-8 * max(1.0, np.abs(bn).max()):
                raise ScanError(b.file, b.line, f"the {m} equations contradict each other: no values satisfy them all")
        scale = float(np.abs(x).max()) if len(x) else 1.0
        values = {k: _chop(float(v), scale) for k, v in zip(keys, x)}

        sols: dict[str, str] = {}
        if n <= SYMBOLIC_MAX and opts.get("nosol") is None:
            rows = self.independent_rows(An, n)
            try:
                As = A.extract(rows, list(range(n)))
                bs = rhs.extract(rows, [0])
                sol = As.LUsolve(bs)
                for k, e in zip(keys, sol):
                    sols[k] = self.latex(_tidy(e))
            except Exception as e:  # symbolic trouble shouldn't cost the numbers
                self.out.warnings.append(f"{b.file.name}:{b.line}: no symbolic solution ({type(e).__name__}); \\sol of these unknowns prints ??")
        return values, sols

    @staticmethod
    def independent_rows(An: np.ndarray, n: int) -> list[int]:
        rows: list[int] = []
        for i in range(An.shape[0]):
            if np.linalg.matrix_rank(An[rows + [i]]) > len(rows):
                rows.append(i)
            if len(rows) == n:
                break
        return rows

    def solve_nonlinear(self, eqs, syms, keys, opts, b: Block) -> dict[str, float]:
        if len(eqs) != len(syms):
            raise ScanError(b.file, b.line, f"a nonlinear block needs as many equations as unknowns ({len(eqs)} for {len(syms)})")
        start = {k: 1.0 for k in keys}
        if "start" in opts:
            for part, _ in split_top(opts["start"], ","):
                k, _, v = part.partition("=")
                try:
                    key = parse_name(k).key
                    start[key] = float(v.replace(",", "."))
                except ValueError:
                    raise ScanError(b.file, b.line, f"start values are written start={{x=1, y=2}}; can't read {part.strip()!r}") from None
        nums = self.numbers()
        f = [e.subs(nums) for e in eqs]
        try:
            x = sp.nsolve(f, syms, [start[k] for k in keys])
        except Exception:
            raise ScanError(b.file, b.line,
                            "the equations aren't linear, and Newton's method found no solution from the start values; "
                            "give better ones: \\begin{solve}[start={x=1, y=2}]{x, y}") from None
        vals = [_num(v) for v in x]
        scale = max((abs(v) for v in vals), default=1.0)
        return {k: _chop(v, scale) for k, v in zip(keys, vals)}

    def pycalc(self, b: Block) -> None:
        import textwrap

        code = textwrap.dedent(b.body)
        env: dict[str, object] = {"math": math, "np": np, "sp": sp, "pi": math.pi}
        for name in ("sin", "cos", "tan", "asin", "acos", "atan", "atan2", "sqrt", "exp", "log", "radians", "degrees", "hypot"):
            env[name] = getattr(math, name)
        helpers = set(env)
        before = {k: v.value for k, v in self.values.items()}
        env.update(before)
        try:
            exec(compile(code, f"{b.file.name}:pycalc", "exec"), env)
        except Exception as e:
            tb = traceback.extract_tb(e.__traceback__)
            ln = next((f.lineno for f in reversed(tb) if f.filename.endswith(":pycalc")), None)
            if isinstance(e, SyntaxError) and e.lineno:
                ln = e.lineno
            line = b.line + (ln - 1 if ln else 0)
            raise ScanError(b.file, line, f"pycalc: {type(e).__name__}: {e}") from None
        for k, v in env.items():
            if k.startswith("_") or not re.fullmatch(r"[A-Za-z][A-Za-z0-9_]*", k):
                continue
            if k in helpers and k not in before:
                continue
            if isinstance(v, bool) or not isinstance(v, (int, float, np.number, sp.Number)):
                continue
            if k in before and before[k] == v:
                continue
            if k in self.values and not self.values[k].result:
                raise ScanError(b.file, b.line, f"pycalc changes {self.values[k].tex}, which is a \\param")
            fv = float(v)
            old = self.values.get(k)
            self.values[k] = Value(k, self.tex_of(k), fv, old.unit if old else "", False, None, True, (b.file, b.line))


def work_out(doc: Document) -> Outcome:
    return Engine(doc).run()
