"""The files mechcalc writes: <job>.calc.tex for LaTeX, <job>.params.json for Mech Sketch."""

from __future__ import annotations

import json
import math
from pathlib import Path

from . import __version__
from .engine import Outcome, Value
from .names import parse_name, tex_key


def write_if_changed(path: Path, text: str) -> bool:
    """Writes the file only when its content changes, so latexmk doesn't build again for nothing."""
    try:
        if path.read_text(encoding="utf-8") == text:
            return False
    except OSError:
        pass
    path.write_text(text, encoding="utf-8", newline="\n")
    return True


def number(v: float) -> str:
    s = f"{v:.10g}"
    return "0" if s in ("-0", "0") else s


def _tex_keys(v: Value, uses: list[str]) -> list[str]:
    """Every TeX key this value is looked up by: its own spellings and those the document uses."""
    keys = {tex_key(v.tex), tex_key(v.key)}
    for u in uses:
        try:
            if parse_name(u).key == v.key:
                keys.add(tex_key(u))
        except ValueError:
            pass
    return sorted(keys)


def calc_tex(out: Outcome, source: Path, uses: list[str]) -> str:
    lines = [
        f"% Made by mechcalc {__version__} from {source.name}. Every run writes it again, so don't edit it.",
    ]
    for v in out.values.values():
        shown = math.degrees(v.value) if v.deg else v.value
        flag = ", ".join(f for f, on in (("given", not v.result), ("deg", v.deg)) if on)
        for k in _tex_keys(v, uses):
            lines.append(f"\\mechcalcset{{{k}}}{{{number(shown)}}}{{{v.unit}}}{{{flag}}}")
            if v.sol is not None:
                lines.append(f"\\mechcalcsol{{{k}}}{{{v.sol}}}")
    return "\n".join(lines) + "\n"


def params_json(out: Outcome, source: Path) -> str:
    values = {}
    for v in out.values.values():
        entry: dict[str, object] = {"tex": v.tex, "value": float(number(v.value))}
        if v.unit:
            entry["unit"] = v.unit
        if v.deg:
            entry["angle"] = True
        if v.result:
            entry["result"] = True
        if v.sol is not None:
            entry["sol"] = v.sol
        values[v.key] = entry
    data = {"version": 1, "source": source.name, "made by": f"mechcalc {__version__}", "values": values}
    return json.dumps(data, indent=2, ensure_ascii=False) + "\n"


STY_MARK = "\\ProvidesExplPackage{mechcalc}"


def install_sty(folder: Path) -> str | None:
    """
    Puts mechcalc.sty next to the document, or brings an older copy up to
    date. A copy without the ProvidesExplPackage line is someone's own and is
    left alone. Says what it did, or None.
    """
    ours = (Path(__file__).parent / "mechcalc.sty").read_text(encoding="utf-8")
    target = folder / "mechcalc.sty"
    if target.exists():
        have = target.read_text(encoding="utf-8", errors="replace")
        if have == ours:
            return None
        if STY_MARK not in have or "% If you change it, take this line out" not in have:
            return None
        target.write_text(ours, encoding="utf-8", newline="\n")
        return f"updated {target.name}"
    target.write_text(ours, encoding="utf-8", newline="\n")
    return f"put {target.name} next to the document"
