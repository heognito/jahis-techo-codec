# 変更の記録

[English](CHANGELOG.md) | 日本語

このライブラリの主な変更。版は [Semantic Versioning](https://semver.org/lang/ja/) に従う。[版の付け方](https://github.com/heognito/jahis-techo-codec/blob/main/docs/versioning.ja.md)を見る。

## [1.0.0] - 2026-12-31

最初に公開する版。JAHIS電子版お薬手帳データフォーマット仕様書 Ver.2.6 を元にしている。

### 機能

- `parse()` で、`JAHISTC01` から `JAHISTC08` までのデータを読む
- Shift_JIS か UTF-8 のバイト列と、文字列を読む
- `getSplitPart()` と `joinParts()` で、分割されたデータをつなぐ
- `groupParts()` で、読み取ったデータを組ごとに分け、足りない番号を知らせる
- `describe()` で、すべての行と項目を、見出しを付けて見せる
- `layOutSlips()` で、記録を紙の手帳のシールの形に並べ、個人情報に印を付ける
- 実験的な機能: `jahis-techo-codec/experimental` の `encode()` と `divide()` で、`JAHISTC03` から `JAHISTC08` までのデータを作る
