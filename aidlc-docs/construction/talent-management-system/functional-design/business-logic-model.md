# ビジネスロジックモデル — talent-management-system

---

## 1. ログインフロー

```
入力: email, password
  ↓
1. EmployeeRepository.findByEmail(email)
   └─ null → { error: "メールアドレスまたはパスワードが正しくありません" } 401
  ↓
2. verifyPassword(password, employee.passwordHash)
   └─ false → 同上 401  ← 列挙攻撃防止のため同一メッセージ
  ↓
3. Session 生成:
   id = crypto.randomUUID()
   expiresAt = now + 1時間
  ↓
4. SessionStore.set(id, session)
  ↓
5. Set-Cookie: session_id={id}; HttpOnly; SameSite=Strict; Path=/
   レスポンス: 200 { employeeId, role, name }
```

---

## 2. セッション検証ミドルウェア

```
全 /api/* リクエスト（login除く）で実行:
  ↓
1. Cookie から session_id 取得
   └─ なし → 401
  ↓
2. SessionStore.get(sessionId)
   └─ null → 401
  ↓
3. session.expiresAt > now
   └─ 期限切れ → SessionStore.delete(sessionId) → 401
  ↓
4. session を req コンテキストに添付して次の処理へ
```

---

## 3. 社員一覧・検索

```
入力: { departmentId?, position?, skills?: string[], page, pageSize }
  ↓
1. EmployeeRepository.findAll() → Employee[]
  ↓
2. フィルタリング（順番に適用）:
   a. departmentId が指定 → employee.departmentId === departmentId
   b. position が指定    → employee.position.includes(position)（部分一致）
   c. skills が指定      → skills の全IDが employee.skills に含まれる（AND検索）
      ※ employee.skills は approved スキルIDのみ
  ↓
3. pagination.paginate(filtered, { page, pageSize })
   → { data: Employee[], total, page, pageSize, totalPages }
  ↓
4. 各 Employee から passwordHash を除去
   pendingSkills は [] に設定（一覧では本人判定が難しいため非表示）
  ↓
5. レスポンス: 200 PaginatedResult<EmployeePublicView>
```

---

## 4. 社員詳細取得

```
入力: id, session
  ↓
1. EmployeeRepository.findById(id)
   └─ null → 404
  ↓
2. passwordHash を除去
  ↓
3. pendingSkills の可視性判定:
   - session.employeeId === id  → pendingSkills を含める
   - session.role === 'manager' または 'hr_admin' → pendingSkills を含める
   - それ以外 → pendingSkills = []
  ↓
4. レスポンス: 200 EmployeePublicView | EmployeeDetailView
```

---

## 5. 社員登録

```
入力: CreateEmployeeInput, session (hr_admin のみ)
  ↓
1. email 重複チェック: EmployeeRepository.findByEmail(email)
   └─ 存在 → 409 { error: "このメールアドレスはすでに使用されています" }
  ↓
2. departmentId 存在チェック: DepartmentRepository.findById(departmentId)
   └─ null → 400
  ↓
3. password ハッシュ化: hashPassword(password)
  ↓
4. department 名を DepartmentRepository から取得（非正規化）
  ↓
5. Employee 生成: id=randomUUID(), createdAt=updatedAt=now
  ↓
6. skills[] に含まれる各スキル名について:
   → SkillService.resolveOrCreateSkill(name, createdBy=id)
   → 結果IDを pendingSkills に追加
  ↓
7. EmployeeRepository.save(employee)
  ↓
8. レスポンス: 201 EmployeePublicView（passwordHash除外）
```

---

## 6. 社員更新

```
入力: id, UpdateEmployeeInput, session
  ↓
1. EmployeeRepository.findById(id) → null → 404
  ↓
2. RBAC チェック:
   - session.role === 'manager' かつ employee.departmentId !== session.departmentId → 403
   - session.role === 'employee' 　AND　更新対象本人ではない→ 403
  ↓
3. フィールド更新（指定フィールドのみ）:
   - departmentId が変更される場合: DepartmentRepository で存在確認 → department 名も更新
  ↓
4. newSkillNames が含まれる場合:
   各名前について SkillService.resolveOrCreateSkill(name, session.employeeId)
   → 結果IDを employee.pendingSkills に追加（重複除去）
  ↓
5. employee.updatedAt = now
  ↓
6. EmployeeRepository.save(employee)
  ↓
7. レスポンス: 200 EmployeeDetailView
```

---

## 7. スキルタグ作成（resolveOrCreateSkill）

```
入力: name (trimmed), createdBy
  ↓
1. SkillRepository.findByName(name.trim())
  ↓
2. 見つかった場合:
   - status === 'approved' または 'pending' → 既存スキルを返す（新規作成なし）
   - status === 'rejected' → 新規 pending スキルを作成（手順3へ）
  ↓
3. 見つからない場合または rejected の場合:
   Skill 生成: { id=randomUUID(), name, status='pending', aliases=[], createdBy, reviewedBy=null, ... }
   SkillRepository.save(skill)
   → 新規スキルを返す
```

---

## 8. スキルタグ承認・却下

```
入力: id, action ('approve'|'reject'), session (manager/hr_admin)
  ↓
1. SkillRepository.findById(id) → null → 404
  ↓
2. skill.status !== 'pending' → 400 { error: "承認待ち状態のタグのみ操作できます" }
  ↓
3. skill.status = action === 'approve' ? 'approved' : 'rejected'
   skill.reviewedBy = session.employeeId
   skill.updatedAt = now
  ↓
4. SkillRepository.save(skill)
  ↓
5. レスポンス: 200 Skill
```

---

## 9. スキルタグ統合（merge）

```
入力: sourceId, targetId, session (manager/hr_admin)
  ↓
1. source = SkillRepository.findById(sourceId) → null → 404
2. target = SkillRepository.findById(targetId) → null → 404
3. sourceId === targetId → 400
  ↓
4. target.aliases = [...target.aliases, source.name, ...source.aliases]（重複除去）
5. target.updatedAt = now
6. SkillRepository.save(target)
  ↓
7. 全社員の skills / pendingSkills を更新:
   employees = EmployeeRepository.findAll()
   各 employee について:
     skills      = skills.map(id => id === sourceId ? targetId : id)（重複除去）
     pendingSkills = pendingSkills.map(id => id === sourceId ? targetId : id)（重複除去）
   EmployeeRepository.save(employee) × 更新があった社員のみ
  ↓
8. SkillRepository.delete(sourceId)
  ↓
9. レスポンス: 200 target Skill
```

---

## 10. 部署削除

```
入力: id, session (hr_admin)
  ↓
1. DepartmentRepository.findById(id) → null → 404
  ↓
2. EmployeeRepository.findByDepartment(id).length > 0
   → 409 { error: "社員が所属しているため削除できません" }
  ↓
3. DepartmentRepository.delete(id)
  ↓
4. レスポンス: 204 No Content
```

---

## 11. ページネーションロジック

```typescript
function paginate<T>(items: T[], { page, pageSize }: PaginationParams): PaginatedResult<T> {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize;
  return {
    data: items.slice(start, start + pageSize),
    total, page: safePage, pageSize, totalPages
  };
}
```
