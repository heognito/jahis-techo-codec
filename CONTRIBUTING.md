# Contributing

English | [日本語](CONTRIBUTING.ja.md)

Issues and pull requests are welcome. For a vulnerability, follow [Security](SECURITY.md) instead.

> [!CAUTION]
>
> Never send data of real people or from real QR codes, not even in part. Replace every value with a made-up one.

## Setup

You need Node.js 26 and git. The library supports older versions, but some scripts are only tested with this one.

```bash
git clone https://github.com/heognito/jahis-techo-codec.git
cd jahis-techo-codec
npm ci
npm run check
```

| Command                  | What it does                                                              |
| ------------------------ | ------------------------------------------------------------------------- |
| `npm run check`          | Runs all checks below                                                     |
| `npm test`               | Runs the tests with coverage. They need no build                          |
| `npm run test:qr`        | Draws QR codes, reads them again, and compares the data                   |
| `npm run lint`           | Runs ESLint                                                               |
| `npm run typecheck`      | Checks the types                                                          |
| `npm run format`         | Formats all files                                                         |
| `npm run check:docs`     | Checks links and diagrams, and that both languages have the same headings |
| `npm run check:licenses` | Checks the licenses of dependencies                                       |
| `npm run check:package`  | Packs the package and uses it from an empty project                       |

## Making a change

1. For a larger change, open an issue first, so that no work is wasted.
2. Create a branch from `main`.
3. Commit the change together with its tests and documents.
4. Run `npm run check`. GitHub does not run it for pull requests by itself.
5. Open a pull request in English, using the template. Its title has the form of a commit message. It is merged with a merge commit, so each commit stays in the history.

## Code

- Start with [Architecture](docs/architecture.md) and [Design decisions](docs/decisions.md).
- `src/` runs in browsers too, and has no dependencies. Discuss any new dependency first.
- Describe records and codes only in `src/spec/`. Name the table of the specification in a comment.
- Do not guess values. Return `null` and a warning.
- Write comments in English. Everything exported has a TSDoc comment. Comments explain why, not what.
- Prefer clear code over short code. Avoid options that nobody has asked for.

## Tests

- Test through the public API, with data made up by you. Do not copy examples from the specification.
- A bug fix comes with a test that fails without it.
- Code that handles input also gets a test that tries to break it, in `tests/hostile.test.ts`.
- Coverage must stay at 95% or more.

## Documents

- Every document exists in English (`X.md`) and Japanese (`X.ja.md`). Change both. If you do not write one of the languages, say so in the pull request, and the maintainer will help.
- Draw diagrams with Mermaid.
- Files for AI agents (`CLAUDE.md`, `AGENTS.md`, `.claude/`) are in English only.

## Branches and commits

- Branches are named `<type>/<two to five words>`, such as `feat/spec-version-09`, with lower-case letters, digits and hyphens.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) and are in English. The types and rules are in [the commit message rules](.copilot-commit-message-instructions.md).
- A commit does one thing, and `npm run check` passes on it. As a guide, stay below 300 changed lines and 10 files.
- `npm ci` enables a hook that formats the staged files and checks them with ESLint, and documents for broken links and diagrams. Do not skip it with `--no-verify`.
- Claude Code does the same after each edit, with the hook in `.claude/settings.json`.
- Do not change the version or the changelogs. The maintainer does this in a [release](docs/releasing.md).

## License

By contributing, you agree that your work is distributed under the [Apache License 2.0](LICENSE).
