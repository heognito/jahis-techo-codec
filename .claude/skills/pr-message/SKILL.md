---
name: pr-message
description: Write the title and body of a pull request for the current branch from its commits and diff, using the template. Use it when asked for a pull request or its text.
argument-hint: "[base branch]"
---

# Write a pull request

Write the title and body in **English**. Talk to the user in their language.

1. Check the current branch and `git status --short`. Tell the user that uncommitted changes are not included.
2. The base is `$ARGUMENTS`, or `main` when it is empty. Fetch it, and compare from `git merge-base origin/<base> HEAD`. If there are no commits, stop.
3. Read `git log --reverse --no-merges` and `git diff --stat` for the range, and the diff of the files that matter. Commit messages are the main source, but if they disagree with the diff, the diff is right. Do not describe files you have not read.
4. **Title**: a header as in [the commit message rules](../../../.copilot-commit-message-instructions.md). With one commit, use its header. With several, choose the type by the main purpose, and add `!` if any commit is incompatible.
5. **Body**: fill in [the template](../../../.github/pull_request_template.md) without changing its headings, and remove its comments.
   - Under `Testing`, write only what was actually run. Otherwise write `Not tested.`
   - Under `Breaking changes`, explain how to migrate.
   - Do not make up issue numbers or reasons. Do not use emoji.
   - Check that no data of real people is included.
6. Show both in code blocks, with the range you compared.
7. **Ask before you push or create the pull request**, unless the user already asked for that. Then use `git push -u origin HEAD` and `gh pr create --base <base> --title "<title>" --body-file <file>`.
