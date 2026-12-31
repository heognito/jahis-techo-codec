# Releasing

English | [日本語](releasing.ja.md)

For maintainers. Which number to raise is described in [Versioning](versioning.md).

## Flow

The version is prepared in a pull request. After it is merged, one command creates the tag and pushes it. Everything up to the draft is automatic. Publishing is always done by a person, because it cannot be undone.

```mermaid
flowchart TB
    prepare[Pull request with<br>changelogs and version] -->|merge| tag["npm run release:tag -- --push"]
    tag -->|push of the tag| ci

    subgraph workflow[release workflow]
        ci[ci: checks and licenses<br>tests on Node.js 22, 24, 26] --> package[Pack, and check that tag,<br>version and changelogs agree]
        package --> draft[Create a draft release]
    end

    draft --> review[Review and publish the draft]
    review --> npm[npm publish]
```

The `ci` workflow does not run on pushes or pull requests. To run it alone, choose **Actions → ci → Run workflow**.

## Steps

1. Create the branch `chore/release-v<version>` from an up-to-date `main`, and add the version to `CHANGELOG.md` and `CHANGELOG.ja.md`.
2. Set the version: `npm version <version> --no-git-tag-version`
3. Run all checks: `npm run check`
4. Commit as `chore(release): v<version>`, open a pull request, and merge it.
5. Update your `main` with `git pull --ff-only`, and see what will happen: `npm run release:tag`
6. Tag and push: `npm run release:tag -- --push`
7. Wait for the release workflow, open the draft on GitHub, and check the notes and files.
8. Publish the draft.
9. Download the `.tgz` file and `SHA256SUMS` from the release, and publish exactly this file:

   ```bash
   sha256sum --check SHA256SUMS
   npm publish ./jahis-techo-codec-<version>.tgz
   ```

   For a pre-release, add `--tag next`.

## When something fails

| Problem | What to do |
| --- | --- |
| `release:tag` stops | Nothing was changed on the remote. Fix the reason and run it again |
| The workflow fails for an outside reason | Run the failed jobs again. If a draft already exists, delete it first |
| The workflow finds a real problem | Leave the tag as it is. Fix the problem and release the next PATCH version |
| A problem is found after publishing | Release a fixed version, and mark the bad one: `npm deprecate jahis-techo-codec@<version> "<reason>"` |

## Settings on GitHub

- **Private vulnerability reporting** is on. [Security](../SECURITY.md) depends on it.
- A ruleset protects tags that match `v*` from being changed or deleted.
- A ruleset protects `main` from force pushes and deletion, and requires a pull request for every change. It requires no approval, because a sole maintainer cannot approve their own pull request.
- Pull requests can only be merged with a merge commit. Squash and rebase merging are off, so the commits stay as they were reviewed.
- The default permission of workflows is read-only.
