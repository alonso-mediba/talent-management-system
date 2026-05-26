# 生成ドキュメント（aidlc-docs/）リファレンス

AI-DLCワークフローを実行すると、すべてのドキュメント成果物はワークスペースルートの `aidlc-docs/` ディレクトリ内に生成されます。作成される具体的なファイルは、プロジェクトタイプ（Greenfield vs Brownfield）、複雑さ、ワークフローが実行またはスキップするステージによって異なります。

以下は、すべてのフェーズとステージにわたるすべての可能なファイルを示す完全な構造です。条件付きファイルには、いつ出現するかを示す注釈が付いています。

```text
aidlc-docs/
├── aidlc-state.md                                          # ワークフロー状態トラッカー — プロジェクト情報、ステージ進捗、現在のステータス
├── audit.md                                                # 完全な監査証跡 — すべてのユーザー入力、AI応答、承認（タイムスタンプ付き）
│
├── inception/                                              # 🔵 INCEPTION フェーズ — 何を作るか、なぜ作るかを決定
│   ├── plans/
│   │   ├── execution-plan.md                               # ワークフロー可視化とフェーズ実行決定（常に作成）
│   │   ├── story-generation-plan.md                        # ストーリー開発方法論と質問（User Stories実行時）
│   │   ├── user-stories-assessment.md                      # ユーザーストーリーが価値を追加するかの評価（User Stories実行時）
│   │   ├── application-design-plan.md                      # コンポーネントとサービス設計計画（Application Design実行時）
│   │   └── unit-of-work-plan.md                            # システム分解計画（Units Generation実行時）
│   │
│   ├── reverse-engineering/                                # Brownfieldプロジェクトのみ作成（既存コードベース検出時）
│   │   ├── business-overview.md                            # ビジネスコンテキスト、トランザクション、用語辞書
│   │   ├── architecture.md                                 # システムアーキテクチャ図、コンポーネント説明、データフロー
│   │   ├── code-structure.md                               # ビルドシステム、主要クラス/モジュール、設計パターン、ファイル一覧
│   │   ├── api-documentation.md                            # REST API、内部API、データモデル
│   │   ├── component-inventory.md                          # タイプ別全パッケージ一覧（アプリ、インフラ、共有、テスト）
│   │   ├── technology-stack.md                             # 言語、フレームワーク、インフラ、ビルドツール、テストツール
│   │   ├── dependencies.md                                 # 内部・外部依存関係グラフと関係性
│   │   ├── code-quality-assessment.md                      # テストカバレッジ、コード品質指標、技術的負債、パターン
│   │   └── reverse-engineering-timestamp.md                # 分析メタデータと成果物チェックリスト
│   │
│   ├── requirements/
│   │   ├── requirements.md                                 # 機能・非機能要件と意図分析（常に作成）
│   │   └── requirement-verification-questions.md           # [Answer]:タグ付き質問ファイル（常に作成）
│   │
│   ├── user-stories/                                       # User Storiesステージ実行時のみ作成
│   │   ├── stories.md                                      # INVEST基準に準拠したユーザーストーリー（受入基準付き）
│   │   └── personas.md                                     # ユーザーアーキタイプ、特性、ペルソナ-ストーリーマッピング
│   │
│   └── application-design/                                 # Application Design/Units Generation実行時のみ作成
│       ├── application-design.md                           # 統合設計ドキュメント（Application Design実行時）
│       ├── components.md                                   # コンポーネント定義、責務、インターフェース
│       ├── component-methods.md                            # メソッドシグネチャ、目的、入出力型
│       ├── services.md                                     # サービス定義、責務、オーケストレーションパターン
│       ├── component-dependency.md                         # コンポーネント間の依存関係マトリクスと通信パターン
│       ├── unit-of-work.md                                 # ユニット定義と責務（Units Generation実行時）
│       ├── unit-of-work-dependency.md                      # ユニット間の依存関係マトリクス（Units Generation実行時）
│       └── unit-of-work-story-map.md                       # ユーザーストーリーとユニットのマッピング（Units Generation実行時）
│
├── construction/                                           # 🟢 CONSTRUCTION フェーズ — どう作るかを決定
│   ├── plans/
│   │   ├── {unit-name}-functional-design-plan.md           # ビジネスロジック設計計画（ユニットごと、Functional Design実行時）
│   │   ├── {unit-name}-nfr-requirements-plan.md            # NFR評価計画（ユニットごと、NFR Requirements実行時）
│   │   ├── {unit-name}-nfr-design-plan.md                  # NFR設計パターン計画（ユニットごと、NFR Design実行時）
│   │   ├── {unit-name}-infrastructure-design-plan.md       # インフラマッピング計画（ユニットごと、Infrastructure Design実行時）
│   │   └── {unit-name}-code-generation-plan.md             # 詳細コード生成ステップ（ユニットごと、常に作成）
│   │
│   ├── {unit-name}/                                        # ユニットごとの成果物 — 作業単位ごとに1ディレクトリ
│   │   ├── functional-design/                              # Functional Design実行時のみ作成
│   │   │   ├── business-logic-model.md                     # 詳細なビジネスロジックとアルゴリズム
│   │   │   ├── business-rules.md                           # ビジネスルール、バリデーションロジック、制約
│   │   │   ├── domain-entities.md                          # エンティティと関係性を含むドメインモデル
│   │   │   └── frontend-components.md                      # UIコンポーネント階層、Props、State、インタラクション（フロントエンド含む場合）
│   │   │
│   │   ├── nfr-requirements/                               # NFR Requirements実行時のみ作成
│   │   │   ├── nfr-requirements.md                         # スケーラビリティ、パフォーマンス、可用性、セキュリティ要件
│   │   │   └── tech-stack-decisions.md                     # 技術選定と根拠
│   │   │
│   │   ├── nfr-design/                                     # NFR Design実行時のみ作成
│   │   │   ├── nfr-design-patterns.md                      # レジリエンス、スケーラビリティ、パフォーマンス、セキュリティパターン
│   │   │   └── logical-components.md                       # 論理インフラコンポーネント（キュー、キャッシュ等）
│   │   │
│   │   ├── infrastructure-design/                          # Infrastructure Design実行時のみ作成
│   │   │   ├── infrastructure-design.md                    # クラウドサービスマッピングとインフラコンポーネント
│   │   │   └── deployment-architecture.md                  # デプロイモデル、ネットワーキング、スケーリング設定
│   │   │
│   │   └── code/                                           # 生成コードのMarkdownサマリー（ユニットごとに常に作成）
│   │       └── *.md                                        # コード生成サマリー（実際のコードはワークスペースルートに配置）
│   │
│   ├── shared-infrastructure.md                            # ユニット間の共有インフラ（該当する場合）
│   │
│   └── build-and-test/                                     # 全ユニットのコード生成完了後に常に作成
│       ├── build-instructions.md                           # 前提条件、ビルドステップ、トラブルシューティング
│       ├── unit-test-instructions.md                       # ユニットテスト実行コマンドと期待結果
│       ├── integration-test-instructions.md                # 統合テストシナリオ、セットアップ、実行
│       ├── performance-test-instructions.md                # 負荷/ストレステスト設定と実行（パフォーマンスNFRがある場合）
│       ├── contract-test-instructions.md                   # サービス間APIコントラクト検証（マイクロサービスの場合）
│       ├── security-test-instructions.md                   # 脆弱性スキャンとセキュリティテスト（セキュリティNFRがある場合）
│       ├── e2e-test-instructions.md                        # エンドツーエンドのユーザーワークフローテスト（該当する場合）
│       └── build-and-test-summary.md                       # 全体のビルドステータス、テスト結果、準備状況評価
│
└── operations/                                             # 🟡 OPERATIONS フェーズ — 将来拡張用プレースホルダー
```

## 補足

- `{unit-name}` は実際のユニット名に置き換えられます（例：`api-service`、`frontend-app`、`data-processor`）。単一ユニットのプロジェクトでは、通常 `construction/` 配下に1つのユニットディレクトリがあります。
- シンプルな単一ユニットプロジェクトでは、モデルが命名を簡略化する場合があります — 例えば、`construction/plans/{unit-name}-code-generation-plan.md` の代わりに `construction/plans/code-generation-plan.md` としたり、`application-design.md` を個別のコンポーネントファイルなしの単一統合ファイルとして配置したりします。
- `build-and-test/` ディレクトリには常に `build-and-test-summary.md` が含まれます。個別の手順ファイル（`build-instructions.md`、`unit-test-instructions.md`、`integration-test-instructions.md` 等）はプロジェクトの複雑さとテストニーズに基づいて生成されます。
- `inception/plans/` と `construction/plans/` の計画には、ユーザーが入力を提供する `[Answer]:` タグと、実行進捗を追跡する `[ ]`/`[x]` チェックボックスが含まれます。
- アプリケーションコードは `aidlc-docs/` 内には絶対に配置されません — ワークスペースルートに配置されます。ここにはMarkdownドキュメントのみが存在します。
- `audit.md` ファイルは追記専用で、ISO 8601タイムスタンプ付きですべてのインタラクションを記録します。
- `aidlc-state.md` ファイルは、どのステージが完了、スキップ、または進行中かを、Extension設定とともに追跡します。
