// ── Global State ──
const state = {
  currentUser: null,   // { employeeId, role, name }
  currentPage: null,
  departments: [],
  approvedSkills: [],
};

// ── API Client ──
async function api(method, path, body) {
  const opts = { method, headers: { 'Content-Type': 'application/json' }, credentials: 'include' };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(path, opts);
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw { status: res.status, message: data?.error || 'エラーが発生しました' };
  return data;
}

// ── Toast ──
function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `toast ${type}`;
  t.classList.remove('hidden');
  setTimeout(() => t.classList.add('hidden'), 3000);
}

// ── Modal ──
function openModal(html) {
  document.getElementById('modal-content').innerHTML = html;
  document.getElementById('modal-overlay').classList.remove('hidden');
}
function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
  document.getElementById('modal-content').innerHTML = '';
}
document.addEventListener('click', (e) => {
  if (e.target.id === 'modal-overlay') closeModal();
  if (e.target.classList.contains('modal-close')) closeModal();
});

// ── Auth ──
async function loadCurrentUser() {
  try {
    const data = await api('GET', '/api/auth/me');
    state.currentUser = {
      employeeId: data.employeeId,
      role: data.role,
      departmentId: data.departmentId,
      name: data.name,
    };
    return true;
  } catch (e) {
    state.currentUser = null;
    return false;
  }
}

// ── Navbar ──
function renderNavbar() {
  const nav = document.getElementById('navbar');
  const adminLink = nav.querySelector('.nav-admin');
  if (!state.currentUser) { nav.classList.add('hidden'); return; }
  nav.classList.remove('hidden');
  document.getElementById('navbar-username').textContent = state.currentUser.name;
  const roleBadge = document.getElementById('navbar-role');
  roleBadge.textContent = { hr_admin: 'HR管理者', manager: 'マネージャー', employee: '社員' }[state.currentUser.role];
  roleBadge.className = `role-badge ${state.currentUser.role}`;
  if (state.currentUser.role === 'manager' || state.currentUser.role === 'hr_admin') {
    adminLink.classList.remove('hidden');
  } else {
    adminLink.classList.add('hidden');
  }
  // Active link
  nav.querySelectorAll('.nav-link').forEach(a => a.classList.remove('active'));
  const hash = location.hash || '#/';
  const active = nav.querySelector(`.nav-link[href="${hash.split('?')[0]}"]`);
  if (active) active.classList.add('active');
}

document.getElementById('logout-btn').addEventListener('click', async () => {
  await api('POST', '/api/auth/logout');
  state.currentUser = null;
  navigate('#/login');
});

// ── Reference data ──
async function loadReferenceData() {
  const [depts, skills] = await Promise.all([
    api('GET', '/api/departments'),
    api('GET', '/api/skills'),
  ]);
  state.departments = depts;
  state.approvedSkills = skills;
}

// ── Router ──
function navigate(hash) {
  location.hash = hash;
}

async function handleRoute() {
  const hash = location.hash || '#/';
  const path = hash.split('?')[0];

  // Public route
  if (path === '#/login') { renderLogin(); renderNavbar(); return; }

  // Protected routes — check auth
  if (!state.currentUser) {
    navigate('#/login'); return;
  }

  await loadReferenceData();
  renderNavbar();

  if (path === '#/') { renderDashboard(); return; }
  if (path === '#/employees') { renderEmployeeList(); return; }
  if (path === '#/admin') {
    if (state.currentUser.role === 'employee') { navigate('#/'); return; }
    renderAdmin(); return;
  }
  navigate('#/');
}

window.addEventListener('hashchange', handleRoute);

// ── Login Page ──
function renderLogin() {
  document.getElementById('app').innerHTML = `
    <div class="login-container">
      <div class="login-card">
        <div class="login-title">Talent Management</div>
        <div class="login-subtitle">社内タレントマネジメントシステム</div>
        <form id="login-form" data-testid="login-form">
          <div class="form-group">
            <label for="login-email">メールアドレス</label>
            <input id="login-email" class="form-control" type="email" placeholder="your@example.com" data-testid="login-email-input" required />
          </div>
          <div class="form-group">
            <label for="login-password">パスワード</label>
            <input id="login-password" class="form-control" type="password" placeholder="パスワード" data-testid="login-password-input" required />
          </div>
          <div id="login-error" class="form-error hidden" data-testid="login-error"></div>
          <button type="submit" class="btn btn-primary btn-block mt-4" data-testid="login-submit-button">ログイン</button>
        </form>
      </div>
    </div>`;

  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    const errEl = document.getElementById('login-error');
    errEl.classList.add('hidden');
    try {
      const result = await api('POST', '/api/auth/login', { email, password });
      state.currentUser = { employeeId: result.employeeId, role: result.role, departmentId: result.departmentId, name: result.name };
      navigate('#/');
    } catch (e) {
      errEl.textContent = e.message;
      errEl.classList.remove('hidden');
    }
  });
}

// ── Dashboard Page ──
async function renderDashboard() {
  const [empResult, aggResult] = await Promise.all([
    api('GET', '/api/employees?pageSize=1'),
    api('GET', '/api/skills/aggregations').catch(() => []),
  ]);
  const pendingCount = state.currentUser.role !== 'employee'
    ? await api('GET', '/api/skills/pending').then(s => s.length).catch(() => 0)
    : 0;

  document.getElementById('app').innerHTML = `
    <div class="page">
      <div class="page-title">ようこそ、${state.currentUser.name} さん</div>
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-value" data-testid="stat-employee-count">${empResult.total}</div>
          <div class="stat-label">社員数</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" data-testid="stat-dept-count">${state.departments.length}</div>
          <div class="stat-label">部署数</div>
        </div>
        <div class="stat-card">
          <div class="stat-value" data-testid="stat-skill-count">${state.approvedSkills.length}</div>
          <div class="stat-label">承認済みスキル数</div>
        </div>
        ${state.currentUser.role !== 'employee' ? `
        <div class="stat-card">
          <div class="stat-value" data-testid="stat-pending-count">${pendingCount}</div>
          <div class="stat-label">承認待ちスキル</div>
        </div>` : ''}
      </div>
      <div class="flex gap-2">
        <a href="#/employees" class="btn btn-primary" data-testid="dashboard-link-employees">社員一覧を見る</a>
        ${state.currentUser.role !== 'employee' ? `<a href="#/admin" class="btn btn-secondary" data-testid="dashboard-link-admin">管理画面へ</a>` : ''}
      </div>
    </div>`;
}

// ── Employee List Page ──
let empPage = 1;
let empFilters = {};

async function renderEmployeeList() {
  // Strip undefined values to prevent them becoming the string "undefined" in the URL
  const filterParams = Object.fromEntries(
    Object.entries(empFilters).filter(([, v]) => v !== undefined)
  );
  const params = new URLSearchParams({ page: empPage, pageSize: 20, ...filterParams });
  // Build skills filter (arrays need individual appends)
  if (empFilters.skills && empFilters.skills.length > 0) {
    params.delete('skills');
    empFilters.skills.forEach(id => params.append('skills', id));
  }
  const result = await api('GET', `/api/employees?${params}`);

  document.getElementById('app').innerHTML = `
    <div class="page">
      <div class="page-title">社員一覧</div>
      ${renderSearchBar()}
      <div id="employee-grid" class="employee-grid">${result.data.map(renderEmployeeCard).join('')}</div>
      ${renderPagination(result)}
    </div>`;

  // Search handlers
  document.getElementById('search-btn').addEventListener('click', () => {
    empFilters.departmentId = document.getElementById('filter-dept').value || undefined;
    empFilters.position = document.getElementById('filter-position').value || undefined;
    const selectedSkills = [...document.querySelectorAll('.tag-option.selected')].map(el => el.dataset.id);
    empFilters.skills = selectedSkills.length > 0 ? selectedSkills : undefined;
    empPage = 1;
    renderEmployeeList();
  });
  document.getElementById('clear-btn').addEventListener('click', () => {
    empFilters = {}; empPage = 1; renderEmployeeList();
  });

  // Tag toggle
  document.querySelectorAll('.tag-option').forEach(el => {
    el.addEventListener('click', () => el.classList.toggle('selected'));
  });

  // Card click → detail modal
  document.querySelectorAll('.employee-card').forEach(el => {
    el.addEventListener('click', () => showEmployeeDetail(el.dataset.id));
  });

  // Pagination
  document.querySelectorAll('.page-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      empPage = parseInt(btn.dataset.page); renderEmployeeList();
    });
  });
}

function renderSearchBar() {
  const deptOptions = state.departments.map(d =>
    `<option value="${d.id}" ${empFilters.departmentId === d.id ? 'selected' : ''}>${d.name}</option>`
  ).join('');
  const selectedSkillIds = empFilters.skills || [];
  const skillOptions = state.approvedSkills.map(s =>
    `<span class="tag-option ${selectedSkillIds.includes(s.id) ? 'selected' : ''}" data-id="${s.id}" data-testid="skill-filter-${s.id}">${s.name}</span>`
  ).join('');
  return `
    <div class="search-bar">
      <div class="form-group">
        <label>部署</label>
        <select id="filter-dept" class="form-control" data-testid="filter-department">
          <option value="">すべて</option>${deptOptions}
        </select>
      </div>
      <div class="form-group">
        <label>役職</label>
        <input id="filter-position" class="form-control" placeholder="役職で検索" value="${empFilters.position || ''}" data-testid="filter-position" />
      </div>
      <div class="form-group">
        <label>スキル（AND検索）</label>
        <div class="tag-select" data-testid="filter-skills">${skillOptions || '<span class="text-muted text-sm">スキルなし</span>'}</div>
      </div>
      <div class="flex gap-2">
        <button id="search-btn" class="btn btn-primary" data-testid="search-button">検索</button>
        <button id="clear-btn" class="btn btn-secondary" data-testid="clear-button">クリア</button>
      </div>
    </div>`;
}

function renderEmployeeCard(emp) {
  const deptName = state.departments.find(d => d.id === emp.departmentId)?.name || emp.department;
  const skillNames = (emp.skills || []).slice(0, 5).map(id => {
    const s = state.approvedSkills.find(sk => sk.id === id);
    return s ? `<span class="skill-tag">${s.name}</span>` : '';
  }).join('');
  const more = (emp.skills || []).length > 5 ? `<span class="skill-more">他${emp.skills.length - 5}件</span>` : '';
  return `
    <div class="employee-card" data-id="${emp.id}" data-testid="employee-card-${emp.id}">
      <div class="employee-name">${emp.name}</div>
      <div class="employee-dept">${deptName}</div>
      <div class="employee-position">${emp.position}</div>
      <div class="skill-tags">${skillNames}${more}</div>
    </div>`;
}

function renderPagination(result) {
  if (result.totalPages <= 1) return '';
  const pages = [];
  for (let p = 1; p <= result.totalPages; p++) {
    pages.push(`<button class="page-btn ${p === result.page ? 'active' : ''}" data-page="${p}" ${p === result.page ? 'disabled' : ''}>${p}</button>`);
  }
  return `<div class="pagination"><span class="page-info">全${result.total}件</span>${pages.join('')}</div>`;
}

async function showEmployeeDetail(id) {
  const emp = await api('GET', `/api/employees/${id}`);
  const skillNames = (emp.skills || []).map(sid => {
    const s = state.approvedSkills.find(sk => sk.id === sid);
    return s ? `<span class="skill-tag">${s.name}</span>` : sid;
  }).join('') || '—';
  const pendingHtml = emp.pendingSkills && emp.pendingSkills.length > 0
    ? emp.pendingSkills.map(sid => {
        const s = state.approvedSkills.find(sk => sk.id === sid) || { name: sid };
        return `<span class="skill-tag pending">${s.name}（承認待ち）</span>`;
      }).join('')
    : '';
  const deptName = state.departments.find(d => d.id === emp.departmentId)?.name || emp.department;
  const canEdit = state.currentUser.role === 'hr_admin' ||
    (state.currentUser.role === 'manager' && state.currentUser.departmentId === emp.departmentId);

  openModal(`
    <button class="modal-close" data-testid="modal-close">×</button>
    <div class="modal-title">${emp.name}</div>
    <div class="detail-row"><div class="detail-label">部署</div><div class="detail-value">${deptName}</div></div>
    <div class="detail-row"><div class="detail-label">役職</div><div class="detail-value">${emp.position}</div></div>
    <div class="detail-row"><div class="detail-label">メール</div><div class="detail-value">${emp.email}</div></div>
    <div class="detail-row"><div class="detail-label">入社日</div><div class="detail-value">${emp.hireDate}</div></div>
    <div class="detail-row"><div class="detail-label">ロール</div><div class="detail-value">${emp.role}</div></div>
    <div class="detail-row"><div class="detail-label">スキル</div><div class="detail-value flex flex-wrap gap-1">${skillNames}</div></div>
    ${pendingHtml ? `<div class="detail-row"><div class="detail-label">承認待ち</div><div class="detail-value flex flex-wrap gap-1">${pendingHtml}</div></div>` : ''}
    <div class="detail-row"><div class="detail-label">自己紹介</div><div class="detail-value">${emp.bio || '—'}</div></div>
    ${canEdit ? `<div class="text-right mt-4"><button class="btn btn-primary" onclick="showEmployeeEdit('${emp.id}')" data-testid="employee-edit-button">編集</button></div>` : ''}
  `);
}

async function showEmployeeEdit(id) {
  const emp = await api('GET', `/api/employees/${id}`);
  const deptOptions = state.departments.map(d =>
    `<option value="${d.id}" ${emp.departmentId === d.id ? 'selected' : ''}>${d.name}</option>`
  ).join('');

  openModal(`
    <button class="modal-close">×</button>
    <div class="modal-title">社員情報を編集</div>
    <form id="edit-employee-form" data-testid="edit-employee-form">
      <div class="form-group"><label>氏名</label><input class="form-control" name="name" value="${emp.name}" data-testid="edit-name-input" /></div>
      <div class="form-group"><label>部署</label><select class="form-control" name="departmentId" data-testid="edit-dept-select"><option value="">—</option>${deptOptions}</select></div>
      <div class="form-group"><label>役職</label><input class="form-control" name="position" value="${emp.position}" data-testid="edit-position-input" /></div>
      <div class="form-group"><label>入社日</label><input class="form-control" type="date" name="hireDate" value="${emp.hireDate}" data-testid="edit-hiredate-input" /></div>
      <div class="form-group"><label>自己紹介</label><textarea class="form-control" name="bio" rows="3" data-testid="edit-bio-input">${emp.bio || ''}</textarea></div>
      <div class="form-group"><label>スキル追加（カンマ区切り）</label><input class="form-control" name="newSkillNames" placeholder="TypeScript, React" data-testid="edit-skills-input" /></div>
      <div id="edit-error" class="form-error hidden"></div>
      <div class="text-right mt-4">
        <button type="submit" class="btn btn-primary" data-testid="edit-submit-button">保存</button>
      </div>
    </form>
  `);

  document.getElementById('edit-employee-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const skillsRaw = fd.get('newSkillNames');
    const newSkillNames = skillsRaw ? skillsRaw.split(',').map(s => s.trim()).filter(Boolean) : undefined;
    const payload = {
      name: fd.get('name'),
      departmentId: fd.get('departmentId') || undefined,
      position: fd.get('position'),
      hireDate: fd.get('hireDate'),
      bio: fd.get('bio'),
      newSkillNames: newSkillNames && newSkillNames.length > 0 ? newSkillNames : undefined,
    };
    try {
      await api('PUT', `/api/employees/${id}`, payload);
      showToast('更新しました');
      closeModal();
      renderEmployeeList();
    } catch (err) {
      document.getElementById('edit-error').textContent = err.message;
      document.getElementById('edit-error').classList.remove('hidden');
    }
  });
}

// ── Admin Page ──
async function renderAdmin() {
  const isHrAdmin = state.currentUser.role === 'hr_admin';
  document.getElementById('app').innerHTML = `
    <div class="page">
      <div class="page-title">管理画面</div>
      <div class="tab-bar">
        <button class="tab-btn active" data-tab="skills" data-testid="tab-skills">スキル承認</button>
        ${isHrAdmin ? `<button class="tab-btn" data-tab="employees" data-testid="tab-employees">社員管理</button>` : ''}
        ${isHrAdmin ? `<button class="tab-btn" data-tab="departments" data-testid="tab-departments">部署管理</button>` : ''}
      </div>
      <div id="tab-panel-skills" class="tab-panel active"></div>
      ${isHrAdmin ? `<div id="tab-panel-employees" class="tab-panel"></div>` : ''}
      ${isHrAdmin ? `<div id="tab-panel-departments" class="tab-panel"></div>` : ''}
    </div>`;

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      const panel = document.getElementById(`tab-panel-${btn.dataset.tab}`);
      panel.classList.add('active');
      renderTabContent(btn.dataset.tab);
    });
  });

  renderTabContent('skills');
}

async function renderTabContent(tab) {
  if (tab === 'skills') await renderSkillsTab();
  if (tab === 'employees') await renderEmployeesTab();
  if (tab === 'departments') await renderDepartmentsTab();
}

async function renderSkillsTab() {
  const [claims, approved, agg] = await Promise.all([
    api('GET', '/api/skills/pending'),
    api('GET', '/api/skills'),
    api('GET', '/api/skills/aggregations'),
  ]);
  const aggMap = Object.fromEntries(agg.map(a => [a.skillId, a.count]));

  const claimRows = claims.length === 0
    ? '<p class="text-muted mt-2">承認待ちのスキル申請はありません</p>'
    : claims.map(c => `
      <div class="skill-row" data-testid="pending-skill-${c.employeeId}-${c.skillId}">
        <div class="skill-row-name">${c.employeeName}</div>
        <div class="skill-row-meta">スキル: ${c.skillName}</div>
        <div class="skill-row-actions">
          <button class="btn btn-success btn-sm" onclick="approveSkillClaim('${c.employeeId}', '${c.skillId}')">&#10003; 承認</button>
          <button class="btn btn-danger btn-sm" onclick="rejectSkillClaim('${c.employeeId}', '${c.skillId}')">&#10005; 却下</button>
        </div>
      </div>`).join('');

  const approvedRows = approved.map(s => `
    <div class="skill-row" data-testid="approved-skill-${s.id}">
      <div class="skill-row-name">${s.name}</div>
      <div class="skill-row-meta">社員数: ${aggMap[s.id] || 0}</div>
      <div class="skill-row-actions">
        <button class="btn btn-secondary btn-sm" onclick="showMergeDialog('${s.id}')" data-testid="merge-skill-${s.id}">統合</button>
        <button class="btn btn-danger btn-sm" onclick="deleteSkill('${s.id}')" data-testid="delete-skill-${s.id}">削除</button>
      </div>
    </div>`).join('');

  document.getElementById('tab-panel-skills').innerHTML = `
    <h3 class="mt-2">スキル申請（承認待ち）</h3>
    <div class="skill-list mt-2" data-testid="pending-skills-list">${claimRows}</div>
    <h3 class="mt-4">承認済みスキル</h3>
    <div class="skill-list mt-2" data-testid="approved-skills-list">${approvedRows}</div>`;
}

async function approveSkillClaim(employeeId, skillId) {
  await api('PUT', `/api/skill-claims/${employeeId}/${skillId}/approve`);
  showToast('スキル申請を承認しました');
  renderSkillsTab();
}

async function rejectSkillClaim(employeeId, skillId) {
  await api('PUT', `/api/skill-claims/${employeeId}/${skillId}/reject`);
  showToast('スキル申請を却下しました');
  renderSkillsTab();
}

function showMergeDialog(sourceId) {
  const options = state.approvedSkills.filter(s => s.id !== sourceId)
    .map(s => `<option value="${s.id}">${s.name}</option>`).join('');
  openModal(`
    <button class="modal-close">×</button>
    <div class="modal-title">スキルを統合</div>
    <p class="text-muted">統合先スキルを選択してください（統合元は削除されます）</p>
    <div class="form-group mt-2">
      <label>統合先</label>
      <select id="merge-target" class="form-control" data-testid="merge-target-select"><option value="">選択してください</option>${options}</select>
    </div>
    <div class="text-right mt-4">
      <button class="btn btn-warning" onclick="executeSkillMerge('${sourceId}')" data-testid="merge-confirm-button">統合する</button>
    </div>`);
}

async function executeSkillMerge(sourceId) {
  const targetId = document.getElementById('merge-target').value;
  if (!targetId) { showToast('統合先を選択してください', 'error'); return; }
  await api('POST', `/api/skills/${sourceId}/merge`, { targetId });
  showToast('スキルを統合しました');
  closeModal();
  await loadReferenceData();
  renderSkillsTab();
}

async function deleteSkill(id) {
  if (!confirm('このスキルを削除しますか？')) return;
  await api('DELETE', `/api/skills/${id}`);
  showToast('スキルを削除しました');
  await loadReferenceData();
  renderSkillsTab();
}

// ── Employee Management Tab (hr_admin) ──
async function renderEmployeesTab() {
  const result = await api('GET', '/api/employees?pageSize=100');
  const deptOptions = state.departments.map(d => `<option value="${d.id}">${d.name}</option>`).join('');
  const rows = result.data.map(emp => {
    const deptName = state.departments.find(d => d.id === emp.departmentId)?.name || emp.department;
    return `<tr data-testid="employee-row-${emp.id}">
      <td>${emp.name}</td><td>${emp.email}</td><td>${deptName}</td><td>${emp.position}</td>
      <td><span class="role-badge ${emp.role}">${emp.role}</span></td>
      <td><button class="btn btn-danger btn-sm" onclick="deleteEmployee('${emp.id}')" data-testid="delete-employee-${emp.id}">削除</button></td>
    </tr>`;
  }).join('');

  document.getElementById('tab-panel-employees').innerHTML = `
    <h3>社員新規登録</h3>
    <form id="create-employee-form" class="mt-2" data-testid="create-employee-form">
      <div class="flex gap-2" style="flex-wrap:wrap">
        <div class="form-group"><label>氏名</label><input class="form-control" name="name" required data-testid="create-name-input" /></div>
        <div class="form-group"><label>メール</label><input class="form-control" type="email" name="email" required data-testid="create-email-input" /></div>
        <div class="form-group"><label>部署</label><select class="form-control" name="departmentId" required data-testid="create-dept-select"><option value="">選択</option>${deptOptions}</select></div>
        <div class="form-group"><label>役職</label><input class="form-control" name="position" required data-testid="create-position-input" /></div>
        <div class="form-group"><label>ロール</label><select class="form-control" name="role" data-testid="create-role-select"><option value="employee">employee</option><option value="manager">manager</option><option value="hr_admin">hr_admin</option></select></div>
        <div class="form-group"><label>入社日</label><input class="form-control" type="date" name="hireDate" required data-testid="create-hiredate-input" /></div>
        <div class="form-group"><label>パスワード</label><input class="form-control" type="password" name="password" required data-testid="create-password-input" /></div>
      </div>
      <div id="create-emp-error" class="form-error hidden"></div>
      <button type="submit" class="btn btn-primary" data-testid="create-employee-submit">登録</button>
    </form>
    <h3 class="mt-4">社員一覧</h3>
    <table class="data-table mt-2"><thead><tr><th>氏名</th><th>メール</th><th>部署</th><th>役職</th><th>ロール</th><th></th></tr></thead>
    <tbody data-testid="employees-table-body">${rows}</tbody></table>`;

  document.getElementById('create-employee-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = Object.fromEntries(fd.entries());
    try {
      await api('POST', '/api/employees', payload);
      showToast('社員を登録しました');
      e.target.reset();
      renderEmployeesTab();
    } catch (err) {
      document.getElementById('create-emp-error').textContent = err.message;
      document.getElementById('create-emp-error').classList.remove('hidden');
    }
  });
}

async function deleteEmployee(id) {
  if (!confirm('この社員を削除しますか？')) return;
  await api('DELETE', `/api/employees/${id}`);
  showToast('社員を削除しました');
  renderEmployeesTab();
}

// ── Department Management Tab (hr_admin) ──
async function renderDepartmentsTab() {
  const depts = await api('GET', '/api/departments');
  const rows = depts.map(d => `
    <tr data-testid="dept-row-${d.id}">
      <td>${d.name}</td>
      <td>${d.createdAt.slice(0,10)}</td>
      <td><button class="btn btn-danger btn-sm" onclick="deleteDept('${d.id}')" data-testid="delete-dept-${d.id}">削除</button></td>
    </tr>`).join('');

  document.getElementById('tab-panel-departments').innerHTML = `
    <h3>部署新規作成</h3>
    <form id="create-dept-form" class="flex gap-2 mt-2" data-testid="create-dept-form">
      <input class="form-control" name="name" placeholder="部署名" required data-testid="create-dept-name-input" />
      <button type="submit" class="btn btn-primary" data-testid="create-dept-submit">作成</button>
    </form>
    <div id="create-dept-error" class="form-error hidden"></div>
    <table class="data-table mt-4"><thead><tr><th>部署名</th><th>作成日</th><th></th></tr></thead>
    <tbody data-testid="departments-table-body">${rows}</tbody></table>`;

  document.getElementById('create-dept-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api('POST', '/api/departments', { name: fd.get('name') });
      showToast('部署を作成しました');
      e.target.reset();
      await loadReferenceData();
      renderDepartmentsTab();
    } catch (err) {
      document.getElementById('create-dept-error').textContent = err.message;
      document.getElementById('create-dept-error').classList.remove('hidden');
    }
  });
}

async function deleteDept(id) {
  if (!confirm('この部署を削除しますか？')) return;
  try {
    await api('DELETE', `/api/departments/${id}`);
    showToast('部署を削除しました');
    await loadReferenceData();
    renderDepartmentsTab();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// ── Bootstrap ──
(async function init() {
  await loadCurrentUser();
  handleRoute();
})();
