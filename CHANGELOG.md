# Changelog

English | [日本語](CHANGELOG.ja.md)

All notable changes to this library. Versions follow [Semantic Versioning](https://semver.org/). See [Versioning](https://github.com/heognito/jahis-techo-codec/blob/main/docs/versioning.md).

## [1.1.0] - 2027-01-02

An update is recommended for everyone. Version 1.0.0 can crash on crafted data, and can leave out directions without a warning.

### Security

- Crafted data of about 50 kB could use up the memory in `parse()` and `layOutSlips()`. Data whose result would repeat the same content too often (more than about 16 MB) now causes a `JahisTcError` with the new code `too_complex`
- A line with very many fields made `layOutSlips()` throw a `RangeError`

### Fixes

- `parse()` warns with `unmapped_data` about lines that it left out silently: second directions for the same medication, directions or a doctor without a medication, supplements before the first medication, and a second patient, pharmacy or hospital. **If you stored results of 1.0.0, read the original payloads again and look for this warning**
- `parse()` no longer names a doctor for medications that were written before the doctor
- `layOutSlips()` no longer replaces the quantity of the first directions with that of second ones, and keeps every doctor and a date that cannot be read
- Experimental: `encode()` refuses variants of kanji that the format does not have. Some of them were silently replaced by another character
- Experimental: `encode()` writes `Å`, and refuses a medicine code without a system
- Experimental: `divide()` no longer returns an empty list for data without content

## [1.0.0] - 2026-12-31

First public version, based on JAHIS電子版お薬手帳データフォーマット仕様書 Ver.2.6.

### Features

- Read data of the versions `JAHISTC01` to `JAHISTC08` with `parse()`
- Read bytes in Shift_JIS or UTF-8, and text
- Join divided data with `getSplitPart()` and `joinParts()`
- Sort scanned payloads into sets, and tell which parts are missing, with `groupParts()`
- Show every line and field with a heading with `describe()`
- Arrange records like the stickers in a paper notebook, marking personal information, with `layOutSlips()`
- Experimental: create data with `encode()` and `divide()` from `jahis-techo-codec/experimental`, in the versions `JAHISTC03` to `JAHISTC08`
