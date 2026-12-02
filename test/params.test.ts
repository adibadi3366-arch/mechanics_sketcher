// Parameters: named values the drawing's dimensions, loads and plots can be
// given as formulas of, as mechcalc's params.json has them.

import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import { make_gcs_wrapper } from "@salusoft89/planegcs";
import { SketchSolver } from "../src/solver";
import { emptySketch, addPoint, addLine, addConstraint, addSymbol, deserialize, serialize, type Sketch, type DistanceDim, type Load } from "../src/model";
import { keyOf, keyTex, markNames } from "../src/names";
import { parseExpr, evaluate, toPgf } from "../src/expr";
import { useParams, formulaValue, isParamFormula, applyParams, paramsFromJson, unitTex, valueLabel, type Params } from "../src/params";
import { settleLengthScale, type TextPrim } from "../src/prims";
import { toTikz, figurePrims } from "../src/export";
import { readFormula } from "../src/plotmath";

let solver: SketchSolver;
beforeAll(async () => { solver = new SketchSolver(await make_gcs_wrapper()); });
afterAll(() => solver.dispose());
afterEach(() => useParams(undefined));

describe("names", () => {
  it("go by the same keys as in mechcalc", () => {
    expect(keyOf("a")).toBe("a");
    expect(keyOf("\\alpha")).toBe("alpha");
    expect(keyOf("A_{x}")).toBe("A_x");
    expect(keyOf("F_{AB}")).toBe("F_AB");
    expect(keyOf("\\dot{x}")).toBe("x_dot");
    expect(keyOf("M_{\\max}")).toBe("M_max");
    expect(keyOf("M_max")).toBe("M_max");
    expect(keyOf("2a")).toBeNull();
  });

  it("are written back as LaTeX", () => {
    expect(keyTex("alpha")).toBe("\\alpha");
    expect(keyTex("F_AB")).toBe("F_{AB}");
    expect(keyTex("x_dot")).toBe("\\dot{x}");
  });

  it("are marked in a formula, and nothing else is", () => {
    const m = markNames("2a\\sin(\\alpha) + q x", new Set(["a", "alpha", "q"]), new Set(["sin"]));
    expect(m.keys).toEqual(["a", "alpha", "q"]);
    expect(m.text.replace(/\s+/g, " ").trim()).toBe("2 #0 \\sin( #1 ) + #2 x");
  });
});

describe("formulas of the parameters", () => {
  const P: Params = { a: { tex: "a", value: 2 }, b: { tex: "b", value: 3 }, alpha: { tex: "\\alpha", value: Math.PI / 6, angle: true }, A_y: { tex: "A_y", value: 13, result: true } };

  it("are worked out with the values the parameters have", () => {
    useParams(P);
    expect(formulaValue("2a")).toBe(4);
    expect(formulaValue("a + b")).toBe(5);
    expect(formulaValue("\\frac{a+b}{2}")).toBe(2.5);
    expect(formulaValue("2\\sin(\\alpha)")).toBeCloseTo(1, 12);
    expect(isParamFormula("2a")).toBe(true);
    expect(isParamFormula("200")).toBe(false);
    expect(isParamFormula("F_1")).toBe(false); // no such parameter: a label
  });

  it("keep x as a plot's variable", () => {
    useParams(P);
    const e = parseExpr("A_y x - \\frac{q x^2}{2}".replace("q", "b"));
    expect(evaluate(e, 2)).toBeCloseTo(13 * 2 - 3 * 4 / 2, 12);
    expect(toPgf(parseExpr("A_y x"))).toBe("13*x");
  });

  it("read again when the parameters change", () => {
    useParams(undefined);
    expect(typeof readFormula("a x")).toBe("string");
    useParams(P);
    expect(typeof readFormula("a x")).toBe("object");
  });
});

describe("units and labels", () => {
  it("show siunitx units as text", () => {
    expect(unitTex("\\kilo\\newton")).toBe("\\,\\mathrm{kN}");
    expect(unitTex("\\kilo\\newton\\per\\metre")).toBe("\\,\\mathrm{kN/m}");
    expect(unitTex("\\kilo\\newton\\metre")).toBe("\\,\\mathrm{kN\\,m}");
    expect(unitTex("\\degree")).toBe("^\\circ");
  });

  it("write a parameter's value as \\val for LaTeX, when asked to", () => {
    const sk = { params: { F: { tex: "F", value: 10, unit: "\\kilo\\newton" } } as Params, valMacros: true };
    useParams(sk.params);
    expect(valueLabel(sk, "F", "F", "value")).toEqual({ tex: "10\\,\\mathrm{kN}", texOut: "\\val{F}" });
    expect(valueLabel(sk, "F", "F", "both")).toEqual({ tex: "F = 10\\,\\mathrm{kN}", texOut: "F = \\val{F}" });
    expect(valueLabel(sk, "2F", "2F", "value").texOut).toBe("\\num{20}");
    expect(valueLabel({ ...sk, valMacros: false }, "F", "F", "value")).toEqual({ tex: "10\\,\\mathrm{kN}" });
  });
});

/** A beam: a fixed joint, a line along x drawn 9 long and a second one on from it drawn 6 long, both horizontal. */
function beam(params: Params) {
  const sk = emptySketch();
  sk.params = params;
  useParams(params);
  const o = addPoint(sk, 0, 0), m = addPoint(sk, 9, 0), e = addPoint(sk, 15, 0);
  addLine(sk, o.id, m.id);
  addLine(sk, m.id, e.id);
  addConstraint(sk, { type: "fixed", p: o.id });
  addConstraint(sk, { type: "horizontal", a: o.id, b: m.id });
  addConstraint(sk, { type: "horizontal", a: m.id, b: e.id });
  const da = addConstraint(sk, { type: "distance", a: o.id, b: m.id, mode: "aligned", value: 2, offset: -1, expr: "a" }) as DistanceDim;
  settleLengthScale(sk);
  const db = addConstraint(sk, { type: "distance", a: m.id, b: e.id, mode: "aligned", value: 3, offset: -1, expr: "b" }) as DistanceDim;
  expect(solver.solve(sk).ok).toBe(true);
  return { sk, o, m, e, da, db };
}

describe("new values", () => {
  it("move the drawing, with the first dimension keeping its drawn length", () => {
    const { sk, m, e, db } = beam({ a: { tex: "a", value: 2 }, b: { tex: "b", value: 3 } });
    expect(m.x).toBeCloseTo(9, 6);
    expect(e.x).toBeCloseTo(9 + 9 * 1.5, 6);
    const r = applyParams([sk], solver, { a: { tex: "a", value: 2 }, b: { tex: "b", value: 6 } });
    expect(r.ok).toBe(true);
    expect(db.value).toBe(6);
    expect(m.x).toBeCloseTo(9, 6);
    expect(e.x).toBeCloseTo(9 + 9 * 3, 6);
    // a doubles: a keeps its drawn length, and b, against it, gets shorter on paper.
    expect(applyParams([sk], solver, { a: { tex: "a", value: 4 }, b: { tex: "b", value: 6 } }).ok).toBe(true);
    expect(m.x).toBeCloseTo(9, 6);
    expect(e.x).toBeCloseTo(9 + 9 * 1.5, 6);
    expect(sk.params?.a.value).toBe(4);
  });

  it("change nothing when the drawing can't follow, and say why", () => {
    const { sk, e } = beam({ a: { tex: "a", value: 2 }, b: { tex: "b", value: 3 } });
    const r = applyParams([sk], solver, { a: { tex: "a", value: 2 }, b: { tex: "b", value: -1 } });
    expect(r.ok).toBe(false);
    expect(r.message).toMatch(/The dimension b must be greater than zero/);
    expect(sk.params?.b.value).toBe(3);
    expect(e.x).toBeCloseTo(9 + 9 * 1.5, 6);
    expect(formulaValue("b")).toBe(3);
  });

  it("give loads their magnitude, and the largest of a kind keeps its size", () => {
    const { sk, m } = beam({ a: { tex: "a", value: 2 }, b: { tex: "b", value: 3 }, F: { tex: "F", value: 10, unit: "\\kilo\\newton" } });
    const f = addSymbol(sk, { type: "load", at: m.id, angle: -Math.PI / 2, value: 10, valueExpr: "F", label: "F", color: "#000" }) as Load;
    sk.loadScale = { force: 0.3 };
    expect(applyParams([sk], solver, { ...sk.params!, F: { tex: "F", value: 40, unit: "\\kilo\\newton" } }).ok).toBe(true);
    expect(f.value).toBe(40);
    expect(f.value * sk.loadScale!.force!).toBeCloseTo(3, 9);
  });

  it("follow into the label and the TikZ export", () => {
    const { sk, db } = beam({ a: { tex: "a", value: 2 }, b: { tex: "b", value: 3, unit: "\\metre" } });
    db.show = "value";
    const label = () => figurePrims(sk).find((p): p is TextPrim => p.k === "text" && p.ref === db.id)!;
    expect(label().tex).toBe("3");
    sk.valMacros = true;
    expect(label().texOut).toBe("\\val[bare]{b}");
    expect(toTikz(sk)).toContain("\\val[bare]{b}");
    db.show = undefined;
    expect(label().tex).toBe("b");
  });
});

describe("files", () => {
  it("keep the parameters", () => {
    const { sk } = beam({ a: { tex: "a", value: 2 }, alpha: { tex: "\\alpha", value: 0.5, angle: true } });
    sk.valMacros = true;
    const back = deserialize(serialize(sk));
    expect(back.params).toEqual(sk.params);
    expect(back.valMacros).toBe(true);
  });

  it("are read from mechcalc's params.json", () => {
    const json = JSON.stringify({ version: 1, values: { a: { tex: "a", value: 2, unit: "\\metre" }, alpha: { tex: "\\alpha", value: 0.5236, unit: "\\degree", angle: true }, B: { tex: "B", value: 12, result: true, sol: "x" }, "bad key": { value: 1 } } });
    const p = paramsFromJson(json);
    expect(Object.keys(p)).toEqual(["a", "alpha", "B"]);
    expect(p.alpha.angle).toBe(true);
    expect(p.B.result).toBe(true);
  });
});

describe("sketches", () => {
  it("are all brought up to date, in order", () => {
    const one = beam({ a: { tex: "a", value: 2 }, b: { tex: "b", value: 3 } });
    const two: Sketch = emptySketch();
    Object.assign(two, { params: one.sk.params, lengthScale: one.sk.lengthScale });
    const p = addPoint(two, 0, 5), q = addPoint(two, 4, 5);
    addLine(two, p.id, q.id);
    addConstraint(two, { type: "fixed", p: p.id });
    addConstraint(two, { type: "horizontal", a: p.id, b: q.id });
    addConstraint(two, { type: "distance", a: p.id, b: q.id, mode: "aligned", value: 2, offset: 1, expr: "a" });
    expect(solver.solve(two).ok).toBe(true);
    expect(applyParams([one.sk, two], solver, { a: { tex: "a", value: 1 }, b: { tex: "b", value: 3 } }).ok).toBe(true);
    // a halves, and a sets the scale: both lines a stay as drawn; b doubles against them.
    expect(q.x).toBeCloseTo(9, 6);
    expect(one.e.x - one.m.x).toBeCloseTo(27, 6);
    expect(two.lengthScale).toBe(one.sk.lengthScale);
  });
});

describe("plots", () => {
  it("have their ends typed as formulas worked out again, and a diagram keeps the height of its peak", () => {
    const { sk } = beam({ a: { tex: "a", value: 2 }, b: { tex: "b", value: 3 }, q: { tex: "q", value: 4 } });
    const plot = {
      id: "p1", name: "M", width: 60, height: 40,
      x: { min: 0, max: 5, maxTex: "a + b", label: "x" }, y: { min: -10, max: 10, label: "M" },
      curves: [{ id: "c1", color: "#000", pieces: [{ expr: "q x", from: 0, to: 2, toTex: "a" }, { expr: "2q", from: 2, fromTex: "a" }] }],
    };
    sk.plots = [plot];
    const line = sk.entities.find((e) => e.type === "line")!;
    const d = addSymbol(sk, { type: "diagram", plot: "p1", on: line.id, t0: 0, t1: 1, side: 1, scale: 0.5 });
    expect(applyParams([sk], solver, { a: { tex: "a", value: 3 }, b: { tex: "b", value: 3 }, q: { tex: "q", value: 8 } }).ok).toBe(true);
    expect(plot.x.max).toBe(6);
    expect(plot.curves[0].pieces[0].to).toBe(3);
    expect(plot.curves[0].pieces[1].from).toBe(3);
    // The peak went from 8 (2q, q = 4) to 24 (q x at x = 3, q = 8): the diagram is scaled down to keep its height.
    expect((d as { scale: number }).scale).toBeCloseTo(0.5 * (8 / 24), 9);
  });
});
