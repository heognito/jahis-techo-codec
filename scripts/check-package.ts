/**
 * Packs the package, installs it in an empty project, and uses it from there with types.
 * This finds missing files and broken exports, which tests on `src/` cannot.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const root = join(import.meta.dirname, "..");
const project = mkdtempSync(join(tmpdir(), "jahis-techo-codec-"));

/** Uses the types, and the README example in short. */
const CONSUMER = `
import { isJahisTc, JahisTcError, parse, type Notebook } from "jahis-techo-codec";
import { encode, type NotebookInput } from "jahis-techo-codec/experimental";
const input: NotebookInput = {
  direction: "patient_to_provider",
  patient: { name: "A", sex: "male", birthDate: "1980-01-01" },
};
const blob = new Blob([encode(input)]); // Needs the exact type of the bytes.
if (blob.size !== encode(input).length) throw new Error("unexpected result");
if (parse(encode(input)).patient?.birthDate !== "1980-01-01") throw new Error("unexpected result");
const payload: Uint8Array = new TextEncoder().encode("JAHISTC08,1\\r\\n5,20260401,1\\r\\n201,1,A,1.5,g,1,,1\\r\\n");
const notebook: Notebook = parse(payload);
const amount: string | null | undefined = notebook.records[0]?.medications[0]?.doseAmount;
if (!isJahisTc(payload) || amount !== "1.5") throw new Error("unexpected result");
const text: string | undefined = parse("JAHISTC08,1\\r\\n5,20260401,1\\r\\n").records[0]?.payload;
const utf8: Uint8Array | undefined = parse(payload, { encoding: "utf-8" }).records[0]?.payload;
if (!text?.startsWith("JAHISTC08") || utf8?.length !== payload.length) throw new Error("unexpected result");
try {
  parse(new Uint8Array());
  throw new Error("no error");
} catch (error) {
  if (!(error instanceof JahisTcError) || error.code !== "not_jahis_tc") throw error;
}
`;

try {
  const output = execFileSync("npm", ["pack", "--json", "--pack-destination", project], {
    cwd: root,
    encoding: "utf8",
  });
  // Newer versions of npm return an object with the package name as the key.
  const parsed = JSON.parse(output.slice(output.search(/^[[{]/m))) as PackResult[] | Record<string, PackResult>;
  const [packed] = Object.values(parsed);
  assert.ok(packed);

  const files = packed.files.map(({ path }) => path);
  for (const required of [
    "LICENSE",
    "NOTICE",
    "README.md",
    "README.ja.md",
    "dist/index.js",
    "dist/index.d.ts",
    "dist/experimental/index.js",
  ]) {
    assert.ok(files.includes(required), `${required} is missing from the package`);
  }
  const allowed = /^(dist\/.+\.(js|d\.ts)|LICENSE|NOTICE|package\.json|(README|CHANGELOG)(\.ja)?\.md)$/;
  assert.deepEqual(
    files.filter((file) => !allowed.test(file)),
    [],
    "unexpected files in the package",
  );

  // Errors of the compiler go to the standard output, so it is shown as well.
  const run = (command: string, ...args: string[]) =>
    execFileSync(command, args, { cwd: project, stdio: ["ignore", "inherit", "inherit"] });
  const write = (file: string, content: string) => writeFileSync(join(project, file), content);
  write("package.json", JSON.stringify({ private: true, type: "module" }));
  write("consumer.ts", CONSUMER);
  // No Node.js types and `skipLibCheck: false`, to check that the published types need nothing else.
  const compilerOptions = {
    strict: true,
    noEmit: true,
    module: "nodenext",
    target: "es2024",
    lib: ["es2024", "dom"],
    types: [],
    skipLibCheck: false,
  };
  write("tsconfig.json", JSON.stringify({ compilerOptions, files: ["consumer.ts"] }));
  run("npm", "install", "--ignore-scripts", "--no-audit", "--no-fund", "--offline", join(project, packed.filename));
  run(process.execPath, join(root, "node_modules/typescript/bin/tsc"));
  run(process.execPath, "consumer.ts");
  run(process.execPath, "--input-type=commonjs", "--eval", 'require("jahis-techo-codec").parse');
  console.log(`Checked ${packed.filename}: ${files.length} files, ${packed.size} bytes.`);
} finally {
  rmSync(project, { recursive: true, force: true });
}

/** The parts of the output of `npm pack --json` that are used here. */
interface PackResult {
  readonly filename: string;
  readonly size: number;
  readonly files: readonly { readonly path: string }[];
}
