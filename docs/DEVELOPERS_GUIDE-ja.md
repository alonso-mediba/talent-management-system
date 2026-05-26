# 開発者ガイド

## CodeBuild のローカル実行

[CodeBuild ローカルエージェント](https://docs.aws.amazon.com/codebuild/latest/userguide/use-codebuild-agent.html)を使用して、AWS CodeBuild ビルドをローカルで実行できます。リモートにプッシュせずに buildspec の変更をテストするのに便利です。

### 前提条件

- Docker がインストールされ、実行中であること
- `codebuild_build.sh` スクリプト：

### 基本的な使い方

1. セットアップ

- ローカル CodeBuild スクリプトをダウンロードし、実行可能にします。
- `GH_TOKEN` 環境変数の GitHub Personal Access Token（PAT）を `./.env` ファイルに書き込みます

```bash
if [ ! -f codebuild_build.sh ]; then
  curl -O https://raw.githubusercontent.com/aws/aws-codebuild-docker-images/master/local_builds/codebuild_build.sh && chmod +x codebuild_build.sh;
fi;
echo "GH_TOKEN=${GH_TOKEN:-ghp_notset}" > "./.env";
```

1. 反復作業

- *オプションで `.github/workflows/codebuild.yml` GitHub ワークフローの `buildspec-override` 値を編集*
- ワークフローの内容に基づいて `./buildspec.yml` をローカルファイルに更新
- マシンアーキテクチャに基づくイメージで AWS CodeBuild ビルドをローカル実行

```bash
cat .github/workflows/codebuild.yml \
    | uvx yq -r '.jobs.build.steps[] | select(.id == "codebuild") | .with["buildspec-override"]' \
    > buildspec.yml
./codebuild_build.sh \
  -i "public.ecr.aws/codebuild/amazonlinux-$([ "$(arch)" = "arm64" -o "$(arch)" = "aarch64" ] && echo "aarch64" || echo "x86_64")-standard:$([ "$(arch)" = "arm64" -o "$(arch)" = "aarch64" ] && echo "3.0" || echo "5.0")" \
  -a "./.codebuild/artifacts/" \
  -l "public.ecr.aws/codebuild/local-builds:$([ "$(arch)" = "arm64" -o "$(arch)" = "aarch64" ] && echo "aarch64" || echo "latest")" \
  -c \
  -e "./.env"
```

### スクリプトの全オプション

| フラグ         | 必須       | 説明                                                                                                                                                                                      |
| -------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `-i IMAGE`     | はい       | カスタマービルドコンテナイメージ（例：`aws/codebuild/standard:5.0`）                                                                                                                      |
| `-a DIR`       | はい       | 成果物出力ディレクトリ                                                                                                                                                                    |
| `-b FILE`      | いいえ     | buildspec オーバーライドファイル。デフォルトはソースディレクトリの `buildspec.yml`                                                                                                          |
| `-s DIR`       | いいえ     | ソースディレクトリ。最初の `-s` がプライマリソース。追加の `-s` フラグはセカンダリソース用に `<sourceIdentifier>:<sourceLocation>` 形式を使用。デフォルトは現在の作業ディレクトリ            |
| `-l IMAGE`     | いいえ     | デフォルトのローカルエージェントイメージをオーバーライド                                                                                                                                  |
| `-r DIR`       | いいえ     | レポート出力ディレクトリ                                                                                                                                                                  |
| `-c`           | いいえ     | ローカルホストの AWS 設定と認証情報を使用（`~/.aws` および `AWS_*` 環境変数）                                                                                                             |
| `-p PROFILE`   | いいえ     | 使用する AWS CLI プロファイル（`-c` が必要）                                                                                                                                              |
| `-e FILE`      | いいえ     | 環境変数を含むファイル（`VAR=VAL` 形式、1 行に 1 つ）                                                                                                                                    |
| `-m`           | いいえ     | ソースディレクトリをビルドコンテナに直接マウント                                                                                                                                          |
| `-d`           | いいえ     | ビルドコンテナを Docker 特権モードで実行                                                                                                                                                  |

## セキュリティスキャナー

[`security-scanners.yml`](../.github/workflows/security-scanners.yml) ワークフローは、`main` へのすべてのプッシュ、`main` をターゲットとするすべての PR、および毎日のスケジュールで 6 つのスキャナーを実行します。各スキャナーは SARIF レポートを GitHub Code Scanning（**Security** タブで確認可能）およびダウンロード可能な成果物としてアップロードします。

ClamAV を除くすべてのスキャナーは**遅延失敗パターン**を使用します：スキャンは常に完了まで実行され、結果がアップロードされた後にジョブが失敗します。これにより、ビルドが失敗しても検出結果が記録されることが保証されます。

### Bandit — Python SAST

**検出対象:** Python コードの一般的なセキュリティ問題（例：`subprocess`、`eval` の使用、ハードコードされたパスワード、弱い暗号）。

**失敗条件:** 重大度レベルに関わらず、**高信頼度**の検出。使用される正確なフィルターについては [`.github/workflows/security-scanners.yml`](../.github/workflows/security-scanners.yml) の Bandit 設定を参照してください。

**スコープ:** リポジトリ内のすべての追跡対象 Python ファイルに対して実行。正確な include/exclude パターンについては [`.github/workflows/security-scanners.yml`](../.github/workflows/security-scanners.yml) を参照してください。

**検出結果の確認方法:**

1. GitHub Security タブの **Code Scanning** アラートを確認するか、`bandit.sarif` 成果物をダウンロード
2. 各検出結果には Bandit ルール ID（例：`B603`）とリスクの説明が含まれます

**修正方法:**

- **コードを修正** — 推奨されるアプローチ。Bandit のドキュメントに各ルールの安全な代替手段が記載されています
- **インラインで抑制** — 影響を受ける行に `# nosec BXXX`（正当化付き）を追加：

  ```python
  subprocess.run(cmd, check=True)  # nosec B603 — cmd は検証済み設定から構築、ユーザー入力ではない
  ```

- **パスを除外** — `.bandit` の `exclude` リストに追加

### Semgrep — マルチ言語 SAST

**検出対象:** 完全な Semgrep Registry（`--config=r/all`）を使用した、すべての言語にわたるセキュリティアンチパターン、危険な API 使用、コード品質の問題。

**失敗条件:** 検出あり。PR では、**新規**の検出結果（PR ベースコミットとの比較）のみが失敗をトリガー — 既存の検出結果は `--baseline-commit` により無視されます。

**検出結果の確認方法:**

1. **Code Scanning** アラートを確認するか、`semgrep.sarif` 成果物をダウンロード
2. 各検出結果にはルール ID（例：`python.lang.security.dangerous-subprocess-use-audit`）とルールドキュメントへのリンクが含まれます

**修正方法:**

- **コードを修正** — Semgrep Registry ドキュメントのルールの推奨修正に従う
- **インラインで抑制** — 影響を受ける行に `# nosemgrep: <rule-id>` を追加：

  ```python
  time.sleep(5)  # nosemgrep: arbitrary-sleep — サーバー起動のポーリング
  ```

  YAML ファイルの場合：

  ```yaml
  run: exit ${{ steps.scan.outputs.exit_code }}  # nosemgrep: yaml.github-actions.security.curl-eval.curl-eval
  ```

- **パスを除外** — `.semgrepignore` にパスを追加（注意：`changed-semgrepignore` 監査ルールが新しいエントリをアプリケーションセキュリティレビュー用にフラグします）

### Grype — 依存関係脆弱性スキャン（SCA）

**検出対象:** ロックファイル、マニフェスト、コンテナイメージをスキャンして、プロジェクト依存関係の既知の CVE を検出。

**失敗条件:** **HIGH または CRITICAL** と評価された脆弱性（`.grype.yaml` の `fail-on-severity: high`）。LOW および MEDIUM の脆弱性は報告されますが、ビルドを失敗させません。

**検出結果の確認方法:**

1. **Code Scanning** アラートを確認するか、`grype.sarif` 成果物をダウンロード
2. 各検出結果には CVE ID、影響を受けるパッケージ、インストール済みバージョン、修正バージョン（利用可能な場合）が含まれます

**修正方法:**

- **依存関係をアップグレード** — 推奨されるアプローチ。パッチ済みバージョンが存在するか確認し、該当する `pyproject.toml` またはロックファイルを更新
- **設定で抑制** — `.grype.yaml` の `ignore` リストに理由付きのエントリを追加：

  ```yaml
  ignore:
    - vulnerability: CVE-2024-12345
      reason: "サーバーサイド XML パースにのみ影響し、当プロジェクトでは使用していない"
  ```

  特定のパッケージにスコープを限定できます：

  ```yaml
  ignore:
    - vulnerability: CVE-2024-12345
      package:
        name: "some-package"
        version: "1.2.3"
      reason: "バージョン固定済み。影響を受けるコードパスは到達不能"
  ```

> **注意:** Grype は SCA スキャナーです — ソースコードの行ではなく依存関係を分析します。抑制用のインラインコードコメントはありません。すべてのリスク受容は `.grype.yaml` に記載します。

### Gitleaks — シークレット検出

**検出対象:** git 履歴のどこかにコミットされたシークレット（API キー、トークン、パスワード、秘密鍵）。

**失敗条件:** ベースラインファイル（`.gitleaks-baseline.json`）に存在しないシークレット。

**検出結果の確認方法:**

1. `gitleaks.sarif` 成果物をダウンロード
2. 各検出結果にはシークレットの種類（例：`generic-api-key`、`jwt`）、ファイル、コミットが記載されます

**修正方法:**

- **シークレットを直ちにローテーション** — 検出されたシークレットは漏洩したものとして扱う
- **履歴から削除** — `git filter-repo` または BFG Repo-Cleaner を使用して、すべてのコミットからシークレットを除去
- **ベースラインに追加** — 既知の誤検知（例：合成認証情報を含むテストフィクスチャ）のみ。ベースラインを再生成：

  ```bash
  gitleaks git --config=.gitleaks.toml --report-path=.gitleaks-baseline.json --report-format=json .
  ```

  コミット前に更新されたベースラインを慎重にレビューしてください
- **パスを許可リストに追加** — シークレットのようなパターンを意図的に含むファイル（例：テスト用認証情報スクラバー）のために、`.gitleaks.toml` の `[allowlist] paths` に正規表現を追加

### Checkov — Infrastructure as Code スキャン

**検出対象:** GitHub Actions ワークフローと Dockerfile の設定ミス（例：固定されていないアクション、セキュリティ設定の欠如、過度に広い権限）。

**スコープ:** `github_actions` と `dockerfile` フレームワークのみをスキャン（`.checkov.yaml` で設定）。

**失敗条件:** `skip-check` にリストされたチェックを除く、すべてのチェック失敗。

**検出結果の確認方法:**

1. **Code Scanning** アラートを確認するか、`checkov.sarif` 成果物をダウンロード
2. 各検出結果にはチェック ID（例：`CKV_GHA_7`、`CKV_DOCKER_2`）と設定ミスの説明が含まれます

**修正方法:**

- **設定を修正** — 特定のチェック ID について Checkov のドキュメントに従う
- **インラインで抑制** — 影響を受ける行の上または行にコメントを追加：

  Dockerfile の場合：

  ```dockerfile
  # checkov:skip=CKV_DOCKER_2:ビルド専用イメージのためヘルスチェック不要
  FROM python:3.12-slim
  ```

  GitHub Actions ワークフローの場合：

  ```yaml
  # checkov:skip=CKV_GHA_7:buildspec-override にはユーザーパラメータが必要
  - uses: aws-actions/aws-codebuild-run-build@v1
  ```

  1 行に複数のスキップ：

  ```yaml
  # checkov:skip=CKV_DOCKER_2,CKV_DOCKER_3:両方の理由
  ```

- **リポジトリ全体でスキップ** — `.checkov.yaml` の `skip-check` リストにチェック ID を追加し、理由をコメントで説明

### ClamAV — マルウェアスキャン

**検出対象:** ClamAV のシグネチャデータベースを使用して、リポジトリファイル内のマルウェア、ウイルス、トロイの木馬を検出。

**失敗条件:** マルウェア検出あり（バイナリの合格/不合格）。

**検出結果の確認方法:**

1. `clamdscan.txt` 成果物をダウンロード — 感染ファイルパスを含む完全なスキャンログが含まれます

> **注意:** ClamAV は SARIF 出力を生成せず、GitHub Code Scanning と統合されません。結果はテキストログ成果物としてのみ利用可能です。

**修正方法:**

- **感染ファイルを削除**し、どのように混入したかを調査
- **検出を検証** — 誤検知はまれですが可能性あり。ClamAV のシグネチャ名を既知の FP データベースと照合

### 失敗閾値のまとめ

| スキャナー | 失敗条件                         | 重大度フィルター    | 設定ファイル                                |
| ---------- | -------------------------------- | ------------------- | ------------------------------------------- |
| Bandit     | 高信頼度の検出                   | 全重大度            | `.bandit`                                   |
| Semgrep    | 検出あり（PR：新規のみ）        | 全重大度            | `.semgrepignore`                            |
| Grype      | HIGH または CRITICAL の CVE      | LOW/MEDIUM は失敗しない | `.grype.yaml`                           |
| Gitleaks   | ベースラインにないシークレット   | すべて              | `.gitleaks.toml`、`.gitleaks-baseline.json` |
| Checkov    | チェック失敗                     | すべて（スキップ除く） | `.checkov.yaml`                          |
| ClamAV     | マルウェア検出                   | バイナリ合格/不合格 | なし                                        |

### 抑制方法のまとめ

| スキャナー | インラインコメント          | 設定レベル                    | ベースライン/差分             |
| ---------- | --------------------------- | ----------------------------- | ----------------------------- |
| Bandit     | `# nosec BXXX`              | `.bandit` `exclude`           | —                             |
| Semgrep    | `# nosemgrep: rule-id`      | `.semgrepignore`              | PR での `--baseline-commit`   |
| Grype      | *（該当なし — SCA）*        | `.grype.yaml` `ignore`        | —                             |
| Gitleaks   | —                           | `.gitleaks.toml` `allowlist`  | `.gitleaks-baseline.json`     |
| Checkov    | `# checkov:skip=ID:reason`  | `.checkov.yaml` `skip-check`  | —                             |
| ClamAV     | —                           | —                             | —                             |

## GitHub Actions のローカル実行

*注意：これは [`act`](https://github.com/nektos/act) ツールを使用し、"us-east-1" の有効な AWS CodeBuild プロジェクト `codebuild-project` へのアクセスを前提としています*

```shell
act --platform ubuntu-latest=-self-hosted \
    --job build \
    --workflows .github/workflows/codebuild.yml \
    --env-file .env \
    --var CODEBUILD_PROJECT_NAME=codebuild-project \
    --var AWS_REGION=us-east-1 \
    --var ROLE_DURATION_SECONDS=7200 \
    --artifact-server-path=$PWD/.codebuild/artifacts \
    --cache-server-path=$PWD/.codebuild/artifacts \
    --env ACT_CODEBUILD_DIR=$PWD/.codebuild/downloads \
    --bind
```
