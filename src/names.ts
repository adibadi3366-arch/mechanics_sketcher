// Names of parameters, as mechcalc has them. A name is typed as LaTeX (a,
// \alpha, A_x, F_{AB}, \dot{x}) and goes by its key everywhere else: the
// same name written plainly (a, alpha, A_x, F_AB, x_dot). These rules are
// mechcalc's (mechcalc/src/mechcalc/names.py), so a name typed in a drawing
// and in a LaTeX document is the same name.

const GREEK = new Set([
  "alpha", "beta", "gamma", "delta", "epsilon", "varepsilon", "zeta", "eta",
  "theta", "vartheta", "iota", "kappa", "lambda", "mu", "nu", "xi", "rho",
  "varrho", "sigma", "varsigma", "tau", "upsilon", "phi", "varphi", "chi",
  "psi", "omega", "Gamma", "Delta", "Theta", "Lambda", "Xi", "Sigma",
  "Upsilon", "Phi", "Psi", "Omega",
]);
/** Accents that make a name of their own: \dot{x} is x_dot. */
const MODIFIERS = new Set(["dot", "ddot", "bar", "hat", "tilde", "vec"]);
/** Font commands round a name, which don't change which name it is. */
const FONTS = new Set(["mathrm", "mathit", "mathbf", "boldsymbol", "mathsf", "bm"]);

export interface Name {
  base: string;
  sub: string;
  mods: string[];
  primes: number;
  /** Where it starts and ends in what it was read from. */
  start: number;
  end: number;
}

export function nameKey(n: Pick<Name, "base" | "sub" | "mods" | "primes">): string {
  return n.base + (n.sub ? `_${n.sub}` : "") + n.mods.map((m) => `_${m}`).join("") + "_prime".repeat(n.primes);
}

function cleanSub(text: string): string {
  return text.replace(/\\(mathrm|mathit|mathbf|boldsymbol|mathsf|bm|text|operatorname)(?![A-Za-z])/g, "").replace(/[^A-Za-z0-9]/g, "");
}

/** The argument at s[i]: a braced group without its braces, or one token. */
function group(s: string, i: number): [string, number] {
  while (s[i] === " ") i++;
  if (i >= s.length) return ["", i];
  if (s[i] === "{") {
    let depth = 0;
    for (let j = i; j < s.length; j++) {
      if (s[j] === "\\") { j++; continue; }
      if (s[j] === "{") depth++;
      else if (s[j] === "}" && --depth === 0) return [s.slice(i + 1, j), j + 1];
    }
    return ["", s.length];
  }
  if (s[i] === "\\") {
    const m = /^\\([A-Za-z]+|.)/.exec(s.slice(i))!;
    return [m[0], i + m[0].length];
  }
  return [s[i], i + 1];
}

/** The name that starts at s[i], or null. */
export function readName(s: string, i: number): Name | null {
  const start = i;
  let n: Name | null = null;
  const blank = (base: string): Name => ({ base, sub: "", mods: [], primes: 0, start, end: i });
  if (/[A-Za-z]/.test(s[i] ?? "")) {
    n = blank(s[i]);
    i++;
  } else if (s[i] === "\\") {
    const m = /^\\([A-Za-z]+)/.exec(s.slice(i));
    if (!m) return null;
    const cmd = m[1];
    let j = i + m[0].length;
    if (GREEK.has(cmd)) {
      n = blank(cmd);
      i = j;
    } else if (MODIFIERS.has(cmd)) {
      const [arg, k] = group(s, j);
      const t = arg.trim();
      const inner = t ? readName(t, 0) : null;
      if (!inner || inner.end !== t.length) return null;
      n = { ...inner, mods: [...inner.mods, cmd], start };
      i = k;
    } else if (FONTS.has(cmd)) {
      const [arg, k] = group(s, j);
      const t = arg.trim();
      const letters = arg.replace(/[^A-Za-z0-9]/g, "");
      if (!/^[A-Za-z]/.test(letters)) return null;
      const inner = readName(t, 0);
      n = inner && inner.end === t.length ? { ...inner, start } : blank(letters);
      i = k;
      j = k;
    } else return null;
  }
  if (!n) return null;
  // What follows a name and belongs to it: a subscript and primes.
  for (let round = 0; round < 3; round++) {
    let k = i;
    while (s[k] === " ") k++;
    if (s[k] === "_" && !n.sub) {
      const [arg, after] = group(s, k + 1);
      n.sub = cleanSub(arg);
      i = after;
    } else if (s[k] === "'") {
      n.primes++;
      i = k + 1;
    } else if (s.startsWith("^\\prime", k) || s.startsWith("^{\\prime}", k)) {
      n.primes++;
      i = k + (s.startsWith("^\\prime", k) ? 7 : 9);
    } else break;
  }
  n.end = i;
  return n;
}

/** The key of a name typed on its own, or null when it isn't one name. */
export function keyOf(text: string): string | null {
  const t = text.trim().replace(/^\$+|\$+$/g, "").trim();
  if (!t) return null;
  const n = readName(t, 0);
  if (n && n.end === t.length) return nameKey(n);
  // A key typed as it is: alpha, M_max, x_dot.
  return /^[A-Za-z][A-Za-z0-9_]*$/.test(t) ? t : null;
}

/** LaTeX for a key that came without its own: alpha is \alpha, F_AB is F_{AB}. */
export function keyTex(key: string): string {
  const parts = key.split("_");
  const base = parts[0];
  const rest = parts.slice(1);
  const mods: string[] = [];
  while (rest.length && (MODIFIERS.has(rest[rest.length - 1]) || rest[rest.length - 1] === "prime")) mods.unshift(rest.pop()!);
  let tex = GREEK.has(base) ? `\\${base}` : base;
  if (rest.length) {
    const sub = rest.join("");
    tex += `_${sub.length === 1 ? sub : `{${sub}}`}`;
  }
  for (const m of mods) tex = m === "prime" ? `${tex}'` : `\\${m}{${tex}}`;
  return tex;
}

/**
 * The names in a formula that are among `known`, each swapped for #0, #1,
 * …; returns the formula so marked and the keys in the order of their
 * numbers. A run of letters that is a function's name (sin, sqrt) is left
 * alone, and so is a command that isn't a name (\frac, \cdot).
 */
export function markNames(src: string, known: ReadonlySet<string>, functions: ReadonlySet<string>): { text: string; keys: string[] } {
  const keys: string[] = [];
  const mark = (key: string) => {
    let k = keys.indexOf(key);
    if (k < 0) k = keys.push(key) - 1;
    return ` #${k} `;
  };
  let out = "";
  for (let i = 0; i < src.length;) {
    const ch = src[i];
    if (/[A-Za-z]/.test(ch)) {
      // A whole word first: a function's name, or a key typed as it is.
      const word = /^[A-Za-z][A-Za-z0-9_]*/.exec(src.slice(i))![0];
      const letters = /^[A-Za-z]+/.exec(word)![0];
      if (functions.has(letters.toLowerCase())) { out += letters; i += letters.length; continue; }
      if (word.length > 1 && known.has(word)) { out += mark(word); i += word.length; continue; }
      const n = readName(src, i);
      if (n && known.has(nameKey(n))) { out += mark(nameKey(n)); i = n.end; continue; }
      out += ch;
      i++;
      continue;
    }
    if (ch === "\\") {
      const n = readName(src, i);
      if (n && known.has(nameKey(n))) { out += mark(nameKey(n)); i = n.end; continue; }
      const m = /^\\([A-Za-z]+|.)/.exec(src.slice(i));
      const cmd = m ? m[0] : "\\";
      out += cmd;
      i += cmd.length;
      continue;
    }
    out += ch;
    i++;
  }
  return { text: out, keys };
}
