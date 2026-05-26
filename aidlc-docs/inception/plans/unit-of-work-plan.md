# Units Generation 計画 — タレントマネジメントシステム

## 実行チェックリスト

- [x] 開発ユニットの分割方式の決定（単一ユニット）
- [x] 開発順序の決定（依存順: Shared→Auth→Employee→Skill→SPA）
- [x] unit-of-work.md 生成
- [x] unit-of-work-dependency.md 生成
- [x] unit-of-work-story-map.md 生成

---

## 質問セクション

---

### Question 1
開発ユニットの分割方式を教えてください。

A) 単一ユニット — システム全体を1つの開発ユニットとして扱う（全機能を一括で実装）

B) 論理サービス別（3ユニット） — 技術環境ドキュメントの3論理サービスに合わせて分割する
```
Unit 1: 認証・認可サービス (src/auth/ + src/shared/)
Unit 2: 社員管理サービス   (src/employees/ + src/departments/)
Unit 3: スキル管理サービス  (src/skills/)
```

C) レイヤー＋フィーチャー（4ユニット） — 基盤を先に作り、その後フィーチャーを並行実装する
```
Unit 0: 共有基盤 (src/shared/, server.ts, public/ SPA骨格, data/ シード)
Unit 1: 認証・認可サービス
Unit 2: 社員管理サービス + 部署管理
Unit 3: スキル管理サービス
```

X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: A

---

### Question 2
開発の実施順序を教えてください。

A) 依存順（推奨） — Unit 0（基盤）→ Unit 1（認証）→ Unit 2（社員）→ Unit 3（スキル）
B) エピック優先 — E01（認証）を最初に完成させ、その後 E02〜E08 を順に進める
C) 並行開発 — ユニットを並行して開発し、最後に結合する
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: A

