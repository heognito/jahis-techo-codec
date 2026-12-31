# Changelog

English | [日本語](CHANGELOG.ja.md)

All notable changes to this library. Versions follow [Semantic Versioning](https://semver.org/). See [Versioning](https://github.com/heognito/jahis-techo-codec/blob/main/docs/versioning.md).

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
