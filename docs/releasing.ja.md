# リリースの手順

[English](releasing.md) | 日本語

管理する人向け。どの桁を上げるかは、[版の付け方](versioning.ja.md)に書く。

## 流れ

版の準備は PR で行う。マージした後に、1 つのコマンドでタグを打って送る。下書きを作るところまでは自動で進む。公開は取り消せないので、必ず人が行う。

```mermaid
flowchart TB
    prepare[変更の記録と版の PR] -->|マージする| tag["npm run release:tag -- --push"]
    tag -->|タグを送る| ci

    subgraph workflow[release のワークフロー]
        ci[ci: 検査とライセンス<br>Node.js 22、24、26 でのテスト] --> package[パッケージを作り、タグ、版、<br>変更の記録が合うかを調べる]
        package --> draft[リリースの下書きを作る]
    end

    draft --> review[下書きを確かめて公開する]
    review --> npm[npm publish]
```

`ci` のワークフローは、push や PR では動かない。単独で動かすときは、**Actions → ci → Run workflow** を選ぶ。

## 手順

1. 最新の `main` からブランチ `chore/release-v<版>` を切り、`CHANGELOG.md` と `CHANGELOG.ja.md` に新しい版を書く。
2. 版を変える: `npm version <版> --no-git-tag-version`
3. すべての検査を行う: `npm run check`
4. `chore(release): v<版>` としてコミットし、PR を出してマージする。
5. `git pull --ff-only` で手元の `main` を最新にし、何が起きるかを確かめる: `npm run release:tag`
6. タグを打って送る: `npm run release:tag -- --push`
7. release のワークフローが終わるのを待ち、GitHub で下書きを開いて、説明とファイルを確かめる。
8. 下書きを公開する。
9. リリースから `.tgz` のファイルと `SHA256SUMS` を取り、そのファイルをそのまま公開する。

   ```bash
   sha256sum --check SHA256SUMS
   npm publish ./jahis-techo-codec-<版>.tgz
   ```

   正式版の前の版なら、`--tag next` を付ける。

## うまくいかないとき

| 起きたこと | すること |
| --- | --- |
| `release:tag` が止まった | リモートは変わっていない。原因を直して、もう一度動かす |
| 外の原因でワークフローが失敗した | 失敗したジョブをもう一度動かす。下書きがすでにあれば、先に消す |
| ワークフローが本当の問題を見つけた | タグはそのままにする。問題を直し、次の PATCH の版を出す |
| 公開した後に問題が見つかった | 直した版を出し、悪い版に印を付ける: `npm deprecate jahis-techo-codec@<版> "<理由>"` |

## GitHub の設定

- **脆弱性の非公開の報告**（Private vulnerability reporting）を有効にする。[脆弱性への対応](../SECURITY.ja.md)は、これを前提にしている。
- ルールセットで、`v*` のタグを変えたり消したりできないようにする。
- ルールセットで、`main` への強制 push と削除をできないようにし、どの変更にも PR を必須にする。管理する人が 1 人だと自分の PR を承認できないので、承認は必須にしない。
- PR のマージは、マージコミットを作る方法だけにする。スカッシュとリベースは無効にし、確かめたコミットをそのまま残す。
- ワークフローの初めの権限を、読むことだけにする。
