// The values of the drawing's parameters, where formulas look them up. A
// drawing is open one at a time, in the app and in the command-line tool
// alike, so they are kept here once rather than handed down to every place
// a formula is worked out.

let values = new Map<string, number>();
let keys = new Set<string>();
let version = 0;

/** Puts in the parameters' values, by key. */
export function setParamValues(next: Iterable<[string, number]>): void {
  const map = new Map(next);
  const sameKeys = map.size === keys.size && [...map.keys()].every((k) => keys.has(k));
  values = map;
  if (!sameKeys) {
    keys = new Set(map.keys());
    version++;
  }
}

/** A parameter's value; NaN for one there isn't. */
export function paramValue(key: string): number {
  return values.get(key) ?? NaN;
}

/** The keys of the parameters there are. */
export function paramKeys(): ReadonlySet<string> {
  return keys;
}

/** Goes up whenever the set of keys changes, so formulas read before can be read again. */
export function paramKeysVersion(): number {
  return version;
}
