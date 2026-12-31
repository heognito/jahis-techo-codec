# Licenses

English | [日本語](licenses.ja.md)

This is a summary by the author, not legal advice.

## This library

[Apache License 2.0](../LICENSE). You may use, change and distribute it, also commercially. If you distribute it, include `LICENSE` and `NOTICE`, and state what you changed. Contributions are accepted under the same license.

## What is distributed

The npm package contains only code written for this project. It has **no runtime dependencies**, so there are no licenses of others to include. `npm run check:licenses` fails if one is added, and `npm run check:package` fails if an unexpected file gets into the package.

## Development tools

They are used for development and are not distributed. The check covers every package in `package-lock.json`, including indirect ones.

- **Reviewed**: MIT, ISC, Apache-2.0, BSD-2-Clause, BSD-3-Clause, 0BSD, BlueOak-1.0.0, Python-2.0, CC0-1.0
- **Named by their text**: `@mermaid-lint/core` and `@mermaid-lint/prettier-plugin` do not name a license in `package.json`, but include the text of the MIT License.
- **Anything else** stops the check. Read the license, and get the approval of the maintainer before you extend the list. This matters most for GPL, AGPL, SSPL, BUSL, licenses that forbid commercial use or changes, and packages without a license.

The check runs in CI, and so also before every release.

## The JAHIS specification

- The document says that it may be used freely if it is cited, and that a modified form must not be described as conforming to it. It also forbids reproduction without permission. Therefore this repository **cites it but contains no copy of its text, tables or examples**.
- The headings in `describe()` and the examples in tests are written for this project. Code values, record numbers and the order of fields are needed to read the data.
- Do not write that the library conforms to the specification or is approved by JAHIS. Write which version it is based on.

## Trademarks

- "QR Code" is a registered trademark of DENSO WAVE INCORPORATED.
- Other names, such as JAHIS and Node.js, are used only to say what the library works with. No logos are used.
