/** Enables the hooks in `.githooks/`. Does nothing outside a git repository of its own, such as in an archive. */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

const root = new URL("..", import.meta.url);
if (existsSync(new URL(".git", root))) execFileSync("git", ["config", "core.hooksPath", ".githooks"], { cwd: root });
