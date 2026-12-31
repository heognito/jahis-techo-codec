# Rules for .github/workflows/

- `ci.yml` runs all checks. It is started by hand or called by `release.yml`. It does not run on pushes or pull requests.
- `release.yml` runs for each `v*` tag and creates a **draft** release. Publishing the draft and the npm package is up to the maintainer. **Never push a tag or publish a release unless the maintainer asked for it in this conversation.**
- Start from `contents: read`. Give more only to the job that needs it, and do not run code from the repository or from npm in that job. Do not use `pull_request_target`.
- Refer to actions by commit hash, with the version in a comment. Tags can be moved.
- Never write `${{ ... }}` with values from outside, such as a tag name, inside `run`. Pass them as environment variables.
- Do nothing outside GitHub. Other services can read this folder too.
- After a change, run `docker run --rm -v "$PWD:/repo:ro" -w /repo rhysd/actionlint`.
