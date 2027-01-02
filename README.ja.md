# jahis-techo-codec

[English](README.md) | 日本語

**JAHIS TC** を読み取る TypeScript のライブラリ。JAHIS TC は、薬局や病院が電子版お薬手帳のために印刷する QR コードの中身である。実験的な機能として、データを作ることもできる。

扱うのは QR コードの中身だけである。画像の読み取りと描画には、ほかのライブラリを使う。

- **データを渡すと、普通のオブジェクトが返る**: 日付、病院、薬局、薬、用法、備考を取り出す。
- **Shift_JIS、UTF-8、文字列に対応**: QR コードのバイト列も、変換済みのデータも読む。
- **分割されたデータ**: 何枚かの QR コードに分かれたデータを、どの順番でもつなぎ、足りないものを知らせる。
- **何も失わない**: すべての行に見出しを付けて見せる。紙の手帳のシールの形にも並べる。
- **データも作れる**（実験的な機能）: 内容を調べながらデータを書き、分割もする。
- **信用できない入力が前提**: 読めない値は推測せず、`null` にして警告を付ける。
- **依存なし**: Node.js でもブラウザでも動く。

> [!IMPORTANT]
>
> このライブラリは医療機器ではなく、結果が誤っていたり、足りなかったりすることがある。使う前に、必ず人が、紙の手帳や薬の袋と見比べる。

## 対応する仕様書

**Ver.2.6**（2024 年 9 月、JAHIS 技術文書 24-104）を元にしている。2026 年 12 月に確かめた時点で、見つかった最新の版である。

- [JAHIS電子版お薬手帳データフォーマット仕様書 Ver.2.6（案内のページ）](https://www.jahis.jp/standard/detail/id=1124)
- [仕様書の本文（PDF、日本語）](https://www.jahis.jp/files/user/04_JAHIS%20standard/24-104_JAHIS%E9%9B%BB%E5%AD%90%E7%89%88%E3%81%8A%E8%96%AC%E6%89%8B%E5%B8%B3%E3%83%87%E3%83%BC%E3%82%BF%E3%83%95%E3%82%A9%E3%83%BC%E3%83%9E%E3%83%83%E3%83%88%E4%BB%95%E6%A7%98%E6%9B%B8Ver.2.6.pdf)

| 仕様書の版         | データの先頭の行             | 対応                                               |
| ------------------ | ---------------------------- | -------------------------------------------------- |
| Ver.1.0 から 2.4   | `JAHISTC01` から `JAHISTC07` | 対応                                               |
| Ver.2.5 と 2.6     | `JAHISTC08`                  | 対応                                               |
| それより新しいもの | `JAHISTC09` 以降             | 分かる部分だけ読み、`newer_version` の警告を付ける |

読み取るレコードと、はっきりしない場合の扱いは、[仕様への対応](docs/specification.ja.md)に書く。処方箋に印刷される QR コード（JAHIS院外処方箋2次元シンボル）は別の形式で、対応していない。

## 入れ方

```bash
npm install jahis-techo-codec
```

Node.js 22.18 以降か、今のブラウザが要る。ES モジュールとして配る。Node.js では `require()` でも読み込める。

## 使い方

```ts
import { isJahisTc, parse } from "jahis-techo-codec";

// QR コードの中身の、元のバイト列（Shift_JIS）。Uint8Array で渡す。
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

変換済みのデータも読める。

```ts
parse(bytes, { encoding: "utf-8" }); // UTF-8 のバイト列。指定しなければ Shift_JIS とみなす。
parse(text); // 正しく変換された文字列。
```

QR コードでは、必ず元のバイト列を使う。文字列を返す読み取り方の多くは文字コードを推測し、外れると元に戻せない。

QR コードの画像を読む機能はない。[zxing-wasm](https://github.com/Sec-ant/zxing-wasm) のように、**バイト列**を返すものと組み合わせる。

| 関数                    | 役割                                                     |
| ----------------------- | -------------------------------------------------------- |
| `isJahisTc(payload)`    | JAHIS TC のデータかを見分ける                            |
| `parse(payload)`        | 記録、薬、備考を読む                                     |
| `getSplitPart(payload)` | 分割されたデータの何番目かを調べる                       |
| `joinParts(payloads)`   | 分割されたデータをつなぐ                                 |
| `groupParts(payloads)`  | 混ざったデータを組に分けてつなぎ、足りない番号を知らせる |
| `describe(payload)`     | すべての行と項目を、見出しを付けて見せる                 |
| `layOutSlips(payload)`  | 記録を、紙の手帳のシールの形に並べる                     |

`encode()` と `divide()` で[データを作る](docs/encoding.ja.md)機能は、実験的なものである。`jahis-techo-codec/experimental` から読み込み、MINOR の版で変わることがある。

分割されたデータ、ブラウザでの使い方、警告、エラー、値の意味は、[使い方](docs/usage.ja.md)に書く。

## 個人情報

データには、氏名、生年月日、病気の情報が入っている。このライブラリは、何も送らず、保存せず、ログも書かない。エラーの文にも中身を入れない。結果をどう扱うかは、使う側のアプリが決める。

## 文書

| 文書                                     | 内容                         |
| ---------------------------------------- | ---------------------------- |
| [使い方](docs/usage.ja.md)               | 関数ごとの使い方             |
| [データを作る](docs/encoding.ja.md)      | データを書く、実験的な機能   |
| [仕様への対応](docs/specification.ja.md) | 対応する版とレコード         |
| [設計](docs/architecture.ja.md)          | しくみと図                   |
| [文書の一覧](docs/README.ja.md)          | すべての文書                 |
| [変更の記録](CHANGELOG.ja.md)            | 版ごとの変更                 |
| [開発への参加](CONTRIBUTING.ja.md)       | 開発の準備と決まり           |
| [脆弱性への対応](SECURITY.ja.md)         | 脆弱性の知らせ方と対応の方針 |

## ライセンス

[Apache License 2.0](LICENSE)。仕様書、商標、開発用の道具については、[ライセンス](docs/licenses.ja.md)に書く。

これは独立したプロジェクトで、JAHIS の確認や推薦を受けたものではない。「QR コード」は、株式会社デンソーウェーブの登録商標である。
