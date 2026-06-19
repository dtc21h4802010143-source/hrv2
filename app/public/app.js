const state = { token: localStorage.getItem('hrms_token'), user: null, users: [], projects: [], tasks: [], notifications: [], dashboard: null, kpis: [] };
const views = ['dashboard', 'employees', 'tasks', 'kpis', 'chatbot'];
const $ = (id) => document.getElementById(id);
const labels = {
  roles: { Admin: 'Quản trị viên', Manager: 'Quản lý', Employee: 'Nhân viên' },
  statuses: { Todo: 'Cần làm', 'In Progress': 'Đang thực hiện', Completed: 'Hoàn thành', Open: 'Chưa hoàn thành' },
  priorities: { Low: 'Thấp', Medium: 'Trung bình', High: 'Cao', Critical: 'Khẩn cấp' },
  difficulties: { Easy: 'Dễ', Medium: 'Trung bình', Hard: 'Khó' },
  ranks: { Excellent: 'Xuất sắc', Good: 'Tốt', Average: 'Trung bình', 'Needs Improvement': 'Cần cải thiện' },
  trends: { Up: 'Tăng', Down: 'Giảm', Stable: 'Ổn định' },
  notifications: { Task: 'Công việc', Completed: 'Hoàn thành', Overdue: 'Quá hạn', KPI: 'KPI', System: 'Hệ thống' }
};

function escapeHtml(value) {
  return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
}

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const response = await fetch(path, { ...options, headers });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || 'Yêu cầu không thành công');
  return payload;
}

async function safeRun(action) {
  try { await action(); } catch (error) { alert(error.message || 'Đã xảy ra lỗi. Vui lòng thử lại.'); }
}

function isAdminLike() {
  return ['Admin', 'Manager'].includes(state.user?.role);
}

function isAdmin() {
  return state.user?.role === 'Admin';
}

function showView(name) {
  views.forEach((view) => $(view).classList.toggle('hidden', view !== name));
  document.querySelectorAll('.nav-button').forEach((button) => button.classList.toggle('active', button.dataset.view === name));
  refresh();
}

function showApp() {
  $('login-view').classList.add('hidden');
  $('app-view').classList.remove('hidden');
  $('current-user').textContent = state.user.name;
  $('current-role').textContent = labels.roles[state.user.role] || state.user.role;
  document.querySelectorAll('.admin-only').forEach((item) => item.classList.toggle('hidden', !isAdmin()));
  document.querySelectorAll('.manager-only').forEach((item) => item.classList.toggle('hidden', !isAdminLike()));
  document.querySelector('[data-view="employees"]').classList.toggle('hidden', state.user.role === 'Employee');
}

function showLogin() {
  localStorage.removeItem('hrms_token');
  state.token = null;
  state.user = null;
  $('app-view').classList.add('hidden');
  $('login-view').classList.remove('hidden');
}

async function loadMe() {
  if (!state.token) return showLogin();
  try {
    const data = await api('/api/me');
    state.user = data.user;
    showApp();
    await refresh();
  } catch {
    showLogin();
  }
}

async function refresh() {
  if (!state.user) return;
  const activeView = views.find((view) => !$(view).classList.contains('hidden')) || 'dashboard';
  if (activeView === 'dashboard') await loadDashboard();
  if (activeView === 'employees') await loadEmployees();
  if (activeView === 'tasks') await loadTasks();
  if (activeView === 'kpis') await loadKpis();
  if (activeView === 'chatbot') await loadNotifications();
}

function renderBars(id, rows, labelKey, valueKey, limit = 10) {
  const selected = rows.slice(0, limit);
  const max = Math.max(1, ...selected.map((row) => Number(row[valueKey]) || 0));
  $(id).innerHTML = selected.map((row) => {
    const value = Number(row[valueKey]) || 0;
    return `<div class="bar-row"><strong>${escapeHtml(row[labelKey])}</strong><div class="bar"><span style="width:${(value / max) * 100}%"></span></div><span>${escapeHtml(value)}</span></div>`;
  }).join('');
}

function renderProgressList(id, rows, labelKey, valueKey, limit = 10) {
  $(id).innerHTML = rows.slice(0, limit).map((row) => {
    const value = Number(row[valueKey]) || 0;
    return `<div class="progress-row"><div><strong>${escapeHtml(row[labelKey])}</strong><span>${value}% • ${row.completed_tasks || 0}/${row.total_tasks || 0} công việc</span></div><div class="progress"><span style="width:${Math.min(value, 100)}%"></span></div></div>`;
  }).join('');
}

function renderLineChart(id, rows) {
  if (!rows.length) { $(id).innerHTML = '<p>Chua co du lieu.</p>'; return; }
  const values = rows.map((row) => Number(row.average_kpi) || 0);
  const max = Math.max(100, ...values);
  const points = values.map((value, index) => `${40 + index * (420 / Math.max(1, values.length - 1))},${180 - (value / max) * 140}`).join(' ');
  $(id).innerHTML = `<svg viewBox="0 0 500 220" class="svg-chart"><polyline points="${points}" fill="none" stroke="currentColor" stroke-width="4"/><g>${rows.map((row, index) => `<text x="${30 + index * (420 / Math.max(1, rows.length - 1))}" y="210">${escapeHtml(row.month.slice(5))}</text>`).join('')}</g></svg>`;
}

function renderPie(id, rows) {
  const total = rows.reduce((sum, row) => sum + Number(row.value || 0), 0) || 1;
  let offset = 0;
  const colors = ['#2563eb', '#f59e0b', '#16a34a', '#ef4444'];
  const circles = rows.map((row, index) => {
    const percent = Number(row.value || 0) / total;
    const dash = `${percent * 100} ${100 - percent * 100}`;
    const circle = `<circle r="32" cx="42" cy="42" fill="transparent" stroke="${colors[index % colors.length]}" stroke-width="18" stroke-dasharray="${dash}" stroke-dashoffset="${-offset}"></circle>`;
    offset += percent * 100;
    return circle;
  }).join('');
  $(id).innerHTML = `<div class="pie-wrap"><svg viewBox="0 0 84 84" class="pie-chart">${circles}</svg><div>${rows.map((row, index) => `<span><i style="background:${colors[index % colors.length]}"></i>${escapeHtml(labels.statuses[row.label] || row.label)}: ${row.value}</span>`).join('')}</div></div>`;
}

async function loadDashboard() {
  const data = await api('/api/dashboard');
  state.dashboard = data;
  $('stat-employees').textContent = data.total_employees;
  $('stat-projects').textContent = data.total_projects;
  $('stat-tasks').textContent = data.total_tasks;
  $('stat-completed').textContent = data.completed_tasks;
  $('stat-overdue').textContent = data.overdue_tasks;
  $('stat-kpi').textContent = data.average_kpi;
  $('stat-kpi-highest').textContent = data.highest_kpi;
  $('stat-kpi-lowest').textContent = data.lowest_kpi;
  $('stat-completion-rate').textContent = `${data.task_completion_rate}%`;
  renderLineChart('monthly-kpi-chart', data.charts.monthly_kpi);
  renderPie('status-pie-chart', data.charts.task_status);
  renderBars('ranking-chart', data.charts.performance_ranking, 'name', 'value', 10);
  renderBars('department-kpi-chart', data.charts.department_kpi, 'label', 'value', 10);
  renderBars('employee-performance-chart', data.charts.employee_kpi, 'name', 'value', 10);
  renderProgressList('project-progress-chart', data.charts.project_progress, 'label', 'value', 10);
  renderImprovementList('improvement-list', data.improvement_employees || []);
  renderUpcomingTasks('upcoming-task-list', data.upcoming_tasks || []);
  renderBars('department-chart', data.charts.task_department, 'label', 'value', 10);
  renderActivities('recent-activities', data.recent_activities || []);
}

function renderImprovementList(id, rows) {
  $(id).innerHTML = rows.map((row) => `<article class="activity compact"><span>${escapeHtml(labels.ranks[row.kpi_rank] || row.kpi_rank)}</span><strong>${escapeHtml(row.employee_name)}</strong><p>KPI hiện tại: ${row.kpi_score}</p></article>`).join('');
}

function renderUpcomingTasks(id, rows) {
  $(id).innerHTML = rows.map((task) => `<article class="activity compact"><span>${escapeHtml(labels.statuses[task.status] || task.status)}</span><strong>${escapeHtml(task.title)}</strong><p>${escapeHtml(task.assignee_name)} • Hạn: ${escapeHtml(task.due_date)}</p></article>`).join('');
}

function renderActivities(id, rows) {
  $(id).innerHTML = rows.map((item) => `<article class="activity"><span>${escapeHtml(labels.notifications[item.type] || item.type)}</span><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.message)}</p></article>`).join('');
}

async function loadNotifications() {
  state.notifications = await api('/api/notifications');
  if ($('notification-list')) renderActivities('notification-list', state.notifications);
}

async function loadEmployees() {
  state.users = await api('/api/users');
  $('employee-table').innerHTML = state.users.map((user) => `<tr><td>${escapeHtml(user.name)}</td><td>${escapeHtml(user.email)}</td><td>${escapeHtml(labels.roles[user.role] || user.role)}</td><td>${escapeHtml(user.department)}</td><td>${escapeHtml(user.manager_rating)}</td><td><div class="row-actions">${isAdmin() ? `<button class="secondary" onclick="editEmployee(${user.id})">Sửa</button>` : ''}${isAdmin() && user.id !== 1 ? `<button class="danger" onclick="deleteEmployee(${user.id})">Xóa</button>` : ''}</div></td></tr>`).join('');
  fillAssignees();
}

async function loadProjects() {
  state.projects = await api('/api/projects');
  $('task-project').innerHTML = state.projects.map((project) => `<option value="${project.id}">${escapeHtml(project.name)}</option>`).join('');
}

function resetEmployeeForm() {
  $('employee-id').value = ''; $('employee-name').value = ''; $('employee-email').value = ''; $('employee-department').value = ''; $('employee-position').value = ''; $('employee-rating').value = '80'; $('employee-role').value = 'Employee';
}

function editEmployee(id) {
  const user = state.users.find((item) => item.id === id);
  if (!user) return;
  $('employee-id').value = user.id; $('employee-name').value = user.name; $('employee-email').value = user.email; $('employee-department').value = user.department || ''; $('employee-position').value = user.position || ''; $('employee-rating').value = user.manager_rating ?? 80; $('employee-role').value = user.role;
}

async function deleteEmployee(id) {
  if (!confirm('Bạn có chắc muốn xóa nhân viên này?')) return;
  await safeRun(async () => { await api(`/api/users/${id}`, { method: 'DELETE' }); await loadEmployees(); });
}

async function loadTasks() {
  if (!state.users.length) state.users = await api('/api/users');
  if (!state.projects.length) await loadProjects();
  fillAssignees();
  state.tasks = await api('/api/tasks');
  $('task-table').innerHTML = state.tasks.slice(0, 80).map((task) => `<tr><td><strong>${escapeHtml(task.title)}</strong><div>${escapeHtml(task.description)}</div></td><td>${escapeHtml(task.project_name)}</td><td>${escapeHtml(task.assignee_name)}</td><td><span class="status ${escapeHtml(task.status.replace(' ', ''))}">${escapeHtml(labels.statuses[task.status] || task.status)}</span></td><td>${escapeHtml(labels.priorities[task.priority] || task.priority)}</td><td>${escapeHtml(labels.difficulties[task.difficulty] || task.difficulty)}</td><td>${escapeHtml(task.due_date)}</td><td><div class="row-actions">${statusButtons(task)}${isAdminLike() ? `<button class="secondary" onclick="editTask(${task.id})">Sửa</button><button class="danger" onclick="deleteTask(${task.id})">Xóa</button>` : ''}</div></td></tr>`).join('');
}

function statusButtons(task) {
  return ['Todo', 'In Progress', 'Completed'].filter((status) => status !== task.status).map((status) => `<button class="secondary" onclick="updateTaskStatus(${task.id}, '${status}')">${labels.statuses[status]}</button>`).join('');
}

function fillAssignees() {
  const employees = state.users.filter((user) => user.role === 'Employee');
  $('task-assignee').innerHTML = employees.map((user) => `<option value="${user.id}">${escapeHtml(user.name)}</option>`).join('');
}

function resetTaskForm() {
  $('task-id').value = ''; $('task-title').value = ''; $('task-description').value = ''; $('task-status').value = 'Todo'; $('task-priority').value = 'Medium'; $('task-difficulty').value = 'Medium'; $('task-due').value = new Date().toISOString().slice(0, 10);
}

function editTask(id) {
  const task = state.tasks.find((item) => item.id === id);
  if (!task) return;
  $('task-id').value = task.id; $('task-title').value = task.title; $('task-description').value = task.description || ''; $('task-project').value = task.project_id; $('task-assignee').value = task.assignee_id; $('task-status').value = task.status; $('task-priority').value = task.priority; $('task-difficulty').value = task.difficulty; $('task-due').value = task.due_date;
}

async function updateTaskStatus(id, status) {
  await safeRun(async () => { await api(`/api/tasks/${id}`, { method: 'PUT', body: JSON.stringify({ status }) }); await loadTasks(); });
}

async function deleteTask(id) {
  if (!confirm('Bạn có chắc muốn xóa công việc này?')) return;
  await safeRun(async () => { await api(`/api/tasks/${id}`, { method: 'DELETE' }); await loadTasks(); });
}

async function loadKpis() {
  const rows = await api('/api/kpis');
  state.kpis = rows;
  $('kpi-table').innerHTML = rows.map((row) => `<tr><td>${escapeHtml(row.employee_name)}<div class="progress"><span style="width:${row.kpi_score}%"></span></div></td><td>${row.assigned_tasks}</td><td>${row.completed_tasks}</td><td>${row.on_time_tasks}</td><td>${row.productivity}</td><td>${row.timeliness}</td><td>${row.quality}</td><td><strong>${row.kpi_score}</strong></td><td>${escapeHtml(labels.ranks[row.kpi_rank] || row.kpi_rank)}</td><td>${escapeHtml(labels.trends[row.kpi_trend] || row.kpi_trend)}</td></tr>`).join('');
}

function downloadFile(filename, content, type = 'text/csv;charset=utf-8') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function toCsv(rows, columns) {
  const escapeCell = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  return [columns.map((column) => escapeCell(column.label)).join(',')]
    .concat(rows.map((row) => columns.map((column) => escapeCell(typeof column.value === 'function' ? column.value(row) : row[column.value])).join(',')))
    .join('\n');
}

async function ensureExportData() {
  if (!state.users.length) state.users = await api('/api/users');
  if (!state.tasks.length) state.tasks = await api('/api/tasks');
  if (!state.kpis.length) state.kpis = await api('/api/kpis');
  if (!state.dashboard) state.dashboard = await api('/api/dashboard');
}

async function exportReport(type) {
  if (!isAdmin()) return alert('Chỉ Quản trị viên được xuất báo cáo.');
  await safeRun(async () => {
    await ensureExportData();
    if (type === 'employees') {
      downloadFile('danh-sach-nhan-vien.csv', toCsv(state.users, [
        { label: 'Tên', value: 'name' }, { label: 'Email', value: 'email' }, { label: 'Vai trò', value: (row) => labels.roles[row.role] || row.role }, { label: 'Phòng ban', value: 'department' }, { label: 'Đánh giá', value: 'manager_rating' }
      ]));
    }
    if (type === 'tasks') {
      downloadFile('danh-sach-cong-viec.csv', toCsv(state.tasks, [
        { label: 'Công việc', value: 'title' }, { label: 'Dự án', value: 'project_name' }, { label: 'Nhân viên', value: 'assignee_name' }, { label: 'Trạng thái', value: (row) => labels.statuses[row.status] || row.status }, { label: 'Hạn', value: 'due_date' }
      ]));
    }
    if (type === 'kpis') {
      downloadFile('bao-cao-kpi-nhan-vien.csv', toCsv(state.kpis, [
        { label: 'Nhân viên', value: 'employee_name' }, { label: 'KPI', value: 'kpi_score' }, { label: 'Xếp hạng', value: (row) => labels.ranks[row.kpi_rank] || row.kpi_rank }, { label: 'Năng suất', value: 'productivity' }, { label: 'Tiến độ', value: 'timeliness' }
      ]));
    }
    if (type === 'dashboard-csv') {
      const rows = [
        { metric: 'Tổng nhân viên', value: state.dashboard.total_employees },
        { metric: 'Tổng dự án', value: state.dashboard.total_projects },
        { metric: 'Tổng công việc', value: state.dashboard.total_tasks },
        { metric: 'Công việc hoàn thành', value: state.dashboard.completed_tasks },
        { metric: 'Công việc quá hạn', value: state.dashboard.overdue_tasks },
        { metric: 'KPI trung bình', value: state.dashboard.average_kpi },
        { metric: 'KPI cao nhất', value: state.dashboard.highest_kpi },
        { metric: 'KPI thấp nhất', value: state.dashboard.lowest_kpi }
      ];
      downloadFile('bao-cao-dashboard.csv', toCsv(rows, [{ label: 'Chỉ số', value: 'metric' }, { label: 'Giá trị', value: 'value' }]));
    }
    if (type === 'dashboard-pdf') {
      window.print();
    }
  });
}

function addChatMessage(text, type) {
  const item = document.createElement('div');
  item.className = `chat-message ${type || ''}`;
  item.textContent = text;
  $('chat-log').appendChild(item);
}

$('login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  $('login-error').textContent = '';
  try {
    const data = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: $('login-email').value, password: $('login-password').value }) });
    state.token = data.token; state.user = data.user; localStorage.setItem('hrms_token', state.token); showApp(); showView('dashboard');
  } catch (error) { $('login-error').textContent = error.message; }
});

$('logout-button').addEventListener('click', async () => { try { await api('/api/auth/logout', { method: 'POST' }); } finally { showLogin(); } });
$('theme-button').addEventListener('click', () => document.body.classList.toggle('dark'));
document.querySelectorAll('.nav-button').forEach((button) => button.addEventListener('click', () => showView(button.dataset.view)));
document.querySelectorAll('[data-export]').forEach((button) => button.addEventListener('click', () => exportReport(button.dataset.export)));

$('employee-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  await safeRun(async () => {
    const id = $('employee-id').value;
    const payload = { name: $('employee-name').value, email: $('employee-email').value, department: $('employee-department').value, position: $('employee-position').value, manager_rating: Number($('employee-rating').value || 80), role: $('employee-role').value };
    await api(id ? `/api/users/${id}` : '/api/users', { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) });
    resetEmployeeForm(); await loadEmployees();
  });
});
$('employee-reset').addEventListener('click', resetEmployeeForm);

$('task-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  await safeRun(async () => {
    const id = $('task-id').value;
    const payload = { title: $('task-title').value, description: $('task-description').value, project_id: Number($('task-project').value), assignee_id: Number($('task-assignee').value), status: $('task-status').value, priority: $('task-priority').value, difficulty: $('task-difficulty').value, due_date: $('task-due').value };
    await api(id ? `/api/tasks/${id}` : '/api/tasks', { method: id ? 'PUT' : 'POST', body: JSON.stringify(payload) });
    resetTaskForm(); await loadTasks();
  });
});
$('task-reset').addEventListener('click', resetTaskForm);

$('chat-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  await safeRun(async () => {
    const question = $('chat-question').value;
    addChatMessage(question, 'user'); $('chat-question').value = '';
    const data = await api('/api/chatbot', { method: 'POST', body: JSON.stringify({ question }) });
    addChatMessage(data.answer, 'bot');
  });
});

resetEmployeeForm();
resetTaskForm();
loadMe();
