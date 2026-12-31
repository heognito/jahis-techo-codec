/**
 * Prints the text of a GitHub release, taken from the changelogs. Used by the release workflow.
 * Also checks that a tag and `package.json` agree.
 *
 * Usage: npm run --silent release:notes -- v1.0.0
 */
import packageJson from "../package.json" with { type: "json" };
import { CHANGELOGS, readNotes } from "./changelog.ts";

const [tag] = process.argv.slice(2);
if (tag !== `v${packageJson.version}`) {
  throw new Error(`The tag is ${tag ?? "missing"}, but package.json has version ${packageJson.version}.`);
}
const [english, japanese] = CHANGELOGS.map((file) => {
  const notes = readNotes(file, packageJson.version);
  if (!notes) throw new Error(`${file} has no dated notes for ${packageJson.version}.`);
  return notes;
});
console.log(`${english}\n\n<details>\n<summary>日本語</summary>\n\n${japanese}\n\n</details>`);
