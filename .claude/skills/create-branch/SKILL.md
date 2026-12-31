---
name: create-branch
description: Create a local git branch with a name that follows the rules, from a base branch and a purpose. Use it before changing files on main, and when asked to create a branch.
argument-hint: "[base] <purpose>"
---

# Create a branch

Input: `$ARGUMENTS`. Talk to the user in their language.

1. Run `git branch --show-current`, `git status --short` and `git branch --format='%(refname:short)'`. If this is not a git repository or has no commit, say so and stop. Do not run `git init`.
2. If the first word is an existing branch, it is the base and the rest is the purpose. Otherwise the base is `main`. If the purpose is missing or too vague to choose a type, ask once.
3. If there are uncommitted changes and the base is not the current branch, tell the user that the changes will move along and ask whether to continue. Do not stash or commit them.
4. Choose a name as described in [Contributing](../../../CONTRIBUTING.md#branches-and-commits). If it is taken, add `-2`. Check it with `git check-ref-format --branch <name>`.
5. Run `git switch --no-track -c <name> <base>`. If it fails, report the error. Do not force it.
6. Report the name, the base with its short hash, and any changes that moved along. Do not push, and do not offer to.
