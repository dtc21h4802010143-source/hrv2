const https = require('https');
const { calculateAllKpis } = require('./kpiEngine');

function isManager(user) {
  return ['Admin', 'Manager'].includes(user.role);
}

function stripVietnamese(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

function translateRank(rank) {
  return {
    Excellent: 'Xuất sắc',
    Good: 'Tốt',
    Average: 'Trung bình',
    'Needs Improvement': 'Cần cải thiện'
  }[rank] || rank;
}

function translateTrend(trend) {
  return {
    Up: 'tăng',
    Down: 'giảm',
    Stable: 'ổn định'
  }[trend] || trend;
}

function systemSummary(db, user) {
  const userTasks = isManager(user) ? db.tasks : db.tasks.filter((task) => task.assignee_id === user.id);
  const kpis = calculateAllKpis(db);
  return {
    current_user: { id: user.id, name: user.name, role: user.role },
    users: db.users.map((item) => ({ id: item.id, name: item.name, role: item.role, department: item.department })),
    projects: db.projects,
    tasks: userTasks,
    notifications: db.notifications,
    kpis: isManager(user) ? kpis : kpis.filter((row) => row.user_id === user.id)
  };
}

function overdueTasks(db, user) {
  const today = new Date().toISOString().slice(0, 10);
  return db.tasks
    .filter((task) => task.status !== 'Completed' && task.due_date < today)
    .filter((task) => isManager(user) || task.assignee_id === user.id);
}

function completionRate(tasks) {
  if (!tasks.length) return 0;
  return Number(((tasks.filter((task) => task.status === 'Completed').length / tasks.length) * 100).toFixed(2));
}

function localAnswer(db, user, question) {
  const text = stripVietnamese(question);
  const kpis = calculateAllKpis(db);
  const visibleTasks = isManager(user) ? db.tasks : db.tasks.filter((task) => task.assignee_id === user.id);

  if (text.includes('hom nay') && (text.includes('cong viec moi') || text.includes('task moi'))) {
    const today = new Date().toISOString().slice(0, 10);
    const count = visibleTasks.filter((task) => task.created_at === today).length;
    return `Hôm nay có ${count} công việc mới.`;
  }

  if (text.includes('tom tat') || text.includes('tong quan') || text.includes('tinh hinh')) {
    const late = overdueTasks(db, user).length;
    const done = visibleTasks.filter((task) => task.status === 'Completed').length;
    const avg = kpis.length ? (kpis.reduce((sum, row) => sum + row.kpi_score, 0) / kpis.length).toFixed(2) : 0;
    return `Tóm tắt hệ thống: có ${db.users.filter((item) => item.role === 'Employee').length} nhân viên, ${db.projects.length} dự án, ${visibleTasks.length} công việc, ${done} công việc đã hoàn thành, ${late} công việc quá hạn và KPI trung bình là ${avg}.`;
  }

  if (text.includes('kpi') && (text.includes('toi') || user.role === 'Employee')) {
    const result = kpis.find((row) => row.user_id === user.id);
    return result
      ? `Điểm KPI hiện tại của bạn là ${result.kpi_score}, xếp loại ${translateRank(result.kpi_rank)}, xu hướng ${translateTrend(result.kpi_trend)}.`
      : 'Chưa có dữ liệu KPI cho tài khoản này.';
  }

  if (text.includes('qua han') || text.includes('dang tre') || text.includes('tre') || text.includes('overdue')) {
    const lateTasks = overdueTasks(db, user);
    if (!lateTasks.length) return 'Hiện không có công việc quá hạn.';
    return `Hiện có ${lateTasks.length} công việc quá hạn. Một số công việc cần chú ý: ${lateTasks.slice(0, 5).map((task) => task.title).join(', ')}.`;
  }

  if (text.includes('con bao nhieu') || text.includes('bao nhieu task')) {
    const openTasks = visibleTasks.filter((task) => task.status !== 'Completed');
    return `Bạn còn ${openTasks.length} công việc chưa hoàn thành.`;
  }

  if (text.includes('ai co kpi cao nhat') || text.includes('kpi cao nhat') || text.includes('top')) {
    const top = [...kpis].sort((a, b) => b.kpi_score - a.kpi_score)[0];
    return top ? `${top.employee_name} đang có KPI cao nhất với ${top.kpi_score} điểm.` : 'Chưa có dữ liệu KPI.';
  }

  if (text.includes('ty le hoan thanh') || text.includes('completion')) {
    return `Tỷ lệ hoàn thành công việc hiện tại là ${completionRate(visibleTasks)}%.`;
  }

  if (text.includes('goi y') || text.includes('cai thien')) {
    return 'Gợi ý cải thiện KPI: ưu tiên xử lý công việc quá hạn và công việc có độ ưu tiên cao, hoàn thành đúng hạn, chia nhỏ công việc khó và trao đổi với quản lý để cải thiện điểm đánh giá.';
  }

  return 'Tôi có thể hỗ trợ các câu hỏi như: KPI của tôi, ai có KPI cao nhất, công việc quá hạn, hôm nay có bao nhiêu công việc mới, tỷ lệ hoàn thành và tóm tắt tình hình hệ thống.';
}

function askOpenAiIfConfigured(db, user, question) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return Promise.resolve(null);

  const body = JSON.stringify({
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    messages: [
      { role: 'system', content: 'Bạn là trợ lý nội bộ của hệ thống HRMS. Hãy trả lời ngắn gọn, chuyên nghiệp, hoàn toàn bằng tiếng Việt và chỉ dựa trên dữ liệu hệ thống được cung cấp.' },
      { role: 'user', content: JSON.stringify({ question, system_data: systemSummary(db, user) }) }
    ],
    temperature: 0.2
  });

  return new Promise((resolve) => {
    const req = https.request(
      {
        method: 'POST',
        hostname: 'api.openai.com',
        path: '/v1/chat/completions',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body)
        },
        timeout: 8000
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          try {
            resolve(JSON.parse(data).choices?.[0]?.message?.content || null);
          } catch (error) {
            resolve(null);
          }
        });
      }
    );

    req.on('error', () => resolve(null));
    req.on('timeout', () => {
      req.destroy();
      resolve(null);
    });
    req.write(body);
    req.end();
  });
}

async function answerQuestion(db, user, question) {
  const aiAnswer = await askOpenAiIfConfigured(db, user, question);
  return aiAnswer || localAnswer(db, user, question);
}

module.exports = {
  answerQuestion,
  localAnswer,
  overdueTasks,
  completionRate,
  systemSummary
};
