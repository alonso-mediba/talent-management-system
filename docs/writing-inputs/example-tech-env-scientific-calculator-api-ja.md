# 技術環境ドキュメント: CalcEngine 関数電卓 API

## プロジェクト技術概要

- **プロジェクト名**: CalcEngine
- **プロジェクトタイプ**: グリーンフィールド
- **主要ランタイム環境**: クラウド
- **クラウドプロバイダー**: AWS
- **ターゲットデプロイモデル**: サーバーレス（API Gateway + Lambda）
- **パッケージマネージャー**: uv
- **チーム規模**: 4名（バックエンド開発者2名、ドキュメントポータル用フロントエンド開発者1名、QA エンジニア1名）
- **チーム経験**: Python バックエンドの豊富な経験、AWS の中程度の経験、数学ライブラリ開発の経験なし。チームは FastAPI と Flask を業務で使用経験あり。pytest に精通。CDK の経験は限定的（サンプルが必要）。

---

## プログラミング言語

### 必須言語

| 言語 | バージョン | 用途 | 根拠 |
| --- | --- | --- | --- |
| Python | 3.12+ | API サービス、数学エンジン、Lambda ハンドラー、CDK インフラ | チームの主要言語。豊富な数学エコシステム（mpmath, numpy, scipy）。uv が高速で信頼性の高い依存関係管理を提供。 |
| HTML/CSS/JS | ES2022+ | ドキュメントポータル（静的サイト） | API ドキュメント用の最小限のフロントエンド。フレームワーク不要。Jinja2 テンプレートによる静的生成。 |

### 許可言語

| 言語 | 使用条件 |
| --- | --- |
| Rust | Python のパフォーマンスが不十分な場合、パフォーマンスクリティカルな数学関数（例：式パーサー）に承認済み。採用前にプロファイリングの証拠が必要。PyO3/maturin 経由で Python に公開。 |
| TypeScript | チームが Python CDK より TypeScript CDK を好む場合、CDK インフラに承認済み。構築開始前に決定する必要があり、プロジェクト途中での変更は不可。 |

### 禁止言語

| 言語 | 理由 | 代替 |
| --- | --- | --- |
| Java | チームに専門知識なし。運用の複雑さを追加（Lambda での JVM コールドスタート）。 | Python |
| Go | チームに専門知識なし。Python が現在のすべての要件をカバー。 | Python |
| C/C++ | ネイティブ拡張の保守負担。 | ネイティブパフォーマンスが必要な場合は PyO3 経由の Rust |

---

## パッケージと環境管理

### 標準ツールとしての uv

uv はこのプロジェクトの**唯一のパッケージおよび環境管理ツール**です。pip, pip-tools, poetry, pipenv, conda は使用しないでください。

### uv 使用基準

```bash
# プロジェクト初期化（実行済み。再実行しないこと）
uv init calcengine
cd calcengine

# 依存関係の追加
uv add fastapi                      # ランタイム依存関係を追加
uv add uvicorn[standard]            # extras 付きで追加
uv add --dev pytest pytest-cov      # 開発用依存関係を追加
uv add --dev mypy ruff              # 開発ツールを追加

# 依存関係の削除
uv remove requests                  # 依存関係を削除

# プロジェクト環境でのコマンド実行
uv run python -m calcengine.main    # アプリケーション実行
uv run pytest                       # テスト実行
uv run mypy src/                    # 型チェッカー実行
uv run ruff check src/              # リンター実行

# ロックファイルからの環境同期
uv sync                             # uv.lock からすべての依存関係をインストール
uv sync --dev                       # 開発用依存関係を含める

# ロックファイル管理
# uv.lock は自動生成される。手動で編集しないこと。
# uv.lock はバージョン管理にコミットすること。
```

### 依存関係ファイル基準

| ファイル | 用途 | Git にコミット |
| --- | --- | --- |
| `pyproject.toml` | プロジェクトメタデータ、依存関係宣言、ツール設定 | はい |
| `uv.lock` | 正確に解決されたバージョンを含む決定論的ロックファイル | はい |
| `.python-version` | プロジェクトの Python バージョンを固定（例：`3.12`） | はい |

### pyproject.toml の規約

すべてのプロジェクト設定は `pyproject.toml` に記述します。pyproject.toml での設定をサポートするツールに対して、個別の設定ファイルを作成しないでください。

```toml
[project]
name = "calcengine"
version = "0.1.0"
description = "Scientific calculator REST API"
requires-python = ">=3.12"
dependencies = [
    # uv add によりランタイム依存関係がここに記載される
]

[dependency-groups]
dev = [
    # uv add --dev により開発用依存関係がここに記載される
]

[tool.pytest.ini_options]
testpaths = ["tests"]
addopts = "-v --tb=short --strict-markers"
markers = [
    "unit: Unit tests (fast, no external dependencies)",
    "integration: Integration tests (may require services)",
    "accuracy: Mathematical accuracy validation tests",
]

[tool.mypy]
python_version = "3.12"
strict = true
warn_return_any = true
warn_unused_configs = true
disallow_untyped_defs = true

[tool.ruff]
target-version = "py312"
line-length = 100

[tool.ruff.lint]
select = ["E", "F", "W", "I", "N", "UP", "B", "A", "SIM", "TCH"]

[tool.coverage.run]
source = ["src/calcengine"]
branch = true

[tool.coverage.report]
fail_under = 90
show_missing = true
```

---

## フレームワークとライブラリ

### 必須フレームワーク

| フレームワーク/ライブラリ | バージョン | ドメイン | 根拠 |
| --- | --- | --- | --- |
| FastAPI | 0.115+ | REST API フレームワーク | 非同期サポート、自動 OpenAPI 仕様生成、Pydantic バリデーション、強力な Python 型付け統合。 |
| Pydantic | 2.x | リクエスト/レスポンスバリデーション、設定管理 | 型安全なデータモデル、JSON シリアライゼーション、FastAPI に不可欠。 |
| uvicorn | 0.30+ | ASGI サーバー | FastAPI の標準プロダクションサーバー。ローカルおよび Mangum 経由の Lambda で使用。 |
| Mangum | 1.x | Lambda アダプター | FastAPI ASGI アプリを AWS Lambda ハンドラーにラップ。ゼロコンフィグアダプター。 |
| pytest | 8.x | テストフレームワーク | チーム標準。豊富なプラグインエコシステム。 |
| mypy | 1.x | 静的型チェック | ランタイム前に型エラーを検出。strict モードを適用。 |
| ruff | 0.8+ | リンティングとフォーマッティング | flake8, isort, black を1つの高速ツールに統合。 |
| structlog | 24.x+ | 構造化 JSON ロギング | すべての Lambda ハンドラーと API エンドポイントが構造化 JSON ログを出力する必要がある。共有モジュールで一度設定。 |
| aws-cdk-lib | 2.x | Infrastructure as Code | AWS デプロイ。すべてのインフラに Python CDK コンストラクトを使用。 |

### 推奨ライブラリ

機能が必要な場合に使用してください。先行的に追加しないでください。

| ライブラリ | 用途 | 使用タイミング |
| --- | --- | --- |
| mpmath | 任意精度演算 | Phase 2：任意精度モードの実装時。MVP では不要（IEEE 754 倍精度で十分）。 |
| numpy | 配列演算、線形代数 | Phase 2：行列/ベクトル演算の実装時。基本演算には使用しない。 |
| scipy | 統計分布、数値積分 | Phase 2+：高度な統計と微積分の実装時。 |
| httpx | 非同期 HTTP クライアント | 外部 HTTP コール（例：Phase 3 での通貨レート取得）。非同期互換性のため requests より推奨。 |
| boto3 | AWS SDK | デプロイ時に CDK で処理されない AWS サービスとの直接的なやり取り（例：DynamoDB クエリ、ランタイムでの Secrets Manager 読み取り）。 |
| pytest-cov | テストカバレッジレポート | 常時。プロジェクト開始時から開発用依存関係に含める。 |
| pytest-asyncio | 非同期テストサポート | 非同期 FastAPI エンドポイントや非同期関数のテスト時。 |
| hypothesis | プロパティベーステスト | 数学関数のテスト。ランダム入力を生成してエッジケースを発見。すべての数学モジュールに強く推奨。 |
| freezegun | 時間モック | 時間依存ロジック（レート制限、トークン有効期限、監査タイムスタンプ）のテスト時。 |

### 禁止ライブラリ

| ライブラリ | 理由 | 代替 |
| --- | --- | --- |
| Flask | プロジェクトは FastAPI を使用。Web フレームワークを混在させない。 | FastAPI |
| Django | API サービスには過剰。ORM は不要。 | FastAPI + DynamoDB 直接アクセス |
| requests | 同期専用。FastAPI の非同期イベントループをブロックする。 | httpx |
| sympy | MVP スコープには重すぎる。大きな依存関係ツリーを引き込む。 | 式パーサーを直接実装。Phase 3 の記号計算で再評価。 |
| pandas | 不要。CalcEngine は個別の計算を処理し、データフレームではない。 | 必要に応じて標準 Python または numpy の配列演算。 |
| SQLAlchemy | MVP にリレーショナルデータベースなし。DynamoDB がデータストア。 | boto3 DynamoDB resource/client |
| celery | MVP には不要な複雑さ。すべての計算は同期的で高速（50ms 未満）。 | Phase 3 のバッチ処理で再評価。非同期が先に必要な場合は SQS + Lambda を使用。 |
| poetry / pipenv / pip-tools | プロジェクトは uv を専用で使用。代替パッケージマネージャーを導入しない。 | uv |
| black / isort / flake8 | ruff に置き換え済み。ruff が3つすべてを統合。 | ruff |

### ライブラリ承認プロセス

必須または推奨リストにないライブラリを追加するには：

1. GitHub issue を "Dependency Request: [library-name]" というタイトルで作成
2. 以下を含める：目的、検討した代替案、ライセンス（MIT, Apache 2.0, または BSD であること）、メンテナンス状況（最終リリース日、オープン issue 数）、サイズへの影響
3. テックリードがレビューし、承認または却下
4. 承認された場合、`uv add` で追加し、このドキュメントを更新

---

## クラウド環境

### クラウドプロバイダー

- **主要プロバイダー**: AWS
- **アカウント構成**: MVP では単一 AWS アカウント。Phase 2 で dev/staging/prod の個別アカウント。
- **リージョン**: `us-east-1`（プライマリ）。MVP ではディザスタリカバリリージョンなし。Phase 2 でマルチリージョンを計画。

### サービス許可リスト

| サービス | 承認済みユースケース | 制約 |
| --- | --- | --- |
| AWS Lambda | API リクエストハンドラー、数学計算 | Python 3.12 ランタイム。MVP では最大 256MB メモリ（プロファイリングで必要性が示された場合は増加）。30秒タイムアウト。 |
| Amazon API Gateway (HTTP API) | パブリック REST API エンドポイント | HTTP API タイプ（REST API タイプではない）。TLS 付きカスタムドメイン。レート制限用の使用量プラン。 |
| Amazon DynamoDB | API キーストレージ、使用量メータリング、レート制限カウンター | オンデマンドキャパシティモード。シングルテーブル設計。レート制限ウィンドウに TTL。 |
| Amazon S3 | OpenAPI 仕様ホスティング、静的ドキュメントサイト、Lambda デプロイパッケージ | バケット暗号化有効。ドキュメントサイトバケット（CloudFront ディストリビューション）を除きパブリックアクセスをブロック。 |
| Amazon CloudFront | ドキュメントポータルと API 仕様の CDN | HTTPS のみ。静的アセットを積極的にキャッシュ。 |
| Amazon CloudWatch | ロギング、メトリクス、アラーム、ダッシュボード | すべての Lambda から構造化 JSON ログ。計算回数、レイテンシパーセンタイル、エラーレートのカスタムメトリクス。 |
| AWS Secrets Manager | Stripe API キー、署名キー | サポートされている場合は自動ローテーション。Lambda がコールドスタート時に読み取り、メモリにキャッシュ。 |
| AWS Certificate Manager | カスタムドメインの TLS 証明書 | API Gateway と CloudFront で使用。 |
| Amazon Cognito | ドキュメントポータルと API キー管理の開発者アカウント認証 | 開発者サインアップ/ログイン用のユーザープール。API コール認証には使用しない（API キーを使用）。 |
| Amazon SQS | 失敗した非同期操作のデッドレターキュー | 標準キュー。失敗した課金イベントとエラーキャプチャに使用。MVP では計算リクエストには使用しない。 |
| AWS CDK | Infrastructure as Code デプロイ | Python CDK。すべてのインフラを CDK で定義。手動のコンソール変更なし。 |
| AWS CloudTrail | API 監査ロギング | すべての管理イベントで有効。本番環境では S3 と Lambda のデータイベントも。 |
| AWS IAM | サービス権限 | Lambda 関数ごとの最小権限ポリシー。ワイルドカードリソース権限なし。 |

### サービス不許可リスト

| サービス | 理由 | 代替 |
| --- | --- | --- |
| Amazon EC2 | 運用オーバーヘッド。サーバーレスモデルを優先。 | コンピュートには Lambda。 |
| Amazon ECS / Fargate | MVP のリクエスト/レスポンスワークロードにはオーバーエンジニアリング。 | Lambda。コールドスタートが問題になった場合に再評価。 |
| Amazon RDS / Aurora | リレーショナルデータベースは不要。API キーと使用量データは DynamoDB に適合。 | DynamoDB。 |
| Amazon ElastiCache / Redis | MVP にキャッシュレイヤーは不要。計算はステートレスで高速。 | 必要に応じて Lambda 実行コンテキスト内のインメモリキャッシュ。 |
| AWS Elastic Beanstalk | IaC モデルに適合しない。 | CDK + Lambda。 |
| Amazon Kinesis | ストリーミングは不要。すべての計算は同期的なリクエスト/レスポンス。 | 非同期処理が必要な場合は SQS。 |
| AWS Step Functions | MVP にマルチステップオーケストレーションなし。 | Lambda の直接呼び出し。Phase 3 のバッチ処理で再評価。 |
| Amazon SNS | MVP に pub/sub は不要。 | デッドレターキューには SQS。 |

### サービス承認プロセス

許可リストにないサービスを使用するには：

1. GitHub issue を "AWS Service Request: [service-name]" というタイトルで作成
2. 以下を含める：ユースケース、コスト見積もり（月額）、セキュリティへの影響、運用負担、許可済みサービスでニーズを満たせない理由
3. テックリードがレビュー。PII アクセスやネットワーク露出を伴うサービスは追加のセキュリティレビューが必要。
4. 承認された場合、CDK コンストラクトを追加し、このドキュメントを更新

---

## 推奨テクノロジーとパターン

### アーキテクチャパターン

**サーバーレス関数としてデプロイされるモジュラーモノリス。**

CalcEngine は内部モジュール（arithmetic, trigonometry, statistics など）を持つ単一の Python パッケージであり、単一の FastAPI アプリケーションを通じて公開され、API Gateway の背後にある AWS Lambda にデプロイされます。これはマイクロサービスアーキテクチャではありません。

| 決定事項 | 選択 | 根拠 |
| --- | --- | --- |
| アーキテクチャスタイル | モジュラーモノリス | 少人数チーム（4名）、単一ドメイン、MVP ではモジュールごとの独立したスケーリング要件なし。 |
| デプロイモデル | Mangum 経由ですべての API ルートを提供する単一 Lambda 関数 | シンプルさ。1つのデプロイアーティファクト。コールドスタートがすべてのエンドポイントで分散。 |
| モジュール境界 | `src/calcengine/` 内の Python パッケージ | 個別サービスの運用コストなしにクリーンな内部境界。特定のエンドポイントが異なるメモリ/タイムアウトを必要とする場合、後で個別の Lambda に抽出可能。 |

### API 設計基準

- **スタイル**: HTTPS 上の REST。JSON リクエストおよびレスポンスボディ。
- **ベース URL**: `https://api.calcengine.io/v1/`
- **バージョニング**: URL パスプレフィックス（`/v1/`, `/v2/`）。メジャーバージョンのみ。後方互換性のある変更ではバージョンをインクリメントしない。
- **ドキュメント**: FastAPI が自動生成する OpenAPI 3.1 仕様。`https://docs.calcengine.io` でホスト。
- **命名規約**: JSON フィールド名は snake_case（Python 規約）。URL パスは kebab-case。
- **Content Type**: すべてのリクエストとレスポンスで `application/json`。XML サポートなし。

**標準リクエストフォーマット:**

```json
{
  "expression": "sin(pi/4) * 2 + sqrt(16)",
  "options": {
    "angle_mode": "radians",
    "precision": 15
  }
}
```

**標準成功レスポンスフォーマット:**

```json
{
  "result": 5.414213562373095,
  "expression": "sin(pi/4) * 2 + sqrt(16)",
  "computation_time_ms": 2.3,
  "engine_version": "0.1.0"
}
```

**標準エラーレスポンスフォーマット:**

```json
{
  "error": {
    "code": "DOMAIN_ERROR",
    "message": "Cannot compute logarithm of a negative number",
    "detail": "log(-5) is undefined for real numbers",
    "parameter": "expression",
    "documentation_url": "https://docs.calcengine.io/errors/DOMAIN_ERROR"
  }
}
```

**エラーコード（MVP）:**

| コード | HTTP ステータス | 意味 |
| --- | --- | --- |
| `PARSE_ERROR` | 400 | 式を解析できない。不正な構文。 |
| `DOMAIN_ERROR` | 422 | 数学的に未定義（log(-1), sqrt(-1), ゼロ除算）。 |
| `OVERFLOW_ERROR` | 422 | 結果が表現可能な範囲を超過。 |
| `INVALID_PARAMETER` | 400 | リクエストパラメータの型または値が不正。 |
| `EXPRESSION_TOO_LONG` | 400 | 式が許容される最大長を超過。 |
| `RATE_LIMIT_EXCEEDED` | 429 | API キーがレート制限を超過。 |
| `UNAUTHORIZED` | 401 | API キーが欠落または無効。 |
| `INTERNAL_ERROR` | 500 | 予期しないサーバーエラー。 |

### データパターン

- **主要データストア**: DynamoDB（シングルテーブル設計）
- **DynamoDB 内のエンティティ**: API キー、使用量カウンター（キーごと月ごと）、レート制限ウィンドウ（キーごと分ごと）
- **アクセスパターン**: すべての読み取りと書き込みはプライマリキー（API キー ID）による。スキャンなし。複雑なクエリなし。
- **キャッシュ**: 外部キャッシュなし。Lambda がウォームインスタンス間で DynamoDB 接続を再利用。API キーバリデーション結果を Lambda メモリに60秒間キャッシュ。
- **リレーショナルデータベースなし**: リレーショナルクエリが必要になった場合（レポート、分析）、RDS を追加する前に DynamoDB エクスポート → S3 + Athena を評価。

### ロギングパターン

すべてのログ出力は structlog 経由の構造化 JSON でなければなりません。ローカル開発のみ人間が読めるコンソール出力。

```python
import structlog

logger = structlog.get_logger()

# 標準ログコール
logger.info(
    "calculation_completed",
    expression=expression,
    result=result,
    computation_time_ms=elapsed,
    api_key_id=api_key_id,
)

# エラーログコール
logger.error(
    "calculation_failed",
    expression=expression,
    error_code="DOMAIN_ERROR",
    error_detail=str(e),
    api_key_id=api_key_id,
)
```

**すべての API リクエストに必須のログフィールド:**

| フィールド | 説明 |
| --- | --- |
| `request_id` | リクエストごとのユニーク ID（API Gateway から取得または生成） |
| `api_key_id` | ハッシュ化された API キー識別子（生のキーは絶対にログに記録しない） |
| `endpoint` | 呼び出された API パス |
| `http_method` | GET, POST など |
| `http_status` | レスポンスステータスコード |
| `duration_ms` | リクエスト処理の合計時間 |
| `timestamp` | ISO 8601 タイムスタンプ |

---

## セキュリティ要件

### 認証と認可

- **API コール認証**: `Authorization: Bearer {key}` ヘッダーで API キーを渡す。API キーは32文字のランダム文字列で、DynamoDB に bcrypt ハッシュとして保存。
- **開発者ポータル認証**: Amazon Cognito ユーザープール。メール＋パスワードサインアップ（メール検証付き）。
- **認可モデル**: フラット。すべての API キーがすべてのエンドポイントにアクセス可能。ティアベースのレート制限（free, starter, professional）は使用量メータリングで適用し、エンドポイントレベルの権限ではない。
- **API キー管理**: 開発者は開発者ポータルを通じてキーの作成、ローテーション、失効を行う。アカウントあたり最大3つのアクティブキー。

### データ保護

- **保存時の暗号化**: DynamoDB は AWS マネージド KMS キーで暗号化。S3 バケットは SSE-S3 で暗号化。
- **転送時の暗号化**: API Gateway カスタムドメインと CloudFront ディストリビューションで TLS 1.2+ を適用。HTTP（平文）エンドポイントなし。
- **PII の取り扱い**: 開発者アカウントはメールとハッシュ化されたパスワードを保存。その他の PII は収集しない。数式は PII ではない。式はデバッグ用にログに記録されるが、永続的には保存されない（CloudWatch ログ保持期間：30日）。
- **データ分類**: API キー = 機密。開発者メール = 内部。数式と結果 = 公開。

### 入力バリデーション

- **式の長さ制限**: 最大4,096文字。より長い式は `EXPRESSION_TOO_LONG` で拒否。
- **式の文字許可リスト**: 英数字、算術演算子（`+ - * / ^ %`）、括弧、小数点、カンマ、空白、認識された関数名。認識されない文字は拒否。
- **コード実行禁止**: 式パーサーは `eval()`, `exec()`, `compile()` またはいかなる動的コード実行も呼び出してはならない。式は AST に解析され、数学エンジンで評価される。
- **再帰深度制限**: 式パーサーはネスト深度を100レベルに制限。`(((((...))))` のような深くネストされた式でのスタックオーバーフローを防止。
- **数値範囲バリデーション**: IEEE 754 倍精度の範囲を超える結果は `Infinity` や `NaN` の代わりに `OVERFLOW_ERROR` を返す。

### シークレット管理

- **Stripe API キー**: AWS Secrets Manager に保存。Lambda がコールドスタート時に読み取り、メモリにキャッシュ。
- **Cognito Client Secret**: AWS Secrets Manager に保存。
- **禁止事項**:
  - `pyproject.toml`、ソースコード、Git にコミットされた `.env` ファイルにシークレットを含めない
  - Lambda 環境変数にシークレットを含めない（ランタイムで Secrets Manager を使用）
  - コードに AWS アクセスキーを含めない（Lambda は IAM 実行ロールを使用）
  - `.env` ファイルはローカル開発専用、`.gitignore` に記載

### 依存関係セキュリティ

- **スキャン**: GitHub Dependabot を Python 依存関係に対して有効化。既知の脆弱性に対するアラート。
- **ライセンスポリシー**: 許可：MIT, Apache 2.0, BSD（2条項および3条項）, PSF, ISC。禁止：GPL, LGPL, AGPL, SSPL, プロプライエタリ。新しい依存関係を追加する前に `uv tree` で確認。
- **更新ポリシー**: Critical/High CVE は7日以内にパッチ。Medium は30日以内。Low は四半期ごとに評価。

### OWASP Top 10 準拠（2021）

#### A01:2021 - アクセス制御の不備

| 制御 | CalcEngine の実装 |
| --- | --- |
| 認可の適用 | FastAPI ミドルウェア（`api/middleware/auth.py`）で、ルートハンドラー実行前にすべてのリクエストで API キーを検証。有効なキーなしではエンドポイントにアクセス不可。 |
| デフォルト拒否 | API Gateway がゲートウェイレベルで `Authorization` ヘッダーのないリクエストを拒否（401）。Lambda ハンドラーが無効または失効したキーのリクエストを拒否（401）。 |
| リソース所有権 | 各 API キーは Cognito アカウントに紐付け。開発者は自分のキーのみをリスト、ローテーション、失効可能。DynamoDB クエリは認証済みユーザーのパーティションキーにスコープ。 |
| レート制限 | ミドルウェア（`api/middleware/rate_limit.py`）でキーごとのレート制限を適用。Free：月間10,000コール、秒間10コール。Starter：月間100万、秒間50。Professional：月間1,000万、秒間200。制限超過は 429 を返す。 |
| CORS ポリシー | API Gateway CORS はドキュメントポータルのオリジン（`https://docs.calcengine.io`）のみを許可するよう設定。ワイルドカードオリジンなし。`GET` と `POST` メソッドのみ。 |
| ディレクトリトラバーサル / パス操作 | 該当なし。CalcEngine はファイルを提供せず、ファイルパスを入力として受け付けない。 |

#### A02:2021 - 暗号化の失敗

| 制御 | CalcEngine の実装 |
| --- | --- |
| 転送中のデータ | API Gateway カスタムドメインと CloudFront で TLS 1.2+ を適用。HTTP エンドポイントは存在しない。API Gateway は `SecurityPolicy: TLS_1_2` で設定。 |
| 保存中のデータ | DynamoDB は AWS マネージド KMS キーで暗号化。S3 バケットは SSE-S3 で暗号化。CloudWatch ログはサービスマネージドキーで暗号化。 |
| パスワード/認証情報の保存 | 開発者ポータルのパスワードは bcrypt でハッシュ化（Cognito 管理）。API キーは DynamoDB に bcrypt ハッシュとして保存。生の API キーは作成時に一度だけ返され、保存もログ記録もされない。 |
| レスポンス内の機密データ | API レスポンスに API キー、アカウント認証情報、内部識別子は含まれない。エラーメッセージはテーブル名、ARN、スタックトレースを漏洩しない。 |
| ログ内の機密データ | API キー ID（ハッシュ化された識別子、キー自体ではない）がログに記録される。生の API キーは絶対にログに記録されない。開発者メールは計算ログに含まれない。 |

#### A03:2021 - インジェクション

| 制御 | CalcEngine の実装 |
| --- | --- |
| 式インジェクション | 式パーサーは厳密な文法から AST を構築する。`eval()`, `exec()`, `compile()` またはいかなる Python コード実行メカニズムも**使用しない**。認識されたトークン（数値、演算子、括弧、ホワイトリスト化された関数名）のみが受け付けられる。認識されないトークンは `PARSE_ERROR`（400）を発生させる。 |
| 文字許可リスト | 式入力は以下に制限：数字、小数点、算術演算子（`+ - * / ^ %`）、括弧、カンマ、空白、固定の関数名セット（`sin`, `cos`, `tan`, `log`, `sqrt` など）。その他すべての文字は解析前に拒否。 |
| NoSQL インジェクション | DynamoDB クエリはパラメータ化されたキー条件で boto3 SDK を使用。ユーザー入力のクエリ式への文字列連結なし。パーティションキーとソートキーはプログラム的に設定され、リクエストボディから補間されない。 |
| HTTP ヘッダーインジェクション | FastAPI と Pydantic がすべてのリクエスト入力を検証・型チェック。レスポンスヘッダーはフレームワークによりプログラム的に設定され、ユーザー入力からではない。 |
| ログインジェクション | structlog がログ値の特殊文字をエスケープ。ユーザー提供の式は構造化 JSON フィールド内の文字列値としてログに記録され、ログフォーマット文字列に補間されない。 |

#### A04:2021 - 安全でない設計

| 制御 | CalcEngine の実装 |
| --- | --- |
| 脅威モデリング | AIDLC NFR 要件ステージで脅威モデルを作成。新しいエンドポイントや統合ポイントが追加された際にレビュー。主な脅威：式インジェクション、リソース枯渇、API キーの悪用。 |
| 多層防御 | 3つのレイヤーでバリデーション：(1) API Gateway リクエストバリデーション、(2) FastAPI での Pydantic モデルバリデーション、(3) エンジン関数でのドメインバリデーション。各レイヤーが独立して拒否。 |
| ビジネスロジック制限 | 式の長さは4,096文字に制限。パーサーの再帰深度は100レベルに制限。統計エンドポイントの最大配列サイズ：10,000要素。これらの制限は正当な使用に影響を与えずにリソース枯渇を防止。 |
| 悪用ケーステスト | テストスイートにネガティブ/悪用テストを含む：過大な式、深くネストされた括弧、遅い評価を引き起こすよう設計された式、レート制限を超える高速リクエスト、無効/期限切れ/失効した API キー。 |

#### A05:2021 - セキュリティの設定ミス

| 制御 | CalcEngine の実装 |
| --- | --- |
| Infrastructure as Code | すべてのインフラを AWS CDK（Python）で定義。手動のコンソール変更なし。デプロイ前に PR で CDK diff をレビュー。 |
| デフォルト認証情報 | いかなる環境にもデフォルト API キー、管理者アカウント、ハードコードされたパスワードなし。Cognito ユーザープールはメール検証を要求。 |
| エラーメッセージ | 本番環境のエラーレスポンスは CalcEngine エラーコード、ユーザーフレンドリーなメッセージ、ドキュメント URL を返す。Python トレースバック、Lambda ARN、DynamoDB テーブル名、内部ファイルパスは公開しない。本番環境では FastAPI `debug=False`。 |
| 不要な機能 | 本番 Lambda では `/docs` や `/redoc` インタラクティブエンドポイントを公開しない。OpenAPI 仕様は静的ドキュメントサイトからのみ提供。`engine_version` 以外のバージョン詳細を公開するヘルスチェックエンドポイントなし。 |
| セキュリティヘッダー | API Gateway レスポンスに以下を含む：`Strict-Transport-Security: max-age=31536000; includeSubDomains`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, API レスポンスに `Cache-Control: no-store`。CloudFront がドキュメントサイトにセキュリティヘッダーを追加。 |
| Lambda 設定 | Lambda 関数は必要最小限のメモリ（256MB）を使用。タイムアウトは30秒に設定。暴走スケーリングを防ぐために予約済み同時実行数を設定。シークレットを含む環境変数なし（ランタイムで Secrets Manager を使用）。 |

#### A06:2021 - 脆弱で古いコンポーネント

| 制御 | CalcEngine の実装 |
| --- | --- |
| 依存関係スキャン | GitHub Dependabot を有効化。`pyproject.toml` と `uv.lock` の既知の脆弱性をスキャン。アラートが自動的に GitHub issue を作成。 |
| パッチ SLA | Critical/High CVE：7日以内にパッチ。Medium：30日。Low：四半期ごとに評価。 |
| ライセンス準拠 | 許可：MIT, Apache 2.0, BSD, PSF, ISC。禁止：GPL, LGPL, AGPL, SSPL, プロプライエタリ。依存関係追加前に `uv tree` で確認。 |
| ロックファイルの整合性 | `uv.lock` を Git にコミットし、CI で適用。CI パイプラインで `uv sync --locked` を実行し、ロックファイルが古い場合は失敗。CI でのアドホックな `uv add` なし。 |
| 最小限の依存関係 | 禁止ライブラリリストにより肥大化した依存関係ツリーを防止（MVP では pandas, Django, SQLAlchemy, sympy なし）。新しい依存関係ごとに正当化を含む GitHub issue が必要。 |

#### A07:2021 - 識別と認証の失敗

| 制御 | CalcEngine の実装 |
| --- | --- |
| API キーのハッシュ化 | API キーは32文字の暗号学的にランダムな文字列（`secrets.token_urlsafe` 経由）。bcrypt ハッシュとして保存。キープレフィックス（先頭8文字、平文で保存）を使用してレコードを検索し、bcrypt verify で完全なキーを確認。 |
| ブルートフォース保護 | API Gateway スロットリング：すべてのエンドポイントで IP あたり秒間100リクエスト。認証失敗（無効なキー）は `api_key_prefix` とソース IP でログ記録。5分間に単一 IP から50回の認証失敗後、WAF ルールによる一時的な IP ブロック。 |
| 開発者ポータル認証 | Cognito が適用：最小12文字のパスワード、メール検証必須、5回のログイン失敗後にアカウントロックアウト。 |
| キーローテーション | 開発者は古いキーを失効させる前に新しいキーを作成可能（ダウンタイムゼロのローテーションのためのオーバーラップ期間）。アカウントあたり最大3つのアクティブキーでキーの蓄積を防止。 |
| 認証情報の露出 | API キーは作成時に一度だけ返される（HTTP レスポンスボディ内）。平文ではどこにも保存されない。メールに含まれない。作成後は開発者ポータルで表示不可。 |
| 多要素認証 | MVP では不要。Cognito MFA サポートは利用可能で、Phase 2 でチーム/エンタープライズアカウントが導入される際にオプションとして有効化予定。 |

#### A08:2021 - ソフトウェアとデータの整合性の失敗

| 制御 | CalcEngine の実装 |
| --- | --- |
| CI/CD パイプラインセキュリティ | GitHub Actions。`main` ブランチ保護：PR 必須、最低1件のレビュー、すべての CI チェック合格。`main` への直接プッシュなし。デプロイワークフローは `main` へのマージ時のみトリガー。 |
| 依存関係の整合性 | `uv.lock` にすべての依存関係のハッシュを含む。`uv sync --locked` がインストール時にハッシュを検証。PR でのロックファイル変更は明示的にレビュー。 |
| デプロイアーティファクトの整合性 | Lambda デプロイパッケージはクリーンな `uv sync --locked` インストールから CI でビルド。ローカルビルドを本番にデプロイしない。CDK デプロイは CI パイプラインからのみ実行し、開発者マシンからは実行しない。 |
| デシリアライゼーションの安全性 | Pydantic v2 モデルがすべての受信 JSON を解析・検証。`pickle`, `yaml.load()`（安全でないローダー）、`marshal` は使用しない。Pydantic の JSON パーシング経由の `json.loads()` のみ。Pydantic `model_config` に `extra = "forbid"` を設定し、予期しないフィールドを拒否。 |

#### A09:2021 - セキュリティログとモニタリングの失敗

| 制御 | CalcEngine の実装 |
| --- | --- |
| セキュリティイベントのログ記録 | 以下のすべてのイベントが構造化 JSON として CloudWatch にログ記録される：認証失敗（無効/期限切れ/失効したキー）、レート制限超過（429）、入力バリデーション失敗（400）、認可の異常、すべての 5xx エラー。 |
| ログ保護 | CloudWatch ログは30日間保持。ロググループリソースポリシーにより Lambda 実行ロールによる削除を防止。CloudTrail ログは管理イベントをオブジェクトロック付きの別の S3 バケットに記録。 |
| アラート | CloudWatch アラームを以下に設定：5分間で 5xx エラーレート > 1%、認証失敗レート > 100/分、単一 API キーがレート制限の10倍以上の試行を生成、Lambda 同時実行数 > 予約済み同時実行数の80%。アラームは SNS 経由でオンコールのメール/SMS に通知。 |
| モニタリングダッシュボード | CloudWatch ダッシュボードに表示：リクエスト数、エラーレート（4xx と 5xx）、p50/p95/p99 レイテンシ、認証失敗数、レート制限ヒット数、Lambda コールドスタート率、DynamoDB 消費キャパシティ。週次でレビュー。 |

#### A10:2021 - サーバーサイドリクエストフォージェリ（SSRF）

| 制御 | CalcEngine の実装 |
| --- | --- |
| 適用可能性 | **MVP ではリスクが低い。** CalcEngine はユーザー入力に基づく外部 HTTP リクエストを行わない。式パーサーは数式を評価する。URL の取得、ホスト名の解決、ネットワークコールは行わない。 |
| 外部リクエスト | Lambda からの唯一の外部ネットワークコールは：(1) AWS SDK 経由の DynamoDB クエリ（エンドポイントは AWS リージョンにより決定、ユーザー入力ではない）、(2) コールドスタート時の Secrets Manager 読み取り（シークレット名は設定にハードコード、ユーザー入力ではない）。 |
| Phase 3 の考慮事項 | 通貨変換が追加される際（Phase 3）、サービスは金融データプロバイダーから為替レートを取得する。その時点で：プロバイダー URL は環境変数（ユーザー入力ではない）、リクエストは許可リスト化されたホスト名を使用、レスポンスは使用前に期待されるスキーマに対して検証される。このセクションは Phase 3 ローンチ前に更新が必要。 |
| ネットワーク分離 | Lambda 関数は AWS マネージド VPC で実行（MVP ではカスタマー VPC なし）。パブリックエンドポイント経由で AWS サービスにのみ到達可能。この設定では Lambda から内部サービス、データベース、メタデータエンドポイントに到達不可。 |

---

## テスト要件

### テスト戦略概要

| テストタイプ | 必須 | カバレッジ目標 | ツール |
| --- | --- | --- | --- |
| ユニットテスト | はい | 90% ライン、80% ブランチ | pytest + pytest-cov |
| 数学精度テスト | はい | 実装済み関数の100% | pytest + hypothesis |
| 統合テスト | はい | すべての API エンドポイント、DynamoDB インタラクション | pytest + moto（AWS モック） |
| 負荷テスト | はい（ローンチ前） | 1,000同時リクエスト、p50 < 50ms | Locust |
| セキュリティテスト | はい | 入力バリデーション、インジェクション防止 | pytest（カスタム）+ 手動 OWASP レビュー |
| エンドツーエンドテスト | 条件付き | デプロイ済みステージングに対する重要なユーザージャーニー | pytest + httpx（ライブ API に対して） |

### ユニットテスト基準

- **カバレッジ最低値**: 90% ラインカバレッジ、80% ブランチカバレッジ。`pyproject.toml` の `fail_under = 90` で `pytest-cov` により適用。
- **モックポリシー**: AWS サービス（DynamoDB, Secrets Manager）は moto でモック。時間は freezegun でモック。内部数学関数はモックしない。数学関数は実際の計算でテストする必要がある。
- **命名規約**: テストファイルはソースファイルをミラー。`src/calcengine/trig.py` は `tests/unit/test_trig.py` でテスト。テスト関数名は `test_<function>_<scenario>`（例：`test_sin_zero_returns_zero`, `test_sin_negative_pi_returns_zero`）。
- **テストの配置**: 別の `tests/` ディレクトリツリー。ソースと同じ場所に配置しない。

```text
tests/
  unit/
    test_arithmetic.py
    test_trig.py
    test_statistics.py
    test_expression_parser.py
    test_error_handling.py
  integration/
    test_api_evaluate.py
    test_api_trig.py
    test_api_keys.py
    test_rate_limiting.py
  accuracy/
    test_trig_accuracy.py
    test_arithmetic_accuracy.py
    test_statistics_accuracy.py
  conftest.py
```

### 数学精度テスト

これは CalcEngine 固有のテストカテゴリであり、ほとんどのプロジェクトには存在しません。

- **リファレンス実装**: すべての数学関数は Python の `math` モジュール、`mpmath` ライブラリ（高精度）、または公開された数学表に対してテストする必要がある。
- **hypothesis によるプロパティベーステスト**: hypothesis を使用してランダムな有効入力を生成し、プロパティが成立することを検証（例：`sin(x)^2 + cos(x)^2 == 1`, `log(a*b) == log(a) + log(b)`）。
- **エッジケース**: すべての関数に以下の明示的なテストが必要：ゼロ、負のゼロ、非常に小さい数（イプシロン付近）、非常に大きい数、定義域の境界（例：asin(1), asin(1.0000001)）、特殊値（pi, e, 三角関数の pi/2 の倍数）。
- **許容誤差**: 基本関数では結果がリファレンス値と 1 ULP（最終桁の単位）以内で一致する必要がある。より広い許容誤差が受け入れられる関数は、正当化とともにドキュメント化する。

**精度テストパターンの例:**

```python
import math
import pytest
from hypothesis import given, strategies as st
from calcengine.trig import sin, cos

class TestSinAccuracy:
    """sin() の精度を math.sin と既知の厳密値に対して検証する。"""

    @pytest.mark.accuracy
    @pytest.mark.parametrize("input_val, expected", [
        (0, 0.0),
        (math.pi / 6, 0.5),
        (math.pi / 4, math.sqrt(2) / 2),
        (math.pi / 2, 1.0),
        (math.pi, 0.0),
        (3 * math.pi / 2, -1.0),
        (2 * math.pi, 0.0),
        (-math.pi / 2, -1.0),
    ])
    def test_sin_known_values(self, input_val: float, expected: float) -> None:
        result = sin(input_val)
        assert result == pytest.approx(expected, abs=1e-15)

    @pytest.mark.accuracy
    @given(st.floats(min_value=-1e6, max_value=1e6, allow_nan=False, allow_infinity=False))
    def test_sin_matches_stdlib(self, x: float) -> None:
        assert sin(x) == pytest.approx(math.sin(x), rel=1e-15)

    @pytest.mark.accuracy
    @given(st.floats(min_value=-1e6, max_value=1e6, allow_nan=False, allow_infinity=False))
    def test_pythagorean_identity(self, x: float) -> None:
        assert sin(x) ** 2 + cos(x) ** 2 == pytest.approx(1.0, abs=1e-14)
```

### 統合テスト基準

- **スコープ**: FastAPI テストクライアントを通じた完全な API リクエスト/レスポンスサイクルをテスト。moto で DynamoDB インタラクションをテスト。
- **環境**: ローカル。デプロイ済みサービスは不要。`moto` がすべての AWS サービスをモック。
- **データ管理**: 各テストが moto フィクスチャ経由で独自の DynamoDB テーブルを作成し、終了後にティアダウン。共有テスト状態なし。

### CI/CD テストゲート

| パイプラインステージ | 必須テスト | ツール | 失敗時のアクション |
| --- | --- | --- | --- |
| プリコミット | ruff check, ruff format --check, mypy | ruff, mypy（pre-commit フック経由） | コミットをブロック |
| プルリクエスト | ユニットテスト、精度テスト、統合テスト、カバレッジチェック | pytest, GitHub Actions | マージをブロック |
| プリデプロイ（ステージング） | すべての PR テスト + 負荷テスト（100同時、60秒） | pytest + Locust, GitHub Actions | デプロイをブロック |
| ポストデプロイ（本番） | スモークテスト（ライブ API に対する10の代表的な計算） | pytest + httpx | オンコールにアラート。50%以上の失敗で自動ロールバック。 |

### ローカルでのテスト実行

```bash
# すべてのテストを実行
uv run pytest

# ユニットテストのみ実行
uv run pytest tests/unit/ -m unit

# 精度テストのみ実行
uv run pytest tests/accuracy/ -m accuracy

# カバレッジレポート付きで実行
uv run pytest --cov --cov-report=term-missing

# 型チェックを実行
uv run mypy src/

# リンターを実行
uv run ruff check src/ tests/

# フォーマッターチェック（変更なし）
uv run ruff format --check src/ tests/

# フォーマッター実行（変更を適用）
uv run ruff format src/ tests/
```

---

## プロジェクト構造

```text
calcengine/
  .github/
    workflows/
      ci.yml                         # GitHub Actions: PR でリント、型チェック、テスト
      deploy.yml                     # GitHub Actions: main へのマージで CDK デプロイ
  src/
    calcengine/
      __init__.py
      main.py                        # FastAPI アプリ作成、Mangum ハンドラー
      config.py                      # Pydantic BaseSettings による設定
      api/
        __init__.py
        router.py                    # トップレベル API ルーター
        endpoints/
          __init__.py
          evaluate.py                # POST /v1/evaluate（式評価）
          arithmetic.py              # POST /v1/arithmetic/{operation}
          trigonometry.py            # POST /v1/trigonometry/{function}
          statistics.py              # POST /v1/statistics/{function}
          constants.py               # GET  /v1/constants/{name}
        middleware/
          __init__.py
          auth.py                    # API キーバリデーションミドルウェア
          rate_limit.py              # レート制限ミドルウェア
          request_logging.py         # 構造化リクエスト/レスポンスロギング
        models/
          __init__.py
          requests.py                # Pydantic リクエストモデル
          responses.py               # Pydantic レスポンスモデル
          errors.py                  # エラーレスポンスモデルとエラーコード
      engine/
        __init__.py
        expression_parser.py         # トークナイザー、AST ビルダー、エバリュエーター
        arithmetic.py                # 基本数学演算
        trigonometry.py              # ドメインバリデーション付き三角関数
        statistics.py                # 記述統計関数
        constants.py                 # 数学定数
        combinatorics.py             # 階乗、順列、組合せ
        logarithmic.py               # log, ln, exp 関数
        validation.py                # 入力バリデーション、ドメインチェック
        errors.py                    # 数学ドメイン例外型
      storage/
        __init__.py
        dynamodb.py                  # DynamoDB クライアント、テーブル操作
        api_keys.py                  # API キー CRUD、バリデーション、ハッシュ化
        usage.py                     # 使用量メータリング、レート制限カウンター
      logging.py                     # structlog 設定
  infrastructure/
    app.py                           # CDK アプリエントリーポイント
    stacks/
      __init__.py
      api_stack.py                   # Lambda, API Gateway, カスタムドメイン
      data_stack.py                  # DynamoDB テーブル
      monitoring_stack.py            # CloudWatch ダッシュボード、アラーム
      auth_stack.py                  # Cognito ユーザープール
      docs_stack.py                  # ドキュメントサイト用 S3 + CloudFront
  tests/
    unit/
      test_arithmetic.py
      test_trig.py
      test_statistics.py
      test_expression_parser.py
      test_combinatorics.py
      test_logarithmic.py
      test_validation.py
      test_api_keys.py
    integration/
      test_api_evaluate.py
      test_api_arithmetic.py
      test_api_trig.py
      test_api_statistics.py
      test_api_auth.py
      test_api_rate_limiting.py
    accuracy/
      test_trig_accuracy.py
      test_arithmetic_accuracy.py
      test_statistics_accuracy.py
      test_logarithmic_accuracy.py
      test_expression_parser_accuracy.py
    conftest.py                      # 共有フィクスチャ（FastAPI テストクライアント、moto モック）
  examples/
    api-endpoint/
      README.md
      example_endpoint.py
      test_example_endpoint.py
    math-function/
      README.md
      example_function.py
      test_example_function.py
    cdk-construct/
      README.md
      example_stack.py
  docs/
    static/                          # ドキュメントポータルソース（Jinja2 テンプレート）
  pyproject.toml
  uv.lock
  .python-version                    # 内容: 3.12
  .gitignore
  .pre-commit-config.yaml
  README.md
```

### ディレクトリルール

| ディレクトリ | 内容 | ルール |
| --- | --- | --- |
| `src/calcengine/` | すべてのアプリケーションソースコード | Python のみ。設定ファイル、テスト、ドキュメントなし。 |
| `src/calcengine/engine/` | 純粋な数学関数 | AWS インポートなし。HTTP インポートなし。副作用なし。純粋関数のみ。モックなしでテスト可能であること。 |
| `src/calcengine/api/` | FastAPI ルート、ミドルウェア、モデル | HTTP レイヤーのみ。エンジン関数を呼び出す。数学ロジックを含まない。 |
| `src/calcengine/storage/` | DynamoDB アクセスレイヤー | すべての AWS データアクセスをここに分離。ビジネスロジックなし。 |
| `infrastructure/` | CDK スタック | Python CDK のみ。アプリケーションコードなし。 |
| `tests/` | すべてのテスト | `src/` 構造をミラー。`unit/`, `integration/`, `accuracy/` を分離。 |
| `examples/` | 正規パターン例 | 各例に README、実装ファイル、テストファイルを含む。 |

---

## サンプルコード

### サンプル 1: API エンドポイントパターン

`examples/api-endpoint/README.md`:

```markdown
# API エンドポイントパターン

## このサンプルが示すもの
CalcEngine API エンドポイントの標準パターン。
含む内容: ルーター設定、Pydantic リクエスト/レスポンスモデル、エンジン関数呼び出し、
構造化ロギング、エラー処理。

## 使用するタイミング
- src/calcengine/api/endpoints/ に新しいエンドポイントを追加する場合

## 使用しないタイミング
- 純粋な数学関数（math-function サンプルを参照）
- CDK インフラ（cdk-construct サンプルを参照）

## 主なルール
- すべてのエンドポイントは Pydantic モデルでリクエストを検証する
- すべてのエンドポイントは structlog で構造化ログを出力する
- すべてのエンドポイントは CalcEngineError を適切なエラーレスポンスに変換する
- エンドポイントに数学ロジックを含めない。engine/ 関数を呼び出す
```

`examples/api-endpoint/example_endpoint.py`:

```python
"""サンプル: CalcEngine API エンドポイントの標準パターン。"""

import time

import structlog
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from calcengine.api.middleware.auth import get_api_key_id
from calcengine.api.models.responses import CalculationResponse
from calcengine.engine.errors import CalcEngineError
from calcengine.engine.trigonometry import sin

logger = structlog.get_logger()
router = APIRouter()


class SinRequest(BaseModel):
    """sin 計算のリクエストモデル。"""

    value: float = Field(..., description="Input angle")
    angle_mode: str = Field(
        default="radians",
        pattern="^(radians|degrees)$",
        description="Angle unit: 'radians' or 'degrees'",
    )


@router.post("/v1/trigonometry/sin", response_model=CalculationResponse)
async def calculate_sin(
    request: SinRequest,
    api_key_id: str = Depends(get_api_key_id),
) -> CalculationResponse | dict:
    """指定された値の正弦を計算する。"""
    start = time.perf_counter()

    try:
        result = sin(request.value, angle_mode=request.angle_mode)
        elapsed = (time.perf_counter() - start) * 1000

        logger.info(
            "calculation_completed",
            endpoint="/v1/trigonometry/sin",
            input_value=request.value,
            angle_mode=request.angle_mode,
            result=result,
            computation_time_ms=round(elapsed, 3),
            api_key_id=api_key_id,
        )

        return CalculationResponse(
            result=result,
            expression=f"sin({request.value})",
            computation_time_ms=round(elapsed, 3),
        )

    except CalcEngineError as e:
        elapsed = (time.perf_counter() - start) * 1000
        logger.warning(
            "calculation_failed",
            endpoint="/v1/trigonometry/sin",
            input_value=request.value,
            error_code=e.code,
            error_detail=str(e),
            computation_time_ms=round(elapsed, 3),
            api_key_id=api_key_id,
        )
        return error_response(e)
```

`examples/api-endpoint/test_example_endpoint.py`:

```python
"""サンプル: CalcEngine API エンドポイントの標準テストパターン。"""

import math

import pytest
from fastapi.testclient import TestClient

from calcengine.main import app


@pytest.fixture
def client() -> TestClient:
    """モック API キー付きのテストクライアントを作成する。"""
    return TestClient(app)


class TestSinEndpoint:
    """POST /v1/trigonometry/sin のテスト。"""

    @pytest.mark.unit
    def test_sin_zero_radians(self, client: TestClient) -> None:
        response = client.post(
            "/v1/trigonometry/sin",
            json={"value": 0, "angle_mode": "radians"},
            headers={"Authorization": "Bearer test-api-key"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["result"] == pytest.approx(0.0)
        assert "computation_time_ms" in data

    @pytest.mark.unit
    def test_sin_pi_over_2_radians(self, client: TestClient) -> None:
        response = client.post(
            "/v1/trigonometry/sin",
            json={"value": math.pi / 2, "angle_mode": "radians"},
            headers={"Authorization": "Bearer test-api-key"},
        )
        assert response.status_code == 200
        assert response.json()["result"] == pytest.approx(1.0)

    @pytest.mark.unit
    def test_sin_90_degrees(self, client: TestClient) -> None:
        response = client.post(
            "/v1/trigonometry/sin",
            json={"value": 90, "angle_mode": "degrees"},
            headers={"Authorization": "Bearer test-api-key"},
        )
        assert response.status_code == 200
        assert response.json()["result"] == pytest.approx(1.0)

    @pytest.mark.unit
    def test_sin_invalid_angle_mode(self, client: TestClient) -> None:
        response = client.post(
            "/v1/trigonometry/sin",
            json={"value": 1.0, "angle_mode": "gradians"},
            headers={"Authorization": "Bearer test-api-key"},
        )
        assert response.status_code == 422  # Pydantic バリデーションエラー

    @pytest.mark.unit
    def test_sin_missing_auth(self, client: TestClient) -> None:
        response = client.post(
            "/v1/trigonometry/sin",
            json={"value": 0},
        )
        assert response.status_code == 401
```

### サンプル 2: 純粋数学関数パターン

`examples/math-function/README.md`:

```markdown
# 数学関数パターン

## このサンプルが示すもの
エンジンレイヤーにおける純粋な数学関数の標準パターン。
含む内容: 関数シグネチャ、型ヒント、ドメインバリデーション、エラー発生、docstring フォーマット。

## 使用するタイミング
- src/calcengine/engine/ に新しい数学関数を追加する場合

## 使用しないタイミング
- API エンドポイント（api-endpoint サンプルを参照）
- AWS や HTTP アクセスが必要な関数（それらは api/ または storage/ に属する）

## 主なルール
- api/, storage/, または外部サービスからのインポートなし
- 純粋関数のみ: 同じ入力は常に同じ出力を生成
- ドメインエラーには CalcEngineError サブクラスを発生させる。None や NaN を返さない
- すべてのパラメータと戻り値に型ヒント
```

`examples/math-function/example_function.py`:

```python
"""サンプル: CalcEngine エンジンレイヤーにおける純粋な数学関数の標準パターン。"""

import math

from calcengine.engine.errors import DomainError


def log_base(value: float, base: float = 10.0) -> float:
    """指定された底で値の対数を計算する。

    Args:
        value: 対数を計算する数値。正の数でなければならない。
        base: 対数の底。正の数で1以外でなければならない。
              デフォルトは10（常用対数）。

    Returns:
        指定された底での value の対数。

    Raises:
        DomainError: value <= 0、base <= 0、または base == 1 の場合。
    """
    if value <= 0:
        raise DomainError(
            code="DOMAIN_ERROR",
            message=f"Cannot compute logarithm of {value}",
            detail="Logarithm is only defined for positive numbers",
            parameter="value",
        )

    if base <= 0:
        raise DomainError(
            code="DOMAIN_ERROR",
            message=f"Cannot use {base} as logarithm base",
            detail="Logarithm base must be positive",
            parameter="base",
        )

    if base == 1.0:
        raise DomainError(
            code="DOMAIN_ERROR",
            message="Cannot use 1 as logarithm base",
            detail="Logarithm base 1 is undefined (division by zero in change-of-base)",
            parameter="base",
        )

    return math.log(value) / math.log(base)
```

`examples/math-function/test_example_function.py`:

```python
"""サンプル: 純粋な数学関数の標準テストパターン。"""

import math

import pytest
from hypothesis import given, strategies as st

from calcengine.engine.errors import DomainError
from calcengine.engine.logarithmic import log_base


class TestLogBase:
    """log_base 関数のテスト。"""

    # --- 既知の値 ---

    @pytest.mark.unit
    def test_log10_of_100(self) -> None:
        assert log_base(100, 10) == pytest.approx(2.0)

    @pytest.mark.unit
    def test_log2_of_8(self) -> None:
        assert log_base(8, 2) == pytest.approx(3.0)

    @pytest.mark.unit
    def test_ln_of_e(self) -> None:
        assert log_base(math.e, math.e) == pytest.approx(1.0)

    @pytest.mark.unit
    def test_log_of_1_any_base(self) -> None:
        assert log_base(1, 10) == pytest.approx(0.0)
        assert log_base(1, 2) == pytest.approx(0.0)
        assert log_base(1, math.e) == pytest.approx(0.0)

    # --- デフォルトの底 ---

    @pytest.mark.unit
    def test_default_base_is_10(self) -> None:
        assert log_base(1000) == pytest.approx(3.0)

    # --- ドメインエラー ---

    @pytest.mark.unit
    def test_log_of_zero_raises_domain_error(self) -> None:
        with pytest.raises(DomainError, match="Cannot compute logarithm"):
            log_base(0)

    @pytest.mark.unit
    def test_log_of_negative_raises_domain_error(self) -> None:
        with pytest.raises(DomainError, match="Cannot compute logarithm"):
            log_base(-5)

    @pytest.mark.unit
    def test_log_base_zero_raises_domain_error(self) -> None:
        with pytest.raises(DomainError, match="Cannot use 0"):
            log_base(10, 0)

    @pytest.mark.unit
    def test_log_base_one_raises_domain_error(self) -> None:
        with pytest.raises(DomainError, match="Cannot use 1"):
            log_base(10, 1)

    @pytest.mark.unit
    def test_log_base_negative_raises_domain_error(self) -> None:
        with pytest.raises(DomainError, match="Cannot use -2"):
            log_base(10, -2)

    # --- プロパティベース: 標準ライブラリとの精度比較 ---

    @pytest.mark.accuracy
    @given(
        st.floats(min_value=1e-300, max_value=1e300, allow_nan=False, allow_infinity=False),
    )
    def test_log10_matches_stdlib(self, x: float) -> None:
        assert log_base(x, 10) == pytest.approx(math.log10(x), rel=1e-14)

    @pytest.mark.accuracy
    @given(
        st.floats(min_value=1e-300, max_value=1e300, allow_nan=False, allow_infinity=False),
    )
    def test_log2_matches_stdlib(self, x: float) -> None:
        assert log_base(x, 2) == pytest.approx(math.log2(x), rel=1e-14)

    # --- プロパティベース: 数学的恒等式 ---

    @pytest.mark.accuracy
    @given(
        a=st.floats(min_value=1e-100, max_value=1e100, allow_nan=False, allow_infinity=False),
        b=st.floats(min_value=1e-100, max_value=1e100, allow_nan=False, allow_infinity=False),
    )
    def test_log_product_identity(self, a: float, b: float) -> None:
        """log(a * b) は log(a) + log(b) と等しくなるべき。"""
        if a * b > 0:
            assert log_base(a * b, 10) == pytest.approx(
                log_base(a, 10) + log_base(b, 10), rel=1e-10
            )
```

### サンプル 3: CDK コンストラクトパターン

`examples/cdk-construct/README.md`:

```markdown
# CDK コンストラクトパターン

## このサンプルが示すもの
CalcEngine インフラの CDK スタック定義の標準パターン。
含む内容: Lambda 関数、API Gateway 統合、DynamoDB テーブル、IAM 権限。

## 使用するタイミング
- プロジェクトに新しいインフラリソースを追加する場合

## 主なルール
- すべてのインフラは infrastructure/stacks/ ディレクトリに配置
- 論理グループごとに1つのスタック（api, data, monitoring, auth, docs）
- CDK コンテキストから環境変数を使用し、ハードコードしない
- 最小権限 IAM: 各 Lambda は必要な権限のみを取得
```

`examples/cdk-construct/example_stack.py`:

```python
"""サンプル: CalcEngine の標準 CDK スタックパターン。"""

from aws_cdk import Duration, Stack
from aws_cdk import aws_apigatewayv2 as apigwv2
from aws_cdk import aws_dynamodb as dynamodb
from aws_cdk import aws_lambda as lambda_
from aws_cdk import aws_logs as logs
from aws_cdk.aws_apigatewayv2_integrations import HttpLambdaIntegration
from constructs import Construct


class ExampleApiStack(Stack):
    """Lambda + API Gateway + DynamoDB パターンを示すサンプルスタック。"""

    def __init__(self, scope: Construct, construct_id: str, **kwargs) -> None:
        super().__init__(scope, construct_id, **kwargs)

        # DynamoDB テーブル - シングルテーブル設計
        table = dynamodb.Table(
            self,
            "ExampleTable",
            partition_key=dynamodb.Attribute(
                name="PK", type=dynamodb.AttributeType.STRING
            ),
            sort_key=dynamodb.Attribute(
                name="SK", type=dynamodb.AttributeType.STRING
            ),
            billing_mode=dynamodb.BillingMode.PAY_PER_REQUEST,
            encryption=dynamodb.TableEncryption.AWS_MANAGED,
            point_in_time_recovery=True,
        )

        # Lambda 関数
        handler = lambda_.Function(
            self,
            "ExampleHandler",
            runtime=lambda_.Runtime.PYTHON_3_12,
            handler="calcengine.main.handler",
            code=lambda_.Code.from_asset("src/"),
            memory_size=256,
            timeout=Duration.seconds(30),
            environment={
                "TABLE_NAME": table.table_name,
                "LOG_LEVEL": "INFO",
            },
            log_retention=logs.RetentionDays.ONE_MONTH,
        )

        # Lambda に DynamoDB への読み書きアクセスを付与（最小権限）
        table.grant_read_write_data(handler)

        # Lambda 統合付き HTTP API Gateway
        api = apigwv2.HttpApi(
            self,
            "ExampleHttpApi",
            api_name="calcengine-api",
            default_integration=HttpLambdaIntegration(
                "LambdaIntegration",
                handler,
            ),
        )
```

---

## このドキュメントが AI-DLC にどう活用されるか

| セクション | AI-DLC ステージ | 活用方法 |
| --- | --- | --- |
| プロジェクト技術概要 | ワークスペース検出 | グリーンフィールド分類、チームコンテキスト |
| プログラミング言語 | コード生成 | Python 3.12 を適用、承認なしに他の言語は不可 |
| uv 基準 | コード生成 | すべての依存関係操作で uv を使用、pyproject.toml が唯一の設定ソース |
| フレームワークとライブラリ | コード生成、NFR 設計 | FastAPI + Pydantic + Mangum スタック、禁止ライブラリの適用 |
| クラウドサービス許可/不許可 | インフラ設計 | MVP では Lambda + API Gateway + DynamoDB のみ |
| アーキテクチャパターン | アプリケーション設計 | モジュラーモノリス、engine/ vs api/ vs storage/ のモジュール境界 |
| API 設計基準 | 機能設計、コード生成 | エンドポイント規約、エラーコード、レスポンスフォーマット |
| セキュリティ要件 | NFR 要件、NFR 設計 | 入力バリデーションルール、eval() 禁止、API キー認証パターン |
| テスト要件 | コード生成、ビルドとテスト | pytest + hypothesis、90% カバレッジ、精度テスト必須 |
| プロジェクト構造 | コード生成 | 正確なディレクトリレイアウトとファイル配置ルール |
| サンプルコード | コード生成 | エンドポイント、エンジン関数、CDK スタックの正規パターン |
