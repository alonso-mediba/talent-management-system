# 管理者ガイド

本ガイドでは、`awslabs/aidlc-workflows` リポジトリの CI/CD インフラストラクチャ、GitHub Workflows、保護された環境、シークレット、変数、権限、およびリリースプロセスについて説明します。

**対象読者:** リポジトリ管理者、メンテナー、およびこのリポジトリで作業する AI コーディングエージェント。

**関連ドキュメント:**

- [開発者ガイド](DEVELOPERS_GUIDE-ja.md) — ローカルでのビルド実行（CodeBuild + `act`）
- [コントリビューションガイドライン](../CONTRIBUTING.md) — コントリビューションのプロセスと規約
- [README](../README.md) — ユーザー向けのセットアップと使い方

---

## 目次

- [リポジトリ概要](#リポジトリ概要)
- [CI/CD アーキテクチャ](#cicd-アーキテクチャ)
- [ワークフローリファレンス](#ワークフローリファレンス)
  - [Release PR ワークフロー](#release-pr-ワークフローrelease-pryml)
  - [Tag Release ワークフロー](#tag-release-ワークフローtag-on-mergeyml)
  - [CodeBuild ワークフロー](#codebuild-ワークフローcodebuildyml)
  - [Release ワークフロー](#release-ワークフローreleaseyml)
  - [プルリクエスト検証ワークフロー](#プルリクエスト検証ワークフローpull-request-lintyml)
  - [セキュリティスキャナーワークフロー](#セキュリティスキャナーワークフローsecurity-scannersyml)
- [保護された環境](#保護された環境)
- [シークレットと変数](#シークレットと変数)
- [権限モデル](#権限モデル)
- [セキュリティ態勢](#セキュリティ態勢)
  - [セキュリティ検出要件](#セキュリティ検出要件)
- [コードオーナーシップ](#コードオーナーシップ)
- [リリースプロセス](#リリースプロセス)
- [Changelog 設定](#changelog-設定)
- [固定バージョンの更新](#固定バージョンの更新)

---

## リポジトリ概要

このリポジトリは、**AI-DLC（AI-Driven Development Life Cycle）** 方法論を `aidlc-rules/` 配下の Markdown ルールファイルセットとして公開しています。CI/CD インフラストラクチャは以下を担当します：

- **継続的インテグレーション** — AWS CodeBuild による評価とレポート
- **リリース配布** — GitHub Releases によるルールファイルの zip 配布
- **Changelog 生成** — git-cliff による changelog-first 方式（リリース前に更新し、タグ付きコミットに含める）

```text
awslabs/aidlc-workflows/
├── .github/
│   ├── CODEOWNERS
│   ├── ISSUE_TEMPLATE/           # バグ、機能、RFC、ドキュメントテンプレート
│   ├── labeler.yml               # 自動ラベルルール（パス → ラベルのマッピング）
│   ├── pull_request_template.md  # コントリビューター声明付き PR テンプレート
│   └── workflows/
│       ├── codebuild.yml         # AWS CodeBuild による CI
│       ├── pull-request-lint.yml # PR 検証（タイトル、ラベル、マージゲート）
│       ├── release.yml           # タグプッシュ時の GitHub Release
│       ├── release-pr.yml        # リリース前の Changelog PR
│       ├── security-scanners.yml # セキュリティスキャンスイート（6 スキャナー）
│       └── tag-on-merge.yml      # Release PR マージ時の自動タグ付け
├── .claude/
│   └── settings.json             # 共有 Claude Code プロジェクト設定
├── aidlc-rules/                  # 配布対象の成果物
│   ├── aws-aidlc-rules/          # コアワークフロールール
│   └── aws-aidlc-rule-details/   # フェーズ別の詳細ルール
├── cliff.toml                    # git-cliff の Changelog 設定
├── docs/
│   ├── ADMINISTRATIVE_GUIDE.md   # 本ファイル
│   └── DEVELOPERS_GUIDE.md       # ローカルビルド手順
└── scripts/
    └── aidlc-evaluator/          # 評価フレームワーク（開発中）
```

---

## CI/CD アーキテクチャ

6 つのワークフローが 2 つの独立したパイプライン、セキュリティスキャンスイート、およびプルリクエスト検証ゲートを構成しています：

### パイプライン 1: リリース（changelog-first）

```mermaid
flowchart TD
    A["workflow_dispatch\n(optional version input)"] --> B["release-pr.yml"]
    B --> C["Determine version\n(input or git-cliff)"]
    C --> D["Generate CHANGELOG.md\nwith git-cliff"]
    D --> E["Open PR: release/vX.Y.Z\nwith updated CHANGELOG"]

    E --> F["Human reviews\nand merges PR"]

    F --> G["tag-on-merge.yml"]
    G --> H["Extract version from\nbranch name"]
    H --> I["Create tag vX.Y.Z\non merge commit SHA"]

    I --> J["Dispatch release.yml"]
    J --> K["release.yml\ncreates draft release\nwith rules zip"]
    K --> L["Dispatch codebuild.yml\nafter draft exists"]
    L --> M{{"Manual approval\n(codebuild environment)"}}
    M --> N["Run AWS CodeBuild\nupload artifacts to draft"]

    K --> O["Human reviews\nand publishes draft"]
    N --> O

    P["workflow_dispatch\n(select tag in UI)"] -.->|"manual backup\ntrigger"| M
```

リリースフローは **changelog-first** 方式です。CHANGELOG はタグ作成*前*に更新されるため、タグ付きコミットには常にそのバージョンの changelog エントリが含まれます。このフローには 3 つの人手による確認ポイントがあります：

1. **Release PR のマージ** — changelog をレビューし、自動タグ付けをトリガー
2. **CodeBuild 環境の承認** — AWS 認証情報へのアクセスをゲート
3. **ドラフトリリースの公開** — 成果物をレビューし、リリースを公開

`tag-on-merge.yml` はタグ作成後、`gh workflow run --ref vX.Y.Z` を使って `release.yml` と `codebuild.yml` を明示的にディスパッチします。ディスパッチは**順次実行**されます：`release.yml` が先に実行され、完了まで監視されるため、`codebuild.yml` が成果物をアップロードする前にドラフトリリースが存在することが保証されます。これは `GITHUB_TOKEN` で作成されたタグが `on: push: tags` イベントをトリガーしないために必要ですが、`workflow_dispatch` はこの制限の対象外です。両ワークフローとも、手動タグプッシュのフォールバックとして `push: tags: v*` も保持しています。`codebuild.yml` ワークフローはビルド実行前に `codebuild` 保護環境による**手動承認**が必要です。アップロードステップはすべてのリリース状態に対して回復力を持って処理します：

- **ドラフトが存在する場合**（通常ケース）— `release.yml` は約 30 秒でドラフトを作成完了。CodeBuild は数分かかるため、成果物アップロード時にはドラフトが準備済み
- **リリースがまだない場合**（CodeBuild が先に完了）— ビルド成果物付きのドラフトを作成。`release.yml` が後で更新
- **すでに公開済みの場合**（再実行）— 成果物の置き換えを試み、不変の場合は警告を出力

**バックアップ戦略:** タグトリガーの CodeBuild 実行が失敗またはブロックされた場合、管理者は GitHub UI のブランチ/タグセレクターで `v*` タグを選択し、`workflow_dispatch` で手動ディスパッチできます。`github.ref` が選択されたタグに解決されるため、アップロードステップが自動的に有効になります。

### パイプライン 2: 継続的インテグレーション

```mermaid
flowchart LR
    A["git push main"] --> B{{"Manual approval\n(codebuild environment)"}}
    C["workflow_dispatch\n(no tag input)"] --> B
    D["pull_request\n(aidlc-rules/** changed)"] --> E{"rules\nlabel?"}
    E -->|yes| F["label-cleanup\n(remove reminder comment)"]
    F --> B
    E -->|no| I["label-reminder\n(warning + PR comment)"]
    B --> G["Run AWS CodeBuild"]
    G --> H["Upload workflow artifacts"]
```

### パイプライン 3: セキュリティスキャン

```mermaid
flowchart TD
    A["push main"] --> G["security-scanners.yml"]
    B["pull_request to main"] --> G
    C["schedule (daily 03:47 UTC)"] --> G
    D["workflow_dispatch"] --> G

    G --> H["gitleaks\n(secret detection)"]
    G --> I["semgrep\n(multi-language SAST)"]
    G --> J["grype\n(dependency SCA)"]
    G --> K["bandit\n(Python SAST)"]
    G --> L["checkov\n(IaC scanning)"]
    G --> M["clamav\n(malware scanning)"]

    H --> N["Upload SARIF\nto Code Scanning"]
    I --> N
    J --> N
    K --> N
    L --> N
    M --> O["Upload text log\n(artifact only)"]
```

6 つのスキャナージョブはすべて並列実行されます。各スキャナー（ClamAV を除く）は SARIF レポートを生成し、GitHub Code Scanning（Security タブ）とダウンロード可能なワークフロー成果物の両方にアップロードします。すべてのスキャナーは**遅延失敗パターン**を使用します：スキャンは完了まで実行され、結果は常にアップロードされ、検出結果が設定された閾値を超えた場合にのみジョブが失敗します。詳細は[セキュリティスキャナーワークフロー](#セキュリティスキャナーワークフローsecurity-scannersyml)リファレンスを参照してください。

### パイプライン 4: プルリクエスト検証

```mermaid
flowchart TD
    A["pull_request_target\n(to main)"] --> B["get-pr-info"]
    C["merge_group\n(checks_requested)"] --> B

    B --> D["check-merge-status\n(HALT_MERGES + open release PRs)"]
    B --> E["fail-by-label\n(do-not-merge label)"]
    A --> F["validate\n(conventional commit title)"]
    A --> G["contributorStatement\n(acknowledgment in PR body)"]
    A --> H["auto-label\n(actions/labeler)"]
```

`pull-request-lint.yml` は `main` をターゲットとするすべての PR およびマージキューチェックで実行されます。4 つのゲート（Conventional Commit 形式の PR タイトル、PR テンプレートのコントリビューター声明、設定可能なマージ停止メカニズム、do-not-merge ラベルチェック）を適用し、変更されたファイルパスに基づいてラベルを自動付与します。このワークフローは `pull_request_target`（`pull_request` ではなく）を使用するため、ベースブランチのコンテキストで実行されます。これは PR コードをチェックアウトせず、`auto-label` ジョブが API からファイルパスのみを読み取る `actions/labeler` を使用するため安全です。

---

## ワークフローリファレンス

### Release PR ワークフロー（`release-pr.yml`）

| プロパティ      | 値                                                |
| --------------- | ------------------------------------------------- |
| **ファイル**    | `.github/workflows/release-pr.yml`                |
| **トリガー**    | `workflow_dispatch`（オプションの `version` 入力付き） |
| **環境**        | *（なし）*                                        |
| **ランナー**    | `ubuntu-latest`                                   |

**目的:** git-cliff を使用して Conventional Commits から更新された `CHANGELOG.md` を生成し、リリースバージョンを `aidlc-rules/VERSION` に書き込み、`release/vX.Y.Z` ブランチで PR を作成します。これは changelog-first リリースフローの最初のステップです。`aidlc-rules/VERSION` の更新により、PR が `aidlc-rules/` に変更を加えることになり、`codebuild.yml` のパスフィルターと `rules` 自動ラベルがトリガーされます。

**ジョブ: `release-pr`（"Create Release PR"）**

| ステップ | 名前                     | アクション                                                                                                                                                                                |
| -------- | ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1        | コードのチェックアウト   | `actions/checkout`（`fetch-depth: 0` で全履歴を取得、git-cliff 用）                                                                                                                       |
| 2        | git-cliff のインストール | `orhun/git-cliff-action` で CLI を利用可能にする                                                                                                                                          |
| 3        | バージョンの決定         | `inputs.version`（semver バリデーション付き）または `git-cliff --bumped-version` による自動検出を使用。最新タグからのパッチバンプにフォールバック                                            |
| 4        | タグの存在確認           | ターゲットタグが既に存在する場合は早期失敗                                                                                                                                                |
| 5        | Changelog の生成         | `orhun/git-cliff-action`（`--tag vX.Y.Z` 付き）で `CHANGELOG.md` を生成                                                                                                                   |
| 6        | Release PR の作成        | バージョンを `aidlc-rules/VERSION` に書き込み、ブランチの存在確認、コミット、`release/vX.Y.Z` ブランチをプッシュ、PR を作成（リポジトリに存在する場合は `release` と `rules` ラベル付き）     |

**バージョン検出:** バージョンが指定された場合、有効な semver（`MAJOR.MINOR.PATCH`）である必要があります。`v0.2.0` と `0.2.0` の両方が受け入れられます。バージョンが指定されない場合、`git-cliff --bumped-version` が Conventional Commit のプレフィックスから次のバージョンを決定します。`cliff.toml` の `[bump]` 設定がルールを制御します（例：`feat` → マイナーバンプ、破壊的変更 → メジャーバンプ）。Conventional Commits が見つからない場合、ワークフローは最新タグからのパッチバンプにフォールバックします。タグが一切存在しない場合は、警告を出力してクリーンに終了します（PR は作成されません）。

**外部アクション（SHA 固定）:**

| アクション               | バージョン | SHA                                        |
| ------------------------ | ---------- | ------------------------------------------ |
| `actions/checkout`       | v6.0.1     | `8e8c483db84b4bee98b60c0593521ed34d9990e8` |
| `orhun/git-cliff-action` | v4.7.0     | `e16f179f0be49ecdfe63753837f20b9531642772` |

---

### Tag Release ワークフロー（`tag-on-merge.yml`）

| プロパティ      | 値                                                    |
| --------------- | ----------------------------------------------------- |
| **ファイル**    | `.github/workflows/tag-on-merge.yml`                  |
| **トリガー**    | `pull_request: types: [closed]`                       |
| **条件**        | PR がマージ済み かつ ブランチ名が `release/v` で始まる |
| **環境**        | *（なし）*                                            |
| **ランナー**    | `ubuntu-latest`                                       |

**目的:** Release PR がマージされたとき、マージコミットにバージョンタグを自動作成し、`release.yml`（完了まで待機）に続いて `codebuild.yml` をディスパッチします。

**ジョブ: `tag`（"Create Release Tag"）**

| ステップ | 名前                                   | アクション                                                                                  |
| -------- | -------------------------------------- | ------------------------------------------------------------------------------------------- |
| 1        | タグの作成                             | ブランチ名からバージョンを抽出、タグの存在確認、GitHub API 経由で作成                       |
| 2        | Release ワークフローのディスパッチと待機 | `gh workflow run release.yml --ref $TAG --repo $REPO`、その後 `gh run watch` で完了まで待機 |
| 3        | CodeBuild ワークフローのディスパッチ   | `gh workflow run codebuild.yml --ref $TAG --repo $REPO`（ドラフトリリース作成後に実行）     |

**タグ作成:** `gh api repos/.../git/refs` を使用して軽量タグを作成します。

**ワークフローディスパッチ:** `GITHUB_TOKEN` で作成されたタグは、他のワークフローの `on: push: tags` イベントをトリガーしません。この制限を回避するため、`tag-on-merge.yml` は `gh workflow run --ref $TAG` を使って `release.yml` と `codebuild.yml` を明示的にディスパッチします。`workflow_dispatch` イベントはこの `GITHUB_TOKEN` の制限の対象外です。`--ref` がタグに設定されているため、両方のディスパッチされたワークフローは `github.ref = refs/tags/vX.Y.Z` を参照します — 実際のタグプッシュと同一です。ディスパッチは**順次実行**されます：`release.yml` が先に実行され（`gh run watch` で監視）、`codebuild.yml` が成果物をアップロードする前にドラフトリリースが存在することを保証します。リリース実行が見つからないか失敗した場合、フォールバックとして `codebuild.yml` がディスパッチされます。

**セキュリティ:** ブランチ名 `release/vX.Y.Z` はコマンドインジェクションを防ぐため、環境変数経由で渡されます（直接補間ではありません）。ジョブレベルの `if` 条件は `github.event.pull_request.merged == true` を使用し、マージされた PR のみがタグ付けをトリガーすることを保証します。

---

### CodeBuild ワークフロー（`codebuild.yml`）

| プロパティ      | 値                                                                                                                                                                                                              |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ファイル**    | `.github/workflows/codebuild.yml`                                                                                                                                                                               |
| **トリガー**    | `main` への `push`、`v*` タグの `push`、`main` への `pull_request`（ラベルゲート付き、パスフィルター付き）、`workflow_dispatch`（`tag-on-merge.yml` からのディスパッチまたは手動 — UI でタグを選択してリリースビルドをトリガー） |
| **環境**        | `codebuild`（保護、手動承認）                                                                                                                                                                                   |
| **ランナー**    | `ubuntu-latest`                                                                                                                                                                                                 |
| **同時実行**    | `{workflow}-{ref}` でグループ化、進行中のものをキャンセル                                                                                                                                                       |

**目的:** AWS CodeBuild プロジェクトを実行し、S3 からプライマリおよびセカンダリ成果物をダウンロードし、GitHub Actions キャッシュに保存し、ワークフロー成果物としてアップロードし、`v*` タグからトリガーされた場合は GitHub Release に添付します。

**PR ラベルゲート:** `pull_request` イベントの場合、ワークフローは `aidlc-rules/**` 配下のファイルが変更された場合のみ（`paths` フィルター経由）起動し、`build` ジョブは PR に `rules` ラベルが付いている場合のみ実行されます（`contains(github.event.pull_request.labels.*.name, 'rules')` 経由）。`rules` ラベルは `pull-request-lint.yml` の `auto-label` ジョブによって自動的に付与されます（[プルリクエスト検証ワークフロー](#プルリクエスト検証ワークフローpull-request-lintyml)を参照）。トリガーには `types: [opened, synchronize, reopened, labeled]` が含まれるため、ラベル付き PR への後続プッシュでもビルドが自動的に再トリガーされます。`push`、`workflow_dispatch`、タグイベントはラベルチェックを完全にバイパスします。

**ジョブ: `label-reminder`**（PR のみ、`rules` ラベルなし）

| ステップ | 名前                               | アクション                                                                                   |
| -------- | ---------------------------------- | -------------------------------------------------------------------------------------------- |
| 1        | rules ラベル欠如の警告             | Actions サマリーに表示される `::warning::` アノテーションを出力                              |
| 2        | PR へのコメント                    | 1 回限りの PR コメントを投稿（冪等 — リマインダーコメントが既に存在する場合はスキップ）      |

このジョブは `pull_request` イベントで `aidlc-rules/**` が変更されたが `rules` ラベルがない場合にのみ実行されます。メンテナーとレビュアーに評価パイプラインがトリガーされなかったことを通知します。コメントは HTML コメントマーカー（`<!-- rules-label-reminder -->`）を使用して PR ごとに 1 回だけ投稿されます。通常の運用では、`pull-request-lint.yml` の `auto-label` ジョブが `rules` ラベルを自動的に付与するため、このジョブはフォールバックのセーフティネットとして機能します。

**ジョブ: `label-cleanup`**（PR のみ、`rules` ラベルあり）

| ステップ | 名前                          | アクション                                                                               |
| -------- | ----------------------------- | ---------------------------------------------------------------------------------------- |
| 1        | ラベルリマインダーコメントの削除 | `label-reminder` の PR コメントを検索して削除（存在しない場合は何もしない）               |

このジョブは `rules` ラベルが付与されたときに実行され、`codebuild` 環境の承認ゲートを待たずにリマインダーコメントを即座に削除します。

**ジョブ: `build`**

| ステップ | 名前                         | 条件                      | アクション                                                    |
| -------- | ---------------------------- | ------------------------- | ------------------------------------------------------------- |
| 1        | キャッシュ一覧               | *（常時）*                | `gh cache list` で既存プロジェクトキャッシュを確認            |
| 2        | キャッシュ確認               | *（常時）*                | `actions/cache/restore`（`lookup-only: true`）                |
| 3        | AWS 認証情報の設定           | キャッシュミス            | `aws-actions/configure-aws-credentials`（OIDC）               |
| 4        | CodeBuild の実行             | キャッシュミス            | `aws-actions/aws-codebuild-run-build`（インライン buildspec） |
| 5        | ビルド ID                    | キャッシュミス（常時）    | CodeBuild ビルド ID を出力                                    |
| 6        | CodeBuild 成果物のダウンロード | キャッシュミス          | S3 からプライマリ + セカンダリ成果物をダウンロード            |
| 7        | CodeBuild 成果物の一覧       | キャッシュミス            | ダウンロードした zip ファイルの一覧と検査                     |
| 8        | 古いレポートキャッシュの削除 | キャッシュミス            | ブランチの最も古い 3 つのマッチするキャッシュを削除           |
| 9        | レポートをキャッシュに保存   | キャッシュミス            | `actions/cache/save`（キー `{project}-{branch}-{sha}`）       |
| 10       | プライマリ成果物のアップロード | `!env.ACT`              | `actions/upload-artifact`（`{project}.zip`）                  |
| 11       | 評価成果物のアップロード     | `!env.ACT`               | `actions/upload-artifact`（`evaluation.zip`）                 |
| 12       | トレンド成果物のアップロード | `!env.ACT`               | `actions/upload-artifact`（`trend.zip`）                      |
| 13       | リリースへの成果物アップロード | `v*` タグからトリガー   | ビルド成果物を GitHub Release（ドラフトまたは公開済み）に添付 |

**キャッシュ戦略:** キャッシュキー `{project}-{branch}-{sha}` により、同じブランチの同じコミットが 2 回ビルドされることはありません。キャッシュヒット時はステップ 3〜9 が完全にスキップされます。

**インライン buildspec:** ワークフローは外部ファイルを参照する代わりに、完全な `buildspec-override` を埋め込んでいます。buildspec は以下を行います：

- `gh` CLI（dnf 経由）と `uv`（Python パッケージマネージャー）をインストール
- ビルドコンテキストを判定：リリース（タグ付き）、プレリリース（デフォルトブランチ）、またはプレマージ（フィーチャーブランチ）
- `.codebuild/` 配下にプレースホルダーの評価レポートとトレンドレポートファイルを作成
- プライマリ成果物（`.codebuild/` 配下の全ファイル）と 2 つのセカンダリ成果物（`evaluation`、`trend`）を出力

**成果物アップロードの互換性:** アップロードステップは `!env.ACT` でゲートされています。`actions/upload-artifact` v6 は [`act`](https://github.com/nektos/act) ローカルランナーと互換性がないためです。

**外部アクション（すべて SHA 固定）:**

| アクション                              | バージョン | SHA                                        |
| --------------------------------------- | ---------- | ------------------------------------------ |
| `actions/cache/restore`                 | v5.0.3     | `cdf6c1fa76f9f475f3d7449005a359c84ca0f306` |
| `aws-actions/configure-aws-credentials` | v6.0.0     | `8df5847569e6427dd6c4fb1cf565c83acfa8afa7` |
| `aws-actions/aws-codebuild-run-build`   | v1.0.18    | `d8279f349f3b1b84e834c30e47c20dcb8888b7e5` |
| `actions/cache/save`                    | v5.0.3     | `cdf6c1fa76f9f475f3d7449005a359c84ca0f306` |
| `actions/upload-artifact`               | v6.0.0     | `b7c566a772e6b6bfb58ed0dc250532a479d7789f` |

---

### Release ワークフロー（`release.yml`）

| プロパティ      | 値                                                                                                                    |
| --------------- | --------------------------------------------------------------------------------------------------------------------- |
| **ファイル**    | `.github/workflows/release.yml`                                                                                       |
| **トリガー**    | `workflow_dispatch`（`tag-on-merge.yml` からディスパッチ）、`v*` にマッチするタグの `push`（手動タグプッシュのフォールバック） |
| **環境**        | *（なし）*                                                                                                            |
| **ランナー**    | `ubuntu-latest`                                                                                                       |

**目的:** ディスパッチ時またはバージョンタグのプッシュ時に、`aidlc-rules/` の zip を含む**ドラフト** GitHub Release を作成します。リリースはドラフトのまま保持され、CodeBuild 成果物の添付とレビューが公開前に行えるようにします。

**ジョブ: `release`（"Create Release"）**

| ステップ | 名前                    | 条件              | アクション                                                                                                                                          |
| -------- | ----------------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1        | コードのチェックアウト  | *（常時）*        | `actions/checkout`（`fetch-depth: 0`）                                                                                                              |
| 2        | バージョンの抽出        | *（常時）*        | ガード：`GITHUB_REF` が `v*` タグでない場合、`::warning::` を出力して残りのステップをスキップ。それ以外は `version`（`v` なし）と `tag`（`v` 付き）にパース |
| 3        | リリース成果物の作成    | ref が `v*` タグ  | `zip -r ai-dlc-rules-v{VERSION}.zip aidlc-rules/`                                                                                                   |
| 4        | GitHub Release の作成   | ref が `v*` タグ  | `softprops/action-gh-release`（`draft: true`、zip 添付）                                                                                             |

**グレースフルスキップ:** タグではなくブランチからディスパッチされた場合（例：誰かが `main` からワークフローを手動実行）、ジョブは失敗ではなく警告アノテーション付きで正常完了します。これにより Actions UI での紛らわしい赤い × 表示を防ぎます。

**リリース命名:** `AI-DLC Workflow v{VERSION}`（例：`AI-DLC Workflow v0.1.6`）

**外部アクション（SHA 固定）:**

| アクション                    | バージョン | SHA                                        |
| ----------------------------- | ---------- | ------------------------------------------ |
| `actions/checkout`            | v6.0.1     | `8e8c483db84b4bee98b60c0593521ed34d9990e8` |
| `softprops/action-gh-release` | v2.5.0     | `a06a81a03ee405af7f2048a818ed3f03bbf83c7b` |

---

### プルリクエスト検証ワークフロー（`pull-request-lint.yml`）

| プロパティ      | 値                                                                                                                                              |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| **ファイル**    | `.github/workflows/pull-request-lint.yml`                                                                                                       |
| **トリガー**    | `main` への `pull_request_target`（edited, labeled, opened, ready_for_review, reopened, synchronize, unlabeled）、`merge_group`（checks_requested） |
| **環境**        | *（なし）*                                                                                                                                      |
| **ランナー**    | `ubuntu-latest`                                                                                                                                 |
| **同時実行**    | `{workflow}-{ref}` でグループ化、進行中のものをキャンセル                                                                                       |

**目的:** マージ前のプルリクエストを検証します。Conventional Commit 形式の PR タイトル、コントリビューター確認声明、マージ停止制御、do-not-merge ラベルゲートを適用します。マージキューチェックとしても実行されます。

**`pull_request_target` を使用する理由:** このトリガーはワークフローをベースブランチ（PR ヘッドではなく）のコンテキストで実行します。ここでは安全です。なぜなら、どのステップも PR コードをチェックアウトまたは実行せず、ワークフローは PR メタデータ（タイトル、ラベル、本文）のみを検査するためです。`pull_request_target` を使用することで、フォークからの PR でもリポジトリのシークレットとラベルにアクセスできます。

**ジョブ: `get-pr-info`**

| ステップ | 名前        | アクション                                                                                               |
| -------- | ----------- | -------------------------------------------------------------------------------------------------------- |
| 1        | PR 情報取得 | イベントコンテキスト（`pull_request_target`）または API ルックアップ（`merge_group`）から PR 番号とラベルを抽出 |

下流ジョブ用に `pr_number` と `pr_labels` を出力します。`merge_group` イベントの場合、PR 番号は ref 名から抽出され、ラベルは GitHub API 経由で取得されます。`pull_request_target` イベントの場合、値はイベントペイロードから直接取得されます。

**ジョブ: `check-merge-status`（"Check Merge Status"）**

`get-pr-info` に依存。`if: always()` で実行されるため、上流ジョブが失敗しても実行されます。

| チェック             | 動作                                                                          |
| -------------------- | ----------------------------------------------------------------------------- |
| オープンな Release PR | 他の `release/` PR がオープンの場合マージをブロック（同時リリースを防止）      |
| `HALT_MERGES = 0`    | すべてのマージを許可（デフォルト）                                            |
| `HALT_MERGES = -N`   | すべてのマージをブロック                                                      |
| `HALT_MERGES = N`    | PR #N のみマージを許可                                                        |

**ジョブ: `fail-by-label`（"Fail by Label"）**

`get-pr-info` に依存。`if: always()` で実行。PR に `do-not-merge` ラベルがある場合、チェックを失敗させます（`DO_NOT_MERGE_LABEL` 変数で設定可能）。

**ジョブ: `validate`（"Validate PR title"）**

`pull_request` および `pull_request_target` イベントでのみ実行（`merge_group` では実行されません）。`amannn/action-semantic-pull-request` を使用して PR タイトルに Conventional Commit 形式を適用します。

許可されるタイプ：`fix`、`feat`、`build`、`chore`、`ci`、`docs`、`style`、`refactor`、`perf`、`test`。スコープはオプション（`requireScope: false`）。

**ジョブ: `auto-label`（"Auto-label"）**

`pull_request_target` イベントでのみ実行。[`actions/labeler`](https://github.com/actions/labeler) v6.0.1 を使用して、変更されたファイルパスに基づいてラベルを自動的に付与・削除します。ラベルルールは `.github/labeler.yml` で定義されています：

| ラベル          | パスパターン                                    | 説明                                              |
| --------------- | ----------------------------------------------- | ------------------------------------------------- |
| `rules`         | `aidlc-rules/**`                                | CodeBuild 評価パイプラインをトリガー              |
| `documentation` | `**/*.md`（`aidlc-rules/**` を除く）            | ルール以外の Markdown ファイルの変更               |
| `github`        | `.github/**`                                    | ワークフロー、テンプレート、設定の変更             |

`sync-labels: true` により、マッチするファイルが PR の diff に含まれなくなった場合（例：リベースで変更が削除された場合）、ラベルは自動的に削除されます。新しいラベルルールは `.github/labeler.yml` を編集するだけで追加できます — ワークフローの変更は不要です。

**ジョブ: `contributorStatement`（"Require Contributor Statement"）**

`pull_request` および `pull_request_target` イベントでのみ実行。ボットアカウント（`dependabot[bot]`、`github-actions[bot]`、`github-actions`、`aidlc-workflows`）はスキップされます。PR 本文に `.github/pull_request_template.md` のコントリビューター確認テキストが含まれていることを検証します：

> By submitting this pull request, I confirm that you can use, modify, copy, and redistribute this contribution, under the terms of the project license.

**外部アクション（SHA 固定）:**

| アクション                                | バージョン | SHA                                        |
| ----------------------------------------- | ---------- | ------------------------------------------ |
| `actions/labeler`                         | v6.0.1     | `634933edcd8ababfe52f92936142cc22ac488b1b` |
| `amannn/action-semantic-pull-request`     | v6.1.1     | `48f256284bd46cdaab1048c3721360e808335d50` |
| `actions/github-script`                   | v8.0.0     | `ed597411d8f924073f98dfc5c65a23a2325f34cd` |

---

### セキュリティスキャナーワークフロー（`security-scanners.yml`）

| プロパティ      | 値                                                                                             |
| --------------- | ---------------------------------------------------------------------------------------------- |
| **ファイル**    | `.github/workflows/security-scanners.yml`                                                      |
| **トリガー**    | `main` への `push`、`main` への `pull_request`、`schedule`（毎日 03:47 UTC）、`workflow_dispatch` |
| **環境**        | *（なし）*                                                                                     |
| **ランナー**    | `ubuntu-latest`                                                                                |
| **同時実行**    | `{workflow}-{ref}` でグループ化、進行中のものをキャンセル                                       |

**目的:** 6 つの独立したセキュリティスキャナーを並列実行し、シークレット、脆弱性、設定ミス、マルウェアを検出します。すべての HIGH および CRITICAL の検出結果は、マージ前に修正またはリスク受容の文書化が必要です（[セキュリティ検出要件](#セキュリティ検出要件)を参照）。

**権限モデル:** ワークフローレベルで全拒否、各ジョブで `actions: read`、`contents: read`、`security-events: write` のみを付与。

**ジョブ:**

| ジョブ     | スキャナー | 検出対象                                    | 失敗条件                                                     |
| ---------- | ---------- | ------------------------------------------- | ------------------------------------------------------------ |
| `gitleaks` | Gitleaks   | git 履歴内のシークレット                    | `.gitleaks-baseline.json` にないシークレット                  |
| `semgrep`  | Semgrep    | セキュリティアンチパターン（全言語）        | 検出あり（PR の場合：`--baseline-commit` による新規検出のみ） |
| `grype`    | Grype      | 依存関係の既知の CVE                        | HIGH または CRITICAL の CVE（`fail-on-severity: high`）       |
| `bandit`   | Bandit     | Python のセキュリティ問題                   | 高信頼度の検出                                               |
| `checkov`  | Checkov    | IaC の設定ミス（GitHub Actions、Dockerfile） | チェック失敗（スキップされたチェックを除く）                  |
| `clamav`   | ClamAV     | マルウェアとウイルス                        | 検出あり                                                     |

**遅延失敗パターン:** すべてのスキャナーは終了コードをキャプチャしてステップを失敗させません（`set +e`）。SARIF レポートを成果物として、また GitHub Code Scanning にアップロードした後、検出結果があった場合にのみジョブを失敗させます。これにより、結果に関わらず常に結果が保存されます。ClamAV も同じパターンに従いますが、SARIF の代わりにテキストログをアップロードします。

**設定ファイル:**

| ファイル                  | 目的                                           |
| ------------------------- | ---------------------------------------------- |
| `.bandit`                 | Bandit のターゲット、除外、信頼度レベル        |
| `.semgrepignore`          | Semgrep のパス除外                             |
| `.gitleaks.toml`          | Gitleaks のルールセット拡張とパス許可リスト    |
| `.gitleaks-baseline.json` | 既知の検出結果（テスト用認証情報）             |
| `.grype.yaml`             | Grype の重大度閾値と CVE 無視リスト            |
| `.checkov.yaml`           | Checkov のフレームワークとスキップするチェック  |

**バージョン固定:** すべてのスキャナーツールのバージョン、GitHub Actions、コンテナイメージは、再現可能なビルドを保証しサプライチェーン攻撃を防ぐため、ワークフローファイル内で特定のバージョンまたはコミット SHA に固定されています。これらの固定は定期的に（少なくとも四半期ごとに）レビューおよび更新する必要があります。更新手順については[固定バージョンの更新](#固定バージョンの更新)を参照してください。

修正および抑制の詳細な手順については、[開発者ガイド — セキュリティスキャナー](DEVELOPERS_GUIDE-ja.md#セキュリティスキャナー)を参照してください。

---

## 保護された環境

| 環境        | 使用元                      | 目的                                          |
| ----------- | --------------------------- | --------------------------------------------- |
| `codebuild` | `codebuild.yml` ジョブ `build` | CodeBuild 用の AWS 認証情報へのアクセスをゲート |

`codebuild` 環境は唯一の保護された環境です。以下を含みます：

- `AWS_CODEBUILD_ROLE_ARN` シークレット（OIDC ベースの AWS ロール引き受けに必要）
- `CODEBUILD_PROJECT_NAME`、`AWS_REGION`、`ROLE_DURATION_SECONDS` リポジトリ変数（リポジトリレベルで設定される場合もあり）

環境保護ルール（GitHub リポジトリ設定で構成）には、必須レビュアーやデプロイブランチ制限が含まれる場合があります。

---

## シークレットと変数

### シークレット

| シークレット             | スコープ                    | 使用元                                                                       | 目的                                                                                                          |
| ------------------------ | --------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `AWS_CODEBUILD_ROLE_ARN` | 環境（`codebuild`）        | `codebuild.yml`                                                              | OIDC ベースの AWS STS ロール引き受け用 IAM ロール ARN                                                         |
| `GITHUB_TOKEN`           | 自動（GitHub 提供）        | `release.yml`、`release-pr.yml`、`tag-on-merge.yml`、`pull-request-lint.yml` | GitHub API 呼び出しの認証（リリース作成、PR 作成、タグ作成、ワークフローディスパッチ、PR 検証）               |

`codebuild.yml` ワークフローはキャッシュ管理とリリースアセットアップロードに `github.token`（自動トークン、`secrets.` プレフィックスなしでアクセス）も使用します。

### リポジトリ変数

| 変数                      | 使用元                  | デフォルト値        | 目的                                                             |
| ------------------------- | ----------------------- | ------------------- | ---------------------------------------------------------------- |
| `CODEBUILD_PROJECT_NAME`  | `codebuild.yml`         | `codebuild-project` | AWS CodeBuild プロジェクト名                                     |
| `AWS_REGION`              | `codebuild.yml`         | `us-east-1`         | CodeBuild と STS の AWS リージョン                               |
| `ROLE_DURATION_SECONDS`   | `codebuild.yml`         | `7200`              | STS セッション期間（秒）                                        |
| `DO_NOT_MERGE_LABEL`      | `pull-request-lint.yml` | `do-not-merge`      | PR マージをブロックするラベル名                                  |
| `HALT_MERGES`             | `pull-request-lint.yml` | `0`                 | マージゲート：`0` = 全許可、`-N` = 全ブロック、`N` = PR #N のみ  |

すべての変数は `${{ vars.VAR || 'default' }}` 構文による適切なデフォルト値を持つため、明示的な変数設定なしでもワークフローは動作します。

---

## 権限モデル

### ワークフローレベルの権限

| ワークフロー              | 権限                                              |
| ------------------------- | ------------------------------------------------- |
| `codebuild.yml`           | 全 16 スコープを明示的に `none` に設定            |
| `pull-request-lint.yml`   | 全 16 スコープを明示的に `none` に設定            |
| `release.yml`             | 全 16 スコープを明示的に `none` に設定            |
| `release-pr.yml`          | 全 16 スコープを明示的に `none` に設定            |
| `security-scanners.yml`   | 全 16 スコープを明示的に `none` に設定            |
| `tag-on-merge.yml`        | 全 16 スコープを明示的に `none` に設定            |

### ジョブレベルの権限（オーバーライド）

| ワークフロー            | ジョブ                 | 権限                                              | 理由                                                                                                         |
| ----------------------- | ---------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `codebuild.yml`         | `label-reminder`       | `pull-requests: write`                            | `rules` ラベル欠如時にリマインダーコメントを投稿                                                             |
| `codebuild.yml`         | `label-cleanup`        | `pull-requests: write`                            | `rules` ラベル付与時にリマインダーコメントを削除                                                             |
| `codebuild.yml`         | `build`                | `actions: write`、`contents: write`、`id-token: write` | キャッシュ管理、リリースアセットアップロード、AWS STS 用 OIDC トークン                                       |
| `pull-request-lint.yml` | `auto-label`           | `contents: read`、`issues: write`、`pull-requests: write` | 変更ファイルパスに基づくラベル付与/削除。`issues: write` はまだ存在しないラベルの作成を許可                    |
| `pull-request-lint.yml` | `get-pr-info`          | `contents: read`、`pull-requests: read`           | API 経由で PR メタデータとラベルを読み取り                                                                   |
| `pull-request-lint.yml` | `check-merge-status`   | `pull-requests: read`                             | マージゲートチェック用に PR 状態を読み取り                                                                   |
| `pull-request-lint.yml` | `validate`             | `pull-requests: read`                             | Conventional Commit 検証用に PR タイトルを読み取り                                                           |
| `pull-request-lint.yml` | `contributorStatement` | `pull-requests: read`                             | コントリビューター確認用に PR 本文を読み取り                                                                 |
| `release.yml`           | `release`              | `contents: write`                                 | ドラフトリリースの作成と zip 成果物の添付                                                                    |
| `release-pr.yml`        | `release-pr`           | `contents: write`、`pull-requests: write`         | Changelog 生成、ブランチプッシュ、PR 作成                                                                    |
| `tag-on-merge.yml`      | `tag`                  | `contents: write`、`actions: write`               | API 経由でタグ作成、release と codebuild ワークフローのディスパッチ                                           |

6 つのワークフローすべてが**全拒否後に付与**パターンに従います：すべての権限スコープがワークフローレベルで `none` に設定され、必要なスコープのみがジョブレベルで付与されます。これは最も厳格な設定であり、侵害されたステップからの権限昇格を防ぎます。`security-scanners.yml` は 6 つの各ジョブに `actions: read`、`contents: read`、`security-events: write` を付与します。

---

## セキュリティ態勢

| 制御                        | 実装                                                                                                                                                                                                                                                    |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **サプライチェーン保護**    | すべての外部アクションを完全なコミット SHA に固定（可変バージョンタグではなく）                                                                                                                                                                          |
| **AWS 認証**                | `id-token: write` による OIDC ベースのロール引き受け — 静的認証情報の保存なし                                                                                                                                                                           |
| **最小権限トークン**        | 6 つのワークフローすべてがワークフローレベルで全 16 権限スコープを明示的に拒否、ジョブレベルで必要なスコープのみを付与                                                                                                                                    |
| **環境保護**                | `codebuild` 環境がレビュアー/ブランチルールの可能性を持つ AWS 認証情報アクセスをゲート                                                                                                                                                                  |
| **セキュリティスキャン**    | 6 つの自動スキャナー（SAST、SCA、シークレット、IaC、マルウェア）が `main` へのすべてのプッシュ、すべての PR、毎日実行。検出結果は GitHub Code Scanning に公開。すべての HIGH および CRITICAL の検出結果は修正またはリスク受容の文書化が必要                  |
| **ラベルゲート CI**         | `codebuild.yml` は PR に `rules` ラベルを要求し、`aidlc-rules/**` の変更に対してのみトリガー。不要なビルドと環境承認プロンプトを防止。ラベルは `pull-request-lint.yml` の `auto-label` ジョブにより自動付与                                                 |
| **同時実行制御**            | `codebuild.yml`、`pull-request-lint.yml`、`security-scanners.yml` は同じブランチの進行中の実行をキャンセル                                                                                                                                               |
| **安全な PR トリガー**      | `pull-request-lint.yml` は `pull_request_target` を使用するが PR コードをチェックアウトしない — メタデータ（タイトル、ラベル、本文）のみを検査                                                                                                            |
| **インジェクション安全な入力** | `run:` ブロック内での `${{ }}` 式補間ゼロ — すべての動的値（`github.ref_name`、`github.repository`、`env.*`、イベント入力）はステップレベルの `env:` または自動エクスポートされたワークフロー `env:` 変数経由で渡される                                     |
| **コードオーナーシップ**    | `.github/`（ワークフロー含む）は CODEOWNERS 経由で `@awslabs/aidlc-admins` が排他的に所有                                                                                                                                                                |
| **アカウントマスキング**    | AWS 認証情報設定で `mask-aws-account-id: true`                                                                                                                                                                                                          |

### セキュリティ検出要件

すべてのスキャナーからの **HIGH** および **CRITICAL** セキュリティ検出結果は、`main` への PR マージ前に**修正**または**リスク受容の文書化**が必要です。以下に適用されます：

- **Bandit / Semgrep（SAST）:** 高重大度のコード検出結果は修正するか、検出結果が許容される理由を説明する正当化付きのインラインコメント（`# nosec` / `# nosemgrep`）で抑制する必要があります
- **Grype（SCA）:** HIGH および CRITICAL の CVE は影響を受ける依存関係のアップグレードにより解決する必要があります。修正が利用できない場合は、CVE、影響を受けるパッケージ、受容理由を含むエントリを `.grype.yaml` の `ignore` に追加します
- **Gitleaks（シークレット）:** 検出されたシークレットは直ちにローテーションする必要があります。合成/テスト用認証情報のみがベースライン（`.gitleaks-baseline.json`）に追加できます
- **Checkov（IaC）:** 失敗したチェックは修正するか、理由付きのインライン `# checkov:skip=` コメントで抑制するか、コメント付きで `.checkov.yaml` の `skip-check` に追加する必要があります
- **ClamAV（マルウェア）:** 検出があった場合は調査してファイルを削除する必要があります。抑制メカニズムはありません

**リスク受容プロセス:**

1. 開発者が明確な正当化付きの適切な抑制（インラインコメントまたは設定エントリ）を追加
2. 抑制は通常の PR コードレビュープロセスの一部としてレビュー
3. `@awslabs/aidlc-admins` または `@awslabs/aidlc-maintainers` のレビュアーがリスク受容を承認する必要あり
4. LOW および MEDIUM の検出結果は実用的な場合に対処すべきですが、マージをブロックしません

スキャナーごとの修正および抑制の詳細な手順については、[開発者ガイド — セキュリティスキャナー](DEVELOPERS_GUIDE-ja.md#セキュリティスキャナー)を参照してください。

---

## コードオーナーシップ

`.github/CODEOWNERS` で定義：

| パス                                          | オーナー                                                                      |
| --------------------------------------------- | ----------------------------------------------------------------------------- |
| `*`（デフォルト）                              | `@awslabs/aidlc-admins` `@awslabs/aidlc-maintainers`                          |
| `.github/`                                    | `@awslabs/aidlc-admins`                                                       |
| `.github/CODEOWNERS`                          | `@awslabs/aidlc-admins`                                                       |
| `aidlc-rules/`                                | `@awslabs/aidlc-admins` `@awslabs/aidlc-maintainers` `@awslabs/aidlc-writers` |
| `assets/`                                     | `@awslabs/aidlc-admins` `@awslabs/aidlc-maintainers` `@awslabs/aidlc-writers` |
| `scripts/`                                    | `@awslabs/aidlc-admins` `@awslabs/aidlc-maintainers`                          |
| `CHANGELOG.md`、`cliff.toml`、`LICENSE` 等    | `@awslabs/aidlc-admins`                                                       |

**重要な意味:** `.github/`（ワークフロー、CODEOWNERS、Issue テンプレート）への変更を承認できるのは `@awslabs/aidlc-admins` のみです。

---

## リリースプロセス

リリースは **changelog-first** フローに従います：CHANGELOG はタグ作成*前*に更新されるため、タグ付きコミットには常にそのバージョンの changelog エントリが含まれます。プロセスには 3 つの人手による確認ポイント（PR マージ、CodeBuild 承認、リリース公開）があります。

1. **Release PR ワークフローのディスパッチ**（GitHub Actions UI 経由）：
   - Actions → Release PR → Run workflow に移動
   - オプションでバージョンを指定（例：`0.2.0`）。空欄にすると Conventional Commits から自動決定
   - `release-pr.yml` が `CHANGELOG.md` を生成し、バージョンを `aidlc-rules/VERSION` に書き込み、`release/v1.2.0` ブランチで `release` と `rules` ラベル付きの PR を作成

2. **Release PR のレビューとマージ：**
   - Changelog の内容が正しいことを確認
   - PR をマージ（`CHANGELOG.md` は `@awslabs/aidlc-admins` が所有するため、承認が必要）
   - `tag-on-merge.yml` がマージコミットにタグ `v1.2.0` を自動作成し、リリースおよびビルドワークフローをディスパッチ

3. **`release.yml` が自動実行**（`tag-on-merge.yml` が `--ref v1.2.0` でディスパッチ）：
   - `aidlc-rules/` を `ai-dlc-rules-v1.2.0.zip` に圧縮
   - "AI-DLC Workflow v1.2.0" という名前の**ドラフト** GitHub Release を zip 添付で作成

4. **`codebuild.yml` が自動実行**（`tag-on-merge.yml` がディスパッチ。`codebuild` 環境の承認が必要）：
   - タグ付きコミットで CodeBuild を実行
   - ビルド成果物（プライマリ、評価、トレンド）をダウンロード
   - 成果物をドラフトリリースに添付（まだ存在しない場合はドラフトを作成）

5. **リリースの公開**（GitHub UI で "Publish release" をクリック）：
   - 期待されるすべての成果物が添付されていることを確認（ルール zip + ビルド成果物）
   - リリースノートをレビューし、必要に応じて編集

**注意:** `codebuild` 保護環境のデプロイブランチルールは、タグトリガーのビルドが進行できるよう、`v*` タグを（`main` に加えて）許可するよう更新が必要な場合があります。

---

## Changelog 設定

`cliff.toml` で定義（`release-pr.yml` が使用）：

| 設定              | 値                                                    |
| ----------------- | ----------------------------------------------------- |
| **コミット形式**  | Conventional Commits（`feat:`、`fix:`、`docs:` 等）   |
| **タグパターン**  | `v[0-9].*`                                            |
| **ソート順**      | 古い順                                                |

**コミットグループ:**

| プレフィックス | グループ名    |
| -------------- | ------------- |
| `feat`         | Features      |
| `fix`          | Bug Fixes     |
| `docs`         | Documentation |
| `perf`         | Performance   |
| `refactor`     | Refactoring   |
| `style`        | Style         |
| `test`         | Tests         |
| `build`        | CI/CD         |
| `ci`           | CI/CD         |
| `chore`        | Miscellaneous |

**フィルターされるコミット:**

| パターン                 | アクション                                     |
| ------------------------ | ---------------------------------------------- |
| `docs: update changelog` | スキップ（以前のリリースフローからのノイズ）    |

非 Conventional Commits はフィルターアウトされます（`filter_unconventional = true`）。

**バージョンバンプルール**（`[bump]` セクションで定義）：

| ルール                                | 効果                                          |
| ------------------------------------- | --------------------------------------------- |
| `features_always_bump_minor = true`   | `feat:` コミットがマイナーバージョンバンプをトリガー |
| `breaking_always_bump_major = true`   | 破壊的変更がメジャーバージョンバンプをトリガー |

これらのルールは `release-pr.yml` で次のバージョンを自動決定する際に `git-cliff --bumped-version` によって使用されます。

---

## 固定バージョンの更新

ワークフローファイル内のすべてのスキャナーツール、GitHub Actions、コンテナイメージは、特定のバージョンまたはコミット SHA に固定されています。これによりサプライチェーン攻撃を防ぎ、再現可能なビルドを保証しますが、セキュリティパッチや新機能に追従するための定期的なメンテナンスが必要です。

固定バージョンは**少なくとも四半期ごと**にレビューおよび更新する必要があります。

<!-- TODO: 固定バージョンの更新手順を追加。以下を含む：
  - 各スキャナーツールの最新バージョンの確認方法（PyPI、GitHub releases、Docker Hub）
  - GitHub Actions のコミット SHA の検索方法（gh api repos/OWNER/REPO/git/ref/tags/TAG）
  - Docker イメージダイジェストの検索方法（docker manifest inspect）
  - 更新が動作することの検証方法（フィーチャーブランチでワークフローを実行）
  - スキャナーツールアップグレード時の破壊的変更の対処方法
  - Dependabot または Renovate による自動化の検討
-->
