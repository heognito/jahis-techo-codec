/**
 * Formats and checks a file that Claude Code has just edited. `.claude/settings.json` runs it as a `PostToolUse` hook,
 * with a description of the edit as JSON on the standard input.
 *
 * Exit code 2 shows the standard error to the agent, so that it can fix the problem at once. The edit itself stays.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { isAbsolute, join, relative } from "node:path";
import { json } from "node:stream/consumers";

const root = join(import.meta.dirname, "..");
const { tool_input: input } = (await json(process.stdin)) as { tool_input?: { file_path?: string } };
const path = input?.file_path;

// An agent can also edit files elsewhere, such as its notes. They do not follow the rules of this repository.
const file = path ? relative(root, path) : "";
if (!file || file.startsWith("..") || isAbsolute(file) || !existsSync(join(root, file))) process.exit(0);

if (!existsSync(join(root, "node_modules"))) {
  // Not 2, because it is not a problem of the edit.
  console.error("The file was not formatted or checked. Run `npm ci` first.");
  process.exit(1);
}

/** Runs a script with Node.js, without a shell, so that no file name can be read as a command. */
function run(...args: string[]): string {
  const { status, stdout, stderr } = spawnSync(process.execPath, args, { cwd: root, encoding: "utf8" });
  return status === 0 ? "" : `${stdout}${stderr}`.trim() || `${args[0]} failed`;
}

const problems = [run("node_modules/prettier/bin/prettier.cjs", "--write", "--ignore-unknown", "--", file)];
// A file that Prettier cannot read has a syntax error. Other tools would only repeat it.
if (!problems[0]) {
  if (/\.[jt]s$/.test(file)) problems.push(run("node_modules/eslint/bin/eslint.js", "--no-warn-ignored", "--", file));
  if (file.endsWith(".md")) problems.push(run("scripts/check-docs.ts", file));
}
const report = problems.filter(Boolean).join("\n");
if (report) {
  console.error(`${file} was saved, but has problems:\n${report}`);
  process.exit(2);
}
