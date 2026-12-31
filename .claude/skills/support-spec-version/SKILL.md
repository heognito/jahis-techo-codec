---
name: support-spec-version
description: Support a new version of the JAHIS specification. Use it when JAHIS publishes a new version, or when asked whether the library is up to date with it.
argument-hint: "[version or URL]"
---

# Support a new version of the specification

Read [Specification](../../../docs/specification.md) first. Talk to the user in their language.

1. Get the document from [the JAHIS site](https://www.jahis.jp/standard/). Keep it in a temporary folder. **Never add it, or text and tables from it, to the repository.**
2. Read the revision history (改定履歴) at the end, and then every section it names. Compare the version number, record types, fields, their order, code tables, and the rules for order and division with `src/spec/`.
3. Report the differences to the user. **If a field was moved, removed or given another meaning, stop and ask.** The library assumes that versions only add records and trailing fields. If this no longer holds, the design has to change.
4. Change `src/spec/records.ts` and `src/spec/codes.ts`. Then decide for `parse()`, `describe()` and `layOutSlips()` what to do with the new data, as in [src/AGENTS.md](../../../src/AGENTS.md). Add what is new to `ADDITIONS` in `src/spec/records.ts`. `encode()` writes the newest version by default and older ones on request, so update it, its input types, `WritableVersion` and `docs/encoding.md` as well. Compare the document itself with the one before, not only the revision history, and update the compatibility section of `docs/specification.md`.
5. Raise `LATEST_SUPPORTED_VERSION` if the version number changed.
6. Add tests with made-up data. Keep the tests for older versions, because pharmacies go on using them.
7. Update the tables in both versions of `docs/specification.md`, the version and link in both READMEs, and `NOTICE`.
8. Run `npm run check`.
