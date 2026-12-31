/**
 * Checks the documents: each one exists in English and Japanese, both link to each other at the top, the headings
 * have the same structure, relative links lead to a file and heading that exist, and Mermaid diagrams can be drawn.
 *
 * With files as arguments, it checks only the links and diagrams in them. The two languages are not compared then,
 * because someone who is still writing has changed only one of them. Files that are not documents are ignored.
 */
import { existsSync, globSync, readFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { lintMarkdown } from "@mermaid-lint/core";

const root = join(import.meta.dirname, "..");
/** Read only by agents and tools, so they are in English alone. */
const ENGLISH_ONLY = /(^|\/)(CLAUDE|AGENTS|SKILL)\.md$|^\.copilot-|^\.github\//;

const files = globSync("**/*.md", { cwd: root, exclude: ["node_modules/**", "dist/**", "**/*.local.md"] })
  .concat(globSync("{.claude,.github}/**/*.md", { cwd: root }), globSync(".*.md", { cwd: root }))
  .filter((file, index, all) => all.indexOf(file) === index);
const read = (file: string) => readFileSync(join(root, file), "utf8");
/** Removes code, where `#` and `[]()` mean something else. */
const withoutCode = (text: string) => text.replace(/^(`{3,})[^\n]*\n[\s\S]*?^\1$/gm, "").replace(/`[^`\n]*`/g, "x");
const headingsOf = (text: string) =>
  [...text.replace(/^(`{3,})[^\n]*\n[\s\S]*?^\1$/gm, "").matchAll(/^(#+) (.+)$/gm)].map(([, marks, title]) => ({
    level: marks!.length,
    // The anchor GitHub gives to a heading.
    anchor: title!
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, "")
      .replace(/\s/g, "-"),
  }));

const given = process.argv.slice(2).map((path) => relative(root, resolve(path)));
const targets = given.length > 0 ? files.filter((file) => given.includes(file)) : files;

const problems: string[] = [];
for (const file of targets) {
  const text = read(file);
  if (given.length === 0 && !ENGLISH_ONLY.test(file)) {
    const isJapanese = file.endsWith(".ja.md");
    const other = isJapanese ? file.replace(/\.ja\.md$/, ".md") : file.replace(/\.md$/, ".ja.md");
    const expected = isJapanese ? `[English](${basename(other)}) | 日本語` : `English | [日本語](${basename(other)})`;
    if (!existsSync(join(root, other))) problems.push(`${file}: ${other} does not exist`);
    else if (
      JSON.stringify(headingsOf(text).map((one) => one.level)) !==
      JSON.stringify(headingsOf(read(other)).map((one) => one.level))
    ) {
      problems.push(`${file}: the headings do not match ${other}`);
    }
    if (!text.split("\n").slice(0, 5).includes(expected)) problems.push(`${file}: "${expected}" is missing at the top`);
  }
  for (const [, link] of withoutCode(text).matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^[a-z]+:/.test(link!)) continue;
    const [path, anchor] = decodeURIComponent(link!).split("#") as [string, string?];
    const target = path ? join(dirname(join(root, file)), path) : join(root, file);
    if (!existsSync(target)) problems.push(`${file}: ${link} does not exist`);
    else if (anchor && !headingsOf(read(relative(root, target))).some((one) => one.anchor === anchor)) {
      problems.push(`${file}: ${link} has no such heading`);
    }
  }
  // Prettier formats diagrams, but leaves a broken one as it is without an error.
  for (const { line, message } of await lintMarkdown(file, text)) problems.push(`${file}:${line}: ${message}`);
}
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`Checked ${targets.length} documents.`);
