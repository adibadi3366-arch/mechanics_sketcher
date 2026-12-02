// The drawing's parameters: named values (a, F, \alpha) its dimensions,
// loads and plots can be given as formulas of. They come from mechcalc's
// params.json, or are typed in the Parameters panel. When they change,
// every formula is worked out again and the drawing is solved anew, in
// small steps, so that it moves smoothly to its new shape instead of
// jumping to another one.

import {
  type Sketch, type ParamDef, type Dimension, type Plot, type Sym, type LoadKind, type ShowValue, type Entity,
  isDimension, isLengthDimension, sameValueGroup, loadKind,
} from "./model";
import { type Expr, ExprError, parseExpr, evaluate } from "./expr";
import { setParamValues, paramKeys } from "./paramenv";
import { plotPeak } from "./diagram";
import { followSources, entityIndex, type Drawing } from "./parts";
import { keyOf, keyTex } from "./names";
import { loadScaleOf } from "./prims";

export type Params = Record<string, ParamDef>;

/** Makes these the parameters formulas are worked out with. */
export function useParams(params: Params | undefined): void {
  setParamValues(Object.entries(params ?? {}).map(([k, p]) => [k, p.value]));
}

function names(e: Expr, out = new Set<string>()): Set<string> {
  if (e.k === "name") out.add(e.key);
  else if (e.k === "neg") names(e.a, out);
  else if (e.k === "bin") { names(e.a, out); names(e.b, out); }
  else if (e.k === "call") e.args.forEach((a) => names(a, out));
  return out;
}

/** The value of a formula of the parameters as they are now, or what is wrong with it. */
export function formulaValue(text: string): number | string {
  try {
    const v = evaluate(parseExpr(text, false), 0);
    return Number.isFinite(v) ? v : "That has no value with the parameters as they are.";
  } catch (err) {
    return err instanceof ExprError ? err.message : "That can't be read as a formula of the parameters.";
  }
}

/** The keys of the parameters a formula uses; empty for one that uses none or can't be read. */
export function formulaNames(text: string): Set<string> {
  if (!paramKeys().size || !text.trim()) return new Set();
  try {
    return names(parseExpr(text, false));
  } catch {
    return new Set();
  }
}

/** Whether typed text is a formula of the drawing's parameters: it reads, and names at least one of them. */
export function isParamFormula(text: string): boolean {
  return formulaNames(text).size > 0 && typeof formulaValue(text) === "number";
}

/** The one parameter a formula is, when it is nothing else (F, \alpha); null otherwise. */
export function soleParam(text: string): string | null {
  const k = keyOf(text);
  return k && paramKeys().has(k) ? k : null;
}

// ---- units, as shown in the app ---------------------------------------------------

const PREFIX: Record<string, string> = { kilo: "k", mega: "M", giga: "G", milli: "m", centi: "c", micro: "\\mu ", nano: "n", deci: "d" };
const UNIT: Record<string, string> = {
  metre: "m", meter: "m", newton: "N", second: "s", gram: "g", kilogram: "kg", pascal: "Pa", joule: "J", watt: "W",
  radian: "rad", hertz: "Hz", litre: "l", liter: "l", minute: "min", hour: "h", percent: "\\%", volt: "V", ampere: "A", ohm: "\\Omega",
};

/** A unit as siunitx writes it (\kilo\newton\per\metre), as TeX math (\mathrm{kN/m}); "" for none. */
export function unitTex(unit: string | undefined): string {
  if (!unit?.trim()) return "";
  const u = unit.trim();
  if (/^\\degree$|^°$/.test(u)) return "^\\circ";
  if (!u.includes("\\")) return `\\,\\mathrm{${u}}`;
  const parts: string[] = [];
  let per = false, prefix = "", power = "";
  for (const m of u.matchAll(/\\([A-Za-z]+)|([^\\\s]+)/g)) {
    const cmd = m[1];
    if (!cmd) { parts.push((per ? "/" : "") + m[2]); per = false; continue; }
    if (cmd === "per") { per = true; continue; }
    if (cmd in PREFIX) { prefix = PREFIX[cmd]; continue; }
    if (cmd === "squared") { power = "^2"; parts[parts.length - 1] += power; power = ""; continue; }
    if (cmd === "cubed") { parts[parts.length - 1] += "^3"; continue; }
    if (cmd === "degree") { parts.push("^\\circ"); continue; }
    const sym = UNIT[cmd] ?? cmd;
    parts.push((per ? "/" : "") + prefix + sym);
    per = false;
    prefix = "";
  }
  const body = parts.join("\\,").replace(/\\,\//g, "/");
  return `\\,\\mathrm{${body}}`;
}

/** A number as a label shows it: at most four significant digits, with a decimal point. */
export function valueText(v: number): string {
  if (!Number.isFinite(v)) return "?";
  if (Math.abs(v) < 1e-12) return "0";
  return String(Number(v.toPrecision(4)));
}

/**
 * What a label driven by a parameter shows. `name` is the name or formula
 * as typed (F, 2a), `formula` what gives the value; `angle` for an angle,
 * shown in degrees. `tex` is for the app; `texOut`, when there is one, is
 * what the TikZ export writes in its place: a single parameter becomes
 * \val{...}, which LaTeX fills in, so the label follows the document's
 * values without the figure being exported again.
 */
export function valueLabel(sk: Pick<Sketch, "params" | "valMacros">, name: string, formula: string, show: ShowValue, opts: { angle?: boolean; bare?: boolean; prefix?: string } = {}): { tex: string; texOut?: string } {
  const got = formulaValue(formula);
  const v = typeof got === "number" ? got : NaN;
  const key = soleParam(formula);
  const p = key ? sk.params?.[key] : undefined;
  const unit = opts.bare || opts.angle ? "" : unitTex(p?.unit);
  const number = opts.angle ? `${valueText((v * 180) / Math.PI)}^\\circ` : `${valueText(v)}${unit}`;
  const pre = opts.prefix ?? "";
  const tex = show === "both" ? `${name} = ${pre}${number}` : `${pre}${number}`;
  if (!sk.valMacros) return { tex };
  const macro = key
    ? `\\val[${opts.angle ? "deg" : opts.bare ? "bare" : ""}]{${p?.tex ?? keyTex(key)}}`.replace("[]", "")
    : `\\num{${valueText(opts.angle ? (v * 180) / Math.PI : v)}}${opts.angle ? "^\\circ" : ""}`;
  return { tex, texOut: show === "both" ? `${name} = ${pre}${macro}` : `${pre}${macro}` };
}

// ---- applying new values --------------------------------------------------------------

export interface ApplyResult {
  ok: boolean;
  /** What went wrong, in words for whoever changed the values. */
  message?: string;
}

interface Solver { solve(sk: Sketch): { ok: boolean } }

/** Where a value is driven by a formula, and what it is now and will be. */
interface Move { sk: Sketch; d: Dimension; from: number; to: number }

function checkDim(d: Dimension, v: number): string | null {
  if (!Number.isFinite(v)) return "has no value";
  if (d.type === "angle") return v > 0 && v < 2 * Math.PI ? null : "must be an angle between 0 and 360 degrees";
  if (d.type === "radius" || (d.type === "distance" && d.mode === "aligned")) return v > 0 ? null : "must be greater than zero";
  return v >= 0 ? null : "can't be negative";
}

/** The plots' ends typed as formulas, worked out again. */
function refreshPlots(plots: Plot[] | undefined): string | null {
  for (const p of plots ?? []) {
    for (const a of [p.x, p.y]) {
      const min = a.minTex ? formulaValue(a.minTex) : a.min, max = a.maxTex ? formulaValue(a.maxTex) : a.max;
      if (typeof min !== "number" || typeof max !== "number" || !(max > min)) return `the axis of the plot "${p.name}" no longer runs from a smaller number to a larger one`;
      a.min = min;
      a.max = max;
    }
    for (const c of p.curves) for (const piece of c.pieces) {
      for (const end of ["from", "to"] as const) {
        const tex = end === "from" ? piece.fromTex : piece.toTex;
        if (!tex) continue;
        const v = formulaValue(tex);
        if (typeof v !== "number") return `a piece of the plot "${p.name}" ${end === "from" ? "starts" : "ends"} at ${tex}, which ${v.toLowerCase()}`;
        piece[end] = v;
      }
    }
  }
  return null;
}

function magnitudes(sk: Sketch): Map<LoadKind, number> {
  const out = new Map<LoadKind, number>();
  for (const s of sk.symbols) {
    if (s.type !== "load" && s.type !== "moment" && s.type !== "lineload") continue;
    const m = s.type === "lineload" ? Math.max(s.q1, s.q2) : s.value;
    out.set(loadKind(s), Math.max(out.get(loadKind(s)) ?? 0, m));
  }
  return out;
}

/** Works out a load's magnitude from its formula; a message when it has none. */
function refreshLoad(s: Sym): string | null {
  const get = (text: string | undefined, label: string): number | string | undefined => {
    if (!text) return undefined;
    const v = formulaValue(text);
    if (typeof v !== "number") return `the ${label} ${text}: ${v}`;
    if (v < 0) return `the ${label} ${text} came out negative (${valueText(v)}); turn the load round instead`;
    return v;
  };
  if (s.type === "load" || s.type === "moment") {
    const v = get(s.valueExpr, s.type === "load" ? "force" : "moment");
    if (typeof v === "string") return v;
    if (v !== undefined) s.value = v;
  } else if (s.type === "lineload") {
    const a = get(s.q1Expr, "distributed load"), b = get(s.q2Expr, "distributed load");
    if (typeof a === "string") return a;
    if (typeof b === "string") return b;
    if (a !== undefined) s.q1 = a;
    if (b !== undefined) s.q2 = b;
  }
  return null;
}

/**
 * Gives the drawing new parameters and brings everything that follows them
 * up to date: dimensions, loads, plots and the diagrams laid from plots.
 * `sketches` are the drawing's sketches in order, each solved on its own.
 * Nothing changes when it fails.
 */
export function applyParams(sketches: Sketch[], solver: Solver, next: Params, steps = 12): ApplyResult {
  if (!sketches.length) return { ok: true };
  const first = sketches[0];
  const before = sketches.map((sk) => structuredClone({ entities: sk.entities, constraints: sk.constraints, symbols: sk.symbols }));
  const old = { params: first.params, lengthScale: first.lengthScale, loadScale: first.loadScale, plots: structuredClone(first.plots) };
  const restore = (message: string): ApplyResult => {
    // The plots are the drawing's, one set shared by every sketch.
    const plots = structuredClone(old.plots);
    sketches.forEach((sk, i) => {
      Object.assign(sk, structuredClone(before[i]));
      sk.lengthScale = old.lengthScale;
      sk.loadScale = old.loadScale;
      sk.params = old.params;
      sk.plots = plots;
      if (sk.lengthScale === undefined) delete sk.lengthScale;
      if (sk.loadScale === undefined) delete sk.loadScale;
      if (sk.params === undefined) delete sk.params;
      if (sk.plots === undefined) delete sk.plots;
    });
    useParams(old.params);
    return { ok: false, message };
  };

  // Before: how high each diagram's plot reaches, and how large each kind of load is.
  useParams(old.params);
  const peaks = new Map<string, number>();
  for (const p of first.plots ?? []) peaks.set(p.id, plotPeak(p));
  const loadsBefore = new Map<LoadKind, number>();
  for (const sk of sketches) for (const [k, m] of magnitudes(sk)) loadsBefore.set(k, Math.max(loadsBefore.get(k) ?? 0, m));

  // After: every formula worked out with the new values.
  useParams(next);
  const moves: Move[] = [];
  for (const sk of sketches) {
    for (const c of sk.constraints) {
      if (!isDimension(c) || !c.expr || c.measure || c.driven) continue;
      const v = formulaValue(c.expr);
      if (typeof v === "string") return restore(`The dimension ${c.expr}: ${v}`);
      const wrong = checkDim(c, v);
      if (wrong) return restore(`The dimension ${c.expr} ${wrong}: it comes out ${valueText(c.type === "angle" ? (v * 180) / Math.PI : v)}.`);
      if (Math.abs(v - c.value) > 1e-12 * Math.max(1, Math.abs(v))) moves.push({ sk, d: c, from: c.value, to: v });
    }
    for (const s of sk.symbols) {
      const wrong = refreshLoad(s);
      if (wrong) return restore(`${wrong[0].toUpperCase()}${wrong.slice(1)}.`);
    }
  }
  const plotsWrong = refreshPlots(first.plots);
  if (plotsWrong) return restore(`${plotsWrong[0].toUpperCase()}${plotsWrong.slice(1)}.`);

  // Each kind of load keeps the size of its largest: one force of 1000 kN doesn't make every arrow huge.
  const loadsAfter = new Map<LoadKind, number>();
  for (const sk of sketches) for (const [k, m] of magnitudes(sk)) loadsAfter.set(k, Math.max(loadsAfter.get(k) ?? 0, m));
  let loadScale = first.loadScale ? { ...first.loadScale } : undefined;
  for (const [k, m] of loadsAfter) {
    const was = loadsBefore.get(k) ?? 0;
    if (was > 0 && m > 0 && Math.abs(m - was) > 1e-12) loadScale = { ...loadScale, [k]: loadScaleOf(first, k) * (was / m) };
  }
  // Each diagram keeps the height of its peak.
  const peaksNow = new Map((first.plots ?? []).map((p) => [p.id, plotPeak(p)]));
  for (const sk of sketches) for (const s of sk.symbols) {
    if (s.type !== "diagram") continue;
    const was = peaks.get(s.plot) ?? 0, now = peaksNow.get(s.plot) ?? 0;
    if (was > 0 && now > 0 && Math.abs(was - now) > 1e-12 * was) s.scale *= was / now;
  }

  // The first length dimension sets the scale, so it keeps its drawn length, and the rest move against it.
  const lead = sketches.flatMap((sk) => sk.constraints).find(isLengthDimension);
  const leadMove = lead ? moves.find((m) => m.d === lead) : undefined;
  const scale0 = first.lengthScale;

  for (const sk of sketches) {
    sk.params = next;
    if (loadScale) sk.loadScale = loadScale;
  }
  if (!moves.length) return { ok: true };

  const index = (): Map<string, Entity> => entityIndex({ parts: sketches.map((sk, i) => ({ info: { id: String(i), name: "" }, sk })), active: "0" } as Drawing, first);
  for (let k = 1; k <= steps; k++) {
    const t = k / steps;
    for (const m of moves) {
      const v = m.from + (m.to - m.from) * t;
      for (const g of sameValueGroup(m.sk, m.d)) if (!g.measure) g.value = v;
    }
    if (leadMove && scale0 !== undefined) {
      const ls = scale0 * ((leadMove.from + (leadMove.to - leadMove.from) * t) / leadMove.from);
      for (const sk of sketches) sk.lengthScale = ls;
    }
    for (let i = 0; i < sketches.length; i++) {
      const sk = sketches[i];
      if (i > 0 && sk.entities.some((e) => e.ref)) followSources(sk, index());
      const r = solver.solve(sk);
      if (!r.ok) {
        const which = [...new Set(moves.filter((m) => m.sk === sk).map((m) => m.d.expr))].join(", ");
        return restore(`The drawing can't follow ${which ? `the dimension${moves.filter((m) => m.sk === sk).length > 1 ? "s" : ""} ${which}` : "these values"}: ` +
          `no shape fits them ${k === 1 ? "" : `past ${Math.round(((k - 1) / steps) * 100)} % of the way `}from the values before. Another constraint or dimension rules it out.`);
      }
    }
  }
  return { ok: true };
}

/** A sketch's parameters, read from a params.json written by mechcalc. */
export function paramsFromJson(text: string): Params {
  const data = JSON.parse(text) as { values?: Record<string, { tex?: string; value?: number; unit?: string; angle?: boolean; result?: boolean }> };
  if (!data || typeof data !== "object" || !data.values || typeof data.values !== "object") throw new Error("This isn't a params.json from mechcalc: it has no values in it.");
  const out: Params = {};
  for (const [k, v] of Object.entries(data.values)) {
    if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(k) || typeof v?.value !== "number" || !Number.isFinite(v.value)) continue;
    out[k] = {
      tex: typeof v.tex === "string" && v.tex ? v.tex : keyTex(k),
      value: v.value,
      ...(v.unit ? { unit: v.unit } : {}),
      ...(v.angle ? { angle: true as const } : {}),
      ...(v.result ? { result: true as const } : {}),
    };
  }
  return out;
}

/** The parameters of `base` with those of `update` put in: what is new is added and what is there is changed. */
export function mergeParams(base: Params | undefined, update: Params): Params {
  return { ...(base ?? {}), ...update };
}
