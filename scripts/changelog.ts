import { readFileSync } from "node:fs";

/** Both languages of the changelog. The English one comes first, because it is the main one. */
export const CHANGELOGS = ["CHANGELOG.md", "CHANGELOG.ja.md"] as const;

/**
 * Reads the notes of one version, without its heading.
 * @returns `null` when the version is missing, has no release date yet, or has no notes
 */
export function readNotes(file: string, version: string): string | null {
  const lines = readFileSync(new URL(`../${file}`, import.meta.url), "utf8").split("\n");
  const start = lines.findIndex((line) => line.startsWith(`## [${version}] - `));
  if (start < 0 || !/ - \d{4}-\d{2}-\d{2}$/.test(lines[start]!)) return null;
  const length = lines.slice(start + 1).findIndex((line) => line.startsWith("## "));
  const notes = lines.slice(start + 1, length < 0 ? undefined : start + 1 + length);
  return notes.join("\n").trim() || null;
}
