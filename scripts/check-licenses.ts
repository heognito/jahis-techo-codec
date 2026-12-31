/**
 * Checks the licenses. The rules are in docs/licenses.md.
 *
 * - The package has no runtime dependencies, so nothing of others is distributed with it.
 * - Every development dependency in the lock file has a license that was reviewed.
 */
import { readFileSync } from "node:fs";
import lock from "../package-lock.json" with { type: "json" };
import packageJson from "../package.json" with { type: "json" };

/** Reviewed licenses. They allow using a tool without conditions on the code it is used for. */
const REVIEWED = new Set([
  "MIT",
  "ISC",
  "Apache-2.0",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "0BSD",
  "BlueOak-1.0.0",
  "Python-2.0",
  "CC0-1.0",
]);

/**
 * Packages that do not name their license in `package.json`, with the license whose text they include.
 * Read the text yourself before adding one.
 */
const NAMED_BY_TEXT: ReadonlyMap<string, { license: string; title: string }> = new Map([
  ["node_modules/@mermaid-lint/core", { license: "MIT", title: "MIT License" }],
  ["node_modules/@mermaid-lint/prettier-plugin", { license: "MIT", title: "MIT License" }],
]);

/** Finds the license of a package. Checks each time that a text named above is still the same license. */
function licenseOf(path: string, declared: string | undefined): string {
  if (declared) return declared;
  const known = NAMED_BY_TEXT.get(path);
  if (!known) return "no license";
  const text = readFileSync(new URL(`../${path}/LICENSE`, import.meta.url), "utf8");
  return text.startsWith(known.title) ? known.license : "changed license";
}

/** Accepts `A OR B` when one is reviewed, and `A AND B` when all are. */
const isReviewed = (license: string): boolean =>
  license
    .replace(/[()]/g, "")
    .split(" OR ")
    .some((choice) => choice.split(" AND ").every((one) => REVIEWED.has(one.trim())));

const problems: string[] = [];
for (const field of ["dependencies", "optionalDependencies", "peerDependencies", "bundleDependencies"]) {
  if (field in packageJson) problems.push(`package.json has ${field}. This package must have none.`);
}

const counts = new Map<string, number>();
for (const [path, entry] of Object.entries(lock.packages as Record<string, { license?: string }>)) {
  if (path === "") continue;
  const license = licenseOf(path, entry.license);
  counts.set(license, (counts.get(license) ?? 0) + 1);
  if (!isReviewed(license)) problems.push(`${path.replace(/^.*node_modules\//, "")}: ${license} is not reviewed`);
}
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log([...counts].map(([license, count]) => `${license}: ${count}`).join("\n"));
