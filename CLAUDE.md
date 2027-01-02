# jahis-techo-codec

A TypeScript library without dependencies that reads (and, experimentally, creates) JAHIS TC, the data in the QR codes of Japanese electronic medication notebooks. It runs in Node.js and browsers.

Read the documents that matter for your task first, starting from [docs/README.md](docs/README.md). If a folder has an `AGENTS.md`, follow it too.

## Rules

- **Never use data of real people.** Do not put patient information or the content of real QR codes in code, tests, documents, logs, error messages or commits. Make up every name, place and medicine.
- **Never guess about medicine.** A value that cannot be read becomes `null` with a warning. Do not infer what the specification does not say. Ask the maintainer when the specification is unclear.
- Never detect the character encoding. Bytes are Shift_JIS unless the caller says `utf-8`.
- Keep amounts as decimal strings. Do not calculate with floating-point numbers.
- Treat every payload as hostile. No content may cause an error other than `JahisTcError` (a `TypeError` is only for arguments of the wrong type), take more than linear time, or match properties of `Object.prototype`. Look codes up in a `Map`.
- `src/` has no dependencies, not even on Node.js. Do not add runtime dependencies.
- Describe a record type only in `src/spec/records.ts`. Do not write field positions anywhere else.
- Do not copy text or tables from the specification, and do not claim conformance to it. See [Licenses](docs/licenses.md).
- `src/experimental/` creates data. It must refuse what it cannot write exactly, and never shorten, drop or guess a value.
- The exports of `src/index.ts` are the public API. Follow [Versioning](docs/versioning.md) when you change them.
- A new feature must keep forward compatibility: older versions with the same MAJOR number must be able to read what it writes. See [Versioning](docs/versioning.md#compatibility-of-new-features).

## Comments

- Write comments in English. Use TSDoc for everything that is exported: purpose, parameters, return value and errors.
- Inside functions, explain why and what must hold, not what the code does. Name the table of the specification for anything that comes from it.

## Documents

- Documents for people exist in English (`X.md`, the main one) and Japanese (`X.ja.md`). **Change both in the same commit**, with the same headings, and keep the language link at the top.
- Files for agents (`CLAUDE.md`, `AGENTS.md`, skills, commit instructions) are in English only.
- Draw diagrams with Mermaid. Do not use images or ASCII art.
- Write a fact in one place and link to it.
- Record design decisions in [Design decisions](docs/decisions.md).

## Checks

- After each Edit or Write, a hook formats the file and reports problems from ESLint, broken links and broken Mermaid diagrams. Fix what it reports, unless your next edit does. It does not see files that you change in other ways, such as with a shell command: format those with `npx prettier --write <file>`.
- Run `npm run check` before you report. It covers formatting, lint, types, tests, documents, licenses and the package.
- Add a test for each change of behavior. For input handling, also write a test that tries to break it.
- Use the `maintain-dependencies` skill to add, update or remove a dependency.

## git

- **Do not push unless asked.** This includes tags, pull requests and anything else that changes a remote. One request is not permission for the next one.
- **Do not work on `main`.** Create a branch with the `create-branch` skill before you change files.
- **Do not merge into `main` or delete branches unless asked.** Report the branch and wait.
- Keep commits small, one purpose each, and make sure `npm run check` passes on each.
- The pre-commit hook formats and checks the staged files. Never skip it with `--no-verify`.
- Read [.copilot-commit-message-instructions.md](.copilot-commit-message-instructions.md) before you write a commit message.
- Change the version in `package.json` only in a release, with the `release` skill.
