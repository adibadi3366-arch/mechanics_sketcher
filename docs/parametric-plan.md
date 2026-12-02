# Parametric homework: plan

Status: workshopped on 2 December 2026 and **built** the same day: mechcalc (`mechcalc/`), parameters in the app (beta), and the command-line tool. Not released yet. What changed against the plan while building it is under [As built](#as-built) at the end.

## Goal

The given data of a mechanics homework is written once, at the top of the `.tex`. Everything that depends on it updates on one build:

- the solutions of the equations, symbolic and numeric, wherever the text uses them;
- the labels in the Mech Sketch figures;
- optionally, the figures' geometry itself (proportions, arrow lengths), through the CLI.

Equations are written once, in LaTeX, as they'd be typeset anyway. Python reads them, so they don't have to be typed a second time in code.

## How it fits together

```
your .tex  ──►  mechcalc (Python)  ──►  hw3.calc.tex   (\val, \sol values)  ──┐
 \param, solve      parse, solve    └─►  hw3.params.json (inputs + results)    │
                                              │                                ├─►  LaTeX  ──►  PDF
                                              ▼                                │
                                  Mech Sketch CLI (Node, optional)  ───────────┘
                                  re-solves and re-exports the figures
```

Three pieces:

1. **mechcalc** is a Python tool plus a small `mechcalc.sty`. It is the core, and it's useful on its own.
2. **Parameters in Mech Sketch** let a drawing use named values (`a`, `F`, `\alpha`) in dimensions, loads and plots.
3. **The Mech Sketch CLI** is the app's solver and exporter run from the command line, with no window. It is **optional**. Without it, labels still update, and you update the geometry by re-exporting a figure from the app.

---

## The workflow, for a user

**One-time setup:** `pip install mechcalc`, then one line in `.latexmkrc` (or a VS Code LaTeX Workshop recipe) so mechcalc runs before LaTeX. If you want the figures' geometry to update by itself too, install Node. mechcalc finds it and uses the CLI it ships with.

**For each homework:**

1. **Write the given data** at the top: `\param{a}{2}{\metre}`, `\param{F}{10}{\kilo\newton}`, `\param{\alpha}{30}{\degree}`. `\given{a, F, \alpha}` prints "a = 2 m, F = 10 kN, α = 30°".
2. **Draw the figure** in Mech Sketch. Load the homework's `params.json` in the Parameters panel, then dimension with `a`, `2a` or `a+b`, give forces `F` and angles `\alpha`. Drag the sliders to check the figure behaves. Export TikZ and `\input` it.
3. **Write the equations** in a `solve` environment, naming the unknowns. It prints as an ordinary equation.
4. **Use the results** in the text: `\val{B}` for the number, `\sol{B}` for the symbolic solution, `\val{B}[\kilo\newton]` with a unit.
5. **For internal force diagrams,** type the functions in the Plot tab with the same names (`A_y x`, boundaries `a`, `a+b`). Their values come from the solution.
6. **Build.** mechcalc solves, the CLI (if present) updates the figures, and LaTeX compiles.

**When the data changes:** edit one `\param` line and build again. Individual homework data works the same way: only the `\param` lines differ between students.

**What stays manual:** drawing each figure once, listing the unknowns, and rewriting the odd equation the parser can't read as a `pycalc` block.

---

## Part 1: mechcalc

### In the document

```latex
\usepackage{mechcalc}          % loads siunitx; reads hw3.calc.tex by itself

\param{a}{2}{\metre}
\param{b}{3}{\metre}
\param{F}{10}{\kilo\newton}
\param{\alpha}{30}{\degree}

\begin{calc}                    % definitions, one per line: name = expression
  I = \frac{b h^3}{12}
\end{calc}

\begin{solve}{A_x, A_y, B}      % prints as equation (align if it holds \\)
\begin{bmatrix} 1&0&0\\ 0&1&1\\ 0&0&a+b \end{bmatrix}
\begin{bmatrix} A_x\\ A_y\\ B \end{bmatrix}
=
\begin{bmatrix} F\cos\alpha\\ F\sin\alpha\\ Fa\sin\alpha \end{bmatrix}
\end{solve}

$B = \sol{B} = \val{B}[\kilo\newton]$
```

| Command | What it does |
|---|---|
| `\param{name}{value}{unit}` | Declares a given value. It also defines `\val{name}` straight away, so parameters print even before mechcalc has run. |
| `\given{a, b, F}` | Prints the list "a = 2 m, b = 3 m, F = 10 kN". |
| `calc` environment | Definitions (`I = \frac{b h^3}{12}`), worked out in order. Later blocks can use them. |
| `solve` environment `{unknowns}` | One or more equations, or a matrix equation, solved together for the listed unknowns. It prints as `equation`, or as `align` when it holds `\\`. Later blocks can use the results. |
| `\val[options]{name}[unit]` | The number, through siunitx, so the decimal comma follows `\sisetup`. Results are rounded to 3 significant digits; given data prints as typed. Options: `digits=5`, `places=2`, `exact`, `deg`, `bare`. |
| `\rawval{name}` | The bare number, expandable: for `\qty{\rawval{B}}{\kilo\newton}` or pgfmath. |
| `\sol{name}` | The symbolic solution in LaTeX, e.g. `\frac{F a \sin\alpha}{a+b}`. |
| `pycalc` environment | Plain Python, for what the parser can't read. Names it assigns become results like any other. Not printed. |

Before mechcalc's first run, `\val` and `\sol` of results print **??**, as undefined references do.

### Parsing LaTeX

These were tested on 2 December 2026, with SymPy 1.14:

- **SymPy's `parse_latex` isn't usable for this.**
  - The ANTLR backend rejects matrices.
  - The Lark backend read `\frac{Fa}{2} + \sin(\alpha)\cdot b` two different ways, and failed on the matrix equation, on `30^\circ` and on `\dot{x}`.
- **`latex2sympy2_extended` works.** It read the 3×3 matrix equation above, and SymPy solved it to A_x = F cos α, A_y = Fb sin α/(a+b), B = Fa sin α/(a+b), which gives 8.660, 3.000 and 2.000 with the data above. It needs:
  - `ConversionConfig(lowercase_symbols=False, interpret_as_mixed_fractions=False, interpret_contains_as_eq=False)`. Its default lowercases symbols, which makes `A_x` and `a_x` the same.
  - `convert_degrees=True`, so `30^\circ` becomes π/6.

mechcalc runs its own **pre-pass** before the parser:

- `\dot{x}` → `x_dot`, `\ddot{x}` → `x_ddot`.
- `\left`, `\right`, `\,`, `\;`, `\quad` and `\displaystyle` are removed.
- `\mathrm{...}` subscripts become plain names.

It also checks the result afterwards. Every free symbol must be a parameter, an earlier result or a listed unknown. Anything else is an error naming that symbol, which catches typos and misreadings.

**Writing rules,** documented for the user:
- A function's argument goes in parentheses, or comes last: `b\sin\alpha` or `\sin(\alpha)\, b`, not `\sin\alpha\, b`.
- Adjacent letters multiply, as LaTeX reads them: `Fa` is F·a. Names with more than one letter go in a subscript: `F_{AB}`.

### Names

A name is the same everywhere: in the `.tex`, in Python, in `params.json` and in Mech Sketch. The key is the TeX written plainly:

| In the .tex | Key |
|---|---|
| `a` | `a` |
| `\alpha` | `alpha` |
| `A_x` or `A_{x}` | `A_x` |
| `F_{AB}` | `F_AB` |
| `\dot{x}` | `x_dot` |

Each entry also keeps its TeX for printing.

### Solving

- **Linear systems,** which is most statics: `sympy.solve` gives the symbolic solution, then the numbers are put in.
- **Nonlinear systems:** if `solve` doesn't finish within a few seconds, fall back to `nsolve`. The starting point is all ones, or values the user gives (`\begin{solve}[start={x=1}]{x, y}`). There is no `\sol` then, only `\val`.
- **Errors** stop the build with the line number:
  - "solve block on line 42: the matrix is singular, so the unknowns aren't determined";
  - "line 42: can't read `\overset`";
  - "line 42: `G` is neither a parameter nor an unknown".

### Outputs

**`hw3.calc.tex`** has the values for LaTeX and is never edited by hand:

```latex
% made by mechcalc from hw3.tex — every build overwrites it
\mc@val{A_y}{3.0000}
\mc@sol{A_y}{\frac{F b \sin\alpha}{a + b}}
```

**`hw3.params.json`** is for Mech Sketch, with inputs and results together:

```json
{
  "version": 1,
  "values": {
    "a":     { "tex": "a",      "value": 2,      "unit": "m" },
    "alpha": { "tex": "\\alpha", "value": 0.5236, "unit": "deg" },
    "A_y":   { "tex": "A_y",    "value": 3.0,    "unit": "kN", "result": true }
  }
}
```

Angles are stored in radians, as Mech Sketch already keeps angle dimensions.

Both files are written **only when their content changes**. Otherwise latexmk would see a change on every run and keep rebuilding.

### Build integration

`.latexmkrc`:

```perl
# run mechcalc before every LaTeX run; it does nothing when nothing changed
$pdflatex = 'python -m mechcalc -q %S && pdflatex %O %S';
```

A VS Code LaTeX Workshop recipe is the same idea: a `mechcalc` tool first, then `latexmk`.

---

## Part 2: parameters in Mech Sketch

Built in the beta first, as every bigger update is.

### Model (`src/model.ts`)

- `Sketch.params?: Record<string, { tex: string; value: number; unit?: string }>`. These are the drawing's own values, used when nothing is loaded, so a figure still opens and solves on its own.
- `DimBase.expr?: string`: the typed expression, e.g. `2a` or `a+b`. When it is set, `value` is worked out from it on every change and is only a cache.
- The same for the other magnitudes:
  - `Load.valueExpr`;
  - `Moment.valueExpr`;
  - `LineLoad.q1Expr` and `LineLoad.q2Expr`.
- `PlotPiece.expr` may use names. The piece boundaries keep what was typed (`fromTex?`, `toTex?`), not just the number, so `a` and `a+b` follow the data.

### Expressions (`src/expr.ts`)

- A `{ k: "name"; v: string }` node.
- `evaluate(e, x, env)` looks names up in the parameters.
- `fromTex` already turns `\frac` and `\sin` into plain notation. It also has to turn `\alpha` into `alpha` and `A_{x}` into `A_x`, using the key rules above.
- An unknown name is an error shown at the field, as a bad formula is now.

### Labels

Each dimension and load label can show:
- **the expression** (`2a`), which is what labels do now;
- **the value** (`4`);
- **both** (`2a = 4`), with the unit optional.

In the TikZ export:
- A value that is a single parameter or result is written as `\val{a}`, so LaTeX fills it in and formats it like the text. This needs no CLI.
- A value that is an expression (`2a`) is written as a number, `\num{4}`, and only changes when the figure is re-exported.
- An export option "plain numbers" writes bare numbers, for figures used outside a mechcalc document.

In the app, `\val{a}` is shown with the parameter's value. That substituted text is also what `fitFigure` measures.

### Panel

Parameters is a panel with nothing selected. It shows:
- name, value and unit for each parameter, each value with a slider;
- **Load params.json**, which overwrites matching names, adds new ones and marks results as read-only;
- **Reload**.

Dragging a slider re-solves live. That's the way to check a figure doesn't flip before trusting it.

### Scale when values change

- **The scale-setting dimension keeps its drawn length.** `lengthScale` is multiplied by the factor its value changed by. If every length grows together, nothing moves. If `b` alone doubles, `b` gets longer on screen. Supports, hatching and text keep their size either way.
- **Force arrows** (open): the longest arrow of each kind keeps its drawn length, and the others follow at that kind's scale. Otherwise one 1000 kN force makes every arrow huge.
- **Attached diagrams** keep the drawn height of their peak, as they do now when the function changes.

---

## Part 3: the CLI (optional)

```
mech-sketch update figs/beam.tex figs/truss.svg --params hw3.params.json
mech-sketch info figs/beam.tex      # lists the names a figure uses, and any missing from the params
```

### What `update` does

1. Reads the drawing out of the figure itself: the `% mech-sketch drawing:` comment lines of a `.tex`, or the metadata of an `.svg` (`src/embed.ts`). There is no separate source file.
2. Takes its parameters from `--params`, keeping the drawing's own value for any name not given.
3. Re-solves, stepping from the old values to the new ones in small increments (10 by default, `--steps`) and solving at each step. A big jump can otherwise land on a mirrored figure.
4. After each step it checks that the solve succeeded and the degrees of freedom are unchanged. On failure it leaves the file as it was, prints which parameter and which step, and exits non-zero.
5. Re-exports in the figure's own format, at its own width, with the updated drawing embedded again. Opening it in the app afterwards shows the new state.
6. Writes the file only if the content changed.

### How it's built

- `src/cli.ts` is a second Vite entry with a Node target, bundled to one file, `mech-sketch-cli.mjs`.
- The planegcs `.wasm` is inlined, as it already is for the browser (`virtual:planegcs-wasm`). The tests already run the solver in Node.
- MathJax already uses `liteAdaptor`, which needs no browser, for measuring text.
- It needs Node 18 or later (for `CompressionStream`).

### How mechcalc uses it (optional)

- mechcalc ships the `.mjs` inside its pip package.
- On each build it looks for `\input`/`\includegraphics` files that carry a Mech Sketch drawing and runs `update` on them.
- **If Node isn't found,** it skips this step with one line ("figures not updated: Node not found") and the build goes on. `mechcalc --no-figures` turns it off.

---

## Build order

1. **mechcalc core:** `\param`, `calc`, `solve`, `\val`, `\sol`, `\given`, both output files, the latexmk hook, and errors with line numbers. Tried on a real homework.
2. **Mech Sketch parameters** (beta): names in expressions, the Parameters panel with sliders and params.json loading, dimension and load expressions, label modes, `\val` in the export, parametric plot pieces and boundaries.
3. **The CLI,** plus mechcalc's optional figure step.
4. **Later:** `pycalc`, nonlinear solving with `nsolve`, units through pint.

## Decided

- Equations are written in LaTeX and read into Python; they are not written in Python and turned into LaTeX.
- The CLI is built, and it is optional.

## Proposed, not confirmed yet

- The given data lives in the `.tex` as `\param`, not in a separate data file.
- Units are kept consistent by the user (kN and m throughout), with only degrees converted. pint comes later, if at all.
- Figure labels are `\val{a}` where possible, so they're formatted by the document (decimal comma, precision).

## Open questions

- **Local build or Overleaf?** The one-click build needs local LaTeX with Python, plus Node for the CLI. On Overleaf, mechcalc would run locally and its outputs would be uploaded.
- **Default precision of `\val`:** 3 significant digits, or 4 decimals?
- **Force arrows** when values change: does the longest of each kind keep its length?
- **Whether listing the unknowns in `solve` can be optional.** They could be guessed as the symbols that are neither parameters nor earlier results, but listing them is safer.

---

## As built

Built on 2 December 2026, on the `parameters` branch from `next`.

### Files

| Where | What |
|---|---|
| `mechcalc/` | The Python package: `pip install ./mechcalc`. `src/mechcalc/` holds `names.py` (keys), `mathparse.py` (reading LaTeX), `scan.py` (finding things in the document), `engine.py` (working values out), `output.py` (the two files), `figures.py` (running the CLI), `mechcalc.sty` and the built `mech-sketch-cli.mjs`. 43 tests in `tests/`. |
| `mechcalc/examples/beam/` | A worked homework: a beam with a figure drawn in Mech Sketch, a `solve` block with a matrix equation, `calc`, `pycalc`, and a `.latexmkrc`. |
| `src/names.ts`, `src/paramenv.ts`, `src/params.ts` | Names and keys (the same rules as `names.py`), the parameters' values where formulas look them up, and applying new values to a drawing. |
| `src/cli.ts`, `vite.cli.config.ts` | The command-line tool. `npm run build:cli` builds it straight into the mechcalc package. |
| `test/params.test.ts` | 16 tests: keys, formulas, labels, applying values, files, plots. |

### Different from the plan

- **`\val{B}[\kilo\newton]`, not `\qty{\val{B}}{\kilo\newton}`.** siunitx can't parse a command inside `\qty`, and `\val` has to be one to round. For that case there is `\rawval{B}`, which expands to the bare number.
- **`mechcalc.sty` reads `<job>.calc.tex` by itself**, so there's no `\input` to write. mechcalc puts `mechcalc.sty` next to the document on its first run, and keeps it up to date.
- **Given data prints as typed** (a = 2 m, not 2.00 m). Results get 3 significant digits.
- **Units of results** can be given with the unknowns: `\begin{solve}{A_x [\kilo\newton], B}`. `\val{A_x}` then carries the unit.
- **Listing the unknowns is optional**: with `{}`, they are the names that aren't known yet.
- **Nonlinear blocks** are solved by Newton's method (`nsolve`), with `start={x=1}` for start values. They get no `\sol`.
- **Names are never shown to the LaTeX parser.** mechcalc finds them itself and swaps in placeholders, because the parser reads `I` as the imaginary unit, drops the subscript of `I_p` and stops at `\gamma`. `e` is Euler's number unless it is a `\param` or a result.
- **A part of an equation holding `\val`, `\sol`, `\qty` or `\num`, or coming after `\approx`, is left out of the maths.** So `B = \frac{Fa}{L} = \val{B}` prints the result and is still read as `B = Fa/L`.
- **The longest force of each kind keeps its drawn length** when values change. This was an open question.
- **In the app**, a dimension's or load's label shows the formula (default), the value, or both:
  - dimension values print bare, as now: `\val[bare]{a}`;
  - angles print in degrees: `\val[deg]{\alpha}`;
  - loads print with their unit: `\val{F}`;
  - a formula's value (`2a`) is written `\num{4}`, so it follows only when the figure is exported again.
- **A typed word that isn't a parameter is still a label**, as before. So old drawings behave exactly as they did.

### Still open

- **A load's direction** isn't a parameter yet: α changes the numbers, not the arrow's angle.
- **Units with pint**, if mixing mm and m ever matters.
- **Overleaf.** The build needs Python; Node is needed too, for the figures. On Overleaf, run mechcalc locally and upload what it writes.
- **The default precision** of `\val` is 3 significant digits; change it with `\usepackage[digits=4]{mechcalc}`.
