# 要件確認質問ファイル — タレントマネジメントシステム

ビジョンドキュメントおよび技術環境ドキュメントを確認しました。
以下の質問にご回答いただくことで、要件の曖昧さを解消し、設計・実装を正確に進めることができます。

各質問の `[Answer]:` タグの後に回答を記入してください。
記入が完了したら「回答しました」とお知らせください。

---

## Question 1
社員プロフィールに含めるフィールドを教えてください。

A) 最小構成 — 氏名、部署、役職、スキルタグ、メールアドレス
B) 標準構成 — A の項目 ＋ 入社日、自己紹介テキスト
C) 拡張構成 — B の項目 ＋ プロフィール画像URL、電話番号、所属拠点
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: B

---

## Question 2
フロントエンドUIの実装方針を教えてください。

A) シンプルなHTML/CSSのみ — JavaScriptは最小限（フォーム送信・ページ遷移）
B) インタラクティブなHTML+Vanilla JS — 動的な絞り込み・検索をクライアントサイドで実現
C) APIのみ — フロントエンドは実装せず、REST APIのエンドポイントのみ提供
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: B

---

## Question 3
スキルタグの管理方法を教えてください。

A) 自由入力 — 社員が任意のテキストでスキルタグを登録できる（重複・表記揺れあり）
B) マスター管理 — 人事管理者がスキルタグのマスターリストを管理し、社員はその中から選択する
C) 自由入力＋正規化 — 自由入力を許可するが、システムが類似タグを正規化・統合する
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: 自由入力　＋　管理者レビュー

---

## Question 4
複数スキルタグで絞り込む際の検索ロジックを教えてください。

A) AND検索 — 指定したすべてのスキルタグを持つ社員のみ表示
B) OR検索 — 指定したいずれかのスキルタグを持つ社員を表示
C) 選択式 — 検索UIでAND/ORをユーザーが切り替えられる
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: A

---

## Question 5
データの永続化（JSONファイル）構成を教えてください。

A) エンティティ別ファイル — `employees.json`、`skills.json`、`sessions.json` を個別に管理
B) 統合ファイル — すべてのデータを `data.json` 1ファイルで管理
C) サービス別ファイル — 各サービス（社員管理・スキル管理・認証）が独自のJSONファイルを持つ
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: A

---

## Question 6
初期（シード）データの用意について教えてください。

A) あり — デモ用の社員データ・スキルタグをあらかじめ用意する（開発・テストに活用）
B) なし — データは空の状態から開始し、APIで登録する
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: A

---

## Question 7
社員一覧・検索結果のページネーションについて教えてください。

A) あり — 1ページあたりの件数を設定し、ページネーションを実装する
B) なし — すべての結果を一度に返す（MVPスコープでは社員数が少ないため）
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: A

---

## Question 8: Security Extensions
Should security extension rules be enforced for this project?

A) Yes — enforce all SECURITY rules as blocking constraints (recommended for production-grade applications)
B) No — skip all SECURITY rules (suitable for PoCs, prototypes, and experimental projects)
X) Other (please describe after [Answer]: tag below)

[Answer]: B

---

## Question 9: Property-Based Testing Extension
Should property-based testing (PBT) rules be enforced for this project?

A) Yes — enforce all PBT rules as blocking constraints (recommended for projects with business logic, data transformations, serialization, or stateful components)
B) Partial — enforce PBT rules only for pure functions and serialization round-trips (suitable for projects with limited algorithmic complexity)
C) No — skip all PBT rules (suitable for simple CRUD applications, UI-only projects, or thin integration layers with no significant business logic)
X) Other (please describe after [Answer]: tag below)

[Answer]: C

---

## フォローアップ質問 (Q3 補足)

Q3 の回答「自由入力　＋　管理者レビュー」について確認です。
「管理者レビュー」のワークフローを教えてください。

A) 事後管理 — 社員はリアルタイムでスキルタグを登録・表示できる。人事管理者（またはマネージャー）はその後タグを編集・削除・統合できる
B) 承認フロー — 新規スキルタグは「承認待ち」状態となり、管理者が承認するまで検索結果に反映されない
X) その他（`[Answer]:` タグの後に詳細を記述してください）

[Answer]: B
