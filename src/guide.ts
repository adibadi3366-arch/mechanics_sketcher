// What a newcomer is told: the tip shown the first time each tool is picked
// up, and what the browser remembers about which of them have been seen.

/** A tip: the name of the feature and how it is used, in a sentence or three. */
export interface Tip { title: string; body: string }

const CONSTRAINT = " Selecting the geometry first and then pressing the button works too.";
const SUPPORT = "Click a joint, or a spot on a line, to put the support there. Drag it around its joint, or press R, to turn it. The side panel has a slider for the size of all supports. A support is only drawn: to hold a joint in place, fix the point.";

/** Keyed by tool, command or action. */
export const TIPS: Record<string, Tip> = {
  line: { title: "Line", body: "Click where the line starts and click again where it ends; the next line starts there, until you end on a joint that was there already. Esc or a right-click stops the run and keeps the Line tool for a new one. Click a joint that is there already to connect to it. Lines that are nearly level or upright snap and stay that way: hold Alt to switch that off." },
  centerline: { title: "Centre line", body: "Drawn like a line, but thin and dash-dotted. It is part of the exported figure and does not close shapes for filling. It makes a good line to mirror about." },
  circle: { title: "Circle", body: "Click the centre, then click again to set the radius. Give the radius a value afterwards with Dimension." },
  arc: { title: "Arc", body: "Click the centre, then where the arc starts. Sweep round the centre and click where it ends." },
  point: { title: "Point", body: "Click to place a point of its own: on a line, on a circle or anywhere. Constrain and dimension against it like any joint." },
  beam: { title: "Beam", body: "Click where the beam starts and where it ends, then move away from its middle line and click to set the width. Round or square ends are chosen in the side panel while the tool is active." },
  arcbeam: { title: "Curved beam", body: "Click the centre the beam bends round, then where the beam starts. Sweep round the centre and click where it ends, then move towards or away from the centre and click to set the width. Round or square ends are chosen in the side panel while the tool is active." },
  trim: { title: "Trim", body: "Point at the piece of a line, circle or arc that should go; it turns red. Click to remove it, up to where other curves cross it. Or hold the button down and drag: everything the pointer crosses is trimmed." },
  mirror: { title: "Mirror", body: "Select what to mirror first, then press Mirror and click the line to mirror about. The image stays tied to the original: change one side and the other follows." },
  shift: { title: "Linear pattern", body: "Select what to repeat first, then press this and say how many there should be. The copies follow the original. To set the spacing, drag a copy or dimension from a point to its copy." },
  turn: { title: "Circular pattern", body: "Select what to repeat first, then press this, click the point the copies go around and say how many there should be. The copies follow the original." },

  horizontal: { title: "Horizontal", body: "Click a line to make it level, or two points to put them level with each other." + CONSTRAINT },
  vertical: { title: "Vertical", body: "Click a line to make it upright, or two points to put one straight above the other." + CONSTRAINT },
  parallel: { title: "Parallel", body: "Click two lines to keep them parallel." + CONSTRAINT },
  perpendicular: { title: "Perpendicular", body: "Click two lines to keep them square to each other." + CONSTRAINT },
  equal: { title: "Equal", body: "Click two lines to give them the same length, or two circles or arcs to give them the same radius. Click two dimensions, or a dimension and a measure, to hold them to one value: change either and both follow." + CONSTRAINT },
  coincident: { title: "Coincident", body: "Click two points to join them, or a point and a line or circle to keep the point on it." + CONSTRAINT },
  midpoint: { title: "Midpoint", body: "Click a point and a line to keep the point at the middle of the line." + CONSTRAINT },
  tangent: { title: "Tangent", body: "Click a line and a circle or arc to make the line touch it, or two circles or arcs to make them touch each other." + CONSTRAINT },
  fixed: { title: "Fix point", body: "Click a point to pin it where it is. Click a fixed point again to release it. Blue geometry can still move; it turns black once it is fully constrained." },

  dimension: { title: "Dimension", body: "Click a line, two points, two lines, a point and a line, or a circle. Two lines that meet give their angle; two parallel ones, the distance between them. Then middle-click, or click empty space, where the dimension should go and type its value. The first length dimension only sets the scale: the line keeps its size and is worth what you typed. Every later one is measured against it, and the drawing follows the number. Type text such as 2a to show a label in its place." },
  pin: { title: "Pin support", body: SUPPORT },
  roller: { title: "Roller support", body: SUPPORT },
  wall: { title: "Fixed support", body: SUPPORT },
  load: { title: "Load", body: "Click a joint, or a spot on a line, to put a force there. Type its magnitude in the side panel: the arrow's length follows it, at a scale all forces share. Drag the arrow round its point, or press R, to turn it. Its colour and name are in the side panel too." },
  lineload: { title: "Distributed load", body: "Click a line, on the side the load should be drawn. The side panel sets the magnitude at each end (different ones give a triangle or a trapezium), the number of arrows, the colour and whether the area under the arrows is shaded. Drag an end of the load along the line to make it cover only part of it." },
  moment: { title: "Moment", body: "Click a joint, or a spot on a line, to put a moment about it. Its magnitude sets the radius of the arc, at a scale all moments share. Drag it round, or press R, to turn it; the side panel switches between clockwise and anticlockwise." },
  diagram: { title: "Diagram", body: "Lays a plot along a member, the way an internal force diagram is drawn. Make the plot on the Plot tab first. Then click a line, an arc or a side of a beam, on the side positive values should go: the plot's range is stretched over the member. Drag the handle at the peak for the height, and the handles at the ends to cover only part of the member. Change a function on the Plot tab and the diagram follows." },
  frame: { title: "Axes", body: "Click where the coordinate axes should go; on a joint they stay pinned to it. Drag an arrow tip to change its length, and click a label to rename it." },
  arrow: { title: "Arrow", body: "Two clicks, like a line: where it starts and where it points. Then type its name, written as TeX math such as F_1, or just carry on. It is constrained and dimensioned like a line." },
  arcarrow: { title: "Curved arrow", body: "For moments and rotations. Click the centre, then where the arrow starts, sweep round and click where it ends." },
  cpin: { title: "Wire pin", body: "Click where a wire is attached to the part: a point on its edge, where a connector's pin or a solder pad is. Name it as the board does (GND, 5V, Tx3) and give the pins of one connector the same connector name in the side panel: they are wired as one bundle, with their tags side by side." },
  datum: { title: "Datum point", body: "Click a joint, a spot on a curve or anywhere to mark it with a coloured dot and a name. Click the name to change it, and drag it to move it." },
  note: { title: "Note", body: "Click where the text should start and type it. Put math between dollar signs, as in $F_1 = 2a$, and \\\\ where a new line should start. Drag a note to move it. Select it and drag the handle past its end to turn it, or press R." },
  centermark: { title: "Centre mark", body: "Click a circle or arc to give it centre lines. Drag an end of the mark to make it larger or smaller; the side panel sets how it is dashed." },
  balloon: { title: "Balloon", body: "Click what the balloon points at, then where it should sit. The numbers count up by themselves; click the text to change it. The side panel puts it in a circle or a box, underlines it, or leaves it bare." },
  fill: { title: "Fill", body: "Click inside a closed shape to fill it. The lines around it have to meet at shared points. The colour is picked in the side panel." },
  hatch: { title: "Hatching", body: "Click a line, arc or circle on the side the strokes should go, as for the ground under a support. Their size and number are set in the side panel." },

  spring: { title: "Spring", body: "Two clicks, like a line: where it starts and where it ends. It stretches and turns with its two ends, and a spring pulled longer gets more turns. Then type its name, such as k, or just carry on. The side panel draws it as a zigzag or as a coil and sets its width and how far apart its turns are." },
  damper: { title: "Damper", body: "Two clicks, like a line: the rod with the piston starts at the first, the cylinder is towards the second. Then type its name, such as c, or just carry on. The side panel sets its size and turns it round." },
  spiral: { title: "Torsion spring", body: "A spiral spring. Click the joint it is wound about, then where its outer end goes: on the part it holds, or anywhere. Drag that end to make the spiral larger; the side panel sets how far apart its windings are and which way it winds." },
  arcdamper: { title: "Torsion damper", body: "A damper bent round a joint. Click the joint, then where the rod starts, sweep round and click where the cylinder ends. The side panel sets its size and turns it round." },
  mass: { title: "Centre of mass", body: "Click a joint, a spot on a curve or anywhere to mark it as a centre of mass. Click its name to change it, and drag the name to move it. The point under the mark is constrained and dimensioned like any other." },
  measure: { title: "Measure", body: "Works like Dimension, but drives nothing: click a line, two points, two lines, a point and a line, or a circle, then click where it goes. It shows what the geometry measures, in brackets, and follows it as it changes. Only you see it: it is left out of the print and the exported figure. Drag it like a dimension; the side panel can turn it into a dimension." },
  etalon: { title: "Etalon", body: "A scale bar: click where it starts. Drag the handle at its far end to set its length and direction, and the bar to move it. Its name says what it is worth, such as 1\\,\\mathrm{m}, or 10\\,\\mathrm{kN} for forces drawn at a scale; click the name to type it. The side panel can mark it off into parts." },
  rightangle: { title: "Right angle", body: "Marks a right angle with a small square. Click two lines that meet, each on the side of the corner the mark goes in. The side panel adds a dot, moves the mark to another corner, and can hold the lines at a right angle if nothing does yet." },
  project: { title: "Project", body: "Brings geometry of another sketch into this one, to constrain and dimension against. Click a line, circle, arc or point of a sketch to the left of this one: it comes in orange, fixed where its source is, and follows it when that sketch changes. It is left out of the figure; the sketch it came from draws it there. Its side panel can make it this sketch's own." },
  together: { title: "Every sketch at once", body: "All sketches are worked on together now, solved as one: drag, draw, constrain and dimension across them as if they were one sketch. What you draw goes to the sketch whose tab is picked; click another tab to draw there. A constraint or dimension between two sketches goes to the later one, which gets what it needs of the earlier one as a projection, so each sketch still works on its own. Click All again to go back to one sketch at a time." },
  sketches: { title: "Sketches", body: "A drawing can be split into sketches, along the strip at the bottom. Only the one you work on shows its dimensions and constraints; the others are thin grey lines, and each is solved on its own. Click a tab to work on that sketch, and double-click its name to rename it (or type it in the side panel with nothing selected). To move geometry to another sketch, select it and choose the sketch under Move to sketch in the side panel. The eye hides a sketch while you work on another; the page puts it in or leaves it out of the exported figure. To tie this sketch to an earlier one, use Project on the Sketch tab." },
  spline: { title: "Spline", body: "A smooth curve through the points you click, in order. Click the last point again, middle-click or press Enter to finish it; click the first point to close it into a loop. Right-click takes back the last point. Drag its points to reshape it: it always runs through them. It can bound a fill. Select it to put an arrowhead on either end." },
  bezier: { title: "Bézier curve", body: "A smooth free curve. Click where it starts and where it ends, then move the pointer to bend it and click. Select it to see its two control points and drag them: the curve leaves each end heading for its control point. Its ends join lines like any point, and it can bound a fill." },
  picture: { title: "Picture to trace over", body: "The picture is in a sketch of its own, at the end of the strip. Drag it into place and pull its top right corner to scale it; the side panel sets how strongly it shows. Then click your sketch's tab and draw over it: it stays underneath, and is never part of the figure. Its eye hides it." },
  imported: { title: "Imported drawing", body: "Its lines, arcs and circles are in a sketch of their own, fixed where the drawing put them. Click inside a closed region with Fill to fill or hatch it. Dimensions of it show what it measures: give the first one its real value, and the rest read in those units. To draw onto it in another sketch, project what you need with Project. Text, pictures and filled shapes such as arrowheads were left out." },
  construction: { title: "Construction", body: "While this is on, the lines, circles and arcs you draw are construction lines: dashed here, and left out of the print and the exported figure. They take constraints and dimensions like anything else. Press it again to draw the figure itself." },

  plot: { title: "Plot", body: "A workspace of its own, for plotting functions. Type a formula of x in the side panel, such as 2x + 1 or sin(x); a function can have several pieces, each over its own stretch of the axis. Parametric adds a curve given by x(t) and y(t), such as a circle. Note and Balloon put text on the plot. On the left, the graph: drag and the wheel move around and zoom, and the dashed frame is the range that is exported; drag its handles or its edge to change it. On the right, the print: the plot as it is exported, where its handles set its size on paper. Flip axes turns it so the variable runs up and the values across. The ends of the axes take LaTeX, such as 2\\pi or \\frac{\\pi}{2}. Export saves the plot on show, as SVG or for pgfplots." },
  preview: { title: "Print preview", body: "This is the figure as it is exported, on its page: no helper lines, markers or grid, and text at its size in print. Everything in it is fitted to the figure width, with 5 % of it as a margin on every side; the dashed line marks the margin. Press Q again to go back to editing." },
  export: { title: "Export", body: "SVG saves a picture file. TikZ saves a .tex file to \\input in LaTeX, and Copy TikZ puts the same text on the clipboard. How wide the figure is, everything in it with a margin round it, and how large its text, is set in the box in the corner." },
};

const WELCOME_KEY = "mech-sketch.welcome";
const TIPS_KEY = "mech-sketch.tips";
const SESSION_KEY = "mech-sketch.session";

const read = (store: () => Storage, key: string): string | null => {
  try { return store().getItem(key); } catch { return null; } // storage can be unavailable (private window, file:// in some browsers)
};
const write = (store: () => Storage, key: string, value: string): void => {
  try { store().setItem(key, value); } catch { /* nothing to remember it in */ }
};

/** Whether the welcome is still due: it is shown until someone says not to show it again. */
export const welcomeDue = (): boolean => read(() => localStorage, WELCOME_KEY) !== "seen";
export const setWelcomeDue = (due: boolean): void => write(() => localStorage, WELCOME_KEY, due ? "" : "seen");

/**
 * Whether the notice about a release is still to be shown. The released app
 * and the beta share their storage, so each keeps its own record.
 */
const newsKey = (beta: boolean) => (beta ? "mech-sketch-beta.news" : "mech-sketch.news");
export const newsDue = (id: string, beta: boolean): boolean => read(() => localStorage, newsKey(beta)) !== id;
export const setNewsSeen = (id: string, beta: boolean): void => write(() => localStorage, newsKey(beta), id);

/** True the first time it is asked in a browser session, so a reload does not ask for support again. */
export function firstInSession(): boolean {
  if (read(() => sessionStorage, SESSION_KEY)) return false;
  write(() => sessionStorage, SESSION_KEY, "1");
  return true;
}

/** Which tips are done with, and whether tips are shown at all. */
export class TipBook {
  private seen = new Set<string>();
  off = false;

  constructor() {
    try {
      const saved = JSON.parse(read(() => localStorage, TIPS_KEY) ?? "{}") as { seen?: unknown; off?: unknown };
      if (Array.isArray(saved.seen)) this.seen = new Set(saved.seen.filter((x): x is string => typeof x === "string"));
      this.off = saved.off === true;
    } catch {
      // Unreadable: start with every tip still to come.
    }
  }

  private save(): void {
    write(() => localStorage, TIPS_KEY, JSON.stringify({ seen: [...this.seen], off: this.off }));
  }

  /** The tip for a feature, if there is one and it is still to be shown. */
  due(id: string): Tip | null {
    return !this.off && !this.seen.has(id) ? TIPS[id] ?? null : null;
  }

  dismiss(id: string): void {
    this.seen.add(id);
    this.save();
  }

  setOff(off: boolean): void {
    this.off = off;
    this.save();
  }

  /** Every tip is shown once more. */
  reset(): void {
    this.seen.clear();
    this.off = false;
    this.save();
  }
}
