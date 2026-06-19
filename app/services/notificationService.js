function addNotification(db, notification) {
  db.notifications = Array.isArray(db.notifications) ? db.notifications : [];
  db.notifications.unshift({
    id: db.notifications.length ? Math.max(...db.notifications.map((item) => Number(item.id))) + 1 : 1,
    type: notification.type || 'System',
    title: notification.title || 'Hệ thống',
    message: notification.message,
    actor_id: notification.actor_id || null,
    task_id: notification.task_id || null,
    user_id: notification.user_id || null,
    created_at: notification.created_at || new Date().toISOString()
  });
  db.notifications = db.notifications.slice(0, 200);
}

function notifyTaskCreated(db, actor, task) {
  addNotification(db, {
    type: 'Task',
    title: 'Công việc mới đã được tạo',
    message: `${actor.name} vừa tạo công việc "${task.title}"`,
    actor_id: actor.id,
    task_id: task.id
  });
}

function notifyTaskStatusChanged(db, actor, task, oldStatus) {
  const isCompleted = task.status === 'Completed';
  addNotification(db, {
    type: isCompleted ? 'Completed' : 'Task',
    title: isCompleted ? 'Công việc đã hoàn thành' : 'Công việc đã được cập nhật',
    message: isCompleted
      ? `${actor.name} đã hoàn thành công việc "${task.title}"`
      : `${actor.name} đã cập nhật công việc "${task.title}" từ ${oldStatus} sang ${task.status}`,
    actor_id: actor.id,
    task_id: task.id,
    user_id: task.assignee_id
  });
}

function notifyOverdueTasks(db) {
  const today = new Date().toISOString().slice(0, 10);
  const existingKeys = new Set(
    (db.notifications || [])
      .filter((item) => item.type === 'Overdue')
      .map((item) => `${item.task_id}:${item.created_at.slice(0, 10)}`)
  );

  for (const task of db.tasks) {
    if (task.status === 'Completed' || task.due_date >= today) continue;
    const key = `${task.id}:${today}`;
    if (existingKeys.has(key)) continue;
    addNotification(db, {
      type: 'Overdue',
      title: 'Công việc đã quá hạn',
      message: `Công việc "${task.title}" đã quá hạn xử lý`,
      task_id: task.id,
      user_id: task.assignee_id
    });
  }
}

function notifyKpiChanges(db, previousKpis, currentKpis) {
  const previousByUser = new Map(previousKpis.map((item) => [item.user_id, item]));
  for (const current of currentKpis) {
    const previous = previousByUser.get(current.user_id);
    if (!previous) continue;
    const before = Number(previous.kpi_score ?? previous.kpi ?? 0);
    const after = Number(current.kpi_score ?? current.kpi ?? 0);
    if (Math.abs(after - before) < 1) continue;

    addNotification(db, {
      type: 'KPI',
      title: 'Điểm KPI đã được cập nhật',
      message: `KPI của ${current.employee_name} ${after > before ? 'tăng' : 'giảm'} từ ${before.toFixed(2)} ${after > before ? 'lên' : 'xuống'} ${after.toFixed(2)}`,
      user_id: current.user_id
    });
  }
}

module.exports = {
  addNotification,
  notifyTaskCreated,
  notifyTaskStatusChanged,
  notifyOverdueTasks,
  notifyKpiChanges
};
