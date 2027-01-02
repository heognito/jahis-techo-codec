# 変更の記録

[English](CHANGELOG.md) | 日本語

このライブラリの主な変更。版は [Semantic Versioning](https://semver.org/lang/ja/) に従う。[版の付け方](https://github.com/heognito/jahis-techo-codec/blob/main/docs/versioning.ja.md)を見る。

## [1.1.0] - 2027-01-02

すべての人に更新を勧める。1.0.0 は、細工したデータで止まることがあり、用法を警告なしに落とすことがある。

### 安全

- 約 50 kB の細工したデータで、`parse()` と `layOutSlips()` がメモリーを使い切ることがあった。結果の中で同じ内容の繰り返しが多すぎる（約 16 MB を超える）データは、新しいコード `too_complex` の `JahisTcError` になる
- 項目が非常に多い行があると、`layOutSlips()` が `RangeError` を投げていた

### 修正

- `parse()` が黙って落としていた行を、`unmapped_data` の警告で知らせる。同じ薬への 2 つ目の用法、薬のない用法と医師、最初の薬より前の補足、2 つ目の患者、薬局、病院が当たる。**1.0.0 の結果を保存しているなら、元の `payload` をもう一度読み、この警告がないかを確かめる**
- `parse()` が、医師より前に書かれた薬にも、その医師を付けていたのを直した
- `layOutSlips()` で、最初の用法の数量が 2 つ目のもので置き換わっていたのを直した。すべての医師と、読めない日付も残す
- 実験的な機能: 形式にない異体字を、`encode()` が断る。一部は、黙って別の文字に置き換わっていた
- 実験的な機能: `encode()` で `Å` を書けるようにし、種別のない薬品コードを断る
- 実験的な機能: 中身のないデータで、`divide()` が空の配列を返していたのを直した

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
