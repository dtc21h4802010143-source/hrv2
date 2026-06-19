const PRIORITY_SCORE = {
  Low: 60,
  Medium: 75,
  High: 90,
  Critical: 100
};

const DIFFICULTY_SCORE = {
  Easy: 60,
  Medium: 80,
  Hard: 100
};

function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

function currentDay() {
  return new Date().toISOString().slice(0, 10);
}

function currentWeek() {
  const date = new Date();
  const firstDay = new Date(date.getFullYear(), 0, 1);
  const dayNumber = Math.floor((date - firstDay) / 86400000) + 1;
  return `${date.getFullYear()}-W${String(Math.ceil(dayNumber / 7)).padStart(2, '0')}`;
}

function average(numbers) {
  if (!numbers.length) return 0;
  return numbers.reduce((sum, value) => sum + value, 0) / numbers.length;
}

function rankFromScore(score) {
  if (score >= 90) return 'Excellent';
  if (score >= 75) return 'Good';
  if (score >= 60) return 'Average';
  return 'Needs Improvement';
}

function trendFromRecords(records, userId, score, period = 'month', period_key = currentMonth()) {
  const previous = records
    .filter((record) => record.user_id === userId && (record.period || 'month') === period && record.period_key !== period_key)
    .sort((a, b) => String(b.period_key || b.month).localeCompare(String(a.period_key || a.month)))[0];

  if (!previous) return 'Stable';
  if (score > previous.kpi_score + 2) return 'Up';
  if (score < previous.kpi_score - 2) return 'Down';
  return 'Stable';
}

function periodKey(period) {
  if (period === 'day') return currentDay();
  if (period === 'week') return currentWeek();
  return currentMonth();
}

function taskInPeriod(task, period, key) {
  const value = task.completed_at || task.created_at || task.due_date;
  if (!value) return false;
  if (period === 'day') return value === key;
  if (period === 'week') {
    const date = new Date(value);
    const firstDay = new Date(date.getFullYear(), 0, 1);
    const dayNumber = Math.floor((date - firstDay) / 86400000) + 1;
    return `${date.getFullYear()}-W${String(Math.ceil(dayNumber / 7)).padStart(2, '0')}` === key;
  }
  return value.startsWith(key);
}

function calculateKpiForUser(db, userId, period = 'month', key = periodKey(period)) {
  const user = db.users.find((item) => item.id === Number(userId));
  if (!user || user.role !== 'Employee' || !user.active) return null;

  const assigned = db.tasks.filter((task) => task.assignee_id === user.id && taskInPeriod(task, period, key));
  const completed = assigned.filter((task) => task.status === 'Completed');
  const onTime = completed.filter((task) => task.completed_at && task.completed_at <= task.due_date);

  const productivity = assigned.length ? (completed.length / assigned.length) * 100 : 0;
  const timeliness = completed.length ? (onTime.length / completed.length) * 100 : 0;
  const priority = average(assigned.map((task) => PRIORITY_SCORE[task.priority] || PRIORITY_SCORE.Medium));
  const difficulty = average(assigned.map((task) => DIFFICULTY_SCORE[task.difficulty] || DIFFICULTY_SCORE.Medium));
  const quality = Number(user.manager_rating ?? 80);
  const kpiScore = productivity * 0.35 + timeliness * 0.25 + quality * 0.20 + priority * 0.10 + difficulty * 0.10;

  const score = Number(kpiScore.toFixed(2));

  return {
    user_id: user.id,
    employee_name: user.name,
    period,
    period_key: key,
    month: period === 'month' ? key : currentMonth(),
    assigned_tasks: assigned.length,
    completed_tasks: completed.length,
    on_time_tasks: onTime.length,
    productivity: Number(productivity.toFixed(2)),
    timeliness: Number(timeliness.toFixed(2)),
    priority_score: Number(priority.toFixed(2)),
    difficulty_score: Number(difficulty.toFixed(2)),
    quality: Number(quality.toFixed(2)),
    kpi_score: score,
    kpi: score,
    kpi_rank: rankFromScore(score),
    kpi_trend: trendFromRecords(db.kpi_records || [], user.id, score, period, key),
    calculated_at: new Date().toISOString().slice(0, 10)
  };
}

function calculatePeriodKpis(db, period = 'month', key = periodKey(period)) {
  return db.users
    .filter((user) => user.role === 'Employee' && user.active)
    .map((user) => calculateKpiForUser(db, user.id, period, key))
    .filter(Boolean);
}

function calculateAllKpis(db) {
  return calculatePeriodKpis(db, 'month', currentMonth());
}

function upsertCurrentKpis(db) {
  const periods = [
    ['day', currentDay()],
    ['week', currentWeek()],
    ['month', currentMonth()]
  ];
  const current = periods.flatMap(([period, key]) => calculatePeriodKpis(db, period, key));
  const currentKeys = new Set(current.map((record) => `${record.period}:${record.period_key}:${record.user_id}`));
  const oldRecords = (db.kpi_records || []).filter((record) => !currentKeys.has(`${record.period || 'month'}:${record.period_key || record.month}:${record.user_id}`));
  db.kpi_records = [...oldRecords, ...current];
  return current;
}

function monthlyKpiSeries(db) {
  const grouped = {};
  for (const record of db.kpi_records || []) {
    if ((record.period || 'month') !== 'month') continue;
    const key = record.period_key || record.month;
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(record.kpi_score ?? record.kpi ?? 0);
  }

  return Object.keys(grouped)
    .sort()
    .map((month) => ({
      month,
      average_kpi: Number(average(grouped[month]).toFixed(2))
    }));
}

module.exports = {
  PRIORITY_SCORE,
  DIFFICULTY_SCORE,
  calculateKpiForUser,
  calculateAllKpis,
  calculatePeriodKpis,
  upsertCurrentKpis,
  monthlyKpiSeries
};
