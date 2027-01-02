/**
 * Tags the version in `package.json` and pushes the tag. `main` only changes through pull requests, so the release
 * commit must already be merged. The push starts the release workflow, which makes a draft release and
 * publishes to npm.
 *
 * Usage: npm run release:tag             check everything and show what would happen
 *        npm run release:tag -- --push   also create the tag and push it
 */
import { execFileSync } from "node:child_process";
import packageJson from "../package.json" with { type: "json" };
import { CHANGELOGS, readNotes } from "./changelog.ts";

const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8" }).trim();

function stop(reason: string): never {
  console.error(`Not released: ${reason}`);
  process.exit(1);
}

const { version } = packageJson;
const tag = `v${version}`;

if (git("branch", "--show-current") !== "main") stop("the current branch is not main.");
if (git("status", "--porcelain")) stop("there are changes that are not committed.");
if (git("tag", "--list", tag)) stop(`the tag ${tag} already exists.`);
for (const file of CHANGELOGS) if (!readNotes(file, version)) stop(`${file} has no dated notes for ${version}.`);
git("fetch", "--quiet", "origin");
if (git("ls-remote", "--tags", "origin", `refs/tags/${tag}`)) stop(`the tag ${tag} already exists on origin.`);
if (git("rev-parse", "HEAD") !== git("rev-parse", "refs/remotes/origin/main")) {
  stop("main is not the same as origin/main. Merge the pull request of the release, and pull.");
}

const commit = git("log", "-1", "--format=%h %s");
if (!process.argv.includes("--push")) {
  console.log(`Ready to tag ${tag} at "${commit}" and push the tag to ${git("remote", "get-url", "origin")}.`);
  console.log("Run `npm run release:tag -- --push` to do it. This also publishes to npm, which cannot be undone.");
  process.exit(0);
}

git("tag", "--annotate", tag, "--message", tag);
try {
  execFileSync("git", ["push", "origin", `refs/tags/${tag}`], { stdio: "inherit" });
} catch {
  git("tag", "--delete", tag);
  stop("the push failed, so the local tag was removed.");
}
console.log(`Pushed ${tag}. The release workflow now runs the checks, creates a draft release and publishes to npm.`);
