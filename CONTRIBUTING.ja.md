# 開発への参加

[English](CONTRIBUTING.md) | 日本語

Issue と PR を歓迎する。脆弱性を見つけたときは、代わりに[脆弱性への対応](SECURITY.ja.md)に従う。

> [!CAUTION]
>
> 実在の人のデータと、本物の QR コードの中身を、一部でも送らない。すべての値を架空のものに置き換える。

## 準備

Node.js 26 と git が要る。ライブラリはもっと古い版にも対応するが、スクリプトの一部は、この版だけで確かめている。

```bash
git clone https://github.com/heognito/jahis-techo-codec.git
cd jahis-techo-codec
npm ci
npm run check
```

| コマンド                 | 内容                                                 |
| ------------------------ | ---------------------------------------------------- |
| `npm run check`          | 下の検査をすべて行う                                 |
| `npm test`               | テストを動かし、カバレッジを測る。ビルドは要らない   |
| `npm run test:qr`        | QR コードの画像を作って読み戻し、データを比べる      |
| `npm run lint`           | ESLint を動かす                                      |
| `npm run typecheck`      | 型を調べる                                           |
| `npm run format`         | すべてのファイルを整形する                           |
| `npm run check:docs`     | リンクと図、2 つの言語の見出しが揃っているかを調べる |
| `npm run check:licenses` | 依存のライセンスを調べる                             |
| `npm run check:package`  | パッケージを作り、空のプロジェクトから使ってみる     |

## 変更の進め方

1. 大きな変更では、作業が無駄にならないように、先に Issue で相談する。
2. `main` からブランチを切る。
3. 変更を、テストと文書と一緒にコミットする。
4. `npm run check` を動かす。GitHub は、PR に対して自動では動かさない。
5. テンプレートを使い、英語で PR を出す。タイトルは、コミットメッセージと同じ形にする。

## コード

- 先に[設計](docs/architecture.ja.md)と[設計の判断](docs/decisions.ja.md)を読む。
- `src/` はブラウザでも動き、依存を持たない。依存を足したいときは、先に相談する。
- レコードとコードは `src/spec/` だけに書く。仕様書の表の番号をコメントに添える。
- 値を推測しない。`null` と警告を返す。
- コメントは英語で書く。公開するものには、すべて TSDoc のコメントを付ける。何をするかではなく、なぜそうするかを書く。
- 短さより分かりやすさを選ぶ。誰も求めていない設定を足さない。

## テスト

- 公開する API を通して、自分で作った架空のデータで確かめる。仕様書の例を写さない。
- 不具合を直すときは、直す前なら失敗するテストを付ける。
- 入力を扱うコードには、壊そうとするテストも `tests/hostile.test.ts` に足す。
- カバレッジを 95% 以上に保つ。

## 文書

- どの文書も、英語（`X.md`）と日本語（`X.ja.md`）がある。両方を直す。片方の言語を書けないときは、PR にそう書けば、管理する人が手伝う。
- 図は Mermaid で書く。
- AI エージェントが読むもの（`CLAUDE.md`、`AGENTS.md`、`.claude/`）は、英語だけにする。

## ブランチとコミット

- ブランチの名前は `<type>/<英語 2〜5 語>` とする。例: `feat/spec-version-09`。小文字の英字、数字、ハイフンを使う。
- コミットメッセージは [Conventional Commits](https://www.conventionalcommits.org/ja/v1.0.0/) に従い、英語で書く。type と決まりは[コミットメッセージの決まり](.copilot-commit-message-instructions.md)にある。
- 1 つのコミットでは 1 つのことだけをし、どのコミットでも `npm run check` が通るようにする。300 行、10 ファイルまでを目安とする。
- `npm ci` を実行すると、コミットするファイルを整形し、ESLint の指摘と、文書のリンクや図の誤りを調べるフックが有効になる。`--no-verify` で飛ばさない。
- Claude Code では、`.claude/settings.json` のフックが、編集のたびに同じことをする。
- 版と変更の記録は変えない。[リリース](docs/releasing.ja.md)のときに、管理する人が変える。

## ライセンス

変更を送った人は、それが [Apache License 2.0](LICENSE) で配られることに同意したものとする。
