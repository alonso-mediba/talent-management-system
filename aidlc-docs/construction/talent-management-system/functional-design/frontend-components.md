# フロントエンドコンポーネント定義 — talent-management-system

**方式**: ダッシュボード型SPA（Vanilla JS、Hash-based routing）  
**エントリーポイント**: `public/index.html`

---

## ページ構成（Hash Router）

| ハッシュパス | ページ | アクセス可能ロール |
|------------|--------|----------------|
| `#/login` | ログイン | 未認証 |
| `#/` | ダッシュボード | 全ロール |
| `#/employees` | 社員一覧・検索 | 全ロール |
| `#/admin` | 管理画面（タブ切り替え） | manager / hr_admin |

未認証で `#/` 以外にアクセスした場合は `#/login` にリダイレクト。  
`manager` / `hr_admin` が `#/admin` にアクセスした場合はロールに応じたタブを表示。

---

## コンポーネント階層

```
App
├── Router（ハッシュ変化をリッスン）
├── NavBar（ログイン後に表示: ユーザー名・ロール・ログアウトボタン）
│
├── LoginPage (#/login)
│   └── LoginForm
│       ├── EmailInput
│       ├── PasswordInput
│       └── SubmitButton
│
├── DashboardPage (#/)
│   ├── WelcomeBanner（氏名・ロール表示）
│   ├── QuickStats（社員数・部署数・承認待ちタグ数）
│   └── QuickLinks（→ 社員一覧 / → 管理画面）
│
├── EmployeeListPage (#/employees)
│   ├── SearchBar
│   │   ├── DepartmentFilter（ドロップダウン）
│   │   ├── PositionFilter（テキスト入力）
│   │   ├── SkillTagFilter（承認済みタグのマルチセレクト）
│   │   └── SearchButton / ClearButton
│   ├── EmployeeGrid（カード一覧）
│   │   └── EmployeeCard × N
│   │       ├── 氏名・部署・役職
│   │       └── スキルタグバッジ（最大5件 + "他N件"）
│   ├── Pagination（前へ・次へ・ページ番号）
│   └── EmployeeDetailModal（カードクリックで開く）
│       ├── 全フィールド表示
│       ├── pendingSkillsBadge（本人 or manager/hr_admin のみ表示）
│       └── EditButton（manager 自部署 / hr_admin のみ表示）
│           └── → EmployeeEditModal
│
├── AdminPage (#/admin)
│   ├── TabBar
│   │   ├── "スキル承認" タブ（manager / hr_admin）
│   │   ├── "社員管理" タブ（hr_admin のみ表示）
│   │   └── "部署管理" タブ（hr_admin のみ表示）
│   │
│   ├── SkillApprovalTab（manager / hr_admin）
│   │   ├── PendingSkillList
│   │   │   └── PendingSkillRow × N
│   │   │       ├── タグ名・作成者・作成日
│   │   │       ├── ApproveButton
│   │   │       └── RejectButton
│   │   ├── ApprovedSkillList（編集・削除・統合）
│   │   │   └── ApprovedSkillRow × N
│   │   │       ├── タグ名・社員数
│   │   │       ├── EditButton → SkillEditInline
│   │   │       ├── DeleteButton
│   │   │       └── MergeButton → MergeTargetSelector
│   │   └── SkillAggregationChart（スキル別社員数バー）
│   │
│   ├── EmployeeManagementTab（hr_admin のみ）
│   │   ├── EmployeeCreateForm
│   │   │   ├── 必須フィールド入力群
│   │   │   └── SubmitButton
│   │   └── EmployeeAdminList（全社員・編集・削除）
│   │       └── EmployeeAdminRow × N
│   │           ├── 氏名・部署・ロール
│   │           ├── EditButton → EmployeeEditModal
│   │           └── DeleteButton（確認ダイアログ付き）
│   │
│   └── DepartmentManagementTab（hr_admin のみ）
│       ├── DepartmentCreateForm
│       └── DepartmentList
│           └── DepartmentRow × N
│               ├── 部署名・社員数
│               ├── EditButton → DepartmentEditInline
│               └── DeleteButton（社員0件のみ有効）
│
└── EmployeeEditModal（共通モーダル）
    ├── フィールド編集フォーム
    ├── SkillTagInput（カンマ区切り入力 → 配列化）
    └── SaveButton / CancelButton
```

---

## 状態管理（グローバル）

```javascript
// app.js グローバル状態
const state = {
  currentUser: null,   // { employeeId, name, role, departmentId } | null
  currentPage: '',     // 現在のハッシュパス
  departments: [],     // キャッシュ（ログイン後に取得）
  approvedSkills: [],  // キャッシュ（ログイン後に取得）
};
```

---

## API統合ポイント

| コンポーネント | 使用APIエンドポイント |
|-------------|-------------------|
| LoginForm | `POST /api/auth/login` |
| NavBar（ログアウト） | `POST /api/auth/logout` |
| DashboardPage | `GET /api/employees?pageSize=1`（社員数）, `GET /api/departments`, `GET /api/skills/pending` |
| EmployeeListPage | `GET /api/employees?{query}`, `GET /api/skills`, `GET /api/departments` |
| EmployeeDetailModal | `GET /api/employees/:id` |
| EmployeeEditModal | `PUT /api/employees/:id` |
| SkillApprovalTab | `GET /api/skills/pending`, `GET /api/skills`, `GET /api/skills/aggregations`, `PUT /api/skills/:id/approve`, `PUT /api/skills/:id/reject`, `PUT /api/skills/:id`, `DELETE /api/skills/:id`, `POST /api/skills/:id/merge` |
| EmployeeManagementTab | `POST /api/employees`, `GET /api/employees`, `PUT /api/employees/:id`, `DELETE /api/employees/:id` |
| DepartmentManagementTab | `GET /api/departments`, `POST /api/departments`, `PUT /api/departments/:id`, `DELETE /api/departments/:id` |

---

## フォームバリデーション（クライアントサイド）

| フィールド | クライアント検証 |
|-----------|--------------|
| email | 形式チェック（`/^[^\s@]+@[^\s@]+\.[^\s@]+$/`） |
| password | 8文字以上 |
| name | 1〜100文字 |
| hireDate | `YYYY-MM-DD` 形式 |
| pageSize | 1〜100の整数 |

バリデーションエラーはフォーム下部にインラインで表示。API エラーは画面上部のトーストで表示。
