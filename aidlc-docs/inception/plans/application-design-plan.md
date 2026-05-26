# Application Design 計画 — タレントマネジメントシステム

## 実行チェックリスト

- [x] モジュール・ディレクトリ構成の決定（フィーチャーベース）
- [x] APIルーティング実装方式の決定（server.ts 集約）
- [x] フロントエンド提供方式の決定（SPA + JSON API 分離）
- [x] components.md 生成
- [x] component-methods.md 生成
- [x] services.md 生成
- [x] component-dependency.md 生成
- [x] application-design.md 統合ドキュメント生成

---

## 質問セクション

以下の質問に回答してください。完了したら「回答しました」とお知らせください。

---

### Question 1
TypeScript のモジュール・ディレクトリ構成を教えてください。

A) フィーチャーベース — 機能単位でディレクトリを分割する
```
src/
  employees/     # handler + service + repository
  skills/
  auth/
  shared/
```

B) レイヤーベース — Handler / Service / Repository の横断レイヤーで分割する
```
src/
  handlers/      # HTTP リクエスト処理
  services/      # ビジネスロジック
  repositories/  # JSON ファイル I/O
  types/
```

C) ハイブリッド — フィーチャーディレクトリ内にレイヤーファイルを持つ
```
src/
  employees/
    employee-handler.ts
    employee-service.ts
    employee-repository.ts
  skills/
    ...
  auth/
    ...
  shared/
```

X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: A

---

### Question 2
HTTP ルーティングの実装方式を教えてください（Node.js の `http` モジュールのみ使用）。

A) 中央ルーター — `src/router.ts` に全ルートの dispatch テーブル（`method + path → handler`）を集約する
B) サービスごとのルーター — 各サービスが自身のルートを定義し、メインサーバーがサービスルーターを順番に委譲する
C) エントリーポイント集約 — `server.ts` の `if/switch` で全ルートを直接処理する
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: C

---

### Question 3
フロントエンド（HTML / CSS / Vanilla JS）の提供方式を教えてください。

A) 静的ファイル配信 — `public/` ディレクトリの HTML / CSS / JS を Node.js サーバーが静的ファイルとして配信する
B) Server-Side Rendering — TypeScript 内で HTML 文字列を生成してレスポンスとして返す（テンプレート文字列）
C) SPA + API 分離 — フロントエンドは `public/index.html` の Single Page App とし、バックエンドは JSON API のみを提供する
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: C
