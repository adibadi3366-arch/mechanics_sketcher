"""Bringing Mech Sketch figures up to date, through the Mech Sketch CLI. Optional: it needs Node."""

from __future__ import annotations

import shutil
import subprocess
from dataclasses import dataclass, field
from pathlib import Path

CLI = Path(__file__).parent / "mech-sketch-cli.mjs"


@dataclass
class FigureRun:
    ran: bool = False
    note: str | None = None
    updated: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)


def update_figures(figures: list[Path], params: Path, cwd: Path) -> FigureRun:
    run = FigureRun()
    if not figures:
        return run
    node = shutil.which("node")
    if node is None:
        run.note = f"{len(figures)} figure(s) not updated: Node isn't installed (figure labels still update)"
        return run
    if not CLI.is_file():
        run.note = "figures not updated: this mechcalc has no Mech Sketch CLI in it"
        return run
    def rel(p: Path) -> str:
        try:
            return str(p.relative_to(cwd))
        except ValueError:
            return str(p)

    cmd = [node, str(CLI), "update", "--params", rel(params), *[rel(f) for f in figures]]
    try:
        p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, encoding="utf-8", timeout=300)
    except subprocess.TimeoutExpired:
        run.errors.append("the Mech Sketch CLI took longer than 5 minutes and was stopped")
        return run
    run.ran = True
    for line in p.stdout.splitlines():
        if line.startswith("updated "):
            run.updated.append(line[len("updated "):])
    if p.returncode != 0:
        msg = p.stderr.strip() or p.stdout.strip() or f"exit code {p.returncode}"
        run.errors.extend(msg.splitlines())
    return run
