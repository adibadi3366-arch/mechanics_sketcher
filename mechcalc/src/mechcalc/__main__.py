"""mechcalc FILE.tex: works out the document's values and brings its figures up to date."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from . import __version__


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(
        prog="mechcalc",
        description="Works out the \\param values, calc and solve blocks of a LaTeX document, "
        "writes <job>.calc.tex and <job>.params.json, and updates its Mech Sketch figures.",
    )
    ap.add_argument("tex", help="the main .tex file")
    ap.add_argument("--no-figures", action="store_true", help="don't update Mech Sketch figures")
    ap.add_argument("-q", "--quiet", action="store_true", help="say nothing unless something is wrong")
    ap.add_argument("--version", action="version", version=f"mechcalc {__version__}")
    args = ap.parse_args(argv)

    # Imported here so --help and --version are quick.
    from .engine import work_out
    from .figures import update_figures
    from .output import calc_tex, install_sty, params_json, write_if_changed
    from .scan import ScanError, scan

    tex = Path(args.tex)
    if tex.suffix != ".tex" and Path(str(tex) + ".tex").is_file():
        tex = Path(str(tex) + ".tex")
    if not tex.is_file():
        print(f"mechcalc: no file {tex}", file=sys.stderr)
        return 2
    tex = tex.resolve()
    say = (lambda *a: None) if args.quiet else (lambda *a: print("mechcalc:", *a))

    note = install_sty(tex.parent)
    if note:
        say(note)

    try:
        doc = scan(tex)
    except ScanError as e:
        print(e, file=sys.stderr)
        return 1
    out = work_out(doc)

    stem = tex.with_suffix("")
    calc_path = stem.with_name(stem.name + ".calc.tex")
    json_path = stem.with_name(stem.name + ".params.json")
    changed = write_if_changed(calc_path, calc_tex(out, tex, doc.uses))
    changed |= write_if_changed(json_path, params_json(out, tex))

    for w in out.warnings:
        print("mechcalc: warning:", w, file=sys.stderr)
    # Names the document prints but nothing works out.
    from .names import parse_name

    known = set(out.values)
    for u in dict.fromkeys(doc.uses):
        try:
            k = parse_name(u).key
        except ValueError:
            print(f"mechcalc: warning: {u!r} in \\val, \\sol or \\given isn't a name", file=sys.stderr)
            continue
        if k not in known:
            print(f"mechcalc: warning: nothing works out {u} (it prints ??)", file=sys.stderr)

    for e in out.errors:
        print(e, file=sys.stderr)

    results = sum(1 for v in out.values.values() if v.result)
    params = len(out.values) - results
    say(f"{params} parameters, {results} results" + ("" if changed else " (unchanged)"))

    status = 1 if out.errors else 0
    if doc.figures and not args.no_figures:
        if out.errors:
            say("figures not updated, because of the errors above")
        else:
            run = update_figures(doc.figures, json_path, tex.parent)
            if run.note:
                say(run.note)
            for f in run.updated:
                say(f"updated {f}")
            for e in run.errors:
                print(e, file=sys.stderr)
            if run.errors:
                status = 1
    return status


if __name__ == "__main__":
    sys.exit(main())
