// Every sketch of a drawing worked on at once: one sketch, solved as one, and
// put back into single sketches after each change.

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { make_gcs_wrapper } from "@salusoft89/planegcs";
import { SketchSolver } from "../src/solver";
import { emptySketch, addPoint, addLine, addConstraint, addSymbol, point, remove, isFixed, heldRefs, constraintRefs, type Sketch, type Id, type Entity, type Line } from "../src/model";
import { splitDrawing, mergeDrawing, activePart, settleTogether, moveTogether } from "../src/parts";

let solver: SketchSolver;
beforeAll(async () => { solver = new SketchSolver(await make_gcs_wrapper()); });
afterAll(() => solver.dispose());

const tag = (x: object, s: string) => { (x as { sketch?: string }).sketch = s; };
const sketchOf = (x: object | undefined) => (x as { sketch?: string } | undefined)?.sketch;
const ORDER = ["d1", "d2"];

/** A fixed frame, 10 wide and 4 high, in d1; in d2 an arm of fixed length from the frame's corner c, projected. */
function two() {
  const sk = emptySketch();
  sk.sketches = [{ id: "d1", name: "Frame" }, { id: "d2", name: "Arm" }];
  const a = addPoint(sk, 0, 0), b = addPoint(sk, 10, 0), c = addPoint(sk, 10, 4);
  const ab = addLine(sk, a.id, b.id), bc = addLine(sk, b.id, c.id);
  const k = [
    addConstraint(sk, { type: "fixed", p: a.id }),
    addConstraint(sk, { type: "horizontal", a: a.id, b: b.id }),
    addConstraint(sk, { type: "vertical", a: b.id, b: c.id }),
    addConstraint(sk, { type: "distance", a: a.id, b: b.id, mode: "aligned", value: 10, offset: -1 }),
    addConstraint(sk, { type: "distance", a: b.id, b: c.id, mode: "aligned", value: 4, offset: 1 }),
  ];
  for (const x of [a, b, c, ab, bc, ...k]) tag(x, "d1");
  const cr = addPoint(sk, 10, 4); cr.ref = c.id;
  const tip = addPoint(sk, 14, 7);
  const arm = addLine(sk, cr.id, tip.id);
  const len = addConstraint(sk, { type: "distance", a: cr.id, b: tip.id, mode: "aligned", value: 5, offset: 1 });
  const angle = addConstraint(sk, { type: "horizontal", a: cr.id, b: tip.id });
  for (const x of [cr, tip, arm, len, angle]) tag(x, "d2");
  sk.active = "d2";
  return { sk, a, b, c, ab, bc, cr, tip, arm, width: k[3], len };
}

/** The drawing worked on together, as the app makes it: every sketch merged, tagged. */
function together(file: Sketch): Sketch {
  const d = splitDrawing(file);
  return mergeDrawing(d, activePart(d).sk);
}

const at = (sk: Sketch, id: Id) => { const p = point(sk, id); return [p.x, p.y]; };
const has = (sk: Sketch, id: Id) => sk.entities.some((e) => e.id === id);

describe("every sketch at once", () => {
  it("solves as one: a projection is held to its source, and is not fixed", () => {
    const { sk: file, c, cr, tip, width } = two();
    const all = together(file);
    solver.solve(all);
    expect(at(all, tip.id)[0]).toBeCloseTo(15, 6);
    expect(heldRefs(all).has(cr.id)).toBe(true);
    expect(isFixed(all, cr.id)).toBe(false);
    // The frame's width drives the arm, through the projection.
    (all.constraints.find((k) => k.id === width.id) as { value: number }).value = 12;
    expect(solver.solve(all).ok).toBe(true);
    expect(at(all, c.id)[0]).toBeCloseTo(12, 6);
    expect(at(all, cr.id)[0]).toBeCloseTo(12, 6);
    expect(at(all, tip.id)[0]).toBeCloseTo(17, 6);
    // Back in single sketches, each is where it was solved: solving either alone moves nothing.
    settleTogether(all, ORDER, "d2");
    const d = splitDrawing(all);
    for (const p of d.parts) {
      const before = JSON.stringify(p.sk.entities);
      solver.solve(p.sk);
      for (const e of p.sk.entities) if (e.type === "point") {
        const was = (JSON.parse(before) as Entity[]).find((x) => x.id === e.id) as { x: number; y: number };
        expect(e.x).toBeCloseTo(was.x, 6);
        expect(e.y).toBeCloseTo(was.y, 6);
      }
    }
    // In a sketch alone, the projection is fixed again.
    expect(isFixed(d.parts[1].sk, cr.id)).toBe(true);
  });

  it("puts a dimension across two sketches in the later one, on a projection of the earlier point", () => {
    const { sk: file, a, tip } = two();
    const all = together(file);
    const k = addConstraint(all, { type: "distance", a: a.id, b: tip.id, mode: "aligned", value: 15, offset: 1 });
    settleTogether(all, ORDER, "d1");
    const made = all.constraints.find((x) => x.id === k.id)!;
    expect(sketchOf(made)).toBe("d2");
    const [ra, rt] = constraintRefs(made);
    expect(rt).toBe(tip.id);
    const proj = all.entities.find((e) => e.id === ra)!;
    expect(proj.ref).toBe(a.id);
    expect(sketchOf(proj)).toBe("d2");
    // Split, each sketch has all it needs.
    const d = splitDrawing(all);
    expect(has(d.parts[1].sk, ra)).toBe(true);
    expect(d.parts[0].sk.constraints.some((x) => x.id === k.id)).toBe(false);
    // A second one uses the same projection.
    const k2 = addConstraint(all, { type: "vertical", a: a.id, b: tip.id });
    settleTogether(all, ORDER, "d1");
    expect(constraintRefs(all.constraints.find((x) => x.id === k2.id)!)[0]).toBe(ra);
    expect(all.entities.filter((e) => e.ref === a.id)).toHaveLength(1);
  });

  it("keeps a constraint between two points of an earlier sketch in that sketch", () => {
    const { sk: file, a, c } = two();
    const all = together(file);
    const k = addConstraint(all, { type: "distance", a: a.id, b: c.id, mode: "aligned", value: 1, offset: 1 });
    settleTogether(all, ORDER, "d2");
    expect(sketchOf(all.constraints.find((x) => x.id === k.id))).toBe("d1");
  });

  it("draws new geometry in the sketch it goes to, from a projection of an earlier sketch's point", () => {
    const { sk: file, b, c, cr } = two();
    const all = together(file);
    const end = addPoint(all, 20, 0);
    const l = addLine(all, b.id, end.id);
    // From c, which d2 already has a projection of: that one is used.
    const l2 = addLine(all, c.id, end.id);
    settleTogether(all, ORDER, "d2");
    expect(sketchOf(l)).toBe("d2");
    expect(sketchOf(end)).toBe("d2");
    const pb = all.entities.find((e) => e.id === l.p1)!;
    expect(pb.ref).toBe(b.id);
    expect(sketchOf(pb)).toBe("d2");
    expect(l2.p1).toBe(cr.id);
  });

  it("puts a curve drawn from a later sketch's point in that sketch", () => {
    const { sk: file, tip } = two();
    const all = together(file);
    const end = addPoint(all, 20, 10);
    const l = addLine(all, tip.id, end.id);
    settleTogether(all, ORDER, "d1");
    expect(sketchOf(l)).toBe("d2");
    expect(sketchOf(end)).toBe("d2");
    expect(l.p1).toBe(tip.id);
  });

  it("gives a curve on a later sketch's point a point of its own, held to that one in the later sketch", () => {
    const { sk: file, ab, b, tip } = two();
    const all = together(file);
    const line = all.entities.find((e) => e.id === ab.id) as Line;
    line.p2 = tip.id;
    remove(all, [b.id]);
    settleTogether(all, ORDER, "d1");
    const own = all.entities.find((e) => e.id === line.p2)!;
    expect(own.id).not.toBe(tip.id);
    expect(sketchOf(own)).toBe("d1");
    const join = all.constraints.find((k) => k.type === "coincident" && constraintRefs(k).includes(tip.id))!;
    expect(sketchOf(join)).toBe("d2");
    const proj = all.entities.find((e) => e.id === constraintRefs(join).find((id) => id !== tip.id))!;
    expect(proj.ref).toBe(own.id);
  });

  it("removes a projection it made once nothing uses it, and never one that was projected by hand", () => {
    const { sk: file, ab, arm, cr } = two();
    const all = together(file);
    const k = addConstraint(all, { type: "parallel", l1: ab.id, l2: arm.id });
    settleTogether(all, ORDER, "d2");
    const proj = all.entities.find((e) => e.ref === ab.id)!;
    expect((proj as { auto?: true }).auto).toBe(true);
    expect(constraintRefs(all.constraints.find((x) => x.id === k.id)!)).toEqual([proj.id, arm.id]);
    const before = all.entities.length;
    all.constraints = all.constraints.filter((x) => x.id !== k.id);
    settleTogether(all, ORDER, "d2");
    expect(has(all, proj.id)).toBe(false);
    // Its two projected points go too; the arm's projected corner stays.
    expect(all.entities.length).toBe(before - 3);
    expect(has(all, cr.id)).toBe(true);
  });

  it("drops equal dimensions that end up in two sketches", () => {
    const { sk: file, width, len } = two();
    const all = together(file);
    addConstraint(all, { type: "sameValue", a: width.id, b: len.id });
    expect(settleTogether(all, ORDER, "d2").dropped).toBe(1);
    expect(all.constraints.some((k) => k.type === "sameValue")).toBe(false);
  });

  it("moves the arm to the frame's sketch: it uses the corner itself, and its dimension goes with it", () => {
    const { sk: file, c, cr, tip, arm, len } = two();
    const all = together(file);
    const r = moveTogether(all, ORDER, [arm.id], "d1");
    expect(r).toEqual({ curves: 1, points: 1, symbols: 0 });
    settleTogether(all, ORDER, "d1");
    const line = all.entities.find((e) => e.id === arm.id) as Line;
    expect(sketchOf(line)).toBe("d1");
    expect(line.p1).toBe(c.id);
    expect(sketchOf(all.entities.find((e) => e.id === tip.id))).toBe("d1");
    const dim = all.constraints.find((k) => k.id === len.id)!;
    expect(sketchOf(dim)).toBe("d1");
    expect(constraintRefs(dim)).toEqual([c.id, tip.id]);
    // The projected corner is no longer used, and goes.
    expect(has(all, cr.id)).toBe(false);
    const d = splitDrawing(all);
    expect(d.parts[1].sk.entities).toHaveLength(1);
    expect(solver.solve(d.parts[0].sk).ok).toBe(true);
  });

  it("moves the frame's top edge to the arm's sketch: what stays is projected there", () => {
    const { sk: file, bc, b, c, width } = two();
    const all = together(file);
    expect(moveTogether(all, ORDER, [bc.id], "d2")).not.toBeNull();
    settleTogether(all, ORDER, "d2");
    const line = all.entities.find((e) => e.id === bc.id) as Line;
    expect(sketchOf(line)).toBe("d2");
    // b is on the bottom edge too, so it stays, and the edge is on its projection.
    expect(all.entities.find((e) => e.id === line.p1)!.ref).toBe(b.id);
    // c is on nothing else that stays: it goes, and the arm's projection of it is now held to it there.
    expect(sketchOf(all.entities.find((e) => e.id === c.id))).toBe("d2");
    expect(sketchOf(all.constraints.find((k) => k.id === width.id))).toBe("d1");
    const d = splitDrawing(all);
    for (const p of d.parts) expect(solver.solve(p.sk).ok).toBe(true);
  });

  it("puts a symbol on geometry of two sketches with the later one", () => {
    const { sk: file, ab, arm } = two();
    const all = together(file);
    const s = addSymbol(all, { type: "rightangle", l1: ab.id, l2: arm.id, s1: 1, s2: 1 });
    settleTogether(all, ORDER, "d1");
    const got = all.symbols.find((x) => x.id === s.id)!;
    expect(sketchOf(got)).toBe("d2");
  });
});

describe("moving while every sketch is at once", () => {
  it("takes a dimension along when the rest of what it is about is projected from where it goes", () => {
    const { sk: file, b, tip, arm } = two();
    const all = together(file);
    const k = addConstraint(all, { type: "distance", a: b.id, b: tip.id, mode: "vertical", value: 7, offset: 1 });
    settleTogether(all, ORDER, "d2");
    expect(sketchOf(all.constraints.find((x) => x.id === k.id))).toBe("d2");
    moveTogether(all, ORDER, [arm.id], "d1");
    settleTogether(all, ORDER, "d1");
    const dim = all.constraints.find((x) => x.id === k.id)!;
    expect(sketchOf(dim)).toBe("d1");
    expect(constraintRefs(dim)).toEqual([b.id, tip.id]);
    // Nothing is left in the arm's sketch but the origin.
    expect(splitDrawing(all).parts[1].sk.entities).toHaveLength(1);
  });
});
