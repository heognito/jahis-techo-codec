# Rules for tests/

- Tests use `node:test` and import `src/` directly. Except for `qr/`, they need no build and no package from npm, so that they run on every supported version of Node.js.
- Make up all data. **Never paste data from a real QR code, not even with the name removed.** Do not copy the examples of the specification.
- Test through the entry points `src/index.ts` and `src/experimental/index.ts`, not through internal modules.
- Shared data and the Shift_JIS encoder are in `data.ts`.
- Put tests that try to break the library in `hostile.test.ts`. Random tests use a fixed seed.
- `random.test.ts` checks promises between functions on thousands of changed payloads. When it finds a bug, add a small test for that case too.
- `qr/` draws real QR codes and reads them again with `zxing-wasm`. `npm run test:qr` runs it. Only what needs a QR code belongs there.
- Coverage below 95% fails.
