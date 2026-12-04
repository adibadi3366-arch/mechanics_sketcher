import json
import math
import shutil
from pathlib import Path

import pytest
import sympy as sp

from mechcalc.__main__ import main
from mechcalc.engine import work_out
from mechcalc.mathparse import read, read_equation, segments
from mechcalc.names import default_tex, parse_name, tex_key
from mechcalc.output import write_if_changed
from mechcalc.scan import scan

EXAMPLE = Path(__file__).parent.parent / "examples" / "beam" / "beam.tex"


@pytest.mark.parametrize("tex,key", [
    ("a", "a"), (r"\alpha", "alpha"), ("A_x", "A_x"), ("A_{x}", "A_x"), ("F_{AB}", "F_AB"),
    (r"\dot{x}", "x_dot"), (r"\dot x", "x_dot"), (r"\ddot{\varphi}", "varphi_ddot"), ("x'", "x_prime"),
    (r"M_{\max}", "M_max"), (r"M_{\mathrm{max}}", "M_max"), (r"\omega_0", "omega_0"),
])
def test_keys(tex, key):
    assert parse_name(tex).key == key


def test_tex_key_matches_latex():
    # The same stripping mechcalc.sty does in TeX.
    assert tex_key(r"\dot{x}") == "dotx"
    assert tex_key("F_{A B}") == "F_AB"
    assert tex_key(r"\alpha") == "alpha"


def test_default_tex():
    assert default_tex("alpha") == r"\alpha"
    assert default_tex("F_AB") == "F_{AB}"
    assert default_tex("x_dot") == r"\dot{x}"


@pytest.mark.parametrize("tex,expect", [
    (r"I \omega", "I*omega"),               # I is a name, not the imaginary unit
    (r"\frac{T r}{I_p}", "T*r/I_p"),        # the subscript stays
    (r"\gamma m", "gamma*m"),
    (r"2{,}5 a", "2.5*a"),
    (r"2,5 a", "2.5*a"),
    (r"a(b+c)", "a*(b + c)"),               # a product, not a function a()
    (r"\frac12 m v^2", "m*v**2/2"),
    (r"F\cos(30^\circ)", "sqrt(3)*F/2"),
    (r"\left( a + b \right)^2", "(a + b)**2"),
    (r"e^{-\delta t}", "exp(-delta*t)"),
])
def test_read(tex, expect):
    assert sp.simplify(read(tex, set()).expr - sp.sympify(expect, locals={n: sp.Symbol(n) for n in ["I", "I_p", "gamma", "E"]})) == 0


def test_e_is_a_name_when_declared():
    assert read("e", {"e"}).expr == sp.Symbol("e")
    assert read("e", set()).expr == sp.E


def test_matrix_equation():
    rows, _ = read_equation(r"\begin{bmatrix} 1 & 0 \\ 0 & a \end{bmatrix}\begin{bmatrix} x \\ y \end{bmatrix}",
                            r"\begin{bmatrix} F \\ G \end{bmatrix}", set())
    assert [str(r) for r in rows] == ["-F + x", "-G + a*y"]


def test_segments_skip_printed_results():
    assert segments(r"B = \frac{F a}{L} = \val{B}[\kilo\newton]") == ["B", r"\frac{F a}{L}"]
    assert segments(r"x = 2a \approx 4") == ["x", "2a"]


def test_example_values(tmp_path):
    d = tmp_path / "beam"
    shutil.copytree(EXAMPLE.parent, d)
    out = work_out(scan(d / "beam.tex"))
    assert not out.errors
    v = {k: x.value for k, x in out.values.items()}
    assert v["alpha"] == pytest.approx(math.radians(30))
    assert v["A_x"] == pytest.approx(10 * math.cos(math.radians(30)))
    assert v["A_y"] == pytest.approx(13)
    assert v["B"] == pytest.approx(12)
    assert v["M_max"] == pytest.approx(18)
    assert out.values["B"].unit == r"\kilo\newton"
    assert out.values["B"].sol == r"\frac{F a \sin {\alpha}}{L} + \frac{Q}{2}"


def doc(tmp_path, body, preamble=""):
    p = tmp_path / "t.tex"
    p.write_text("\\documentclass{article}\n\\usepackage{mechcalc}\n" + preamble +
                 "\\begin{document}\n" + body + "\n\\end{document}\n", encoding="utf-8")
    return p


def errors(path):
    return [str(e) for e in work_out(scan(path)).errors]


def test_singular(tmp_path):
    p = doc(tmp_path, "\\begin{solve}{A, B}\n A + B = 1 \\\\\n 2A + 2B = 2\n\\end{solve}")
    assert errors(p) == ["t.tex:4: the equations don't fix the unknowns: the matrix is singular (rank 1 for 2 unknowns)"]


def test_unknown_name_and_no_cascade(tmp_path):
    p = doc(tmp_path, "\\begin{solve}{C}\n C = G\n\\end{solve}\n\\begin{calc}\n D = C\n\\end{calc}")
    assert errors(p) == ["t.tex:5: G is neither a \\param, an earlier result nor an unknown of this block"]


def test_contradiction(tmp_path):
    p = doc(tmp_path, "\\begin{solve}{x}\n x = 1 \\\\\n x = 2\n\\end{solve}")
    assert "contradict" in errors(p)[0]


def test_overdetermined_but_consistent(tmp_path):
    p = doc(tmp_path, "\\begin{solve}{x}\n x = 1 \\\\\n 2x = 2\n\\end{solve}")
    out = work_out(scan(p))
    assert not out.errors and out.values["x"].value == pytest.approx(1)


def test_nonlinear_with_start(tmp_path):
    p = doc(tmp_path, "\\begin{solve}[start={x=1, y=1}]{x, y}\n x^2 + y^2 = 25 \\\\\n x - y = 1\n\\end{solve}")
    out = work_out(scan(p))
    assert out.values["x"].value == pytest.approx(4) and out.values["y"].value == pytest.approx(3)


def test_unknowns_found_when_not_listed(tmp_path):
    p = doc(tmp_path, "\\begin{solve}{}\n 2x = F\n\\end{solve}", "\\param{F}{6}{}\n")
    assert work_out(scan(p)).values["x"].value == pytest.approx(3)


def test_param_expression_and_degrees(tmp_path):
    p = doc(tmp_path, "", "\\param{a}{2}{\\metre}\n\\param{L}{3a}{\\metre}\n\\param{\\beta}{90}{\\degree}\n")
    v = work_out(scan(p)).values
    assert v["L"].value == 6 and v["beta"].value == pytest.approx(math.pi / 2) and v["beta"].deg


def test_comments_and_pycalc(tmp_path):
    p = doc(tmp_path, "% \\begin{solve}{X} X = 1 \\end{solve}\n\\begin{pycalc}\nr = 10 % 4  # Python's %\n\\end{pycalc}")
    out = work_out(scan(p))
    assert "X" not in out.values and out.values["r"].value == 2


def test_pycalc_error_line(tmp_path):
    p = doc(tmp_path, "\\begin{pycalc}\nz = 1\nw = 1/0\n\\end{pycalc}")
    assert errors(p) == ["t.tex:6: pycalc: ZeroDivisionError: division by zero"]


def test_input_files_are_read(tmp_path):
    (tmp_path / "part.tex").write_text("\\param{k}{5}{}\n", encoding="utf-8")
    p = doc(tmp_path, "\\input{part}\n\\begin{calc}\n m = 2k\n\\end{calc}")
    assert work_out(scan(p)).values["m"].value == 10


def test_write_if_changed(tmp_path):
    f = tmp_path / "x.txt"
    assert write_if_changed(f, "a") and not write_if_changed(f, "a") and write_if_changed(f, "b")


def test_cli_writes_files(tmp_path, capsys):
    d = tmp_path / "beam"
    shutil.copytree(EXAMPLE.parent, d)
    assert main([str(d / "beam.tex"), "-q"]) == 0
    data = json.loads((d / "beam.params.json").read_text(encoding="utf-8"))
    assert data["values"]["B"]["value"] == 12 and data["values"]["B"]["result"]
    calc = (d / "beam.calc.tex").read_text(encoding="utf-8")
    assert "\\mechcalcset{M_max}{18}{}{}" in calc
    assert "\\mechcalcset{alpha}{30}{\\degree}{given, deg}" in calc


@pytest.mark.skipif(shutil.which("node") is None, reason="needs Node")
def test_figure_follows_the_data(tmp_path, capsys):
    d = tmp_path / "beam"
    shutil.copytree(EXAMPLE.parent, d)
    fig = d / "figs" / "beam.tex"
    assert main([str(d / "beam.tex")]) == 0
    before = fig.read_text(encoding="utf-8")
    capsys.readouterr()
    # Nothing changed: the figure stays as it is.
    assert main([str(d / "beam.tex")]) == 0
    assert "updated" not in capsys.readouterr().out
    assert fig.read_text(encoding="utf-8") == before
    # b doubles: the figure is drawn again.
    tex = d / "beam.tex"
    tex.write_text(tex.read_text(encoding="utf-8").replace("\\param{b}{3}{\\metre}", "\\param{b}{6}{\\metre}"), encoding="utf-8")
    assert main([str(d / "beam.tex")]) == 0
    assert "updated figs/beam.tex" in capsys.readouterr().out
    after = fig.read_text(encoding="utf-8")
    assert after != before and "\\val{F}" in after


@pytest.mark.skipif(shutil.which("node") is None, reason="needs Node")
def test_figure_that_cant_follow(tmp_path, capsys):
    d = tmp_path / "beam"
    shutil.copytree(EXAMPLE.parent, d)
    tex = d / "beam.tex"
    tex.write_text(tex.read_text(encoding="utf-8").replace("\\param{b}{3}{\\metre}", "\\param{b}{-1}{\\metre}"), encoding="utf-8")
    before = (d / "figs" / "beam.tex").read_text(encoding="utf-8")
    assert main([str(tex)]) == 1
    assert "figs/beam.tex: The dimension b can't be negative: it comes out -1." in capsys.readouterr().err
    assert (d / "figs" / "beam.tex").read_text(encoding="utf-8") == before


def test_no_node_is_fine(tmp_path, capsys, monkeypatch):
    d = tmp_path / "beam"
    shutil.copytree(EXAMPLE.parent, d)
    monkeypatch.setattr(shutil, "which", lambda name: None)
    assert main([str(d / "beam.tex")]) == 0
    assert "Node isn't installed" in capsys.readouterr().out


def test_code_shown_as_code_is_left_alone(tmp_path):
    body = ("\\begin{lstlisting}\n\\param{a}{5}{}\n\\begin{solve}{x}\n x = a\n\\end{solve}\n\\begin{pycalc}\nboom = 1/0\n\\end{pycalc}\n\\end{lstlisting}\n"
            "\\verb|\\param{a}{7}{}| and \\lstinline{\\param{b}{1}{}}\n"
            "\\begin{solve}{y}\n y = 2a\n\\end{solve}")
    p = doc(tmp_path, body, "\\param{a}{2}{}\n")
    out = work_out(scan(p))
    assert not out.errors
    assert set(out.values) == {"a", "y"} and out.values["y"].value == 4
    # Line numbers still count the lines that were left out.
    assert out.values["y"].where[1] == 15


def test_listing_environments_a_document_defines(tmp_path):
    pre = "\\newtcblisting{texcode}[1][]{listing only}\n\\lstnewenvironment{py}{}{}\n\\param{a}{2}{}\n"
    body = "\\begin{texcode}\n\\param{a}{5}{}\n\\end{texcode}\n\\begin{py}\n\\begin{solve}{z} z = 1 \\end{solve}\n\\end{py}\n\\begin{calc}\n c = 3a\n\\end{calc}"
    out = work_out(scan(doc(tmp_path, body, pre)))
    assert not out.errors and set(out.values) == {"a", "c"} and out.values["c"].value == 6
