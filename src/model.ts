// The sketch document: geometry, constraints, dimensions and symbols.
// Coordinates are y-up, in unitless model units.

import { type Circuit, readCircuit } from "./circuit/model";
import { type Box, emptyBox, grow, boxIsEmpty, inSweep, polar, TWO_PI } from "./geom";

export type Id = string;

export interface Point {
  id: Id;
  type: "point";
  x: number;
  y: number;
  /** Placed with the Point tool, so it survives when nothing else uses it. */
  standalone?: boolean;
  /** Imported from a drawing: fixed where it was put, and drawn only while it is pointed at. */
  locked?: true;
  /** Projected from an earlier sketch: it follows the entity with this id there, and cannot move on its own. */
  ref?: Id;
}
export interface Line {
  id: Id;
  type: "line";
  p1: Id;
  p2: Id;
  /** A helper: dashed in the editor and left out of the figure. */
  construction?: boolean;
  /** A centre line: thin dash-dot, and not an edge of any shape. */
  centre?: boolean;
  /** Line thickness in points, at a dimension size of 100%. Unset: the standard thickness for how it is drawn. */
  weight?: number;
  /** Drawn with dashes: an edge that is hidden, or a second position of a part. */
  dashed?: boolean;
  /** CSS hex colour it is drawn in, an arrow's head and name with it. Unset: black. */
  color?: string;
  /** An arrow annotation: which end carries the head. p1 is the start, p2 the end. */
  arrow?: ArrowEnds;
  /**
   * Drawn as a machine element between its two points instead of as a line:
   * a spring, a damper, or a spiral spring wound about p1 whose outer end is p2.
   */
  element?: LineElement;
  /** How an element is drawn; see ElementLook. */
  look?: ElementLook;
  /** The name of the arrow or the element, as TeX math. */
  label?: string;
  /** Where the name sits, in annotation mm from the middle of the arrow or element. Unset: beside it. */
  lx?: number;
  ly?: number;
  /** Projected from an earlier sketch: it follows the entity with this id there, and cannot move on its own. */
  ref?: Id;
  /**
   * Projected on its own, while every sketch was worked on together, for a
   * constraint or symbol that needs it here: removed once nothing uses it.
   */
  auto?: true;
}
export type ArrowEnds = "end" | "start" | "both";
export type LineElement = "spring" | "damper" | "spiral";
export type ArcElement = "spring" | "damper";
/**
 * How a spring or a damper is drawn. Its sizes are in model units: it is
 * part of the drawing, so it looks the same however far the view is zoomed,
 * and a spring that is pulled longer gets more turns, not wider ones.
 */
export interface ElementLook {
  /** How wide it is across: the zigzag or the coils of a spring, the cylinder of a damper. */
  across: number;
  /** A spring: how far apart its turns are. A spiral spring: how far apart its windings are. */
  pitch: number;
  /** A spring drawn as the loops of a coil. Unset: a zigzag. */
  coil?: boolean;
  /** A damper: the cylinder is at the start, not the end. A spiral spring: wound clockwise on its way out. */
  flip?: boolean;
}
export interface Circle {
  id: Id;
  type: "circle";
  c: Id;
  r: number;
  /** A helper: dashed in the editor and left out of the figure. */
  construction?: boolean;
  /** A centre line: thin dash-dot, and not an edge of any shape. */
  centre?: boolean;
  /** Line thickness in points, at a dimension size of 100%. Unset: the standard thickness for how it is drawn. */
  weight?: number;
  /** Drawn with dashes. */
  dashed?: boolean;
  /** CSS hex colour it is drawn in. Unset: black. */
  color?: string;
  /** Projected from an earlier sketch: it follows the entity with this id there, and cannot move on its own. */
  ref?: Id;
  /**
   * Projected on its own, while every sketch was worked on together, for a
   * constraint or symbol that needs it here: removed once nothing uses it.
   */
  auto?: true;
  /** Imported from a drawing: its size is fixed, as its centre is. */
  locked?: true;
}
/** Counter-clockwise from p1 to p2 around c. */
export interface Arc {
  id: Id;
  type: "arc";
  c: Id;
  p1: Id;
  p2: Id;
  /** A helper: dashed in the editor and left out of the figure. */
  construction?: boolean;
  /** A centre line: thin dash-dot, and not an edge of any shape. */
  centre?: boolean;
  /** Line thickness in points, at a dimension size of 100%. Unset: the standard thickness for how it is drawn. */
  weight?: number;
  /** Drawn with dashes. */
  dashed?: boolean;
  /** CSS hex colour it is drawn in, an arrow's head and name with it. Unset: black. */
  color?: string;
  /** A curved arrow: which end carries the head. p1 is the start, p2 the end, counter-clockwise. */
  arrow?: ArrowEnds;
  /** Drawn as a spring or a damper bent round its centre, as one that resists turning is. */
  element?: ArcElement;
  look?: ElementLook;
  /** The name of the arrow or the element, as TeX math. */
  label?: string;
  /** Where the name sits, in annotation mm from the middle of the arc. Unset: outside it. */
  lx?: number;
  ly?: number;
  /** Projected from an earlier sketch: it follows the entity with this id there, and cannot move on its own. */
  ref?: Id;
  /**
   * Projected on its own, while every sketch was worked on together, for a
   * constraint or symbol that needs it here: removed once nothing uses it.
   */
  auto?: true;
}
/**
 * A cubic Bézier curve from p1 to p2, pulled towards its two control points:
 * it leaves p1 heading for c1 and arrives at p2 coming from c2. The control
 * points are points of the sketch like any other, shown while the curve is
 * selected.
 */
export interface Bezier {
  id: Id;
  type: "bezier";
  p1: Id;
  c1: Id;
  c2: Id;
  p2: Id;
  /** A helper: dashed in the editor and left out of the figure. */
  construction?: boolean;
  /** A centre line: thin dash-dot, and not an edge of any shape. */
  centre?: boolean;
  /** Line thickness in points, at a dimension size of 100%. Unset: the standard thickness for how it is drawn. */
  weight?: number;
  /** Drawn with dashes. */
  dashed?: boolean;
  /** CSS hex colour it is drawn in. Unset: black. */
  color?: string;
  /** Projected from an earlier sketch: it follows the entity with this id there, and cannot move on its own. */
  ref?: Id;
  /**
   * Projected on its own, while every sketch was worked on together, for a
   * constraint or symbol that needs it here: removed once nothing uses it.
   */
  auto?: true;
  /** Arrowheads at its ends: p1 is the start, p2 the end. Unset: none. */
  arrow?: ArrowEnds;
  /** Never a machine element, and never named: these are here so curves can be asked alike. */
  element?: undefined;
  look?: undefined;
  label?: undefined;
  lx?: undefined;
  ly?: undefined;
}
/**
 * A spline: a smooth curve through its points, in order, as CAD programs
 * draw one. The points are points of the sketch like any other, to join,
 * constrain and dimension. Closed, it runs on from the last back to the first.
 */
export interface Spline {
  id: Id;
  type: "spline";
  pts: Id[];
  closed?: true;
  /** A helper: dashed in the editor and left out of the figure. */
  construction?: boolean;
  /** A centre line: thin dash-dot, and not an edge of any shape. */
  centre?: boolean;
  /** Line thickness in points, at a dimension size of 100%. Unset: the standard thickness for how it is drawn. */
  weight?: number;
  /** Drawn with dashes. */
  dashed?: boolean;
  /** CSS hex colour it is drawn in. Unset: black. */
  color?: string;
  /** Projected from an earlier sketch: it follows the entity with this id there, and cannot move on its own. */
  ref?: Id;
  /**
   * Projected on its own, while every sketch was worked on together, for a
   * constraint or symbol that needs it here: removed once nothing uses it.
   */
  auto?: true;
  /** Arrowheads at its ends: its first point is the start, its last the end. Unset: none. Never on a closed one. */
  arrow?: ArrowEnds;
  /** Never a machine element, and never named: these are here so curves can be asked alike. */
  element?: undefined;
  look?: undefined;
  label?: undefined;
  lx?: undefined;
  ly?: undefined;
}
export type Entity = Point | Line | Circle | Arc | Bezier | Spline;
export type Curve = Line | Circle | Arc | Bezier | Spline;
/** A Bézier curve or a spline: curves drawn freely, which no constraint takes as a whole, only their points. */
export type FreeCurve = Bezier | Spline;
export const isFreeCurve = (e: Entity | undefined): e is FreeCurve => e?.type === "bezier" || e?.type === "spline";

export interface Coincident { id: Id; type: "coincident"; a: Id; b: Id }
export interface PointOn { id: Id; type: "pointOn"; p: Id; on: Id }
export interface Midpoint { id: Id; type: "midpoint"; p: Id; l: Id }
export interface Horizontal { id: Id; type: "horizontal"; a: Id; b: Id }
export interface Vertical { id: Id; type: "vertical"; a: Id; b: Id }
export interface Parallel { id: Id; type: "parallel"; l1: Id; l2: Id }
export interface Perpendicular { id: Id; type: "perpendicular"; l1: Id; l2: Id }
/** Equal length for two lines, equal radius for circles and arcs. */
export interface Equal { id: Id; type: "equal"; a: Id; b: Id }
/** A line touching a circle or arc; or, with a circle or arc in the place of the line, two of those touching each other. */
export interface Tangent { id: Id; type: "tangent"; l: Id; c: Id }
export interface Fixed { id: Id; type: "fixed"; p: Id }
/**
 * Two dimensions or measures that hold the same value: lengths with lengths,
 * angles with angles. Unlike the others it names two constraints, not
 * geometry. A measure in it holds its geometry too.
 */
export interface SameValue { id: Id; type: "sameValue"; a: Id; b: Id }

/**
 * A point of the original and its image under a mirror, a shift or a turn.
 * In a pattern, `steps` says which copy the image belongs to: the second copy
 * is two steps from the original. Unset: one.
 */
export type Pair = [from: Id, to: Id, steps?: number];
/**
 * A pair that is held by one equation only. Its image is an end (or the
 * centre) of a copied arc, and the arc already ties that point down but for
 * one direction; a second equation would say the same thing twice.
 */
export interface HalfPair { from: Id; to: Id; arc: Id; role: "end" | "centre"; steps?: number }
/**
 * Links hold copies to what they were copied from. One link covers a whole
 * mirror image or pattern: `pairs` are its points, `circles` the circles kept
 * at the radius of the original. Every copy is tied to the original itself,
 * so deleting one copy leaves the others as they were.
 */
interface LinkBase {
  id: Id;
  pairs: Pair[];
  half: HalfPair[];
  circles: Pair[];
}
/** Each image is the mirror image of its point in line l. */
export interface Mirror extends LinkBase { type: "mirror"; l: Id }
/** Each image is its point moved by its number of steps, the same step for every pair. The step itself is free. */
export interface Shift extends LinkBase { type: "shift" }
/** Each image is its point turned about c by `angle` radians, counter-clockwise, once for each of its steps. */
export interface Turn extends LinkBase { type: "turn"; c: Id; angle: number }
export type Link = Mirror | Shift | Turn;

interface DimBase {
  id: Id;
  /** Driving value. Angles are in radians. */
  value: number;
  /** TeX shown instead of the number, e.g. "2a". Written without $ signs. */
  label?: string;
  /**
   * A formula of the drawing's parameters that drives it, as typed (2a,
   * a + b, \alpha). Its value is worked out into `value` whenever the
   * parameters change. An angle's formula is in radians.
   */
  expr?: string;
  /** What a dimension with a formula shows: the formula (unset), its value, or both. */
  show?: ShowValue;
  /** Still drives the geometry, but is left out of the figure. */
  hidden?: boolean;
  /**
   * A measure: it drives nothing and shows what the geometry measures now,
   * in the editor only. Its value is what was measured when it was made.
   */
  measure?: true;
  /**
   * Driven: it shows what the geometry measures, in the figure like any other
   * dimension, but holds nothing, as a dimension of fixed geometry has to.
   * Its value is what it measured when it was made, until it is typed: the
   * only length dimension of the drawing then sets the scale.
   */
  driven?: true;
}
export type DistanceMode = "aligned" | "horizontal" | "vertical";
/** What a label driven by a parameter shows: its name or formula, its value, or both (F = 10 kN). */
export type ShowValue = "value" | "both";
export interface DistanceDim extends DimBase {
  type: "distance";
  a: Id;
  b: Id;
  mode: DistanceMode;
  /** Where the dimension line sits, in model units from point a. Signed. */
  offset: number;
  /** Whether the text is turned to run along the dimension line. Unset: along for aligned, upright otherwise. */
  text?: "along" | "upright";
  /**
   * `b` is a line, not a point: the distance is from point a square to that
   * line, as between two parallel lines or from a point to a line. Always aligned.
   */
  toLine?: true;
}
export interface AngleDim extends DimBase {
  type: "angle";
  l1: Id;
  /** Measure line 1 from p2 to p1 instead of p1 to p2. */
  rev1: boolean;
  l2: Id;
  rev2: boolean;
  /** Radius of the dimension arc, in model units. */
  radius: number;
}
export interface RadiusDim extends DimBase {
  type: "radius";
  target: Id;
  /** Direction of the leader, in radians. */
  angle: number;
  /** Drawn outside the circle, pointing in at the rim, instead of from the inside. */
  outside?: boolean;
  /** Length of the leader in model units. Unset: from the centre when inside, a standard length outside. */
  len?: number;
}
export type Dimension = DistanceDim | AngleDim | RadiusDim;
export type Relation =
  | Coincident | PointOn | Midpoint | Horizontal | Vertical | Parallel
  | Perpendicular | Equal | Tangent | Fixed | Link | SameValue;
export type Constraint = Relation | Dimension;

// Symbols are drawn on the figure but take no part in solving.

export type SupportKind = "pin" | "roller" | "fixed";
export interface Support {
  id: Id;
  type: "support";
  kind: SupportKind;
  /** The joint it carries. */
  at: Id;
  /** Rotation in radians, counter-clockwise. At 0 the ground is below the joint. */
  angle: number;
}
/** A pair of coordinate axes, placed anywhere as an annotation. */
export interface Frame {
  id: Id;
  type: "frame";
  /** A point it is pinned to. When absent it sits at x, y. */
  at?: Id;
  x: number;
  y: number;
  /** Direction of the first axis, in radians. */
  angle: number;
  /** TeX labels of the two axes; empty for none. */
  xLabel: string;
  yLabel: string;
  /** Length of each axis in model units, like the geometry it sits in. 0 leaves that axis out. */
  xSize: number;
  ySize: number;
}
/** Centre lines through a circle or arc. */
export interface CenterMark {
  id: Id;
  type: "centermark";
  on: Id;
  angle: number;
  /** Size of the short dashes, the gaps and the reach past the rim, against the standard mark. Unset: 1. */
  scale?: number;
  /**
   * How many gaps each of its two lines has. The lines are drawn like a centre
   * line, long and short dashes in turn, so this is even: 2 gives the classic
   * mark with one short dash at the centre. Unset: 2.
   */
  gaps?: number;
  /** Drawn as two unbroken lines instead. */
  solid?: boolean;
}
export type LeaderEnd = "arrow" | "dot" | "none";
/** A circled number (or any TeX) with a leader, for naming parts. */
export interface Balloon {
  id: Id;
  type: "balloon";
  text: string;
  /** What the leader points at: a point, a spot on a curve, or the position x, y. */
  at?: Id;
  on?: Id;
  /** Where on the curve `on`: fraction along a line or arc, angle on a circle. */
  t?: number;
  x: number;
  y: number;
  /** Centre of the balloon relative to what it points at, in model units. */
  dx: number;
  dy: number;
  end: LeaderEnd;
  /** What is drawn around the text. Unset: a circle. */
  frame?: BalloonFrame;
}
/** A circle or a box around a balloon's text, a line under it, or nothing at all. */
export type BalloonFrame = "circle" | "box" | "underline" | "none";
/** A closed region filled with a colour. */
export interface Fill {
  id: Id;
  type: "fill";
  /** CSS hex colour, e.g. "#d5dbe1". */
  color: string;
  /** Set when the region is one whole circle. */
  circle?: Id;
  /** Otherwise the corners of the region, in order around it. */
  points: Id[];
  /** For each corner, the arc that runs from it to the next corner; null for a straight side. */
  arcs: (Id | null)[];
  /** Every line and arc on the boundary; the fill goes when one of them does. */
  curves: Id[];
  /** Circles inside the region that are left unfilled. */
  holes: Id[];
  /** Hatched, as a cut is: with the strokes alone, or over the colour. Unset: the colour alone. */
  look?: "hatch" | "both";
  /** The angle of the hatching strokes, in radians counter-clockwise from the x axis. Unset: 45 degrees. */
  hatchAngle?: number;
  /** How far apart the strokes are, in mm on paper. Unset: HATCH_GAP. */
  hatchGap?: number;
}
/** How far apart the strokes of a hatched fill are, in mm on paper, unless it says otherwise. */
export const HATCH_GAP = 2;
/** Short slanted strokes along one side of a curve, like the ground under a support. */
export interface Hatch {
  id: Id;
  type: "hatch";
  on: Id;
  /** Which side of the curve, seen along its direction: 1 left, -1 right. */
  side: 1 | -1;
  /** Distance between strokes and how far they reach, in model units: the hatching belongs to the drawing. */
  spacing: number;
  depth: number;
  /** Which way the strokes lean along the curve: 1 back towards its start, -1 forwards. */
  lean?: 1 | -1;
}
/** A point marked with a coloured dot and a name, such as a joint called A. It is part of the figure. */
export interface Datum {
  id: Id;
  type: "datum";
  /** The point it marks. */
  at: Id;
  /** CSS hex colour of the dot. */
  color: string;
  /** Name as TeX math; empty for none. */
  label: string;
  /** Centre of the name relative to the point, in annotation mm. */
  dx: number;
  dy: number;
  /** Drawn as the mark of a centre of mass: a circle in quarters, two of them filled. Unset: a dot. */
  mass?: boolean;
  /**
   * A connection point of a part drawn for a wiring guide: wires are attached
   * here. Its name is the label. It is left out of the figure: the guide
   * shows it as a tag.
   */
  pin?: true;
  /** The connector the pin is on, by name; pins of one connector are wired as a bundle. Unset: a connector of its own. */
  port?: string;
  /** Which way its wires leave the part: left, right, up or down. Unset: towards the nearest edge of the part. */
  dir?: "l" | "r" | "u" | "d";
  /** Its wires are soldered onto it, rather than plugged in beside it: they run right onto the pin. */
  pad?: true;
}
/** Text placed freely on the figure. */
export interface Note {
  id: Id;
  type: "note";
  /** Where the text starts: the middle of its left edge, in model units. */
  x: number;
  y: number;
  /** As typed: plain text, with $...$ for math and \\ between lines. */
  text: string;
  /** How far it is turned about where it starts, counter-clockwise, in radians. Unset: level. */
  angle?: number;
}
/**
 * A force on a point, drawn as an arrow. How long the arrow is follows the
 * magnitude, at the scale the sketch keeps for forces.
 */
export interface Load {
  id: Id;
  type: "load";
  /** The point it acts on. */
  at: Id;
  /** Which way it acts, in radians. */
  angle: number;
  /** Its magnitude: what its length is worked out from. Not negative. */
  value: number;
  /** A formula of the drawing's parameters that gives `value`, as typed. */
  valueExpr?: string;
  /** What its name shows when the magnitude is a parameter's: the name (unset), the value, or both. */
  show?: ShowValue;
  /** Name as TeX math; empty for none. */
  label: string;
  /** CSS hex colour of the arrow and its name. */
  color: string;
  /** Drawn leaving the point, as a pull. Unset: arriving at it, as a push. */
  pull?: boolean;
  /** How far the name has been moved from where it is put by default, in annotation mm. */
  dx?: number;
  dy?: number;
}
/**
 * A load spread along a line: a row of arrows under a straight envelope,
 * growing from magnitude q1 at one end of its span to q2 at the other.
 */
export interface LineLoad {
  id: Id;
  type: "lineload";
  on: Id;
  /** Where along the line it starts and ends, as fractions of the line from its first point. */
  t0: number;
  t1: number;
  q1: number;
  q2: number;
  /** Formulas of the drawing's parameters that give q1 and q2, as typed. */
  q1Expr?: string;
  q2Expr?: string;
  show?: ShowValue;
  /** Which side of the line it is drawn on, seen along the line: 1 left, -1 right. */
  side: 1 | -1;
  /** Which way the arrows point, in radians, for a load that is not square to the line (weight on a slope, say). Unset: square to the line. */
  angle?: number;
  /** The arrows leave the line. Unset: they arrive at it. */
  pull?: boolean;
  /** How many arrows it is drawn with. */
  count: number;
  /** Drawn without the shading between the line and the envelope. */
  plain?: boolean;
  label: string;
  color: string;
  dx?: number;
  dy?: number;
}
/** A moment about a point: an arc with a head, whose radius follows the magnitude. */
export interface Moment {
  id: Id;
  type: "moment";
  at: Id;
  value: number;
  /** A formula of the drawing's parameters that gives `value`, as typed. */
  valueExpr?: string;
  show?: ShowValue;
  /** Turning clockwise. Unset: counter-clockwise. */
  cw?: boolean;
  /** Where the arc starts, in radians. It runs three quarters of the way round from there. */
  angle: number;
  label: string;
  color: string;
  dx?: number;
  dy?: number;
}
/**
 * A plot laid along a member, as an internal force diagram is drawn: the
 * plot's horizontal axis runs along a line, an arc or the middle of a beam,
 * and the values of its functions are set off square to it. It stays tied to
 * the plot: change a function there and the diagram follows.
 */
export interface Diagram {
  id: Id;
  type: "diagram";
  /** The plot whose functions it draws. */
  plot: Id;
  /** The line or arc it was put on. */
  on: Id;
  /**
   * Set when that curve is a side of a beam and the diagram is drawn along
   * the middle of the beam instead: the centres of the beam's two ends, and
   * of its bend when it is curved (it then runs counter-clockwise from a to b).
   */
  axis?: { a: Id; b: Id; o?: Id };
  /** Where along the member it starts and ends, as fractions of it from its start. */
  t0: number;
  t1: number;
  /** The plot's axis runs from the far end of the member back towards its start. */
  back?: boolean;
  /** Which side positive values are drawn on, seen along the member: 1 left, -1 right. */
  side: 1 | -1;
  /** How far a value of one is set off from the member, in model units. */
  scale: number;
  /** Drawn without the shading between the member and the curves. */
  plain?: boolean;
  /** How many strokes are drawn from the member to the curves, square to it. Unset: none. */
  strokes?: number;
  /** The values at the ends, the jumps and the peaks are written beside the curves. */
  values?: boolean;
  /** Each curve is closed down to the member at its two ends. Unset: it ends at the value it has there. */
  closed?: boolean;
}
/**
 * The curves of a plot that are given by a parameter, drawn in the sketch with
 * a point as the origin of the plot's coordinates: a path, an orbit, a circle
 * about a joint. It stays tied to the plot and to the point.
 */
export interface Trace {
  id: Id;
  type: "trace";
  /** The plot whose curves it draws. */
  plot: Id;
  /** The point that is the origin of the plot's coordinates. */
  at: Id;
  /** How long one unit of the plot is in the drawing, in model units. */
  scale: number;
  /** Which way the plot's x axis points, counter-clockwise in radians. Unset: along the drawing's own. */
  angle?: number;
  /** Drawn without the shading of the curves that are shaded in the plot. */
  plain?: boolean;
}
/**
 * A scale bar, an etalon: a length of the drawing marked off with a name,
 * such as 1 m, or 10 kN for the forces drawn at a scale.
 */
export interface Etalon {
  id: Id;
  type: "etalon";
  /** Where the bar starts, in model units. */
  x: number;
  y: number;
  /** Which way it runs, in radians. */
  angle: number;
  /** How long it is, in model units. */
  length: number;
  /** What it is worth, as TeX math, such as 1\,\mathrm{m}. Empty: its length in the drawing's units. */
  label: string;
  /** How many equal parts it is marked off into. Unset: 1, ticks at its ends only. */
  parts?: number;
}
/** The mark of a right angle: a small square in the corner two lines make. */
export interface RightAngle {
  id: Id;
  type: "rightangle";
  l1: Id;
  l2: Id;
  /** Which way along each line the square lies from the corner: 1 towards its end p2, -1 towards p1. */
  s1: 1 | -1;
  s2: 1 | -1;
  /** A dot inside the square. */
  dot?: boolean;
}
export type AnyLoad = Load | LineLoad | Moment;
/** Which scale a load is drawn at: forces, loads along a line and moments are different quantities. */
export type LoadKind = "force" | "line" | "moment";
export const loadKind = (s: AnyLoad): LoadKind => (s.type === "load" ? "force" : s.type === "lineload" ? "line" : "moment");
export const isLoad = (s: Sym): s is AnyLoad => s.type === "load" || s.type === "lineload" || s.type === "moment";

/**
 * A picture to trace over: shown under the drawing in the editor, never in
 * the figure. Its corner and size are in model units, so it zooms with the
 * drawing.
 */
export interface Picture {
  id: Id;
  type: "picture";
  /** The image itself, as a data URL. */
  src: string;
  /** The name of the file it came from. */
  name: string;
  /** Its bottom left corner. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** How strongly it shows, from 0 to 1. Unset: PICTURE_OPACITY. */
  opacity?: number;
}
export const PICTURE_OPACITY = 0.5;
export type Sym = Support | Frame | CenterMark | Balloon | Fill | Hatch | Datum | Note | AnyLoad | Diagram | Trace | Etalon | RightAngle | Picture;

/** Everything a symbol needs to exist; it is removed when any of these is. */
export function symbolRefs(s: Sym): Id[] {
  switch (s.type) {
    case "support":
    case "datum":
    case "load":
    case "moment":
    case "trace":
      return [s.at];
    case "lineload": return [s.on];
    case "diagram": return s.axis ? [s.on, s.axis.a, s.axis.b, ...(s.axis.o ? [s.axis.o] : [])] : [s.on];
    case "frame": return s.at ? [s.at] : [];
    case "note":
    case "etalon":
    case "picture":
      return [];
    case "rightangle": return [s.l1, s.l2];
    case "centermark":
    case "hatch":
      return [s.on];
    case "balloon": return s.at ? [s.at] : s.on ? [s.on] : [];
    case "fill": return s.circle ? [s.circle] : [...s.points, ...s.curves];
  }
}

/**
 * Sizes come in two kinds. Geometry, where a dimension or balloon sits, how
 * long a pair of axes is and how hatching is spaced are in model units. The size of what annotates it (text, arrowheads,
 * supports, the gaps of a dimension) is in "annotation mm": the size it has
 * on paper when dimScale is 1. While editing, annotations keep one size on
 * screen however far the view is zoomed; in print they are scaled by dimScale.
 */
export interface Sketch {
  version: 4;
  nextId: number;
  entities: Entity[];
  constraints: Constraint[];
  symbols: Sym[];
  /** Width of the exported figure, in mm: everything in it, with a margin all round. */
  figureWidthMm: number;
  /** How large annotations are in the exported figure: 1 gives 10 pt text, 2 twice that. */
  dimScale: number;
  /** Whether the editor draws axes at the origin. They are never exported. */
  showOrigin: boolean;
  /**
   * How large loads are drawn: model units of arrow length (or of radius, for
   * a moment) per unit of magnitude. Each kind gets its scale when the first
   * load of that kind is placed.
   */
  loadScale?: Partial<Record<LoadKind, number>>;
  /** How large supports are drawn, against their standard size. It scales the supports and nothing else. Unset: 1. */
  supportScale?: number;
  /** The plots kept with the sketch. */
  plots?: Plot[];
  /**
   * Named values the drawing's dimensions, loads and plots can be given as
   * formulas of, by key (a, alpha, A_x). They come from mechcalc's
   * params.json, or are typed in the Parameters panel.
   */
  params?: Record<string, ParamDef>;
  /** Values shown in labels are written \val{...} in the TikZ export, for documents that use mechcalc. */
  valMacros?: boolean;
  /**
   * What one unit of the drawing is worth in the units lengths are dimensioned
   * in. The first length dimension sets it, so it moves nothing: it only says
   * what the line it is on measures. Every later one is measured against it.
   * Unset while there is no length dimension.
   */
  lengthScale?: number;
  /**
   * The sketches the drawing is made of, in order: a sketch can take
   * geometry from those before it. Every entity, constraint and symbol says
   * which one it is in with a `sketch` of that id; without one, it is in the
   * first. Unset: the drawing is one sketch.
   */
  sketches?: SketchInfo[];
  /** The sketch being worked on. */
  active?: Id;
  /** Colour of this sketch's lines, circles and arcs that have none of their own. Unset: black. */
  lineColor?: string;
  /** Thickness of this sketch's lines, circles and arcs that have none of their own, in points. Unset: the standard. */
  lineWeight?: number;
  /**
   * The wiring guide kept with the drawing: the parts drawn for it, where
   * they are placed and how they are wired. Unset: there is none.
   */
  circuit?: Circuit;
}

/** One sketch of a drawing, as listed in the strip at the bottom. */
/** A parameter of the drawing. */
export interface ParamDef {
  /** Its name as LaTeX: \alpha, A_x. */
  tex: string;
  /** Its value. An angle is in radians. */
  value: number;
  /** Its unit as siunitx writes it: \metre, \kilo\newton. */
  unit?: string;
  /** An angle, shown in degrees. */
  angle?: true;
  /** Worked out by mechcalc, not given: it can't be changed here. */
  result?: true;
}

export interface SketchInfo {
  id: Id;
  name: string;
  /** Left off the screen while another sketch is worked on. */
  hidden?: true;
  /** Left out of the exported figure. */
  out?: true;
  /** Colour of its lines, circles and arcs that have none of their own. */
  color?: string;
  /** Thickness of its lines, circles and arcs that have none of their own, in points. */
  weight?: number;
}

// ---- plots ------------------------------------------------------------------

/**
 * One stretch of a plotted function: its formula, and where along the
 * horizontal axis it holds. No end given: as far as the plot goes. For a
 * curve given by a parameter, `expr` is y(t), `x` is x(t), and it holds from
 * t = `from` to t = `to`.
 */
export interface PlotPiece {
  expr: string; from?: number; to?: number; x?: string;
  /** Where it starts and ends, as typed, when that is a formula of the drawing's parameters (a, a + b). */
  fromTex?: string;
  toTex?: string;
}
export type PlotDash = "dashed" | "dotted";
/** A function drawn in a plot, in one piece or several, as an internal force diagram is. */
export interface PlotCurve {
  id: Id;
  pieces: PlotPiece[];
  /** A curve given by a parameter, x(t) and y(t), instead of a function of x: a circle, a path, a phase portrait. */
  param?: boolean;
  color: string;
  /** Line thickness in points. Unset: that of a member. */
  weight?: number;
  /** Unset: a solid line. */
  dash?: PlotDash;
  /** False leaves a jump between two pieces open; otherwise it is drawn as an upright line. */
  join?: boolean;
  /** The area between the curve and the horizontal axis is shaded; for a curve given by a parameter, the area it goes round. */
  fill?: boolean;
  /** Its name, written as TeX math, and where the middle of the name sits in the plot's own coordinates. Unset: beside the curve. */
  label?: string;
  lx?: number;
  ly?: number;
}
export interface PlotAxis {
  min: number;
  max: number;
  /** The ends as typed, when they are formulas of the drawing's parameters. */
  minTex?: string;
  maxTex?: string;
  /** Written as TeX math. */
  label: string;
  /** Distance between ticks. Unset: chosen to suit the size of the plot. */
  step?: number;
}
/** Text placed on a plot. It starts at x, y in the plot's own coordinates: the middle of its left edge. */
export interface PlotNote {
  id: Id;
  x: number;
  y: number;
  /** As typed: plain text, with $...$ for math and \\ between lines, as a note in the sketch. */
  text: string;
}
/** A balloon on a plot: its text in a frame, with a leader to the spot x, y it points at, in the plot's own coordinates. */
export interface PlotBalloon {
  id: Id;
  x: number;
  y: number;
  /** Where the middle of the balloon is, in mm on paper from the spot it points at. */
  dx: number;
  dy: number;
  /** Written as TeX math. */
  text: string;
  end: LeaderEnd;
  /** Unset: a circle. */
  frame?: BalloonFrame;
}
/** A plot of functions: a figure of its own beside the sketch, with its size on paper in mm. */
export interface Plot {
  id: Id;
  name: string;
  curves: PlotCurve[];
  x: PlotAxis;
  y: PlotAxis;
  width: number;
  height: number;
  /** Unset: arrowed axes through the origin. */
  frame?: "box";
  grid?: "lines" | "dots";
  /** Unset: tick marks with their numbers. */
  ticks?: "marks" | "none";
  /**
   * The axes swapped: the variable x runs up the side and the values of the
   * functions across. `x` is still the variable and `y` the values; `width`
   * and `height` are still across and up on paper.
   */
  flip?: true;
  notes?: PlotNote[];
  balloons?: PlotBalloon[];
}

/**
 * The origin: a point at (0, 0) that every sketch has. It cannot move or be
 * deleted, so geometry can be constrained and dimensioned against it.
 */
export const ORIGIN: Id = "origin";

function originPoint(): Point {
  return { id: ORIGIN, type: "point", x: 0, y: 0, standalone: true };
}

export function emptySketch(): Sketch {
  return {
    version: 4, nextId: 1, entities: [originPoint()], constraints: [], symbols: [],
    figureWidthMm: 80, dimScale: 1, showOrigin: true,
  };
}

export function isDimension(c: Constraint): c is Dimension {
  return c.type === "distance" || c.type === "angle" || c.type === "radius";
}
/** A dimension that drives a length: a distance or a radius, and not a measure. These are the ones that set the scale. */
export function isLengthDimension(c: Constraint): c is DistanceDim | RadiusDim {
  return (c.type === "distance" || c.type === "radius") && !c.measure;
}
/** What one unit of the drawing is worth in the units lengths are dimensioned in: 1 until the first length dimension sets it. */
export function unitScale(sk: Pick<Sketch, "lengthScale">): number {
  return sk.lengthScale !== undefined && sk.lengthScale > 0 && Number.isFinite(sk.lengthScale) ? sk.lengthScale : 1;
}
export function isLink(c: Constraint): c is Link {
  return c.type === "mirror" || c.type === "shift" || c.type === "turn";
}

const PREFIX: Record<string, string> = { point: "p", line: "l", circle: "c", arc: "a", symbol: "s", plot: "g", curve: "f", mark: "n", sketch: "d" };

export function newId(sk: Sketch, kind: string): Id {
  return `${PREFIX[kind] ?? "k"}${sk.nextId++}`;
}

// ---- lookup -------------------------------------------------------------

export function entity(sk: Sketch, id: Id): Entity | undefined {
  return sk.entities.find((e) => e.id === id);
}
export function point(sk: Sketch, id: Id): Point {
  const e = entity(sk, id);
  if (!e || e.type !== "point") throw new Error(`no point ${id}`);
  return e;
}
export function constraint(sk: Sketch, id: Id): Constraint | undefined {
  return sk.constraints.find((c) => c.id === id);
}
export function symbol(sk: Sketch, id: Id): Sym | undefined {
  return sk.symbols.find((s) => s.id === id);
}
export function points(sk: Sketch): Point[] {
  return sk.entities.filter((e): e is Point => e.type === "point");
}
export function curves(sk: Sketch): Curve[] {
  return sk.entities.filter((e): e is Curve => e.type !== "point");
}

/** True for a line or arc that carries a name of its own: an arrow, a spring, a damper. */
export function isNamed(e: Entity | undefined): e is Line | Arc {
  return !!e && (e.type === "line" || e.type === "arc") && !!(e.arrow || e.element);
}

/** True for curves that form the shapes of the figure: not helpers, centre lines, arrows, springs or dampers. */
export function isEdge(e: Curve): boolean {
  return !e.construction && !e.centre && !isNamed(e) && !((e.type === "bezier" || e.type === "spline") && e.arrow);
}

/** Removes a point that no curve is built on any more, unless it was placed on purpose. */
export function dropIfUnused(sk: Sketch, pointId: Id): void {
  const p = entity(sk, pointId);
  if (!p || p.type !== "point" || p.standalone || pointId === ORIGIN) return;
  if (!pointInUse(sk, pointId)) remove(sk, [pointId]);
}

/** Ids of the points a curve is built on. */
export function curvePoints(e: Curve): Id[] {
  if (e.type === "line") return [e.p1, e.p2];
  if (e.type === "circle") return [e.c];
  if (e.type === "bezier") return [e.p1, e.c1, e.c2, e.p2];
  if (e.type === "spline") return [...e.pts];
  return [e.c, e.p1, e.p2];
}

/** The control points of the Bézier curves, each with its curve: they are shown and picked only while it is selected. */
export function controlPoints(sk: Sketch): Map<Id, Bezier> {
  const out = new Map<Id, Bezier>();
  for (const e of sk.entities) if (e.type === "bezier") { out.set(e.c1, e); out.set(e.c2, e); }
  return out;
}

export function addBezier(sk: Sketch, p1: Id, c1: Id, c2: Id, p2: Id): Bezier {
  const b: Bezier = { id: newId(sk, "line"), type: "bezier", p1, c1, c2, p2 };
  sk.entities.push(b);
  return b;
}

/** The ends of a curve, where it can meet others: a circle has none. */
export function curveEnds(e: Curve): Id[] {
  if (e.type === "spline") return e.closed ? [] : [e.pts[0], e.pts[e.pts.length - 1]];
  return e.type === "circle" ? [] : [e.p1, e.p2];
}

export function addSpline(sk: Sketch, pts: Id[], closed = false): Spline {
  const s: Spline = { id: newId(sk, "line"), type: "spline", pts, ...(closed ? { closed: true as const } : {}) };
  sk.entities.push(s);
  return s;
}

/** Every entity id a constraint refers to. */
export function constraintRefs(c: Constraint): Id[] {
  switch (c.type) {
    case "coincident":
    case "horizontal":
    case "vertical":
    case "equal":
      return [c.a, c.b];
    case "pointOn": return [c.p, c.on];
    case "midpoint": return [c.p, c.l];
    case "parallel":
    case "perpendicular":
      return [c.l1, c.l2];
    case "tangent": return [c.l, c.c];
    // The dimensions it holds equal: constraints, not entities.
    case "sameValue": return [c.a, c.b];
    case "fixed": return [c.p];
    case "distance": return [c.a, c.b];
    case "angle": return [c.l1, c.l2];
    case "radius": return [c.target];
    case "mirror":
    case "shift":
    case "turn": {
      const ids = new Set<Id>();
      if (c.type === "mirror") ids.add(c.l);
      if (c.type === "turn") ids.add(c.c);
      for (const [a, b] of c.pairs) ids.add(a).add(b);
      for (const h of c.half) ids.add(h.from).add(h.to);
      for (const [a, b] of c.circles) ids.add(a).add(b);
      return [...ids];
    }
  }
}

/**
 * A link after some of what it refers to has gone: the pairs that are still
 * whole, or null when nothing is left for it to hold.
 */
function pruneLink(c: Link, alive: Set<Id>): Link | null {
  if (c.type === "mirror" && !alive.has(c.l)) return null;
  if (c.type === "turn" && !alive.has(c.c)) return null;
  const pairs = c.pairs.filter(([a, b]) => alive.has(a) && alive.has(b));
  const half: HalfPair[] = [];
  for (const h of c.half) {
    if (!alive.has(h.from) || !alive.has(h.to)) continue;
    // Without its arc the image is an ordinary point again, and needs both equations.
    if (alive.has(h.arc)) half.push(h);
    else pairs.push(h.steps === undefined ? [h.from, h.to] : [h.from, h.to, h.steps]);
  }
  const circles = c.circles.filter(([a, b]) => alive.has(a) && alive.has(b));
  if (!pairs.length && !half.length && !circles.length) return null;
  return { ...c, pairs, half, circles };
}

export function isFixed(sk: Sketch, pointId: Id): boolean {
  if (pointId === ORIGIN || sk.constraints.some((c) => c.type === "fixed" && c.p === pointId)) return true;
  // Projected from another sketch, it is where its source is; imported, it is where it was put.
  const e = sk.entities.find((x) => x.id === pointId);
  return e?.type === "point" && ((!!e.ref && !heldBySource(sk, e)) || !!e.locked);
}

/**
 * True when projected geometry has its source in the same sketch, as it does
 * when all the sketches of a drawing are worked on together: it is then held
 * to its source, not fixed where it was.
 */
export function heldBySource(sk: Sketch, e: Entity): boolean {
  if (!e.ref) return false;
  const src = sk.entities.find((x) => x.id === e.ref);
  return !!src && src.type === e.type;
}

/**
 * The projected geometry of a sketch that is held to its source in the same
 * sketch, at once. It lies on its source, so it is neither drawn nor picked.
 */
export function heldRefs(sk: Sketch): Set<Id> {
  const out = new Set<Id>();
  if (!sk.entities.some((e) => e.ref)) return out;
  const kinds = new Map(sk.entities.map((e) => [e.id, e.type]));
  for (const e of sk.entities) if (e.ref && kinds.get(e.ref) === e.type) out.add(e.id);
  return out;
}

/** Every point that cannot move, at once: for loops over many points, where asking isFixed of each would be slow. */
export function fixedPoints(sk: Sketch): Set<Id> {
  const out = new Set<Id>([ORIGIN]);
  for (const c of sk.constraints) if (c.type === "fixed") out.add(c.p);
  const held = heldRefs(sk);
  for (const e of sk.entities) if (e.type === "point" && ((e.ref && !held.has(e.id)) || e.locked)) out.add(e.id);
  return out;
}

/** True when a line, circle or arc is built on the point. */
export function pointInUse(sk: Sketch, pointId: Id): boolean {
  return curves(sk).some((e) => curvePoints(e).includes(pointId));
}

export function arcRadius(sk: Sketch, a: Arc): number {
  const c = point(sk, a.c), s = point(sk, a.p1);
  return Math.hypot(s.x - c.x, s.y - c.y);
}

/** Start and end angle of an arc, with the end above the start. */
export function arcAngles(sk: Sketch, a: Arc): { a0: number; a1: number } {
  const c = point(sk, a.c), s = point(sk, a.p1), e = point(sk, a.p2);
  const a0 = Math.atan2(s.y - c.y, s.x - c.x);
  let a1 = Math.atan2(e.y - c.y, e.x - c.x);
  if (a1 <= a0) a1 += TWO_PI;
  return { a0, a1 };
}

/** Bounding box of the geometry in model units. Dimensions are not included. */
export function geometryBox(sk: Pick<Sketch, "entities">): Box {
  const all = sk as Sketch;
  const b = emptyBox();
  // The origin counts only when something is drawn from it.
  const originUsed = curves(all).some((c) => curvePoints(c).includes(ORIGIN));
  for (const e of sk.entities) {
    if (e.type === "point") {
      if (e.id !== ORIGIN || originUsed) grow(b, [e.x, e.y]);
    } else if (e.type === "circle") {
      const c = point(all, e.c);
      grow(b, [c.x, c.y], e.r);
    } else if (e.type === "arc") {
      const c = point(all, e.c);
      const r = arcRadius(all, e);
      const { a0, a1 } = arcAngles(all, e);
      for (let q = 0; q < 4; q++) {
        const ang = (q * Math.PI) / 2;
        if (inSweep(ang, a0, a1)) grow(b, polar([c.x, c.y], r, ang));
      }
    }
  }
  return b;
}

/**
 * How far the geometry reaches for the purpose of fitting it to a width: its
 * width, or for tall, narrow sketches part of its height, so a single
 * vertical member does not blow the scale up. 0 when there is nothing to fit.
 */
export function geometryExtent(sk: Pick<Sketch, "entities">): number {
  const b = geometryBox(sk);
  return boxIsEmpty(b) ? 0 : Math.max(b.x1 - b.x0, (b.y1 - b.y0) * 0.3);
}

// ---- editing ------------------------------------------------------------

export function addPoint(sk: Sketch, x: number, y: number, standalone = false): Point {
  const p: Point = { id: newId(sk, "point"), type: "point", x, y };
  if (standalone) p.standalone = true;
  sk.entities.push(p);
  return p;
}
export function addLine(sk: Sketch, p1: Id, p2: Id): Line {
  const l: Line = { id: newId(sk, "line"), type: "line", p1, p2 };
  sk.entities.push(l);
  return l;
}
export function addCircle(sk: Sketch, c: Id, r: number): Circle {
  const e: Circle = { id: newId(sk, "circle"), type: "circle", c, r };
  sk.entities.push(e);
  return e;
}
export function addArc(sk: Sketch, c: Id, p1: Id, p2: Id): Arc {
  const e: Arc = { id: newId(sk, "arc"), type: "arc", c, p1, p2 };
  sk.entities.push(e);
  return e;
}

export function addSupport(sk: Sketch, kind: SupportKind, at: Id, angle = 0): Support {
  const s: Support = { id: newId(sk, "symbol"), type: "support", kind, at, angle };
  sk.symbols.push(s);
  return s;
}
export function addFrame(sk: Sketch, x: number, y: number, at?: Id, size = 1): Frame {
  const f: Frame = { id: newId(sk, "symbol"), type: "frame", x, y, angle: 0, xLabel: "x", yLabel: "y", xSize: size, ySize: size };
  if (at) f.at = at;
  sk.symbols.push(f);
  return f;
}
type SymDraft<T> = T extends unknown ? Omit<T, "id"> : never;
/** Adds any symbol; the typed helpers above cover the common ones. */
export function addSymbol<T extends SymDraft<Sym>>(sk: Sketch, draft: T): Extract<Sym, { type: T["type"] }> {
  const full = { ...draft, id: newId(sk, "symbol") } as unknown as Extract<Sym, { type: T["type"] }>;
  sk.symbols.push(full);
  return full;
}

type Draft<T> = T extends unknown ? Omit<T, "id"> : never;
/** A constraint before it has been given an id. */
export type ConstraintDraft = Draft<Constraint>;

export function addConstraint<T extends ConstraintDraft>(sk: Sketch, c: T): Extract<Constraint, { type: T["type"] }> {
  const full = { ...c, id: newId(sk, "constraint") } as unknown as Extract<Constraint, { type: T["type"] }>;
  sk.constraints.push(full);
  return full;
}

/**
 * Removes entities, constraints and symbols by id. Curves built on a removed
 * point go with it, points left with nothing attached are cleaned up, and
 * constraints and symbols that lost something they refer to are dropped. The
 * origin always stays.
 */
export function remove(sk: Sketch, ids: Iterable<Id>): void {
  const gone = new Set(ids);
  gone.delete(ORIGIN);
  sk.constraints = sk.constraints.filter((c) => !gone.has(c.id));
  sk.symbols = sk.symbols.filter((s) => !gone.has(s.id));

  // Points that curves were using before this delete; candidates for cleanup.
  const candidates = new Set<Id>();
  for (const e of curves(sk)) {
    const pts = curvePoints(e);
    // A spline that loses some of its points runs through the rest, while it has two.
    if (e.type === "spline" && !gone.has(e.id) && pts.some((p) => gone.has(p))) {
      const kept = e.pts.filter((p) => !gone.has(p));
      if (kept.length >= 2) {
        pts.forEach((p) => candidates.add(p));
        e.pts = kept;
        if (kept.length < 3) delete e.closed;
        continue;
      }
    }
    if (gone.has(e.id) || pts.some((p) => gone.has(p))) {
      gone.add(e.id);
      pts.forEach((p) => candidates.add(p));
    }
  }
  sk.entities = sk.entities.filter((e) => !gone.has(e.id));

  const used = new Set<Id>();
  for (const e of curves(sk)) curvePoints(e).forEach((p) => used.add(p));
  const orphans = new Set<Id>();
  for (const id of candidates) {
    const p = entity(sk, id);
    if (p && p.type === "point" && !p.standalone && !used.has(id)) orphans.add(id);
  }
  sk.entities = sk.entities.filter((e) => !orphans.has(e.id));

  const alive = new Set(sk.entities.map((e) => e.id));
  // A link lives on with the pairs it has left; any other constraint needs everything it names.
  sk.constraints = sk.constraints.flatMap((c): Constraint[] => {
    if (c.type === "sameValue") return [c];
    if (isLink(c)) {
      const kept = pruneLink(c, alive);
      return kept ? [kept] : [];
    }
    return constraintRefs(c).every((r) => alive.has(r)) ? [c] : [];
  });
  // Two dimensions held equal: both must be left.
  const dims = new Set(sk.constraints.filter(isDimension).map((c) => c.id));
  sk.constraints = sk.constraints.filter((c) => c.type !== "sameValue" || (dims.has(c.a) && dims.has(c.b)));
  sk.symbols = sk.symbols.filter((s) => symbolRefs(s).every((r) => alive.has(r)));
  for (const s of sk.symbols) if (s.type === "fill") s.holes = s.holes.filter((h) => alive.has(h));
}

/**
 * The dimensions held equal, in groups: every dimension that is equal to
 * another is in one, with the others it is equal to, through any chain of
 * them. In the order the dimensions are in the sketch.
 */
export function sameValueGroups(sk: Sketch): Dimension[][] {
  const links = sk.constraints.filter((c): c is SameValue => c.type === "sameValue");
  if (!links.length) return [];
  const up = new Map<Id, Id>();
  const root = (id: Id): Id => {
    let r = id;
    while (up.has(r) && up.get(r) !== r) r = up.get(r)!;
    return r;
  };
  const dims = new Map(sk.constraints.filter(isDimension).map((d) => [d.id, d]));
  for (const l of links) {
    if (!dims.has(l.a) || !dims.has(l.b)) continue;
    const a = root(l.a), b = root(l.b);
    if (a !== b) up.set(b, a);
  }
  const groups = new Map<Id, Dimension[]>();
  for (const d of dims.values()) {
    if (!up.has(d.id) && ![...up.values()].includes(d.id)) continue;
    const r = root(d.id);
    groups.set(r, [...(groups.get(r) ?? []), d]);
  }
  return [...groups.values()].filter((g) => g.length > 1);
}

/** The dimensions a dimension is held equal to, itself among them; just itself when there are none. */
export function sameValueGroup(sk: Sketch, d: Dimension): Dimension[] {
  return sameValueGroups(sk).find((g) => g.includes(d)) ?? [d];
}

/** True when two dimensions measure the same kind of thing, so they can be held equal: two lengths, or two angles. */
export function sameKind(a: Dimension, b: Dimension): boolean {
  return (a.type === "angle") === (b.type === "angle");
}

/**
 * What a dimension measures in the sketch as it is now, in the drawing's own
 * units: a distance, an angle in radians counter-clockwise from its first
 * line to its second, or a radius.
 */
export function measuredValue(sk: Sketch, d: Dimension): number {
  if (d.type === "distance") {
    const a = point(sk, d.a);
    if (d.toLine) {
      const l = entity(sk, d.b);
      if (l?.type !== "line") return 0;
      const p = point(sk, l.p1), q = point(sk, l.p2);
      const tx = q.x - p.x, ty = q.y - p.y, tt = tx * tx + ty * ty;
      if (tt < 1e-18) return Math.hypot(a.x - p.x, a.y - p.y);
      return Math.abs((a.x - p.x) * ty - (a.y - p.y) * tx) / Math.sqrt(tt);
    }
    const b = point(sk, d.b);
    if (d.mode === "horizontal") return Math.abs(b.x - a.x);
    if (d.mode === "vertical") return Math.abs(b.y - a.y);
    return Math.hypot(b.x - a.x, b.y - a.y);
  }
  if (d.type === "radius") {
    const e = entity(sk, d.target);
    return e?.type === "circle" ? e.r : e?.type === "arc" ? arcRadius(sk, e) : 0;
  }
  const l1 = entity(sk, d.l1), l2 = entity(sk, d.l2);
  if (l1?.type !== "line" || l2?.type !== "line") return 0;
  const dir = (l: Line, rev: boolean): [number, number] => {
    const a = point(sk, rev ? l.p2 : l.p1), b = point(sk, rev ? l.p1 : l.p2);
    return [b.x - a.x, b.y - a.y];
  };
  const d1 = dir(l1, d.rev1), d2 = dir(l2, d.rev2);
  const v = Math.atan2(d1[0] * d2[1] - d1[1] * d2[0], d1[0] * d2[0] + d1[1] * d2[1]);
  return v < 0 ? v + TWO_PI : v;
}

// ---- files --------------------------------------------------------------

export function serialize(sk: Sketch): string {
  return JSON.stringify(sk, null, 1);
}

/** Brings a symbol saved by an earlier build up to the current shape. */
function upgradeSymbol(s: Sym): Sym {
  if (s.type === "frame" && s.xSize === undefined) {
    const { size, ...rest } = s as Frame & { size?: number };
    return { ...rest, xSize: size ?? 10, ySize: size ?? 10 };
  }
  // A balloon used to have its circle or not; now that is one of several frames.
  if (s.type === "balloon" && "circle" in s) {
    const { circle, ...rest } = s as Balloon & { circle?: boolean };
    return circle === false ? { ...rest, frame: "none" } : rest;
  }
  return s;
}

/** A sketch as saved by the first file format, where placements were in paper mm. */
interface SketchV1 {
  version: 1;
  nextId?: number;
  entities: Entity[];
  constraints: Constraint[];
  symbols?: Sym[];
  figureWidthMm?: number;
  scaleMode?: "width" | "fixed";
  mmPerUnit?: number;
  showOrigin?: boolean;
}

/**
 * Sizes that used to be kept in annotation mm and now belong to the drawing
 * become model units, at `mm` per unit: axis lengths (up to version 2) and
 * the spacing and reach of hatching (up to version 3).
 */
function sizesToModel(symbols: Sym[], mm: number, what: { axes: boolean }): Sym[] {
  return symbols.map((s): Sym => {
    if (s.type === "frame" && what.axes) return { ...s, xSize: s.xSize / mm, ySize: s.ySize / mm };
    if (s.type === "hatch") return { ...s, spacing: s.spacing / mm, depth: s.depth / mm };
    return s;
  });
}

/**
 * Brings a version 1 sketch up to date. It kept where dimensions and
 * balloons sit, and how long axes are, in paper millimetres, at a paper
 * scale that was either set or followed from a figure width. Those become
 * model units, at the scale the sketch had, so the figure prints as it did.
 */
function upgradeV1(raw: SketchV1, entities: Entity[]): Pick<Sketch, "constraints" | "symbols" | "figureWidthMm"> {
  const extent = geometryExtent({ entities });
  let width = raw.figureWidthMm && raw.figureWidthMm > 0 ? raw.figureWidthMm : 80;
  let mm = extent > 1e-9 ? width / extent : 10;
  if (raw.scaleMode === "fixed" && raw.mmPerUnit && raw.mmPerUnit > 0) {
    mm = raw.mmPerUnit;
    if (extent > 1e-9) width = Math.max(10, Math.min(1000, extent * mm));
  }
  const constraints = raw.constraints.map((c): Constraint => {
    if (c.type === "distance") return { ...c, offset: c.offset / mm };
    if (c.type === "angle") return { ...c, radius: c.radius / mm };
    if (c.type === "radius" && c.len !== undefined) return { ...c, len: c.len / mm };
    return c;
  });
  const symbols = (Array.isArray(raw.symbols) ? raw.symbols : []).map(upgradeSymbol).map((s): Sym =>
    s.type === "balloon" ? { ...s, dx: s.dx / mm, dy: s.dy / mm } : s);
  return { constraints, symbols: sizesToModel(symbols, mm, { axes: true }), figureWidthMm: width };
}

/** True for something that has the shape of a plot, so a damaged file cannot bring in one that will not draw. */
function isPlot(p: Plot): boolean {
  const axis = (a: PlotAxis) => !!a && Number.isFinite(a.min) && Number.isFinite(a.max) && a.max > a.min && typeof a.label === "string";
  const placed = (q: { id: unknown; x: unknown; y: unknown; text: unknown }) => !!q && typeof q.id === "string" && Number.isFinite(q.x) && Number.isFinite(q.y) && typeof q.text === "string";
  const list = <T>(v: T[] | undefined, ok: (q: T) => boolean) => v === undefined || (Array.isArray(v) && v.every(ok));
  return !!p && typeof p.id === "string" && Array.isArray(p.curves) && axis(p.x) && axis(p.y) && p.width > 0 && p.height > 0 &&
    list(p.notes, placed) && list(p.balloons, (b) => placed(b) && Number.isFinite(b.dx) && Number.isFinite(b.dy)) &&
    p.curves.every((c) => !!c && typeof c.id === "string" && Array.isArray(c.pieces) && c.pieces.every((x) => !!x && typeof x.expr === "string" && (x.x === undefined || typeof x.x === "string")));
}

/** The parameters of a file, those of them that have the right shape. */
function readParams(raw: unknown): { params: Record<string, ParamDef> } | null {
  if (!raw || typeof raw !== "object") return null;
  const out: Record<string, ParamDef> = {};
  for (const [k, v] of Object.entries(raw as Record<string, Partial<ParamDef>>)) {
    if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(k) || !v || typeof v.tex !== "string" || typeof v.value !== "number" || !Number.isFinite(v.value)) continue;
    out[k] = {
      tex: v.tex, value: v.value,
      ...(typeof v.unit === "string" && v.unit ? { unit: v.unit } : {}),
      ...(v.angle ? { angle: true as const } : {}),
      ...(v.result ? { result: true as const } : {}),
    };
  }
  return Object.keys(out).length ? { params: out } : null;
}

export function deserialize(text: string): Sketch {
  const raw = JSON.parse(text) as (Omit<Partial<Sketch>, "version"> & { version: 2 | 3 | 4 }) | SketchV1;
  if (![1, 2, 3, 4].includes(raw.version) || !Array.isArray(raw.entities) || !Array.isArray(raw.constraints)) {
    throw new Error("This file is not a sketch saved by this tool.");
  }
  // Files from before the origin existed get one.
  const entities = raw.entities.some((e) => e.id === ORIGIN) ? raw.entities : [originPoint(), ...raw.entities];
  if (raw.version === 1) {
    const v1 = upgradeV1(raw, entities);
    return { version: 4, nextId: raw.nextId ?? 1, entities, ...v1, dimScale: 1, showOrigin: raw.showOrigin ?? true, ...(v1.constraints.some(isLengthDimension) ? { lengthScale: 1 } : {}) };
  }
  const figureWidthMm = raw.figureWidthMm && raw.figureWidthMm > 0 ? raw.figureWidthMm : 80;
  const dimScale = raw.dimScale && raw.dimScale > 0 ? raw.dimScale : 1;
  let symbols = (Array.isArray(raw.symbols) ? raw.symbols : []).map(upgradeSymbol);
  if (raw.version < 4) {
    // At the scale the figure printed at, so axes and hatching print as they did.
    const extent = geometryExtent({ entities });
    symbols = sizesToModel(symbols, extent > 1e-9 ? figureWidthMm / dimScale / extent : 10, { axes: raw.version === 2 });
  }
  const plots = Array.isArray(raw.plots) ? raw.plots.filter(isPlot) : [];
  // Files from before the scale existed dimension in the drawing's own units.
  const scaled = typeof raw.lengthScale === "number" && raw.lengthScale > 0 && Number.isFinite(raw.lengthScale);
  const lengthScale = raw.constraints.some(isLengthDimension) ? (scaled ? raw.lengthScale! : 1) : undefined;
  // A diagram is a plot laid along a member: without its plot there is nothing to lay.
  symbols = symbols.filter((s) => (s.type !== "diagram" && s.type !== "trace") || plots.some((p) => p.id === s.plot));
  return {
    version: 4,
    nextId: raw.nextId ?? 1,
    entities,
    constraints: raw.constraints,
    symbols,
    figureWidthMm,
    dimScale,
    showOrigin: raw.showOrigin ?? true,
    ...(raw.loadScale && typeof raw.loadScale === "object" ? { loadScale: raw.loadScale } : {}),
    ...(typeof raw.supportScale === "number" && raw.supportScale > 0 ? { supportScale: raw.supportScale } : {}),
    ...(plots.length ? { plots } : {}),
    ...(lengthScale !== undefined ? { lengthScale } : {}),
    ...(readParams(raw.params) ?? {}),
    ...(raw.valMacros === true ? { valMacros: true } : {}),
    ...(Array.isArray(raw.sketches) && raw.sketches.length && raw.sketches.every((i) => !!i && typeof i.id === "string" && typeof i.name === "string")
      ? { sketches: raw.sketches, ...(typeof raw.active === "string" ? { active: raw.active } : {}) } : {}),
    ...(raw.circuit !== undefined ? (() => { const c = readCircuit(raw.circuit, (x) => deserialize(JSON.stringify(x))); return c ? { circuit: c } : {}; })() : {}),
  };
}

export function clone(sk: Sketch): Sketch {
  return structuredClone(sk);
}
