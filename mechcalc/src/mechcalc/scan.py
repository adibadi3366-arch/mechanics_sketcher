"""Finding what mechcalc works with in a LaTeX document.

It reads: \\param lines; calc, solve and pycalc blocks, in the order they
come; the names \\val, \\rawval, \\sol and \\given are used with; and the
files brought in with \\input, \\include and \\includesvg. A file brought in
that holds a Mech Sketch drawing is a figure; any other .tex file is read
the same way, as part of the document.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path

DRAWING_MARK_TEX = "% mech-sketch drawing:"
DRAWING_MARK_SVG = "mech-sketch-drawing"


class ScanError(Exception):
    def __init__(self, file: Path, line: int, message: str):
        super().__init__(message)
        self.file, self.line, self.message = file, line, message

    def __str__(self) -> str:
        return f"{self.file.name}:{self.line}: {self.message}"


@dataclass
class Param:
    name: str
    value: str
    unit: str
    file: Path
    line: int


@dataclass
class Block:
    kind: str  # "calc" | "solve" | "pycalc"
    body: str
    file: Path
    line: int  # where the body starts
    options: str = ""
    unknowns: str = ""
    star: bool = False


@dataclass
class Document:
    main: Path
    params: list[Param] = field(default_factory=list)
    blocks: list[Block] = field(default_factory=list)
    uses: list[str] = field(default_factory=list)
    """Every name written in \\val, \\rawval, \\sol or \\given, as written."""
    figures: list[Path] = field(default_factory=list)
    files: list[Path] = field(default_factory=list)
    listings: set[str] = field(default_factory=set)
    """Environments the document defines for showing code, which mechcalc doesn't read."""


def _line_at(text: str, i: int) -> int:
    return text.count("\n", 0, i) + 1


def _blank(text: str) -> str:
    """The text with everything but line breaks turned into spaces, so positions stay put."""
    return re.sub(r"[^\n]", " ", text)


_VERBATIM_ENVS = r"lstlisting|tcblisting|tcboutputlisting|verbatim|Verbatim|BVerbatim|LVerbatim|minted|comment|filecontents"
_VERBATIM = re.compile(r"\\begin\s*\{(" + _VERBATIM_ENVS + r")(\*?)\}.*?\\end\s*\{\1\2\}", re.S)
_INLINE = re.compile(r"\\(?:verb|lstinline|mintinline\{[^}]*\})\*?([^A-Za-z\s{])(.*?)\1|\\(?:lstinline|mintinline\{[^}]*\})\{[^}]*\}")


_DEFINED_VERBATIM = re.compile(
    r"\\(?:newtcblisting|NewTCBListing|DeclareTCBListing|lstnewenvironment|DefineVerbatimEnvironment|newminted)\s*\*?\s*\{\\?([A-Za-z@]+\*?)\}"
)


def listing_envs(text: str) -> set[str]:
    """Environments a document defines for showing code: \\newtcblisting{texcode}..., \\lstnewenvironment{...}."""
    return set(_DEFINED_VERBATIM.findall(text))


def blank_verbatim(text: str, extra: set[str] = frozenset()) -> str:
    """Code shown as code (listings, verbatim, \\verb, and listing environments in `extra`) turned into spaces, line breaks kept."""
    text = _VERBATIM.sub(lambda m: _blank(m.group(0)), text)
    for env in extra:
        e = re.escape(env)
        text = re.sub(r"\\begin\s*\{" + e + r"\}.*?\\end\s*\{" + e + r"\}", lambda m: _blank(m.group(0)), text, flags=re.S)
    return _INLINE.sub(lambda m: _blank(m.group(0)), text)


def strip_comments(text: str) -> str:
    """TeX comments replaced by spaces (a \\% stays)."""
    return re.sub(r"(?<!\\)%[^\n]*", lambda m: " " * len(m.group(0)), text)


def _group(text: str, i: int, open_: str = "{", close: str = "}") -> tuple[str, int] | None:
    """The group whose opening bracket is the first non-space at or after i, and the index past it."""
    n = len(text)
    while i < n and text[i] in " \t\n":
        i += 1
    if i >= n or text[i] != open_:
        return None
    depth, j = 0, i
    while j < n:
        c = text[j]
        if c == "\\":
            j += 2
            continue
        if c == open_:
            depth += 1
        elif c == close:
            depth -= 1
            if depth == 0:
                return text[i + 1 : j], j + 1
        j += 1
    return None


_BEGIN = re.compile(r"\\begin\s*\{(calc|solve|pycalc)(\*?)\}")


def scan(main: Path) -> Document:
    doc = Document(main.resolve())
    _scan_file(doc, doc.main, set())
    return doc


def _scan_file(doc: Document, path: Path, seen: set[Path]) -> None:
    if path in seen:
        return
    seen.add(path)
    doc.files.append(path)
    raw = path.read_text(encoding="utf-8", errors="replace")
    # Code shown as code (a listing of a \\param line, say) is not part of the document's maths.
    doc.listings |= listing_envs(strip_comments(raw))
    shown = blank_verbatim(raw, doc.listings)

    # pycalc first, on the text as written: Python has % and # of its own.
    pyspans: list[tuple[int, int, Block]] = []
    for m in re.finditer(r"\\begin\s*\{pycalc\}", shown):
        # Skip one that is commented out.
        line_start = raw.rfind("\n", 0, m.start()) + 1
        if re.search(r"(?<!\\)%", raw[line_start : m.start()]):
            continue
        end = shown.find("\\end{pycalc}", m.end())
        if end < 0:
            raise ScanError(path, _line_at(raw, m.start()), "this pycalc block is never ended with \\end{pycalc}")
        body = raw[m.end() : end]
        # The body starts on the line after \begin{pycalc}.
        nl = body.find("\n")
        first = 1 if nl >= 0 and not body[:nl].strip() else 0
        if first:
            body = body[nl + 1 :]
        pyspans.append((m.start(), end + len("\\end{pycalc}"),
                        Block("pycalc", body, path, _line_at(raw, m.start()) + first)))
    text = shown
    for s, e, _ in pyspans:
        text = text[:s] + _blank(text[s:e]) + text[e:]
    text = strip_comments(text)

    events: list[tuple[int, object]] = [(s, b) for s, _, b in pyspans]

    # \param{name}{value}{unit}
    for m in re.finditer(r"\\param(?![A-Za-z])", text):
        i = m.end()
        args = []
        for _ in range(3):
            g = _group(text, i)
            if g is None:
                raise ScanError(path, _line_at(text, m.start()), "\\param takes three arguments: \\param{name}{value}{unit}, with {} for no unit")
            args.append(g[0])
            i = g[1]
        events.append((m.start(), Param(args[0].strip(), args[1].strip(), args[2].strip(), path, _line_at(text, m.start()))))

    # calc and solve blocks
    for m in _BEGIN.finditer(text):
        kind, star = m.group(1), m.group(2) == "*"
        if kind == "pycalc":
            continue
        i = m.end()
        options = ""
        g = _group(text, i, "[", "]")
        if g:
            options, i = g
        unknowns = ""
        if kind == "solve":
            g = _group(text, i)
            if g is None:
                raise ScanError(path, _line_at(text, m.start()), "a solve block names its unknowns: \\begin{solve}{A_x, A_y, B}")
            unknowns, i = g
        end_tag = f"\\end{{{kind}{'*' if star else ''}}}"
        end = text.find(end_tag, i)
        if end < 0:
            raise ScanError(path, _line_at(text, m.start()), f"this {kind} block is never ended with {end_tag}")
        events.append((m.start(), Block(kind, text[i:end], path, _line_at(text, i), options, unknowns, star)))

    # Names used in \val, \rawval, \sol, \given
    for m in re.finditer(r"\\(val|rawval|sol|given)(?![A-Za-z])\*?", text):
        i = m.end()
        g = _group(text, i, "[", "]")
        if g:
            i = g[1]
        g = _group(text, i)
        if g is None:
            continue
        if m.group(1) == "given":
            doc.uses.extend(x.strip() for x in g[0].split(",") if x.strip())
        else:
            doc.uses.append(g[0].strip())

    # Files brought in
    for m in re.finditer(r"\\(input|include|includesvg|subfile)(?![A-Za-z])", text):
        i = m.end()
        g = _group(text, i, "[", "]")
        if g:
            i = g[1]
        g = _group(text, i)
        if g is None:
            continue
        name = g[0].strip()
        if not name or "\\" in name:
            continue
        sub = _resolve(doc.main.parent, path.parent, name, svg=m.group(1) == "includesvg")
        if sub is None:
            continue
        events.append((m.start(), sub))

    events.sort(key=lambda e: e[0])
    for _, ev in events:
        if isinstance(ev, Param):
            doc.params.append(ev)
        elif isinstance(ev, Block):
            doc.blocks.append(ev)
        elif isinstance(ev, Path):
            if is_figure(ev):
                if ev not in doc.figures:
                    doc.figures.append(ev)
            elif ev.suffix == ".tex" and not ev.name.endswith(".calc.tex"):
                _scan_file(doc, ev, seen)


def _resolve(root: Path, here: Path, name: str, svg: bool) -> Path | None:
    exts = [".svg", ""] if svg else [".tex", ""]
    for base in (root, here):
        for ext in exts:
            p = (base / (name + ext)) if not name.endswith(ext) or not ext else base / name
            if p.is_file():
                return p.resolve()
    return None


def is_figure(path: Path) -> bool:
    """Whether a file holds a Mech Sketch drawing."""
    try:
        if path.suffix == ".svg":
            return DRAWING_MARK_SVG in path.read_text(encoding="utf-8", errors="replace")
        if path.suffix == ".tex":
            with path.open(encoding="utf-8", errors="replace") as f:
                return any(line.startswith(DRAWING_MARK_TEX) for line in f)
    except OSError:
        pass
    return False
