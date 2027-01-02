# jahis-techo-codec

English | [日本語](README.ja.md)

A TypeScript library that reads **JAHIS TC**, the data in the QR codes that Japanese pharmacies and hospitals print for electronic medication notebooks (電子版お薬手帳). It can also create such data, as an experimental feature. _Techo_ (手帳) is Japanese for notebook.

It works with the data inside the QR codes. Scanning and drawing the images is left to other libraries.

- **Data in, plain objects out**: dates, hospitals, pharmacies, medications, directions and remarks.
- **Shift_JIS, UTF-8 or text**: reads the bytes of a QR code, and data that was already converted.
- **Divided data**: joins data that was divided into several QR codes, in any order, and tells which codes are missing.
- **Nothing gets lost**: shows every line with a heading, and arranges a record like the sticker in a paper notebook.
- **Creates data, too** (experimental): writes and divides data, and checks it on the way.
- **Made for untrusted input**: values that cannot be read become `null` with a warning, never a guess.
- **No dependencies**: runs in Node.js and in browsers.

> [!IMPORTANT]
>
> This library is not a medical device, and its output can be wrong or incomplete. Always let a person compare the result with the paper notebook or the package of the medicine before relying on it.

## Supported specification

Based on **Ver. 2.6** (September 2024, JAHIS technical document 24-104), the latest version found as of December 2026:

- [JAHIS電子版お薬手帳データフォーマット仕様書 Ver.2.6 (information page)](https://www.jahis.jp/standard/detail/id=1124)
- [The document itself (PDF, Japanese)](https://www.jahis.jp/files/user/04_JAHIS%20standard/24-104_JAHIS%E9%9B%BB%E5%AD%90%E7%89%88%E3%81%8A%E8%96%AC%E6%89%8B%E5%B8%B3%E3%83%87%E3%83%BC%E3%82%BF%E3%83%95%E3%82%A9%E3%83%BC%E3%83%9E%E3%83%83%E3%83%88%E4%BB%95%E6%A7%98%E6%9B%B8Ver.2.6.pdf)

| Version of the specification | First line of the data     | Support                                            |
| ---------------------------- | -------------------------- | -------------------------------------------------- |
| Ver. 1.0 to 2.4              | `JAHISTC01` to `JAHISTC07` | Yes                                                |
| Ver. 2.5 and 2.6             | `JAHISTC08`                | Yes                                                |
| Newer                        | `JAHISTC09` and later      | Known parts only, with the `newer_version` warning |

Which records are read, and how unclear cases are handled, is described in [Specification](docs/specification.md). JAHIS院外処方箋2次元シンボル (the QR code on prescriptions) is a different format and is not supported.

## Install

```bash
npm install jahis-techo-codec
```

It needs Node.js 22.18 or later, or a current browser. The package is an ES module. In Node.js, `require()` also works.

## Usage

```ts
import { isJahisTc, parse } from "jahis-techo-codec";

// The original bytes in the QR code (Shift_JIS), as a Uint8Array.
if (isJahisTc(payload)) {
  const { patient, records } = parse(payload);
  for (const record of records) {
    console.log(record.dispensedOn ?? record.visitedOn, record.pharmacy ?? record.hospital);
    for (const { name, doseAmount, unit, usage, count } of record.medications) {
      console.log(name, doseAmount, unit, usage.join(" "), count);
    }
    if (record.warnings.length > 0) console.warn(record.warnings);
  }
}
```

Data that was already converted can be read as well:

```ts
parse(bytes, { encoding: "utf-8" }); // Bytes in UTF-8. The default is Shift_JIS.
parse(text); // A string that was decoded correctly.
```

For QR codes, always use the original bytes. Many readers guess the encoding of a string, and a wrong guess cannot be undone.

Reading the image of a QR code is not part of this library. Use any reader that returns **bytes**, such as [zxing-wasm](https://github.com/Sec-ant/zxing-wasm).

| Function                | Purpose                                                                   |
| ----------------------- | ------------------------------------------------------------------------- |
| `isJahisTc(payload)`    | Tells whether the data is JAHIS TC                                        |
| `parse(payload)`        | Reads records, medications and remarks                                    |
| `getSplitPart(payload)` | Tells which part of a divided set the data is                             |
| `joinParts(payloads)`   | Joins the parts of a divided set                                          |
| `groupParts(payloads)`  | Sorts mixed data into sets, joins them, and tells which parts are missing |
| `describe(payload)`     | Shows every line and field with a heading                                 |
| `layOutSlips(payload)`  | Arranges records like the stickers in a paper notebook                    |

[Creating data](docs/encoding.md) with `encode()` and `divide()` is experimental. It has its own entry point, `jahis-techo-codec/experimental`, and can change in a MINOR version.

Divided data, browsers, warnings, errors and the meaning of each value are explained in [Usage](docs/usage.md).

## Privacy

The data contains names, birth dates and illnesses. The library sends nothing, stores nothing, writes no logs, and never puts the content in error messages. What your application does with the result is up to you.

## Documents

| Document                               | Content                                |
| -------------------------------------- | -------------------------------------- |
| [Usage](docs/usage.md)                 | How to use each function               |
| [Creating data](docs/encoding.md)      | Experimental functions that write data |
| [Specification](docs/specification.md) | Supported versions and records         |
| [Architecture](docs/architecture.md)   | How it works, with diagrams            |
| [All documents](docs/README.md)        | The list of all documents              |
| [Changelog](CHANGELOG.md)              | Changes in each version                |
| [Contributing](CONTRIBUTING.md)        | Development setup and rules            |
| [Security](SECURITY.md)                | How to report a vulnerability          |

## License

[Apache License 2.0](LICENSE). See [Licenses](docs/licenses.md) for the specification, trademarks and development tools.

This is an independent project. JAHIS has neither reviewed nor endorsed it. "QR Code" is a registered trademark of DENSO WAVE INCORPORATED.
