# AI-DLC Workflow Instructions

This file instructs GitHub Copilot to follow the AI-DLC (AI-Driven Development Life Cycle) workflow for all software development tasks.

## Language Configuration

すべての出力（ドキュメント生成、質問ファイル、チャット応答、コメント）は日本語で行うこと。
ただし、以下は英語のままとする：
- コード内の変数名・関数名・コメント
- AI-DLCのフェーズ名・ステージ名（例：Inception、Construction、Operations、Workspace Detection、Reverse Engineering、Requirements Analysis、User Stories、Workflow Planning、Application Design、Units Generation、Functional Design、NFR Requirements、NFR Design、Infrastructure Design、Code Generation、Build and Test）

## Timestamp Configuration

監査ログ（audit.md）のタイムスタンプは JST（UTC+9）で記録すること。
フォーマット例：2026-04-16T10:00:00+09:00

## Core Workflow

When the user requests software development using AI-DLC, follow the core workflow defined in `.aidlc-rule-details/core-workflow.md`.

The rule details directory for this project is: `.aidlc-rule-details/`

---

## Project: タレントマネジメントシステム

### Input Documents
- ビジョンドキュメント: [`docs/writing-inputs/mediba-talent-vision.md`](docs/writing-inputs/mediba-talent-vision.md)
- 技術環境ドキュメント: [`docs/writing-inputs/mediba-talent-tech-env.md`](docs/writing-inputs/mediba-talent-tech-env.md)

### Stage Approval Gate（必須）
**各ステージ完了時は必ずユーザーの承認を待つこと。承認なしに次ステージへ進まない。**
承認を求めるメッセージ例：「このステージの成果物を確認してください。承認いただければ次のステージに進みます。」

### Technology Stack
- Language: TypeScript, Node.js v20+（httpモジュールのみ）
- Data store: JSONファイル
- Auth: Cookieベース簡易実装（メモリ上セッション管理）
- Test: `node --test`
- Build: `npx tsc`
- **npm パッケージインストール禁止**（tsc のみ例外）。外部ライブラリ・DBの使用禁止。

### Coding Conventions
- ファイル名: kebab-case（例: `employee-service.ts`）
- 変数名・関数名: camelCase、型名・インターフェース名: PascalCase
- コメント: 英語、インデント: スペース2つ

### Architecture
3つの論理サービス（ローカルは1プロセス、モジュール分離）:
1. 社員管理サービス — プロフィールCRUD、検索
2. スキル管理サービス — スキルタグ正規化、検索、集計
3. 認証・認可サービス — ログイン、セッション、RBAC（3ロール: 一般社員・マネージャー・人事管理者）

### Output Targets
- ローカル実装: 技術環境ドキュメントの制約に従う
- CFnテンプレート: `infrastructure/` ディレクトリに配置（ワークショップ内でデプロイ不要）
- NFR Requirements / NFR Design / Infrastructure Design は設計ドキュメントとして生成（ローカル実装コードには反映しない）

### All Stages Required
Application Design、Units Generation、NFR Requirements、NFR Design、Infrastructure Design を含む**全ステージを実行する**こと。
