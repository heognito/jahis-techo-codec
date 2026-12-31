---
name: maintain-dependencies
description: Add, update or remove a dependency or GitHub Action, and check its license and vulnerabilities. Always use it before such a change, even if the user did not mention it.
argument-hint: "[add | update | remove | check] [names]"
---

# Maintain dependencies

Read [Licenses](../../../docs/licenses.md) first. Talk to the user in their language.

- **Runtime dependencies are not allowed.** If one seems necessary, explain why and ask. It is a design decision, not a detail.
- **Before adding** a development dependency, check whether Node.js or an existing one is enough. Then check the spelling, publisher, last update and license: `npm view <name> name version license repository.url time.modified dependencies`.
- **Before updating**, read the changelog for incompatible changes. `typescript-eslint` limits the version of TypeScript.
- Install one exact version: `npm install --save-dev --save-exact --ignore-scripts <name>@<version>`.
- **Before removing**, search `src/`, `tests/`, `scripts/`, the configuration files and the scripts in `package.json`. The command can have another name than the package.
- **GitHub Actions**: find the commit of the new tag with `gh api repos/<owner>/<repo>/commits/<tag> --jq .sha`, and change the hash and the comment together.

Then run `npm run check:licenses`, `npm audit` and `npm run check`.

If `check:licenses` reports a license that is not reviewed, **stop and ask the user**. Say what it is, what it requires, and what the alternatives are. Do not extend the list only to make the check pass. When it is approved, change the list and both versions of `docs/licenses.md` together.

Commit as `build`. Report what changed and why, changes of licenses, and what `npm audit` still shows.
