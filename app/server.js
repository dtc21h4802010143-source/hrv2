const http = require('http');
const fs = require('fs');
const path = require('path');
const {
  dbFile,
  hashPassword,
  readDatabase,
  writeDatabase,
  resetDatabase,
  nextId,
  publicUser
} = require('./db');
const { createToken, verifyToken, getBearerToken } = require('./services/authService');
const { upsertCurrentKpis, monthlyKpiSeries } = require('./services/kpiEngine');
const { answerQuestion, overdueTasks, completionRate } = require('./services/aiService');
const {
  notifyTaskCreated,
  notifyTaskStatusChanged,
  notifyOverdueTasks,
  notifyKpiChanges
} = require('./services/notificationService');

loadEnv();

const port = Number(process.env.PORT || 3000);
const publicDir = path.join(__dirname, 'public');
const statuses = ['Todo', 'In Progress', 'Completed'];
const roles = ['Admin', 'Manager', 'Employee'];
const priorities = ['Low', 'Medium', 'High', 'Critical'];
const difficulties = ['Easy', 'Medium', 'Hard'];

if (process.argv.includes('--seed-only')) {
  resetDatabase();
  console.log(`Seeded database at ${dbFile}`);
  process.exit(0);
}

function loadEnv() {
  const envFile = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envFile)) return;

  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const index = trimmed.indexOf('=');
    if (index === -1) continue;
    const key = trimmed.slice(0, index).trim();
    const value = trimmed.slice(index + 1).trim();
    if (key && process.env[key] === undefined) process.env[key] = value;
  }
}

function log(req, statusCode, message = '') {
  const now = new Date().toISOString();
  console.log(`[${now}] ${req.method} ${req.url} ${statusCode}${message ? ` - ${message}` : ''}`);
}

function sendJson(req, res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
  log(req, statusCode);
}

function sendError(req, res, statusCode, message) {
  sendJson(req, res, statusCode, { error: message });
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error('Dữ liệu gửi lên quá lớn.'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (error) {
        reject(new Error('Dữ liệu JSON không hợp lệ.'));
      }
    });
  });
}

function cleanString(value, maxLength = 255) {
  return String(value || '').trim().slice(0, maxLength);
}

function cleanEmail(value) {
  return cleanString(value, 120).toLowerCase();
}

function clamp(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, number));
}

function isDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''));
}

function validateUserPayload(body, isCreate) {
  const user = {
    name: cleanString(body.name, 120),
    email: cleanEmail(body.email),
    role: roles.includes(body.role) ? body.role : 'Employee',
    department: cleanString(body.department, 80),
    position: cleanString(body.position, 80),
    manager_rating: clamp(body.manager_rating ?? body.quality_score, 0, 100, 80),
    active: body.active === undefined ? true : Boolean(body.active)
  };

  if (!user.name) return { error: 'Ten nhan vien la bat buoc.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user.email)) return { error: 'Email khong hop le.' };
  if (isCreate) user.password = cleanString(body.password || '123456', 100);
  return { value: user };
}

function validateTaskPayload(db, body, isCreate) {
  const task = {
    project_id: Number(body.project_id),
    title: cleanString(body.title, 160),
    description: cleanString(body.description, 500),
    assignee_id: Number(body.assignee_id),
    status: statuses.includes(body.status) ? body.status : 'Todo',
    priority: priorities.includes(body.priority) ? body.priority : 'Medium',
    difficulty: difficulties.includes(body.difficulty) ? body.difficulty : 'Medium',
    due_date: cleanString(body.due_date, 10)
  };

  if (!task.title && isCreate) return { error: 'Tieu de cong viec la bat buoc.' };
  if (!db.projects.some((project) => project.id === task.project_id)) return { error: 'Dự án không hợp lệ.' };
  if (!db.users.some((user) => user.id === task.assignee_id && user.role === 'Employee' && user.active)) {
    return { error: 'Nhan vien duoc giao khong hop le.' };
  }
  if (!isDate(task.due_date)) return { error: 'Han xu ly phai co dinh dang YYYY-MM-DD.' };
  return { value: task };
}

function getCurrentUser(req) {
  const payload = verifyToken(getBearerToken(req));
  if (!payload) return null;

  const db = readDatabase();
  const user = db.users.find((item) => item.id === Number(payload.sub));
  return user && user.active ? user : null;
}

function requireUser(req, res) {
  const user = getCurrentUser(req);
  if (!user) {
    sendError(req, res, 401, 'Vui long dang nhap.');
    return null;
  }
  return user;
}

function requireAdmin(req, res) {
  const user = requireUser(req, res);
  if (!user) return null;
  if (user.role !== 'Admin') {
    sendError(req, res, 403, 'Chỉ Quản trị viên được thực hiện thao tác này.');
    return null;
  }
  return user;
}

function requireManager(req, res) {
  const user = requireUser(req, res);
  if (!user) return null;
  if (!['Admin', 'Manager'].includes(user.role)) {
    sendError(req, res, 403, 'Bạn không có quyền thực hiện thao tác này.');
    return null;
  }
  return user;
}

function isAdmin(user) {
  return user.role === 'Admin';
}

function isManager(user) {
  return ['Admin', 'Manager'].includes(user.role);
}

function userInManagerScope(manager, targetUser) {
  return isAdmin(manager) || targetUser.id === manager.id || targetUser.department === manager.department;
}

function taskInManagerScope(db, manager, task) {
  if (isAdmin(manager)) return true;
  const assignee = db.users.find((user) => user.id === task.assignee_id);
  return assignee?.department === manager.department;
}

function enrichTask(db, task) {
  const assignee = db.users.find((user) => user.id === task.assignee_id);
  const project = db.projects.find((item) => item.id === task.project_id);
  return {
    ...task,
    assignee_name: assignee ? assignee.name : 'Chua gan',
    project_name: project ? project.name : 'Chua co project'
  };
}

function dashboard(db, currentUser = { role: 'Admin' }) {
  notifyOverdueTasks(db);
  const previousMonthKpis = (db.kpi_records || []).filter((record) => (record.period || 'month') === 'month' && record.period_key === new Date().toISOString().slice(0, 7));
  upsertCurrentKpis(db);
  const kpis = db.kpi_records.filter((record) => (record.period || 'month') === 'month' && (record.period_key || record.month) === new Date().toISOString().slice(0, 7));
  notifyKpiChanges(db, previousMonthKpis, kpis);
  writeDatabase(db);

  const visibleTasks = isAdmin(currentUser)
    ? db.tasks
    : currentUser.role === 'Manager'
      ? db.tasks.filter((task) => taskInManagerScope(db, currentUser, task))
      : db.tasks.filter((task) => task.assignee_id === currentUser.id);
  const visibleUsers = isAdmin(currentUser)
    ? db.users
    : currentUser.role === 'Manager'
      ? db.users.filter((user) => userInManagerScope(currentUser, user))
      : db.users.filter((user) => user.id === currentUser.id);
  const visibleKpis = isAdmin(currentUser)
    ? kpis
    : currentUser.role === 'Manager'
      ? kpis.filter((row) => visibleUsers.some((user) => user.id === row.user_id))
      : kpis.filter((row) => row.user_id === currentUser.id);

  const completed = visibleTasks.filter((task) => task.status === 'Completed');
  const lateTasks = overdueTasks(db, currentUser);
  const totalKpi = visibleKpis.reduce((sum, row) => sum + row.kpi_score, 0);
  const employeeRanking = [...visibleKpis].sort((a, b) => b.kpi_score - a.kpi_score);
  const kpiValues = visibleKpis.map((row) => row.kpi_score);
  const departments = [...new Set(visibleUsers.map((user) => user.department).filter(Boolean))];
  const today = new Date().toISOString().slice(0, 10);
  const nextWeek = new Date();
  nextWeek.setDate(nextWeek.getDate() + 7);
  const nextWeekValue = nextWeek.toISOString().slice(0, 10);
  const upcomingTasks = visibleTasks
    .filter((task) => task.status !== 'Completed' && task.due_date >= today && task.due_date <= nextWeekValue)
    .sort((a, b) => a.due_date.localeCompare(b.due_date))
    .slice(0, 8)
    .map((task) => enrichTask(db, task));
  const departmentKpis = departments.map((department) => {
    const departmentUsers = visibleUsers.filter((user) => user.department === department);
    const rows = visibleKpis.filter((row) => departmentUsers.some((user) => user.id === row.user_id));
    const average = rows.length ? rows.reduce((sum, row) => sum + row.kpi_score, 0) / rows.length : 0;
    return { label: department, value: Number(average.toFixed(2)) };
  });
  const projectProgress = db.projects.map((project) => {
    const projectTasks = visibleTasks.filter((task) => task.project_id === project.id);
    const done = projectTasks.filter((task) => task.status === 'Completed').length;
    return {
      label: project.name,
      value: projectTasks.length ? Number(((done / projectTasks.length) * 100).toFixed(2)) : 0,
      total_tasks: projectTasks.length,
      completed_tasks: done
    };
  }).filter((project) => project.total_tasks > 0).slice(0, 10);

  return {
    total_employees: visibleUsers.filter((user) => user.role === 'Employee' && user.active).length,
    total_projects: db.projects.length,
    total_tasks: visibleTasks.length,
    completed_tasks: completed.length,
    overdue_tasks: lateTasks.length,
    average_kpi: visibleKpis.length ? Number((totalKpi / visibleKpis.length).toFixed(2)) : 0,
    highest_kpi: kpiValues.length ? Math.max(...kpiValues) : 0,
    lowest_kpi: kpiValues.length ? Math.min(...kpiValues) : 0,
    task_completion_rate: completionRate(visibleTasks),
    kpis: visibleKpis,
    top_employees: employeeRanking.slice(0, 10),
    improvement_employees: [...visibleKpis].sort((a, b) => a.kpi_score - b.kpi_score).slice(0, 5),
    upcoming_tasks: upcomingTasks,
    recent_activities: (db.notifications || []).slice(0, 10),
    charts: {
      monthly_kpi: monthlyKpiSeries(db),
      employee_kpi: visibleKpis.map((row) => ({ name: row.employee_name, value: row.kpi_score })),
      department_kpi: departmentKpis,
      project_progress: projectProgress,
      task_completion: [
        { label: 'Completed', value: completed.length },
        { label: 'Open', value: visibleTasks.length - completed.length }
      ],
      task_status: statuses.map((status) => ({
        label: status,
        value: visibleTasks.filter((task) => task.status === status).length
      })),
      task_department: [...new Set(visibleUsers.map((user) => user.department).filter(Boolean))].map((department) => ({
        label: department,
        value: visibleTasks.filter((task) => db.users.find((user) => user.id === task.assignee_id)?.department === department).length
      })),
      performance_ranking: employeeRanking.map((row, index) => ({
        rank: index + 1,
        name: row.employee_name,
        value: row.kpi_score,
        label: row.kpi_rank
      }))
    }
  };
}

async function handleApi(req, res, pathname) {
  try {
    if (req.method === 'POST' && pathname === '/api/auth/login') {
      const body = await parseBody(req);
      const email = cleanEmail(body.email);
      const db = readDatabase();
      const user = db.users.find((item) => item.email === email && item.password_hash === hashPassword(body.password || ''));
      if (!user || !user.active) return sendError(req, res, 401, 'Email hoac mat khau khong dung.');

      const token = createToken({ sub: user.id, role: user.role, email: user.email });
      return sendJson(req, res, 200, { token, user: publicUser(user) });
    }

    if (req.method === 'POST' && pathname === '/api/auth/logout') {
      return sendJson(req, res, 200, { ok: true });
    }

    if (req.method === 'GET' && pathname === '/api/me') {
      const user = requireUser(req, res);
      if (!user) return;
      return sendJson(req, res, 200, { user: publicUser(user) });
    }

    if (req.method === 'GET' && pathname === '/api/dashboard') {
      const user = requireUser(req, res);
      if (!user) return;
      return sendJson(req, res, 200, dashboard(readDatabase(), user));
    }

    if (req.method === 'GET' && pathname === '/api/projects') {
      const user = requireUser(req, res);
      if (!user) return;
      return sendJson(req, res, 200, readDatabase().projects);
    }

    if (req.method === 'GET' && pathname === '/api/users') {
      const user = requireUser(req, res);
      if (!user) return;
      const users = readDatabase().users.map(publicUser);
      if (isAdmin(user)) return sendJson(req, res, 200, users);
      if (user.role === 'Manager') return sendJson(req, res, 200, users.filter((item) => userInManagerScope(user, item)));
      return sendJson(req, res, 200, users.filter((item) => item.id === user.id));
    }

    if (req.method === 'GET' && pathname === '/api/notifications') {
      const user = requireUser(req, res);
      if (!user) return;
      const db = readDatabase();
      notifyOverdueTasks(db);
      writeDatabase(db);
      const notifications = ['Admin', 'Manager'].includes(user.role)
        ? db.notifications
        : db.notifications.filter((item) => !item.user_id || item.user_id === user.id);
      return sendJson(req, res, 200, notifications.slice(0, 80));
    }

    if (req.method === 'POST' && pathname === '/api/users') {
      if (!requireAdmin(req, res)) return;
      const body = await parseBody(req);
      const validation = validateUserPayload(body, true);
      if (validation.error) return sendError(req, res, 400, validation.error);

      const db = readDatabase();
      if (db.users.some((item) => item.email === validation.value.email)) return sendError(req, res, 400, 'Email da ton tai.');

      const user = {
        id: nextId(db.users),
        name: validation.value.name,
        email: validation.value.email,
        password_hash: hashPassword(validation.value.password),
        role: validation.value.role,
        department: validation.value.department,
        position: validation.value.position,
        manager_rating: validation.value.manager_rating,
        active: true,
        created_at: new Date().toISOString().slice(0, 10)
      };
      db.users.push(user);
      writeDatabase(db);
      return sendJson(req, res, 201, publicUser(user));
    }

    const userMatch = pathname.match(/^\/api\/users\/(\d+)$/);
    if (userMatch && req.method === 'PUT') {
      if (!requireAdmin(req, res)) return;
      const body = await parseBody(req);
      const validation = validateUserPayload(body, false);
      if (validation.error) return sendError(req, res, 400, validation.error);

      const id = Number(userMatch[1]);
      const db = readDatabase();
      const user = db.users.find((item) => item.id === id);
      if (!user) return sendError(req, res, 404, 'Khong tim thay nhan vien.');
      if (db.users.some((item) => item.email === validation.value.email && item.id !== id)) {
        return sendError(req, res, 400, 'Email da ton tai.');
      }

      Object.assign(user, validation.value);
      if (body.password) user.password_hash = hashPassword(cleanString(body.password, 100));
      writeDatabase(db);
      return sendJson(req, res, 200, publicUser(user));
    }

    if (userMatch && req.method === 'DELETE') {
      if (!requireAdmin(req, res)) return;
      const id = Number(userMatch[1]);
      const db = readDatabase();
      if (id === 1) return sendError(req, res, 400, 'Khong xoa tai khoan admin mac dinh.');
      db.tasks = db.tasks.filter((task) => task.assignee_id !== id);
      db.users = db.users.filter((item) => item.id !== id);
      writeDatabase(db);
      return sendJson(req, res, 200, { ok: true });
    }

    if (req.method === 'GET' && pathname === '/api/tasks') {
      const user = requireUser(req, res);
      if (!user) return;
      const db = readDatabase();
      const tasks = isAdmin(user)
        ? db.tasks
        : user.role === 'Manager'
          ? db.tasks.filter((task) => taskInManagerScope(db, user, task))
          : db.tasks.filter((task) => task.assignee_id === user.id);
      return sendJson(req, res, 200, tasks.map((task) => enrichTask(db, task)));
    }

    if (req.method === 'POST' && pathname === '/api/tasks') {
      const actor = requireManager(req, res);
      if (!actor) return;
      const body = await parseBody(req);
      const db = readDatabase();
      const validation = validateTaskPayload(db, body, true);
      if (validation.error) return sendError(req, res, 400, validation.error);
      const targetUser = db.users.find((user) => user.id === validation.value.assignee_id);
      if (!userInManagerScope(actor, targetUser)) return sendError(req, res, 403, 'Bạn chỉ được giao việc trong phạm vi phòng ban của mình.');

      const task = {
        id: nextId(db.tasks),
        ...validation.value,
        completed_at: validation.value.status === 'Completed' ? new Date().toISOString().slice(0, 10) : null,
        created_at: new Date().toISOString().slice(0, 10)
      };
      db.tasks.push(task);
      notifyTaskCreated(db, actor, task);
      upsertCurrentKpis(db);
      writeDatabase(db);
      return sendJson(req, res, 201, enrichTask(db, task));
    }

    const taskMatch = pathname.match(/^\/api\/tasks\/(\d+)$/);
    if (taskMatch && req.method === 'PUT') {
      const currentUser = requireUser(req, res);
      if (!currentUser) return;

      const id = Number(taskMatch[1]);
      const body = await parseBody(req);
      const db = readDatabase();
      const task = db.tasks.find((item) => item.id === id);
      const oldStatus = task?.status;
      const previousMonthKpis = (db.kpi_records || []).filter((record) => (record.period || 'month') === 'month' && record.period_key === new Date().toISOString().slice(0, 7));
      if (!task) return sendError(req, res, 404, 'Khong tim thay cong viec.');
      if (!['Admin', 'Manager'].includes(currentUser.role) && task.assignee_id !== currentUser.id) {
        return sendError(req, res, 403, 'Ban chi duoc cap nhat cong viec cua minh.');
      }

      if (isManager(currentUser)) {
        const validation = validateTaskPayload(db, { ...task, ...body }, false);
        if (validation.error) return sendError(req, res, 400, validation.error);
        if (!taskInManagerScope(db, currentUser, { ...task, ...validation.value })) {
          return sendError(req, res, 403, 'Bạn chỉ được cập nhật công việc trong phạm vi quản lý của mình.');
        }
        Object.assign(task, validation.value);
      }

      if (body.status && statuses.includes(body.status)) {
        task.status = body.status;
        task.completed_at = body.status === 'Completed' ? (task.completed_at || new Date().toISOString().slice(0, 10)) : null;
      }

      if (oldStatus !== task.status) notifyTaskStatusChanged(db, currentUser, task, oldStatus);
      upsertCurrentKpis(db);
      const currentMonthKpis = db.kpi_records.filter((record) => (record.period || 'month') === 'month' && record.period_key === new Date().toISOString().slice(0, 7));
      notifyKpiChanges(db, previousMonthKpis, currentMonthKpis);
      writeDatabase(db);
      return sendJson(req, res, 200, enrichTask(db, task));
    }

    if (taskMatch && req.method === 'DELETE') {
      const actor = requireManager(req, res);
      if (!actor) return;
      const id = Number(taskMatch[1]);
      const db = readDatabase();
      const task = db.tasks.find((item) => item.id === id);
      if (!task) return sendError(req, res, 404, 'Không tìm thấy công việc.');
      if (!taskInManagerScope(db, actor, task)) return sendError(req, res, 403, 'Bạn chỉ được xóa công việc trong phạm vi quản lý của mình.');
      db.tasks = db.tasks.filter((task) => task.id !== id);
      writeDatabase(db);
      return sendJson(req, res, 200, { ok: true });
    }

    if (req.method === 'GET' && pathname === '/api/kpis') {
      const user = requireUser(req, res);
      if (!user) return;
      const db = readDatabase();
      const previousMonthKpis = (db.kpi_records || []).filter((record) => (record.period || 'month') === 'month' && record.period_key === new Date().toISOString().slice(0, 7));
      upsertCurrentKpis(db);
      const kpis = db.kpi_records.filter((record) => (record.period || 'month') === 'month' && record.period_key === new Date().toISOString().slice(0, 7));
      notifyKpiChanges(db, previousMonthKpis, kpis);
      writeDatabase(db);
      if (isAdmin(user)) return sendJson(req, res, 200, kpis);
      if (user.role === 'Manager') {
        const scopedUsers = db.users.filter((item) => userInManagerScope(user, item));
        return sendJson(req, res, 200, kpis.filter((row) => scopedUsers.some((item) => item.id === row.user_id)));
      }
      return sendJson(req, res, 200, kpis.filter((row) => row.user_id === user.id));
    }

    if (req.method === 'POST' && pathname === '/api/chatbot') {
      const user = requireUser(req, res);
      if (!user) return;
      const body = await parseBody(req);
      const question = cleanString(body.question, 500);
      if (!question) return sendError(req, res, 400, 'Cau hoi khong duoc de trong.');
      const answer = await answerQuestion(readDatabase(), user, question);
      return sendJson(req, res, 200, { answer });
    }

    sendError(req, res, 404, 'API khong ton tai.');
  } catch (error) {
    log(req, 500, error.message);
    sendError(req, res, 500, 'Loi he thong. Vui long kiem tra log server.');
  }
}

function serveStatic(req, res, pathname) {
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.normalize(path.join(publicDir, safePath));
  if (!filePath.startsWith(publicDir)) return sendError(req, res, 403, 'Truy cập bị từ chối.');

  fs.readFile(filePath, (error, content) => {
    if (error) {
      fs.readFile(path.join(publicDir, 'index.html'), (fallbackError, fallback) => {
        if (fallbackError) return sendError(req, res, 404, 'Không tìm thấy nội dung yêu cầu.');
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(fallback);
        log(req, 200);
      });
      return;
    }

    const ext = path.extname(filePath);
    const types = {
      '.html': 'text/html; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.js': 'application/javascript; charset=utf-8'
    };
    res.writeHead(200, { 'Content-Type': types[ext] || 'text/plain; charset=utf-8' });
    res.end(content);
    log(req, 200);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname.startsWith('/api/')) {
    handleApi(req, res, url.pathname);
    return;
  }
  serveStatic(req, res, url.pathname);
});

server.listen(port, () => {
  readDatabase();
  console.log(`Hệ thống HRMS KPI đang chạy tại http://localhost:${port}`);
  console.log('Tài khoản demo: admin@example.com / 123456, manager1@example.com / 123456, employee01@example.com / 123456');
});
