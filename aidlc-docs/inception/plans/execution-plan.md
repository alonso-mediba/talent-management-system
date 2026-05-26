# 実行計画 — タレントマネジメントシステム

**作成日**: 2026-05-22  
**参照**: [requirements.md](../requirements/requirements.md) / [stories.md](../user-stories/stories.md)

---

## 詳細分析サマリー

### 変更影響評価

| 影響領域 | 有無 | 詳細 |
|---------|------|------|
| ユーザー向け変更 | Yes | HTML + Vanilla JS インタラクティブUI（社員一覧・検索・詳細・管理画面） |
| 構造的変更 | Yes | 3サービス構成（社員管理・スキル管理・認証・認可）の新規設計 |
| データモデル変更 | Yes | employees.json / skills.json / departments.json の新規作成 |
| API変更 | Yes | REST-like HTTP エンドポイント群の新規定義 |
| NFR影響 | Yes | AWS本番設計（CloudFormation）・非機能要件設計ドキュメントが必要 |

### リスク評価

| 項目 | 評価 |
|------|------|
| リスクレベル | Medium |
| ロールバック難易度 | Easy（JSONファイル・ローカル環境のみ） |
| テスト複雑度 | Moderate（RBAC・スキルタグ承認フロー・AND検索のエッジケース） |

---

## ワークフロー可視化

```mermaid
flowchart TD
    Start(["ユーザーリクエスト"])

    subgraph INCEPTION["🔵 INCEPTION フェーズ"]
        WD["Workspace Detection<br/><b>COMPLETED</b>"]
        RE["Reverse Engineering<br/><b>SKIPPED</b>"]
        RA["Requirements Analysis<br/><b>COMPLETED</b>"]
        US["User Stories<br/><b>COMPLETED</b>"]
        WP["Workflow Planning<br/><b>COMPLETED</b>"]
        AD["Application Design<br/><b>EXECUTE</b>"]
        UG["Units Generation<br/><b>EXECUTE</b>"]
    end

    subgraph CONSTRUCTION["🟢 CONSTRUCTION フェーズ"]
        FD["Functional Design<br/><b>EXECUTE</b>"]
        NFRA["NFR Requirements<br/><b>EXECUTE</b>"]
        NFRD["NFR Design<br/><b>EXECUTE</b>"]
        ID["Infrastructure Design<br/><b>EXECUTE</b>"]
        CG["Code Generation<br/><b>EXECUTE</b>"]
        BT["Build and Test<br/><b>EXECUTE</b>"]
    end

    Start --> WD
    WD --> RE
    RE --> RA
    RA --> US
    US --> WP
    WP --> AD
    AD --> UG
    UG --> FD
    FD --> NFRA
    NFRA --> NFRD
    NFRD --> ID
    ID --> CG
    CG --> BT
    BT --> End(["完了"])

    style WD fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style RE fill:#BDBDBD,stroke:#424242,stroke-width:2px,stroke-dasharray: 5 5,color:#000
    style RA fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style US fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style WP fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style AD fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style UG fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style FD fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style NFRA fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style NFRD fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style ID fill:#FFA726,stroke:#E65100,stroke-width:3px,stroke-dasharray: 5 5,color:#000
    style CG fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style BT fill:#4CAF50,stroke:#1B5E20,stroke-width:3px,color:#fff
    style Start fill:#CE93D8,stroke:#6A1B9A,stroke-width:3px,color:#000
    style End fill:#CE93D8,stroke:#6A1B9A,stroke-width:3px,color:#000

    linkStyle default stroke:#333,stroke-width:2px
```

---

## 実行フェーズ一覧

### 🔵 INCEPTION フェーズ
- [x] Workspace Detection — **COMPLETED**
- [x] Reverse Engineering — **SKIPPED**（Greenfield のため）
- [x] Requirements Analysis — **COMPLETED**
- [x] User Stories — **COMPLETED**
- [x] Workflow Planning — **COMPLETED**（このドキュメント）
- [ ] Application Design — **EXECUTE**
  - **根拠**: 3サービス構成・RBAC・承認フローを含む新規システム。コンポーネント境界・依存関係・業務ルールの明文化が必要
- [ ] Units Generation — **EXECUTE**
  - **根拠**: TypeScript インターフェース・データモデル・APIコントラクトの定義が必要。コード生成前の設計基盤となる

### 🟢 CONSTRUCTION フェーズ
- [ ] Functional Design — **EXECUTE**
  - **根拠**: 各ユニットのビジネスロジック（RBAC判定・スキルタグ承認遷移・AND検索）を実装前に仕様化する
- [ ] NFR Requirements — **EXECUTE**
  - **根拠**: 技術環境ドキュメント指示による。APIレスポンスタイム・可用性・暗号化等の非機能要件定義
- [ ] NFR Design — **EXECUTE**
  - **根拠**: 技術環境ドキュメント指示による。本番AWS構成の非機能設計ドキュメント生成
- [ ] Infrastructure Design — **EXECUTE**
  - **根拠**: 技術環境ドキュメント指示による。`infrastructure/` への CloudFormation テンプレート生成
- [ ] Code Generation — **EXECUTE**（常時実行）
- [ ] Build and Test — **EXECUTE**（常時実行）
