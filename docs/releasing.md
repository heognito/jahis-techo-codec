# Releasing

English | [日本語](releasing.ja.md)

For maintainers. Which number to raise is described in [Versioning](versioning.md).

## Flow

The version is prepared in a pull request. After it is merged, one command creates the tag and pushes it. The rest is automatic, including npm. **Pushing the tag is the decision to publish**, and it cannot be undone. Only the draft of the release on GitHub waits for a person.

```mermaid
flowchart TB
    prepare[Pull request with<br>changelogs and version] -->|merge| tag["npm run release:tag -- --push"]
    tag -->|push of the tag| ci

    subgraph workflow[release workflow]
        ci[ci: checks and licenses<br>tests on Node.js 22, 24, 26] --> package[Pack, and check that tag,<br>version and changelogs agree]
        package --> draft[Create a draft release]
        draft --> npm[Publish the same file to npm]
    end

    npm --> review[Review and publish the draft]
```

The `ci` workflow does not run on pushes or pull requests. To run it alone, choose **Actions → ci → Run workflow**.

## Steps

1. Create the branch `chore/release-v<version>` from an up-to-date `main`, and add the version to `CHANGELOG.md` and `CHANGELOG.ja.md`.
2. Set the version: `npm version <version> --no-git-tag-version`
3. Run all checks: `npm run check`
4. Commit as `chore(release): v<version>`, open a pull request, and merge it.
5. Update your `main` with `git pull --ff-only`, and see what will happen: `npm run release:tag`
6. Tag and push: `npm run release:tag -- --push`
7. Wait for the release workflow, and check the new version on [npm](https://www.npmjs.com/package/jahis-techo-codec). A pre-release gets the tag `next`, any other version `latest`.
8. Open the draft on GitHub, check the notes and files, and publish it.

## When something fails

| Problem | What to do |
| --- | --- |
| `release:tag` stops | Nothing was changed on the remote. Fix the reason and run it again |
| The workflow fails for an outside reason | Run the failed jobs again. If a draft already exists, delete it first |
| Only the `npm` job fails | Check the [settings on npm](#settings-on-npm), and run the failed job again. Keep the draft |
| The workflow finds a real problem | Leave the tag as it is. Fix the problem and release the next PATCH version |
| A problem is found after publishing | Release a fixed version, and mark the bad one: `npm deprecate jahis-techo-codec@<version> "<reason>"` |

## Settings on GitHub

- **Private vulnerability reporting** is on. [Security](../SECURITY.md) depends on it.
- A ruleset protects tags that match `v*` from being changed or deleted.
- A ruleset protects `main` from force pushes and deletion, and requires a pull request for every change. It requires no approval, because a sole maintainer cannot approve their own pull request.
- Pull requests can only be merged with a merge commit. Squash and rebase merging are off, so the commits stay as they were reviewed.
- The default permission of workflows is read-only.
- The environment `npm` can only be used by tags that match `v*`. To approve each version before it goes to npm, add yourself as a required reviewer.

## Settings on npm

The workflow uses [trusted publishing](https://docs.npmjs.com/trusted-publishers). GitHub proves to npm which workflow is running, so no token is stored. npm also shows from which commit the package was built.

- **Trusted publisher**: GitHub Actions, the repository `heognito/jahis-techo-codec`, the workflow `release.yml`, the environment `npm`, and permission for `npm publish`. npm does not check these values until the first publish.
- **Publishing access**: two-factor authentication is required, and tokens are disallowed.

The package must exist before the trusted publisher can be added, so the first version is published by hand. A new trusted publisher expires unless it is used within 2 days, so add it just before a release.

To publish a version by hand, download the `.tgz` file and `SHA256SUMS` from its release, and publish exactly this file. For a pre-release, add `--tag next`.

```bash
npm login
sha256sum --check SHA256SUMS
npm publish ./jahis-techo-codec-<version>.tgz
```
