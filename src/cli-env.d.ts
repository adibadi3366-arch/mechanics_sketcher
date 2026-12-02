// The little of Node the command-line tool (cli.ts) uses. The project has
// no Node types on purpose: they would change what browser code compiles to
// (setTimeout, for one, would return an object instead of a number).
declare module "node:fs" {
  export function readFileSync(path: string, encoding: "utf8"): string;
  export function writeFileSync(path: string, data: string, encoding: "utf8"): void;
}
declare module "node:path" {
  export function basename(path: string): string;
}
declare const process: { argv: string[]; exit(code: number): never };
