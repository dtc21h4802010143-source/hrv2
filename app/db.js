const fs = require('fs');
const path = require('path');
const { hashPassword } = require('./utils/password');
const { createDemoData } = require('./services/demoData');
const { calculateKpiForUser, calculateAllKpis } = require('./services/kpiEngine');

const rootDir = path.resolve(__dirname, '..');
const dataDir = path.join(rootDir, 'data');
const dbFile = path.join(dataDir, 'database.json');

function normalizeDatabase(db) {
  db.users = Array.isArray(db.users) ? db.users : [];
  db.projects = Array.isArray(db.projects) ? db.projects : [];
  db.tasks = Array.isArray(db.tasks) ? db.tasks : [];
  db.kpi_records = Array.isArray(db.kpi_records) ? db.kpi_records : [];
  db.notifications = Array.isArray(db.notifications) ? db.notifications : [];

  for (const user of db.users) {
    if (user.quality_score !== undefined && user.manager_rating === undefined) {
      user.manager_rating = Math.round(Number(user.quality_score || 0) * 100);
      delete user.quality_score;
    }
    if (user.manager_rating === undefined) user.manager_rating = user.role === 'Admin' ? 100 : 80;
    if (user.active === undefined) user.active = true;
  }

  for (const task of db.tasks) {
    if (!task.project_id) task.project_id = db.projects[0]?.id || 1;
    if (!task.priority) task.priority = 'Medium';
    if (!task.difficulty) task.difficulty = 'Medium';
  }

  return db;
}

function ensureDatabase() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(dbFile)) writeDatabase(createDemoData());
}

function readDatabase() {
  ensureDatabase();
  return normalizeDatabase(JSON.parse(fs.readFileSync(dbFile, 'utf8')));
}

function writeDatabase(db) {
  fs.writeFileSync(dbFile, `${JSON.stringify(normalizeDatabase(db), null, 2)}\n`, 'utf8');
}

function resetDatabase() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  writeDatabase(createDemoData());
}

function nextId(rows) {
  return rows.length ? Math.max(...rows.map((row) => Number(row.id))) + 1 : 1;
}

function publicUser(user) {
  const { password_hash, ...safeUser } = user;
  return safeUser;
}

module.exports = {
  dbFile,
  hashPassword,
  readDatabase,
  writeDatabase,
  resetDatabase,
  nextId,
  publicUser,
  calculateKpiForUser,
  calculateAllKpis
};
