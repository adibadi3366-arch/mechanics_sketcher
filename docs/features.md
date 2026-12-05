# Mech Sketch: features

Mech Sketch is a free sketcher for mechanics figures that runs in the browser. You draw roughly, then constrain and dimension the drawing the way you would in a CAD sketcher. The finished figure exports as TikZ or SVG and drops straight into a LaTeX document.

- Live app: https://mech-sketch.org
- Beta, with what is coming next: https://mech-sketch.org/beta/

Everything below is in the live app. New features are tried out first in the beta, which keeps its own sketch apart from the live app's.

---

## Why Mech Sketch

- **Made for mechanics, not for general drawing.** Trusses, beams, supports, loads, internal force diagrams, springs and dampers are all built in. You don't have to assemble a support symbol out of lines and triangles.
- **Draw first, size later.** Rough geometry is fine. Constraints (horizontal, parallel, equal, tangent, …) and dimensions then pull it into shape, as in Creo, SolidWorks or FreeCAD. Change a dimension and the whole drawing follows.
- **The figure looks like it belongs in your document.** TikZ export means LaTeX sets the labels in your document's own font. You type labels as TeX (`F_1`, `\alpha`, `2a`), so what you type is what LaTeX prints.
- **Text and arrowheads have a fixed print size.** Set the figure width, for example 8 cm, and text stays 10 pt, however long the beam is in metres. What doesn't overlap on screen won't overlap in the PDF.
- **One source, two exports.** SVG and TikZ come from the same drawing, so a picture in a slide and a figure in a thesis match.
- **Plots keep their formulas.** A plot exports to pgfplots with the formulas still written as formulas, not thousands of points, so it stays editable in LaTeX.
- **Covers the whole mechanics track.** It handles statics (supports, loads), strength of materials (beams, distributed loads, internal force diagrams), and dynamics and vibrations (springs, dampers, centres of mass, parametric paths).
- **Free, with no account and no install needed.** It opens in the browser. You can also install it as an app with its own window, and it then works offline.
- **Your work stays with you.** Sketches are autosaved in your browser. Save writes a file you can keep or take to another computer.

---

## The basic workflow

1. **Draw.** Place lines, circles and arcs. Positions don't need to be exact.
2. **Constrain.** Make lines horizontal, parallel, equal and so on. Geometry is blue while it can still move and turns black once it's fully constrained. The corner box counts the degrees of freedom left.
3. **Dimension.** Click a line, type its length, and the drawing follows the number. A label such as `2a` can stand in for the number.
4. **Annotate.** Add supports, loads, arrows, notes, balloons, hatching and fills.
5. **Export.** Use SVG, TikZ, or Copy TikZ for the clipboard.

---

## Sketch tab

### Drawing
| Tool | Key | What it does |
|---|---|---|
| Construction | G | A switch at the start of the ribbon. While it's on, what you draw is construction geometry: pink while it can still move and dark purple once it's fully constrained. It's left out of the print and the export, but takes constraints and dimensions like anything else. |
| Line | L | Click start and end; the next line starts where it ended, until you end on a joint that was there already. Esc or a right-click stops the run and keeps the tool. Nearly level or upright lines snap, and Alt switches that off. |
| Spline | | A smooth curve through the points you click. Click the last point again, middle-click, Enter or Esc to finish; click the first to close it. It can bound a fill, or carry arrowheads. |
| Bézier curve | | Click its ends, then bend it; select it to drag its two control points. It can bound a fill, or carry arrowheads. |
| Centre line | | A thin dash-dotted line that's part of the figure. It's good for mirroring about. |
| Circle | C | Centre, then radius. |
| Arc | A | Centre, start, sweep to the end. |
| Point | P | A free point on a line, on a circle or anywhere. |
| Beam | | A straight beam with a set width and round or square ends. |
| Curved beam | | A beam bent round a centre. |

### Editing
| Tool | Key | What it does |
|---|---|---|
| Trim | X | Click a piece to remove it up to the next crossing, or drag across several pieces. |
| Mirror | | Mirrors the selection about a line. The image stays tied to the original. |
| Linear pattern | | Repeats the selection in a row. The copies follow the original. |
| Circular pattern | | Repeats the selection round a point. |

### Constraints
| Constraint | Key | What it does |
|---|---|---|
| Dimension | D | Lengths, distances (aligned, horizontal or vertical, between parallel lines, or from a point to a line), angles and radii. The first length dimension sets the scale; later ones are in its units. A text label such as `2a` can replace the number, and a dimension can be hidden yet still drive the geometry. |
| Horizontal / Vertical | H / V | Applies to a line, or to two points. |
| Parallel / Perpendicular | | Applies to two lines. |
| Equal | E | Equal lengths or equal radii; or two dimensions, or a dimension and a measure, held to one value. |
| Coincident | O | Joins two points, or keeps a point on a curve. |
| Midpoint | M | Keeps a point at the middle of a line. |
| Tangent | T | A line and a circle or arc, or two circles or arcs. |
| Fix point | F | Pins a point where it is. |

Conflicting constraints are flagged as they happen. The solver is FreeCAD's planegcs.

---

## Annotate tab

- **Supports:** pin, roller and fixed (clamped), with adjustable size and hatched ground.
- **Loads:**
  - Forces: the arrow length follows the magnitude, at one scale for all forces.
  - Moments: the arc size follows the magnitude, clockwise or anticlockwise.
  - Distributed loads: uniform, triangular or trapezoidal, over all of a line or part of it, with optional shading.
- **Diagram:** lays a plot from the Plot tab along a line, an arc or a beam, the way internal force diagrams are drawn.
  - Drag the peak to set the height, and drag the ends to cover part of the member.
  - The peak value is written on it.
  - It updates when the function changes.
- **Plots at a point:** a plot's parametric curves can be placed at a point, with that point as the origin, for example a path or a trajectory on a mechanism.
- **Axes:** a coordinate frame, pinned to a joint if wanted. Drag the tips to change length and click a label to rename it.
- **Arrow and curved arrow:** for velocities, rotations and anything else with a name. They're constrained and dimensioned like lines.
- **Datum point:** a coloured dot with a name.
- **Note:** text with math between dollar signs (`$F_1 = 2a$`) and line breaks. Turn it with the handle past its end, R, or the Rotation field.
- **Centre mark:** centre lines for circles and arcs.
- **Balloon:**
  - Numbers count up automatically.
  - The frame can be a circle, a box, an underline or nothing.
  - The leader can end in an arrow, a dot or nothing.
  - Drag the handle at the tip of the leader to point it at something else.
- **Measure:** placed like a dimension and follows the geometry, with the value in brackets. It changes nothing and only you see it: it's left out of the print and the exports. Drag it like a dimension.
- **Etalon:** a scale bar named with its unit, such as 1 m, or 10 kN for forces drawn at a scale. Drag its far end to set the length.
- **Right angle:** the small square in the corner of two lines, with an optional dot. It's only drawn and holds nothing.
- **Fill:** click inside a closed shape to colour it, hatch it as a cut, or both.
- **Hatching:** strokes along a line, arc or circle, such as the ground under a support.

Any text on the drawing (a dimension, an arrow's name, a note, a balloon) can be clicked and edited in place.

---

## Dynamics tab

- **Spring:**
  - Drawn as a zigzag or a coil.
  - It keeps a constant pitch, so a spring pulled longer gets more turns.
  - Width and pitch can be adjusted.
- **Damper:** a cylinder and piston that can be turned round. It can also be bent round a joint as a **torsion damper**.
- **Torsion spring:** a spiral wound about a joint, with a hub at its centre to attach to.
- **Centre of mass:** the quartered-circle mark, on a joint, on a curve or anywhere.

All of these stretch and turn with their end points and take constraints and dimensions like lines.

---

## Plot tab

A workspace of its own for plotting functions, exported separately as SVG or pgfplots.

- **Graph and print side by side.**
  - On the left is the graph, which you move and zoom freely. A dashed frame marks the range that is exported; drag its handles or its edge to change it.
  - On the right is the print, the plot exactly as it is exported. Its handles set the size on paper.
- **Functions of x:** type `2x + 1`, `sin(x)`, `-5x^2/2`, or LaTeX such as `2\sin(\pi x)`.
- **Piecewise functions:** one formula per stretch of the axis, as internal force diagrams need. The jumps between pieces are drawn as upright lines, and you can switch them off.
- **Parametric curves:** x(t) and y(t), for circles, paths and phase portraits.
- **Flip axes:** the variable runs up and the values across, for example N(z) along a column.
- **Ranges in LaTeX:**
  - The axis ends, the tick spacing and the piece boundaries accept `\pi`, `2\pi`, `\frac{\pi}{2}` and similar.
  - Ticks a share of π apart are labelled π/2, π, 3π/2.
- **Styling:**
  - Colour, line thickness, solid, dashed or dotted lines.
  - Shading down to the axis.
  - Arrowed axes or a box.
  - Ticks with numbers, marks only, or none.
  - Grid lines or dots.
  - "Same scale on both" axes, so circles come out round.
- **Fit range:** sets the value range so every function shows.
- **Notes and balloons** on the plot, and **names** beside each curve.
- Several plots per sketch, with duplicate and delete.

---

## Look and style

- **Drawn as:** solid, dashed or centre line, with **Construction line** as a separate switch.
- **Line thickness:** per curve, in points as LaTeX counts them.
- **Colours** for lines, circles, arcs, arrows, springs, loads, fills, datum points and plot curves. They're kept in SVG and TikZ.
- **Dimension size in print:** scales all text and symbols in the export together.
- **Figure width:** the width of the exported figure, in cm.
- **Print preview (Q):** hides everything that isn't exported and shows text at its size in print.
- **Accented letters** (á, é, ő, ű, …) work in labels and notes, including in the TikZ export.
- **TeX fields show typeset:** a field holding `\pi` or `F_1` shows π or F₁ while you're not typing in it.

---

## Export

| Export | What you get |
|---|---|
| **SVG** | A picture file for slides, Word or the web. |
| **TikZ** | A `.tex` file to `\input` in LaTeX. Labels are set in the document's font. |
| **Copy TikZ** | The same text, on the clipboard. |
| **Plot → pgfplots** | An `axis` environment with the formulas written as formulas, ticks and labels pinned to match the screen. |

The live app shows the Support button for 3 seconds before an export finishes; the beta exports at once.

---

## Working with the app

- **Install as an app:** use the install button in the browser's address bar. You get a desktop icon and its own window, and it works offline.
- **Autosave:** the current sketch is kept in the browser.
- **Save / Open (Ctrl+S / Ctrl+O):** Save writes an SVG of the figure with the whole drawing inside it. Open takes those, exported SVG and TikZ files, older `.json` drawings, other SVGs (from CAD, to annotate) and PNG or JPG pictures (to trace over).
- **Undo / Redo:** Ctrl+Z / Ctrl+Y.
- **Built-in guide:** a welcome guide, plus a tip the first time each tool is used. Help brings them back.
- **Report a bug or suggest something:** the button at top right writes an email for you to send.
- **Support:** ko-fi.com/mech_sketch.

---

## Mouse and keys

| Input | Action |
|---|---|
| Middle-click | Confirm or place, as in Creo |
| Middle-drag, wheel | Pan, zoom |
| 0 | Zoom to fit |
| Esc, right-click | Cancel one step |
| Right-click on stacked items | Select the next one under the pointer |
| Delete | Delete the selection |
| Ctrl+A | Select everything |
| Ctrl+Z / Ctrl+Y | Undo / redo |
| Ctrl+S / Ctrl+O | Save / open |
| Q | Print preview |
| R | Turn the selected symbol |
| G | Construction on or off |
| L C A P | Line, circle, arc, point |
| X N B | Trim, note, balloon |
| D H V E O M T F | Dimension, horizontal, vertical, equal, coincident, midpoint, tangent, fix |

---

## Released on 7 November 2026

What was tried out in the beta until then; all of it is in the live app.


- **Relative dimensions (Creo-style):** the first length dimension only sets the scale and nothing moves; every later dimension is relative to it. Measures, etalons and every length shown in the side panel are in those units. The plan is in `docs/dimension-scale-plan.md`.
- **Fitted export:** the whole figure, dimensions and text included, is fitted to the set width with 5 % margins; SVG and TikZ come out exactly that wide. The print preview shows the page with its margin.
- **Short dimensions:** arrowheads point in from outside when they don't fit, and a number that doesn't fit goes past the extension line.
- **Distance between parallel lines, and from a point to a line:** pick the two lines (or a point and a line) with Dimension; the dimension is measured square to the line and can be dragged along it.
- **Sketches:** a drawing can be split into sketches, as tabs along the bottom. Only the one being worked on shows its dimensions and constraints; the others are thin grey lines, and each sketch is solved on its own. Each tab has an eye (hide it while working on another sketch) and a page (in or out of the exported figure); double-click a tab to rename it. Files stay one drawing, so the released app opens them as one sketch.
- **Line colour and thickness per sketch:** with nothing selected, the side panel sets the colour and thickness of the sketch's plain lines, circles and arcs; anything with its own keeps it. Kept in SVG and TikZ.
- **Project:** brings a line, circle, arc or point of a sketch to the left into the current one as orange reference geometry. It is fixed where its source is, follows it when that sketch changes, and is left out of the figure. Its side panel can make it the sketch's own.
- **Faster on large drawings:** the check of what can still move takes one solve instead of one per point (about 20 ms instead of 0.6 s at 100 points).
- **Exact values for sliders:** every slider has a box beside it to type the value.
- **Save is an SVG; exports reopen:** Save writes an SVG picture of the figure with the whole drawing inside it, and exported SVG and TikZ files carry the drawing too (in the SVG's metadata, in comment lines at the end of the .tex). Open brings any of them back with dimensions, constraints and sketches. Older .json drawings still open.
- **Hatched fills:** a fill can be colour, hatching, or both: thin strokes across the region as a cut is drawn, at a chosen angle and spacing in mm on paper.
- **Bézier curve:** a smooth free curve on the Sketch tab; click its ends, then bend it. Select it to drag its two control points. It can bound a fill and exports as a true curve.
- **Spline:** a smooth curve through the points you click, on the Sketch tab. Click the last point again, middle-click, Enter or Esc to finish; click the first point to close it into a loop; right-click takes back the last point. Drag its points to reshape it. It can bound a fill and exports as a true curve.
- **Arrowheads on curves:** a spline or Bézier curve can have an arrowhead at its start, its end or both (side panel). It is then drawn as an arrow is, and exports with the head following the curve.
- **Lines run on:** with Line or Centre line, each click ends one line and starts the next from there, until you end on a joint that was already there. Esc or a right-click stops the run and keeps the tool, ready for a separate line.
- **Equal dimensions:** select two dimensions, or a dimension and a measure, and press Equal (E): they hold one value, and changing either changes both. A measure held equal to a dimension holds its geometry to it; two measures held equal stay free together.
- **Turning notes:** a note can be turned about where it starts: a Rotation field, R for 90°, or a handle past the end of the text that turns it in 15° steps (Alt for any angle). Kept in SVG and TikZ.
- **Moving geometry between sketches:** select curves, points or symbols and choose a sketch under *Move to sketch* in the side panel (or a new one). Their constraints, dimensions and symbols go along; a point that what stays uses too stays, and a copy goes, projected from it when the other sketch comes later. Constraints between what goes and what stays are dropped.
- **Renaming sketches:** double-click any tab, or type the name in the side panel with nothing selected.
- **Pictures to trace over:** open a PNG or JPG and it comes in, faint, in a sketch of its own: drag it into place, scale it by its corner, and trace over it in another sketch. Never exported.
- **Annotating drawings from CAD:** open any other SVG and its lines, arcs, circles and curves come in as a sketch of their own, fixed in place, with their thicknesses, dashes and centre lines. Text, pictures and filled shapes are left out. Closed regions can be filled and hatched; dimensions of it are driven (they show what it measures), and the first one sets the scale.

---

## Released on 8 November 2026

The site's address now opens a home page; the app itself is at `app/`.

- **A landing page:** the address of the site opens a page that says what Mech Sketch is, with an animated example, the four steps, a TikZ export set by LaTeX, what it draws, and questions. The app moves to `app/` under it. In a browser everyone sees it and opens the app from it; opened as an installed app, the site goes straight to the app.
- **A disclaimer:** a notice in the landing page's opening says "Mostly vibe-coded"; the footer and the questions say a little more.
- **A demo video** on the landing page, under the opening: a truss drawn, constrained, dimensioned, annotated and exported in the app, then set by LaTeX. It plays muted while on screen.

---

## In the beta (not released yet)

### Every sketch at once

**All**, at the left of the strip of sketch tabs, works on every sketch of the drawing together, as if it were one sketch; click it again to go back to one sketch at a time. It is remembered.

- **Solved as one:** dimensions and constraints of every sketch show and act together. Drag anything, in any sketch, and whatever is tied to it follows, through other sketches too (drag an arm's tip and the frame's corner it hangs from can move).
- **Drawing:** what you draw goes to the sketch whose tab is picked; click another tab to draw there. A line drawn from a point of a later sketch goes into that sketch.
- **Across sketches:** a constraint, dimension or symbol between geometry of two sketches is put in the later one, which gets what it needs of the earlier one as a projection, made for it and removed when nothing needs it. So each sketch still works on its own, one at a time, and nothing moves when you switch.
- **Moving geometry** under *Move to sketch* takes what is picked from any sketch; constraints that only concern it go along, and those that tie it to what stays are kept, through projections.
- Projections lie on their sources and are not drawn. Every sketch shows, hidden ones too; each keeps its own line colour and thickness, and the side panel's sketch style is that of the sketch you draw in. Project is not needed. Two dimensions in different sketches cannot be held equal.

### Parameters, and mechcalc

Named values, such as a, F or \alpha, that dimensions, loads and plots can be given as formulas of. Change a value and the drawing follows. With **mechcalc**, a small Python tool, the same values drive a LaTeX homework: its equations are solved, and its figures are brought up to date on every build. The plan is in `docs/parametric-plan.md`; mechcalc is in `mechcalc/`.

- **Parameters panel** (nothing selected): name, value and unit for each parameter, with a slider that re-solves the drawing as it moves. **Add a parameter**, or **Load params.json…** from mechcalc; the results mechcalc worked out are listed too, and can be used like the rest.
- **Dimensions take formulas:** type `a`, `2a`, `a + b` or `\frac{L}{2}` as a dimension's value, in its box on the drawing or in the side panel. It drives the dimension, and keeps driving it when the parameters change. A word that isn't a parameter is still a label, as before.
- **Loads take formulas:** a force's or a moment's magnitude, and either end of a distributed load, can be a parameter or a formula of them.
- **What a label shows:** a dimension or load driven by a parameter shows its formula or name, its value, or both (F = 10 kN). The value comes with the parameter's unit.
- **Plots:** their formulas can use the parameters by name (`A_y x - q x^2/2`), and the ends of their pieces and axes can be formulas (`a`, `a + b`), so an internal force diagram follows the solution.
- **When the values change:** the drawing moves to its new shape in small steps, so it doesn't flip. The first length dimension keeps its drawn length; the largest load of each kind keeps its size; an attached diagram keeps the height of its peak. When no shape fits, nothing changes, and a message says which dimension can't follow.
- **`\val{…}` in TikZ:** with *Write values as \val{…} in TikZ* on (it is, once a params.json is loaded), a label that shows one parameter's value is written `\val{F}` in the TikZ export. LaTeX then fills it in from the document's own values, formatted as the rest of the document (decimal comma included), without the figure being exported again.
- **mechcalc:** `\param{a}{2}{\metre}` lines, `calc` and `solve` blocks (equations or a matrix equation, written in LaTeX as they are printed), `pycalc` for plain Python, and `\val`, `\sol`, `\given` in the text. A `.latexmkrc` runs it before LaTeX.
- **Command line (optional):** `mech-sketch update figure.tex --params homework.params.json` re-solves a figure with new values and writes it again. mechcalc runs it on every Mech Sketch figure the document brings in, when Node is installed; without Node, figures keep their geometry and their `\val` labels still follow.

### Wiring guides and circuit diagrams (`beta/circuit/`)

A page of its own for showing how a drone, or any electronics project, is wired up, in the style of an assembly manual: boards as simplified vector drawings, a coloured tag with the name of every pin, and the wires between two ports in bundles. The same page draws circuit diagrams with European (IEC) symbols and logic diagrams. It is the same app, opened on its **Wiring** workspace; the sketcher is used to draw parts. Its guide is kept apart from the sketcher's drawing.

- **Library panel:** three sections that open and close, each a grid of tiles with a picture and a name: **Boards and modules**, **Circuit symbols** and **Logic gates**, plus **Your parts** for what is drawn or imported. Each section is grouped under small headings (Passive, Sources, Semiconductors ...). A search field finds parts in all of them by name or by what else they are called (zener, coil, nand). A badge on a tile counts how many are on the guide. Which sections are open is remembered. With a part in hand the panel shows it large, as it will be placed (turned and mirrored), over the library, so another can be picked at once; the panel of a selected thing has a **Library** button to go back.
- **Circuit symbols (IEC 60617, as European textbooks draw them):** resistor (the box), capacitor, polarised capacitor, inductor, variable resistor, potentiometer, thermistor, photoresistor, transformer; voltage source, current source, cell, AC source; diode, LED, Zener, Schottky, photodiode, NPN, PNP, n- and p-channel MOSFET, op-amp; switch, push-button, changeover switch, fuse; lamp, motor, generator, voltmeter, ammeter; junction, terminal, earth, ground, supply rail; voltage and current arrows.
- **Logic gates:** AND, OR, NOT, NAND, NOR, XOR, XNOR, buffer and three-input AND, OR, NAND, NOR, as **IEC boxes** (&, ≥1, =1, 1) or as **American outlines**, switched in the section; D and JK flip-flops and an SR latch.
- **Circuit diagrams:** symbols are drawn in the figure's black at the line weight of the sketcher's figures (0.8 pt on paper), on a 2 mm module, and snap to a 1 mm grid so pins meet. Wires between them are thin, black and square-cornered, straight onto the pins. A **dot** is drawn wherever three or more ways of one net meet; clicking a wire with the Wire tool **joins onto it** with a junction. Symbols are numbered as they are placed (R1, R2, C1) and labelled as math (*R*₁); a **value** typed short gets its unit (4k7 → 4.7 kΩ, 100n → 100 nF, decimal comma under Look), and anything else is kept as typed, with math between dollar signs. A symbol stays in hand after it is placed, for placing several. Text on a pure diagram is set in the document's font.
- **Examples:** a whole quadcopter on the H743, laid out and wired (40 wires), and a circuit diagram (a transistor switching an LED), from the empty page or the panel.
- **Starter library:** MicoAir H743 v2 flight controller (at the most detailed level: SD slot, OSD and IMUs, passives, vias, port names and the ESC pin letters on the silkscreen), 4-in-1 ESC, brushless motor, M10 GPS with compass, ELRS receiver, 5.8 GHz video transmitter, FPV camera, buzzer with LED, Li-Po battery, servo and an I²C sensor board. A part taken from it is saved with the guide.
- **Place, move, turn (R), mirror (F), duplicate (Ctrl+D), delete.** Parts snap to a half-millimetre grid; a bundle that nearly runs straight is pulled straight while a part is dragged. Shift-drag selects several.
- **Wire (W):** a tag, then the tag it goes to. **Plug in (B):** a tag of one port, then a tag of another: every pin is wired to the one it goes with (Tx to Rx, GND to GND, power by voltage, the rest by name).
- **Tags:** coloured by what the pin does, read from its name (GND black, power red, Tx green, Rx yellow, SCL grey, SDA blue, motor outputs light blue, current purple, video yellow, RC orange, LED and buzzer). Pins with nothing wired get outlined tags, or none.
- **Bundles:** the wires between two ports run together and turn on one centre, keeping their spacing; where the far pins are in another order, the wires swing over just before the end. They find their own way round parts and follow them when they move; drag a middle stretch to lay one by hand, **Re-lay** to go back. **Rounded or square corners**, both with a darker edge round each wire (it can be turned off). Solder pads (battery leads, motor phases) take their wires right onto the pad, with a drop of solder, and thicker wire where the part says so.
- **Cut (X):** drag a stroke across wires and every wire it crosses is taken out, as Trim does in the sketcher; or click one wire. Ctrl+Z puts them back.
- **Drawing and final view:** while drawing, the guide sits on a dot grid with the name of each device beside it; **Q** (or the eye button) shows the final view, the guide on its paper with the margin and its size on paper, as it is exported, with the export buttons in the panel. Q or Esc goes back.
- **Wires:** a colour of their own (or that of their first pin) and a note written along them.
- **Connection lists (CSV):** `from_device,from_port,from_pin,to_device,to_port,to_pin,colour,label`. Import wires a whole guide and places the parts it names from the library; the port may be left empty where it is clear. Export writes the guide's wires. Commas, semicolons or tabs; other usual column names are understood.
- **Checks:** wires to pins that are not there, ground wired to power, Tx to Tx and two voltages wired together are listed in the panel.
- **Your own parts:** **Draw part** opens the sketcher on a blank sketch with a banner for the part's name; draw it, dimension it in mm, and put **Wire pins** on it from the Annotate tab, each with a name, a connector, a direction and whether it is plugged in or soldered on. Done puts it in the library; double-click a placed one to change its drawing everywhere. **Import part** reads a component file (JSON): shapes (rect, circle, line, polygon, arc, text, and ready-made connector, chip, hole, pad, passive, LED and button) and ports. A part from the library can be saved as one. A part drawn in the sketcher can be marked **Circuit symbol** in its banner: it is taken at half size, in black, with a wire straight onto each pin; a component file says the same with `"symbol": true`.
- **From a photo:** the panel copies or saves the instructions for an AI chat to turn a photo of a board into a component file (`docs/pcb-photo-to-component.md`).
- **Captions** under each part (draggable, more than one line) and free **text** for titles and notes.
- **Export:** SVG, or TikZ at the size on paper (×2 by default, set under Look), with the drawing inside so Open brings the guide back. Save writes the guide as an SVG. A circuit diagram's TikZ uses the same `member` style and 10 pt text as the mechanics figures, so the two sit together in one document.
- **Fixed:** the picture of the part in hand, before it is placed, was that of the part placed last, not the one picked.

---

## Notes for updating the PDF guide

The old one-page guide predates these features. When updating it:

- **Remove** "Not built yet: distributed loads". They're built.
- **Add** the Dynamics tab and the Plot tab, with one screenshot each (a spring–mass–damper and an internal force diagram would show them best).
- **Add** the Diagram tool to the Annotate list, and the Construction switch to the Sketch list.
- **Mouse and keys:** add G (construction), Q (print preview) and R (turn).
- **Export step:** the support wait is now 3 seconds, not 10.
