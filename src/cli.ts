// mech-sketch: Mech Sketch's solver and exporter, without the app's window.
//
//   mech-sketch update FIGURE... --params FILE.params.json [--steps N]
//   mech-sketch info FIGURE...
//
// A figure is a TikZ (.tex) or SVG file exported by Mech Sketch: it carries
// the drawing it was made from. `update` gives that drawing the values of a
// params.json written by mechcalc, solves it again and writes the figure
// again, as the app would have exported it. A figure is written only when
// it changes, so a LaTeX build that runs this knows when to stop. When the
// drawing can't follow the new values, the figure is left as it was and
// the command says why.

import { readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
const shown = (file: string) => file.replace(/\\/g, "/");
import { deserialize, isDimension, isLoad, type Sketch } from "./model";
import { splitDrawing, mergeDrawing, activePart } from "./parts";
import { useParams, applyParams, paramsFromJson, mergeParams, formulaNames, type Params } from "./params";
import { toSvg, toTikz } from "./export";
import { readOpened, packDrawing, unpackDrawing, svgWithDrawing, texWithDrawing } from "./embed";
import { createSolver } from "./solver-web";

const USAGE = `Mech Sketch on the command line.

  mech-sketch update FIGURE... --params FILE.params.json [--steps N]
      Gives the drawings of the figures the values in the params file
      (written by mechcalc), solves them again and writes the figures again.
      A figure is written only when it changes.

  mech-sketch info FIGURE...
      Lists the parameters each figure's drawing has, and what uses them.

A FIGURE is a .tex or .svg file exported by Mech Sketch.`;

/** The same value written the same way, whatever order its keys came in. */
function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (v && typeof v === "object") return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`).join(",")}}`;
  return JSON.stringify(v);
}

const TEX_MARK = "% mech-sketch drawing:";
/** A TikZ figure without the drawing at its end: the part LaTeX reads. */
function tikzBody(text: string): string {
  const cut = text.indexOf("% The drawing this figure was made from");
  return (cut >= 0 ? text.slice(0, cut) : text.split("\n").filter((l) => !l.startsWith(TEX_MARK)).join("\n")).trimEnd();
}
function svgBody(text: string): string {
  return text.replace(/<metadata>[\s\S]*?<\/metadata>/, "").trim();
}

/** Every formula of the parameters in a drawing, with what it belongs to. */
function formulas(sk: Sketch): [string, string][] {
  const out: [string, string][] = [];
  for (const c of sk.constraints) if (isDimension(c) && c.expr) out.push([c.expr, "dimension"]);
  for (const s of sk.symbols) {
    if (!isLoad(s)) continue;
    for (const f of s.type === "lineload" ? [s.q1Expr, s.q2Expr] : [s.valueExpr]) if (f) out.push([f, s.type === "moment" ? "moment" : "load"]);
  }
  for (const p of sk.plots ?? []) {
    for (const t of [p.x.minTex, p.x.maxTex, p.y.minTex, p.y.maxTex]) if (t) out.push([t, `plot "${p.name}"`]);
    for (const c of p.curves) for (const x of c.pieces) {
      for (const t of [x.fromTex, x.toTex]) if (t) out.push([t, `plot "${p.name}"`]);
    }
  }
  return out;
}

async function readDrawing(file: string): Promise<{ text: string; all: Sketch } | string> {
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    return "can't be read";
  }
  const got = await readOpened(text);
  if (got.kind !== "drawing") return got.kind === "svg" ? "is an SVG with no Mech Sketch drawing in it" : "has no Mech Sketch drawing in it";
  try {
    return { text, all: deserialize(got.json) };
  } catch (err) {
    return `holds a drawing that can't be read (${err instanceof Error ? err.message : String(err)})`;
  }
}

async function update(files: string[], paramsFile: string, steps: number): Promise<number> {
  let loaded: Params;
  try {
    loaded = paramsFromJson(readFileSync(paramsFile, "utf8"));
  } catch (err) {
    console.error(`${basename(paramsFile)}: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  }
  const solver = await createSolver();
  let failed = 0;
  for (const file of files) {
    const name = shown(file);
    const read = await readDrawing(file);
    if (typeof read === "string") { console.error(`${name}: ${read}`); failed++; continue; }
    const { text, all } = read;
    if (!all.params || !Object.keys(all.params).length) { console.log(`skipped ${name} (its drawing has no parameters)`); continue; }
    const svg = /\.svg$/i.test(file) || /^\s*(<\?xml|<svg)/.test(text);

    useParams(all.params);
    const drawing = splitDrawing(all);
    const sketches = drawing.parts.map((p) => p.sk);
    const missing = [...new Set(sketches.flatMap((sk) => formulas(sk)).flatMap(([f]) => [...formulaNames(f)]))].filter((k) => !(k in loaded));
    const r = applyParams(sketches, solver, mergeParams(all.params, loaded), steps);
    if (!r.ok) { console.error(`${name}: ${r.message}`); failed++; continue; }

    const active = activePart(drawing).sk;
    const whole = mergeDrawing(drawing, active);
    const figure = mergeDrawing(drawing, active, true);
    const body = svg ? toSvg(figure) : toTikz(figure);
    if (!body) { console.error(`${name}: the drawing has nothing in it to export`); failed++; continue; }

    // Unchanged when what LaTeX reads and the drawing are both the same as before.
    const oldJson = await (async () => {
      const got = await readOpened(text);
      return got.kind === "drawing" ? got.json : "";
    })();
    const same = (svg ? svgBody(text) === svgBody(body) : tikzBody(text) === tikzBody(body)) &&
      canonical(JSON.parse(oldJson || "null")) === canonical(JSON.parse(JSON.stringify(whole)));
    if (missing.length) console.error(`${name}: warning: ${missing.join(", ")} ${missing.length === 1 ? "isn't" : "aren't"} in ${basename(paramsFile)}; the drawing's own value${missing.length === 1 ? " is" : "s are"} used`);
    if (same) { console.log(`unchanged ${name}`); continue; }
    const packed = await packDrawing(JSON.stringify(whole));
    writeFileSync(file, svg ? svgWithDrawing(body, packed) : texWithDrawing(body, packed), "utf8");
    console.log(`updated ${name}`);
  }
  solver.dispose?.();
  return failed ? 1 : 0;
}

async function info(files: string[]): Promise<number> {
  let failed = 0;
  for (const file of files) {
    const name = basename(file);
    const read = await readDrawing(file);
    if (typeof read === "string") { console.error(`${name}: ${read}`); failed++; continue; }
    const { all } = read;
    useParams(all.params);
    const params = Object.entries(all.params ?? {});
    console.log(`${name}: ${params.length ? `${params.length} parameter${params.length === 1 ? "" : "s"}` : "no parameters"}`);
    for (const [k, p] of params) console.log(`  ${k} = ${p.angle ? `${(p.value * 180) / Math.PI}°` : p.value}${p.unit && !p.angle ? ` ${p.unit}` : ""}${p.result ? " (worked out)" : ""}`);
    const uses = splitDrawing(all).parts.flatMap((p) => formulas(p.sk));
    for (const [f, what] of uses) console.log(`  ${what}: ${f}`);
  }
  return failed ? 1 : 0;
}

async function main(argv: string[]): Promise<number> {
  const [cmd, ...rest] = argv;
  if (!cmd || cmd === "-h" || cmd === "--help" || cmd === "help") { console.log(USAGE); return cmd ? 0 : 2; }
  const files: string[] = [];
  let params = "", steps = 12;
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === "--params") params = rest[++i] ?? "";
    else if (a === "--steps") steps = Math.max(1, Math.min(200, Number(rest[++i]) || 12));
    else if (a.startsWith("--")) { console.error(`mech-sketch: unknown option ${a}\n\n${USAGE}`); return 2; }
    else files.push(a);
  }
  if (!files.length) { console.error(`mech-sketch: name at least one figure\n\n${USAGE}`); return 2; }
  if (cmd === "update") {
    if (!params) { console.error("mech-sketch: update needs --params FILE.params.json"); return 2; }
    return update(files, params, steps);
  }
  if (cmd === "info") return info(files);
  console.error(`mech-sketch: unknown command ${cmd}\n\n${USAGE}`);
  return 2;
}

// So the packed drawing can be checked by hand: mech-sketch unpack FIGURE prints its JSON.
if (process.argv[2] === "unpack") {
  const text = readFileSync(process.argv[3], "utf8");
  const marks = text.split("\n").filter((l) => l.startsWith(TEX_MARK)).map((l) => l.slice(TEX_MARK.length).trim());
  unpackDrawing(marks.join("")).then((j) => console.log(j));
} else {
  main(process.argv.slice(2)).then((code) => process.exit(code), (err) => {
    console.error(`mech-sketch: ${err instanceof Error ? err.stack ?? err.message : String(err)}`);
    process.exit(1);
  });
}
