// A drawing made of several sketches. Each sketch is solved on its own, so
// a large drawing never becomes one large system, and only the sketch being
// worked on shows its dimensions and constraints. A sketch can take geometry
// from the sketches before it, as projected reference geometry that follows
// its source; never from those after it, so editing one sketch can only move
// the ones after it, and never round in a loop.
//
// The file and the undo history keep the drawing as one sketch, with each
// entity, constraint and symbol saying which sketch it is in. Opened in a
// build that knows nothing of sketches, it is simply the whole drawing.

import { type Sketch, type SketchInfo, type Entity, type Id, type Point, type Curve, type Constraint, ORIGIN, newId, entity, curvePoints, constraintRefs, symbolRefs, remove, addPoint, addLine, addCircle, addArc, addBezier, addSpline } from "./model";

export interface Part {
  info: SketchInfo;
  sk: Sketch;
}

export interface Drawing {
  parts: Part[];
  active: Id;
}

/** What says which sketch something is in. */
type Tagged = { sketch?: Id };

/** Settings of the drawing as a whole, which every sketch shares. */
const SHARED = ["version", "nextId", "figureWidthMm", "dimScale", "showOrigin", "loadScale", "supportScale", "plots", "lengthScale", "circuit", "params", "valMacros"] as const;

/** Gives `to` the settings `from` has for the whole drawing. */
export function shareSettings(from: Sketch, to: Sketch): void {
  const a = from as unknown as Record<string, unknown>, b = to as unknown as Record<string, unknown>;
  for (const k of SHARED) {
    if (a[k] === undefined) delete b[k];
    else b[k] = a[k];
  }
}

/** A sketch of its own, with nothing in it but the origin, and the drawing's settings. */
function blank(settings: Sketch, origin: Entity): Sketch {
  const sk = { entities: [origin], constraints: [], symbols: [] } as unknown as Sketch;
  shareSettings(settings, sk);
  return sk;
}

/** The sketches of a drawing, each with what is in it. */
export function splitDrawing(all: Sketch): Drawing {
  const infos: SketchInfo[] = all.sketches?.length ? all.sketches.map((i) => ({ ...i })) : [{ id: newId(all, "sketch"), name: "Sketch 1" }];
  const known = new Set(infos.map((i) => i.id));
  const home = (x: object): Id => {
    const t = (x as Tagged).sketch;
    return t !== undefined && known.has(t) ? t : infos[0].id;
  };
  const origin = all.entities.find((e) => e.id === ORIGIN) ?? { id: ORIGIN, type: "point", x: 0, y: 0, standalone: true } as Entity;
  const parts = infos.map((info): Part => {
    const sk = blank(all, origin);
    if (info.color) sk.lineColor = info.color;
    if (info.weight !== undefined) sk.lineWeight = info.weight;
    return { info, sk };
  });
  const byId = new Map(parts.map((p) => [p.info.id, p.sk]));
  // What is in a sketch is told by its tag; inside the sketch it is plain again.
  const untag = <T extends object>(x: T): T => {
    const { sketch: _, ...rest } = x as T & Tagged;
    return rest as T;
  };
  for (const e of all.entities) if (e.id !== ORIGIN) byId.get(home(e))!.entities.push(untag(e));
  for (const c of all.constraints) byId.get(home(c))!.constraints.push(untag(c));
  for (const s of all.symbols) byId.get(home(s))!.symbols.push(untag(s));
  const active = all.active !== undefined && known.has(all.active) ? all.active : infos[0].id;
  return { parts, active };
}

/** The sketch being worked on. */
export function activePart(d: Drawing): Part {
  return d.parts.find((p) => p.info.id === d.active) ?? d.parts[0];
}

/**
 * The drawing as one sketch, each thing in it tagged with the sketch it is
 * in. `active` is the sketch being worked on as it is now: its settings are
 * the drawing's. With `figureOnly`, only the sketches that are in the
 * exported figure, and no tags: the figure as it is exported.
 */
export function mergeDrawing(d: Drawing, active: Sketch, figureOnly = false): Sketch {
  const all = blank(active, active.entities.find((e) => e.id === ORIGIN)!);
  all.nextId = Math.max(...d.parts.map((p) => (p.info.id === d.active ? active : p.sk).nextId));
  for (const part of d.parts) {
    if (figureOnly && part.info.out) continue;
    const sk = part.info.id === d.active ? active : part.sk;
    const tag = <T extends object>(x: T): T => (figureOnly ? x : { ...x, sketch: part.info.id });
    // In the figure, which is one sketch, every plain edge carries its sketch's colour and thickness itself.
    const styled = (e: Entity): Entity => {
      if (!figureOnly || e.type === "point" || e.construction || e.centre || (e.type !== "circle" && (e.arrow || e.element))) return e;
      const out = { ...e };
      if (!out.color && sk.lineColor) out.color = sk.lineColor;
      if (out.weight === undefined && sk.lineWeight !== undefined) out.weight = sk.lineWeight;
      return out;
    };
    for (const e of sk.entities) if (e.id !== ORIGIN) all.entities.push(tag(styled(e)));
    for (const c of sk.constraints) all.constraints.push(tag(c));
    for (const s of sk.symbols) all.symbols.push(tag(s));
  }
  if (!figureOnly) {
    all.sketches = d.parts.map((p) => {
      const sk = p.info.id === d.active ? active : p.sk;
      const info = { ...p.info };
      delete info.color;
      delete info.weight;
      if (sk.lineColor) info.color = sk.lineColor;
      if (sk.lineWeight !== undefined) info.weight = sk.lineWeight;
      return info;
    });
    all.active = d.active;
  }
  return all;
}

/** Where every entity of the drawing is, to look up what projected geometry follows. */
export function entityIndex(d: Drawing, active: Sketch): Map<Id, Entity> {
  const out = new Map<Id, Entity>();
  for (const p of d.parts) for (const e of (p.info.id === d.active ? active : p.sk).entities) out.set(e.id, e);
  return out;
}

/**
 * Brings projected geometry up to where its sources are now. Returns whether
 * anything moved. A projection whose source is gone stays where it was.
 */
export function followSources(sk: Sketch, index: Map<Id, Entity>): boolean {
  let moved = false;
  for (const e of sk.entities) {
    if (!e.ref) continue;
    const src = index.get(e.ref);
    if (!src || src === e) continue;
    if (e.type === "point" && src.type === "point") {
      if (Math.abs(e.x - src.x) > 1e-12 || Math.abs(e.y - src.y) > 1e-12) moved = true;
      e.x = src.x;
      e.y = src.y;
    } else if (e.type === "circle" && src.type === "circle" && Math.abs(e.r - src.r) > 1e-12) {
      e.r = src.r;
      moved = true;
    }
  }
  return moved;
}

/** True when projected geometry has lost its source: the sketch it came from, or the entity in it, was deleted. */
export function isOrphan(index: Map<Id, Entity>, e: Entity): boolean {
  return !!e.ref && !index.has(e.ref);
}

/** The sketch an entity is in, by the entity's id. */
export function partOf(d: Drawing, active: Sketch, id: Id): Part | undefined {
  return d.parts.find((p) => !!entity(p.info.id === d.active ? active : p.sk, id));
}

/** What moving geometry to another sketch did. */
export interface MoveReport {
  /** Curves and points that went. */
  moved: number;
  /** Of those, the curves. */
  curves: number;
  /** Symbols that went: notes, supports, fills and the rest. */
  symbols: number;
  /** Points left where they were, because what stays uses them too, with a copy of each going along. */
  copied: number;
  /** Constraints and symbols that tied what went to what stayed, and were dropped. */
  dropped: number;
}

/**
 * Moves the picked curves and points of the sketch being worked on (`active`)
 * to another sketch of the drawing, with the constraints, dimensions and
 * symbols that are only about them. A point that what stays uses too stays,
 * and a copy of it goes; when the other sketch comes later, the copy is
 * projected from it, so the two stay joined. Projected geometry does not move.
 * Constraints and symbols between what goes and what stays can only be in
 * one sketch, so they are dropped. Null when nothing can go.
 */
export function moveToPart(d: Drawing, active: Sketch, ids: Iterable<Id>, to: Id): MoveReport | null {
  const target = d.parts.find((p) => p.info.id === to);
  const fromIndex = d.parts.findIndex((p) => p.info.id === d.active);
  const toIndex = d.parts.findIndex((p) => p.info.id === to);
  if (!target || toIndex < 0 || to === d.active) return null;
  const picked = new Set(ids);
  picked.delete(ORIGIN);

  const going = active.entities.filter((e) => e.type !== "point" && picked.has(e.id) && !e.ref);
  const goingIds = new Set(going.map((e) => e.id));
  const usedByRest = new Set<Id>();
  for (const e of active.entities) if (e.type !== "point" && !goingIds.has(e.id)) curvePoints(e).forEach((p) => usedByRest.add(p));
  const ends = new Set<Id>(going.flatMap((e) => curvePoints(e as Curve)));
  // Points picked on their own go too, when nothing that stays is built on them.
  for (const id of picked) {
    const e = entity(active, id);
    if (e?.type === "point" && !e.ref && !usedByRest.has(id)) ends.add(id);
  }
  ends.delete(ORIGIN);

  // Each point either goes, or stays and sends a copy.
  const rename = new Map<Id, Id>();
  const copies: Entity[] = [];
  const movedPoints: Id[] = [];
  const index = entityIndex(d, active);
  const indexOf = (id: Id) => d.parts.indexOf(partOf(d, active, id) ?? d.parts[fromIndex]);
  for (const id of ends) {
    const p = entity(active, id);
    if (p?.type !== "point") continue;
    if (!p.ref && !usedByRest.has(id)) {
      movedPoints.push(id);
      continue;
    }
    const source = p.ref && index.has(p.ref) ? p.ref : id;
    // Projected from the very sketch it goes to: there it is that sketch's own point.
    if (p.ref && target.sk.entities.some((e) => e.id === p.ref)) {
      rename.set(id, p.ref);
      continue;
    }
    const copy: Point = { id: newId(active, "point"), type: "point", x: p.x, y: p.y };
    // Joined to what it was copied from where the rule of sketches allows: projected from an earlier sketch.
    if (indexOf(source) < toIndex) copy.ref = source;
    copies.push(copy);
    rename.set(id, copy.id);
  }

  const there = new Set<Id>([ORIGIN, ...goingIds, ...movedPoints, ...rename.keys()]);
  const own = new Set<Id>([...goingIds, ...movedPoints]);
  /** Whether a constraint or symbol naming these goes along: all of them are there, and it is about what goes, or was picked itself. */
  const goes = (refs: Id[], pickedItself: boolean) => refs.every((r) => there.has(r)) && (pickedItself || refs.some((r) => own.has(r)));
  const swap = <T>(x: T): T => JSON.parse(JSON.stringify(x), (key, v) =>
    typeof v === "string" && rename.has(v) && !TEXT_KEYS.has(key) ? rename.get(v) : v);

  const constraintsGoing = active.constraints.filter((c) => c.type !== "sameValue" && goes(constraintRefs(c), picked.has(c.id)));
  const dimsGoing = new Set(constraintsGoing.map((c) => c.id));
  const sameGoing = active.constraints.filter((c) => c.type === "sameValue" && dimsGoing.has(c.a) && dimsGoing.has(c.b));
  const symbolsGoing = active.symbols.filter((s) => goes(symbolRefs(s), picked.has(s.id)));
  if (!going.length && !movedPoints.length && !symbolsGoing.length && !constraintsGoing.length) return null;

  const before = active.constraints.length + active.symbols.length;
  target.sk.entities.push(...copies, ...active.entities.filter((e) => movedPoints.includes(e.id)), ...going.map(swap));
  target.sk.constraints.push(...[...constraintsGoing, ...sameGoing].map(swap));
  const landed = new Set([...goingIds, ...target.sk.entities.map((e) => e.id)]);
  for (const s of symbolsGoing.map(swap)) {
    if (s.type === "fill") s.holes = s.holes.filter((h) => landed.has(h));
    target.sk.symbols.push(s);
  }
  remove(active, [...goingIds, ...movedPoints, ...constraintsGoing.map((c) => c.id), ...sameGoing.map((c) => c.id), ...symbolsGoing.map((s) => s.id)]);
  // A fill left behind loses holes that went; that is all remove() changes on its own.
  const after = active.constraints.length + active.symbols.length;
  target.sk.nextId = Math.max(target.sk.nextId, active.nextId);
  return {
    moved: going.length + movedPoints.length,
    curves: going.length,
    symbols: symbolsGoing.length,
    copied: copies.length,
    dropped: before - after - constraintsGoing.length - sameGoing.length - symbolsGoing.length,
  };
}

/** Keys that hold text, never ids, in what is moved between sketches. */
const TEXT_KEYS = new Set(["label", "text", "name", "src", "color", "tex"]);

// ---- all the sketches at once ---------------------------------------------
//
// Worked on together, the sketches of a drawing are one sketch, tagged as the
// file is, and solved as one: projected geometry is held to its source there,
// not fixed. What is drawn or constrained across sketches is put back into
// single sketches after each change, by the rule that keeps a drawing one that
// can be worked on a sketch at a time: a thing is in the latest sketch of what
// it is about, and what it uses of earlier sketches it uses as a projection.

/** What putting a drawing worked on together back into its sketches did. */
export interface SettleReport {
  /** Dimensions held equal across two sketches, which the sketches cannot hold, so no longer equal. */
  dropped: number;
}

/** The sketch something is in, by the order of the drawing: -1 when it is in none yet. */
function rankBy(order: Id[]): (x: object | undefined) => number {
  const rank = new Map(order.map((id, i) => [id, i] as const));
  return (x) => {
    const t = (x as Tagged | undefined)?.sketch;
    return t !== undefined && rank.has(t) ? rank.get(t)! : -1;
  };
}

/** Puts a curve on other points: those `to` gives for its own. */
function repoint(e: Curve, to: (id: Id) => Id): void {
  switch (e.type) {
    case "line": e.p1 = to(e.p1); e.p2 = to(e.p2); break;
    case "circle": e.c = to(e.c); break;
    case "arc": e.c = to(e.c); e.p1 = to(e.p1); e.p2 = to(e.p2); break;
    case "bezier": e.p1 = to(e.p1); e.c1 = to(e.c1); e.c2 = to(e.c2); e.p2 = to(e.p2); break;
    case "spline": e.pts = e.pts.map(to); break;
  }
}

/** A constraint or symbol with some of the entities it is about swapped for others. */
function swapIds<T>(x: T, swap: Map<Id, Id>): T {
  return JSON.parse(JSON.stringify(x), (key, v) =>
    typeof v === "string" && swap.has(v) && !TEXT_KEYS.has(key) && !OWN_KEYS.has(key) ? swap.get(v) : v);
}

/** Keys that name a thing itself, or the sketch it is in, never what it is about. */
const OWN_KEYS = new Set(["id", "ref", "sketch"]);

/**
 * Puts what was drawn, constrained or moved while every sketch was worked on
 * together (`all`, tagged, its sketches in `order`) back into single sketches,
 * in place:
 * - a new curve goes to `target`, the sketch new geometry goes to, or to a
 *   later sketch it is drawn from; a new point goes with the first curve on it;
 * - a constraint or symbol goes to the latest sketch of what it is about;
 * - what anything uses of an earlier sketch it uses as a projection, made the
 *   first time it is needed and removed once nothing needs it;
 * - a curve on a point of a later sketch gets a point of its own, held to that
 *   one by a constraint in the later sketch.
 * Nothing moves: a projection lies on its source.
 */
export function settleTogether(all: Sketch, order: Id[], target: Id): SettleReport {
  const home = rankBy(order);
  const put = (x: object, r: number) => { (x as Tagged).sketch = order[r]; };
  const here = Math.max(0, order.indexOf(target));
  const byId = new Map<Id, Entity>(all.entities.map((e) => [e.id, e]));
  const rankOf = (id: Id) => (id === ORIGIN ? -1 : home(byId.get(id)));

  // New curves: in the sketch new geometry goes to, or a later one they are drawn from.
  for (const e of all.entities) {
    if (e.type === "point" || home(e) >= 0) continue;
    put(e, Math.max(here, ...curvePoints(e).map(rankOf)));
  }
  // New points: with the first curve on them, or on their own in the sketch new geometry goes to.
  const first = new Map<Id, number>();
  for (const e of all.entities) {
    if (e.type !== "point") for (const p of curvePoints(e)) first.set(p, Math.min(first.get(p) ?? Infinity, home(e)));
  }
  for (const e of all.entities) if (e.type === "point" && e.id !== ORIGIN && home(e) < 0) put(e, first.get(e.id) ?? here);

  /** What projected geometry is projected from, all the way back. */
  const root = (id: Id): Id => {
    let e = byId.get(id);
    for (let n = 0; e?.ref && n < 64; n++) {
      const src = byId.get(e.ref);
      if (!src || src.type !== e.type || home(src) >= home(e)) break;
      e = src;
    }
    return e?.id ?? id;
  };
  // The projections each sketch has, to use again before making more.
  const copies = new Map<string, Id>();
  for (const e of all.entities) {
    if (e.ref && byId.get(e.ref)?.type === e.type) {
      for (const k of [`${home(e)}:${e.ref}`, `${home(e)}:${root(e.ref)}`]) if (!copies.has(k)) copies.set(k, e.id);
    }
  }
  /** What stands for an entity of an earlier sketch in sketch `r`: its projection there, made if there is none. */
  const local = (id: Id, r: number): Id => {
    if (id === ORIGIN) return id;
    const src = byId.get(root(id));
    if (!src || home(src) === r) return src?.id ?? id;
    const key = `${r}:${src.id}`;
    const had = copies.get(key);
    if (had) return had;
    let made: Entity;
    switch (src.type) {
      case "point": made = addPoint(all, src.x, src.y); break;
      case "line": made = addLine(all, local(src.p1, r), local(src.p2, r)); break;
      case "circle": made = addCircle(all, local(src.c, r), src.r); break;
      case "arc": made = addArc(all, local(src.c, r), local(src.p1, r), local(src.p2, r)); break;
      case "bezier": made = addBezier(all, local(src.p1, r), local(src.c1, r), local(src.c2, r), local(src.p2, r)); break;
      case "spline": made = addSpline(all, src.pts.map((p) => local(p, r)), !!src.closed); break;
    }
    made.ref = src.id;
    if (made.type !== "point") {
      made.construction = true;
      made.auto = true;
    }
    put(made, r);
    byId.set(made.id, made);
    copies.set(key, made.id);
    return made.id;
  };

  // Curves on points of other sketches.
  const joins: Constraint[] = [];
  for (const e of [...all.entities]) {
    if (e.type === "point") continue;
    const r = home(e);
    const swap = new Map<Id, Id>();
    for (const p of curvePoints(e)) {
      const pr = rankOf(p);
      if (pr < 0 || pr === r || swap.has(p)) continue;
      if (pr < r) swap.set(p, local(p, r));
      else if (rankOf(root(p)) >= 0 && rankOf(root(p)) <= r) swap.set(p, local(root(p), r));
      else {
        // On a point of a later sketch: a point of its own here, held to that one there.
        const q = byId.get(p) as Point;
        const own = addPoint(all, q.x, q.y);
        put(own, r);
        byId.set(own.id, own);
        swap.set(p, own.id);
        joins.push({ id: newId(all, "constraint"), type: "coincident", a: own.id, b: p });
      }
    }
    if (swap.size) repoint(e, (id) => swap.get(id) ?? id);
  }
  all.constraints.push(...joins);

  // Constraints and symbols: in the latest sketch of what they are about.
  // Something already in a sketch stays there when what is later is only a projection of what is there.
  const settle = <T extends object>(x: T, refs: Id[]): T => {
    const own = home(x);
    const upstream = (id: Id) => {
      const pr = rankOf(id), rr = rankOf(root(id));
      return own >= 0 && pr > own && rr >= 0 && rr <= own;
    };
    let r = own;
    for (const id of refs) r = Math.max(r, upstream(id) ? own : rankOf(id));
    if (r < 0) r = here;
    const swap = new Map<Id, Id>();
    for (const id of refs) {
      const pr = rankOf(id);
      if (pr >= 0 && pr < r) swap.set(id, local(id, r));
      else if (pr > r) swap.set(id, local(root(id), r));
    }
    const out = swap.size ? swapIds(x, swap) : x;
    put(out, r);
    return out;
  };
  all.constraints = all.constraints.map((c) => (c.type === "sameValue" ? c : settle(c, constraintRefs(c))));
  all.symbols = all.symbols.map((s) => settle(s, symbolRefs(s)));
  // Equal dimensions: in the sketch both are in. Two sketches cannot hold them equal.
  const where = new Map(all.constraints.map((c) => [c.id, home(c)] as const));
  let dropped = 0;
  all.constraints = all.constraints.filter((c) => {
    if (c.type !== "sameValue") return true;
    const a = where.get(c.a), b = where.get(c.b);
    if (a === undefined || b === undefined) return true;
    if (a !== b) {
      dropped++;
      return false;
    }
    put(c, a);
    return true;
  });

  // Projections made for something that is gone.
  const used = new Set<Id>();
  for (const c of all.constraints) if (c.type !== "sameValue") constraintRefs(c).forEach((id) => used.add(id));
  for (const s of all.symbols) symbolRefs(s).forEach((id) => used.add(id));
  const gone = new Set<Id>();
  for (const e of all.entities) if (e.type !== "point" && e.auto && !used.has(e.id)) gone.add(e.id);
  for (const e of all.entities) if (e.type !== "point" && !gone.has(e.id)) curvePoints(e).forEach((p) => used.add(p));
  for (const e of all.entities) if (e.type === "point" && e.ref && !e.standalone && !used.has(e.id)) gone.add(e.id);
  if (gone.size) all.entities = all.entities.filter((e) => !gone.has(e.id));
  return { dropped };
}

/** What moving geometry to another sketch, while every sketch is worked on together, did. */
export interface TogetherMove {
  curves: number;
  points: number;
  symbols: number;
}

/**
 * Moves picked curves, points and symbols of a drawing worked on together to
 * the sketch `to`, with the constraints and symbols that are only about what
 * moves. Points go to the first sketch of the curves on them. Run
 * settleTogether after it: what ties what moved to what stayed is kept, by
 * projection. Projected geometry does not move. Null when nothing can go.
 */
export function moveTogether(all: Sketch, order: Id[], ids: Iterable<Id>, to: Id): TogetherMove | null {
  const r = order.indexOf(to);
  if (r < 0) return null;
  const home = rankBy(order);
  const put = (x: object) => { (x as Tagged).sketch = to; };
  const picked = new Set(ids);
  picked.delete(ORIGIN);
  const byId = new Map<Id, Entity>(all.entities.map((e) => [e.id, e]));

  const going = all.entities.filter((e): e is Curve => e.type !== "point" && picked.has(e.id) && !e.ref);
  let curves = 0;
  for (const e of going) {
    if (home(e) !== r) curves++;
    put(e);
  }
  const users = new Map<Id, Curve[]>();
  for (const e of all.entities) if (e.type !== "point") for (const p of curvePoints(e)) users.set(p, [...(users.get(p) ?? []), e]);
  const ends = new Set<Id>(going.flatMap((e) => curvePoints(e)));
  for (const id of picked) if (byId.get(id)?.type === "point" && !users.get(id)?.length) ends.add(id);
  ends.delete(ORIGIN);
  const moved = new Set<Id>(going.map((e) => e.id));
  // What goes uses projections of this sketch, or of one before it: there it uses their sources.
  const root = (id: Id) => {
    let e = byId.get(id);
    for (let n = 0; e?.ref && byId.get(e.ref)?.type === e.type && n < 64; n++) e = byId.get(e.ref);
    return e;
  };
  for (const id of ends) {
    const p = byId.get(id), src = root(id);
    if (p?.ref && src && src !== p && home(src) >= 0 && home(src) <= r) moved.add(id);
  }
  let points = 0;
  for (const id of ends) {
    const p = byId.get(id);
    if (p?.type !== "point" || p.ref) continue;
    const on = users.get(id) ?? [];
    const first = on.length ? Math.min(...on.map(home)) : r;
    if (first !== r) continue;
    if (home(p) !== r) points++;
    put(p);
    moved.add(id);
  }

  // A projection of what is in that sketch, or in one before it, is no reason to stay.
  const upstream = (id: Id) => {
    const e = byId.get(id), src = root(id);
    return !!e?.ref && !!src && src !== e && home(src) >= 0 && home(src) <= r;
  };
  const about = (refs: Id[]) => {
    const own = refs.filter((id) => id !== ORIGIN);
    return own.some((id) => moved.has(id)) && own.every((id) => moved.has(id) || upstream(id));
  };
  const goes = new Set<Id>();
  for (const c of all.constraints) if (c.type !== "sameValue" && (picked.has(c.id) || about(constraintRefs(c)))) goes.add(c.id);
  for (const c of all.constraints) {
    if (goes.has(c.id) || (c.type === "sameValue" && goes.has(c.a) && goes.has(c.b))) put(c);
  }
  let symbols = 0;
  for (const s of all.symbols) {
    if (!picked.has(s.id) && !about(symbolRefs(s))) continue;
    if (home(s) !== r) symbols++;
    put(s);
  }
  if (!curves && !points && !symbols && !goes.size) return null;
  return { curves, points, symbols };
}
