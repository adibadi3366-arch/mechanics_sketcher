# mechcalc

Write the given data of a homework once, at the top of the `.tex`, and write the equations once, in LaTeX. mechcalc works out the results, both symbolically and as numbers. Change a number and build again: every value in the text updates, and so do the [Mech Sketch](https://mech-sketch.org) figures.

```latex
\usepackage{mechcalc}

\param{a}{2}{\metre}
\param{F}{10}{\kilo\newton}
\param{\alpha}{30}{\degree}

\begin{solve}{A_x [\kilo\newton], B [\kilo\newton]}
  \begin{bmatrix} 1 & 0 \\ 0 & 2a \end{bmatrix}
  \begin{bmatrix} A_x \\ B \end{bmatrix}
  =
  \begin{bmatrix} F\cos\alpha \\ F a \sin\alpha \end{bmatrix}
\end{solve}

$B = \sol{B} = \val{B}$     % B = F sin(alpha)/2 = 2.50 kN
```

A one-page guide is in `guide/guide.pdf`.

## Setup

1. `pip install mechcalc`. From this folder, use `pip install .`
2. Put a `.latexmkrc` next to your document. Copy the one from `examples/beam/`. It runs mechcalc before LaTeX, so a normal build (`latexmk -pdf`, or Build in VS Code's LaTeX Workshop) does everything.
3. Optionally, install [Node](https://nodejs.org) 18 or later. mechcalc then updates the geometry of Mech Sketch figures too: their proportions and arrow lengths, not just their labels.

mechcalc puts `mechcalc.sty` next to your document by itself on its first run.

You can also run it by hand: `python -m mechcalc homework.tex`.

## In the document

| Command | What it does |
|---|---|
| `\param{name}{value}{unit}` | A given value. The value can be a formula of the parameters before it (`\param{L}{2a}{\metre}`). For no unit, write `{}`. An angle given in `\degree` is worked with in radians and printed in degrees. |
| `\given{a, F, \alpha}` | Prints "a = 2 m, F = 10 kN, α = 30°". |
| `\begin{calc} … \end{calc}` | Definitions, one per line, separated by `\\`: `L &= a + b`. Printed as an equation. |
| `\begin{solve}{A_x, B} … \end{solve}` | Equations, or a matrix equation, solved together for the listed unknowns. A unit for printing can follow each one: `{A_x [\kilo\newton], B}`. With `{}`, the unknowns are every name that isn't known yet. Printed as an equation. |
| `\begin{pycalc} … \end{pycalc}` | Plain Python, for what's easier as code. Every value is there by its key (`A_y`, `alpha`, `x_0`). The numbers it assigns become results. Not printed. |
| `\val{B}` | The number, through siunitx, so `\sisetup` decides the decimal comma and the rest. Results are rounded to 3 significant digits, and given data prints as typed. |
| `\val{B}[\kilo\newton]` | The number with a unit. Results declared with a unit, and parameters, carry it already. |
| `\val[digits=5]{B}`, `[places=2]`, `[exact]`, `[deg]`, `[bare]` | Other rounding. `deg` prints a value in radians in degrees. `bare` leaves the unit out. |
| `\sol{B}` | The symbolic solution, e.g. $\frac{F a \sin\alpha}{L}$. |
| `\rawval{B}` | The bare number, for `\qty{\rawval{B}}{\kilo\newton}` or pgfmath. |

Package options: `\usepackage[digits=4]{mechcalc}`.

Block options: `hide` works it out without printing it, `start={x=1, y=2}` gives start values for nonlinear equations, and `nosol` skips the symbolic solution.

A part of an equation that holds `\val`, `\sol`, `\qty` or `\num`, or that comes after `\approx`, is printed but not read. Code shown as code is not read either: `lstlisting`, `verbatim`, `minted`, `tcblisting`, `\verb`, and listing environments the document defines with `\newtcblisting` or `\lstnewenvironment`. So `B = \frac{F a}{L} = \val{B}` is fine.

`solve*` and `calc*` print without an equation number.

### Names

A name is a letter or a Greek letter, with a subscript if wanted: `a`, `\alpha`, `A_x`, `F_{AB}`, `M_{\max}`, `\dot{x}`, `x'`.
- Everywhere outside LaTeX (in pycalc, in Mech Sketch, in `params.json`), the name is written plainly: `alpha`, `A_x`, `F_AB`, `M_max`, `x_dot`, `x_prime`.
- `A_x` and `A_{x}` are the same name.

### Writing equations mechcalc can read

- **Letters next to each other multiply**, as LaTeX reads them: `Fa` is F·a. A name with more than one letter goes in a subscript: `F_{AB}`.
- **A function's argument goes in brackets, or comes last:** write `b\sin\alpha` or `\sin(\alpha)\,b`, not `\sin\alpha\,b`, which reads as sin(αb).
- **`e` is Euler's number** unless it is a `\param` or a result. `I`, `E`, `S` and `N` are always names.
- **Decimal commas** (`2{,}5`, `2,5`) are read as decimals.
- **Degrees:** `30^\circ` is read as degrees.
- **Units don't go in equations.** Keep units consistent yourself (kN and m throughout); the only conversion done is degrees to radians.

If a line can't be read, mechcalc says which line. Write that one in a `pycalc` block instead.

### What gets written

- **`<job>.calc.tex`** holds the values for LaTeX. `mechcalc.sty` reads it by itself.
- **`<job>.params.json`** holds the values for Mech Sketch: load it in the Parameters panel, or let the figures update by themselves.

Both are written only when something changed, so latexmk knows when to stop.

## Figures

A file brought in with `\input` that holds a Mech Sketch drawing (every TikZ export does) is a figure. When Node is installed, mechcalc runs the Mech Sketch CLI on each figure after working out the values. The CLI re-solves the drawing with the new values and writes the figure again.

Without Node, the figures keep their geometry, but labels that show a value as `\val{…}` still update. `mechcalc --no-figures` skips the step.
