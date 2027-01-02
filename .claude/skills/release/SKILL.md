---
name: release
description: Release a new version - choose the version, write the changelogs, open a pull request, and after the merge push the tag, which publishes to npm and makes a draft release on GitHub. Use it only when the user explicitly asks for a release, never on your own during other work.
argument-hint: "[version]"
---

# Release a version

Follow [Versioning](../../../docs/versioning.md) and [Releasing](../../../docs/releasing.md). Talk to the user in their language. If the user did not ask for a release in this conversation, stop.

1. **Check the state.** You must be on `main`, without uncommitted changes, and at the same commit as `origin/main`. Otherwise explain and stop.
2. **Read the changes** since the last tag: `git log --reverse --no-merges --format='--- %h%n%B' <last tag>..HEAD`. Also compare the public API: `git diff <last tag>..HEAD -- src/index.ts src/types.ts`. A change there can be incompatible even if no commit says so.
3. **Choose the version** with the table in [Versioning](../../../docs/versioning.md). If `$ARGUMENTS` has a version, check that it fits.
4. **Write both changelogs** in the format of the earlier entries. `CHANGELOG.md` is in English and `CHANGELOG.ja.md` in Japanese, with the same headings. Write for users of the library, and leave out changes that do not affect them.
5. **Show the user** the version, the reason, and both entries. Ask whether to go on.
6. Run `npm version <version> --no-git-tag-version` and `npm run check`.
7. Create the branch `chore/release-v<version>`, and commit the changelogs, `package.json` and `package-lock.json` as `chore(release): v<version>`.
8. `main` only accepts pull requests. **Ask before you push** the branch, open the pull request with the `pr-message` skill, and merge it. Merge with `gh pr merge --merge`.
9. Switch to `main` and run `git pull --ff-only`. Run `npm run release:tag` and show its output. **Ask before you push the tag**, and say that this publishes to npm and cannot be undone. Then run `npm run release:tag -- --push`.
10. Report the version and the link to the workflow run. The workflow publishes to npm. The user reviews the draft and publishes it. Do not do this for them.

If something fails, report what was already done and how to undo it. Never move or delete a tag that was pushed.
