# 技術環境ドキュメント: タレントマネジメントシステム

## ローカル開発スタック

| 項目 | 技術 |
|------|------|
| 言語 | TypeScript |
| ランタイム | Node.js v20+（httpモジュールのみ） |
| データストア | JSONファイル |
| 認証 | Cookieベース簡易実装（メモリ上セッション管理） |
| テスト | Node.js built-in test runner (`node --test`) |
| ビルド | `npx tsc` |

apart from these feel free to suggest better options or add new options that would improve the UI/Ux of the app

## 禁止事項

- npm パッケージのインストール禁止（TypeScriptコンパイラ `tsc` のみ例外）
- 外部ライブラリの使用禁止（Express、Fastify等を含む）
- データベースの使用禁止（SQLite、PostgreSQL等）

## 本番デプロイ想定（AWS）

本システムは将来的にAWS上にデプロイする想定で設計する。
**今回のワークショップではデプロイは行わないが、Infrastructure DesignステージでCloudFormationテンプレート（YAML）を生成するところまで実施する。**

想定するAWS構成:
- フロントエンド: S3 + CloudFront
- バックエンドAPI: API Gateway + Lambda
- データストア: DynamoDB
- 認証: Cognito
- 通知: SNS（社員登録時の管理者通知）

## 非機能要件（本番想定）

以下は本番環境を想定した非機能要件。ローカル実装には反映しないが、NFR Requirements / NFR Design ステージで設計ドキュメントとして生成する。

- APIレスポンスタイム: p95 500ms以内
- 同時接続: 100ユーザー
- データ暗号化: DynamoDB暗号化（保存時）
- 認証トークン有効期限: 1時間
- 可用性: 99.9%

## ユーザーロール（3ロール）

| ロール | 権限 |
|--------|------|
| 一般社員 | 閲覧、検索 |
| マネージャー | 自部署の社員情報編集、スキルタグ管理 + 一般社員の全権限 |
| 人事管理者 | 全社員の登録・編集・削除、部署管理 + マネージャーの全権限 |

## サービス構成

システムは以下の3つの論理サービスで構成する（ローカルでは1プロセスで動作するが、モジュールとして分離する）:

1. **社員管理サービス** — プロフィールCRUD、検索、一覧表示
2. **スキル管理サービス** — スキルタグの正規化、スキル検索、スキル集計
3. **認証・認可サービス** — ログイン、セッション管理、ロールベースアクセス制御（RBAC）

## AI-DLC ワークフロー指示

- **全ステージを実行すること**（Application Design、Units Generation、NFR Requirements、NFR Design、Infrastructure Designを含む）
- NFR Requirements / NFR Design / Infrastructure Design の出力は設計ドキュメントおよびCFnテンプレートとして生成するが、ローカル実装コードには反映しない
- ローカル実装は「ローカル開発スタック」セクションの技術制約に従う
- CFnテンプレートは `infrastructure/` ディレクトリに配置する

## コーディング規約

- ファイル名: kebab-case（例: `employee-service.ts`）
- 変数名・関数名: camelCase
- 型名・インターフェース名: PascalCase
- コメント: 英語
- インデント: スペース2つ
