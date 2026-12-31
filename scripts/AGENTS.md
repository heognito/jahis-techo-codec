# Rules for scripts/

- Scripts are TypeScript that Node.js runs directly. They use only the standard library and, where it is not enough, the development tools. They start with a comment that says what they are for.
- They are for development and are not published.
- `after-edit.ts` is the hook in `.claude/settings.json`. It must stay fast, because it runs after every edit. Leave slow checks, and checks that fail while a change is half done, to `npm run check`.
- `check-*.ts` change nothing in the repository, except that `check-package.ts` builds `dist/`. They exit with 1 when they find a problem and list all of them.
- `release-tag.ts --push` changes the remote. **Never run it with `--push` unless the maintainer asked for a release in this conversation.**
