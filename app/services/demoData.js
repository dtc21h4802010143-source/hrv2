const { hashPassword } = require('../utils/password');
const { calculatePeriodKpis } = require('./kpiEngine');
const { addNotification } = require('./notificationService');

const departments = ['Kỹ thuật', 'Nhân sự', 'Kinh doanh'];
const priorities = ['Low', 'Medium', 'High', 'Critical'];
const difficulties = ['Easy', 'Medium', 'Hard'];
const statuses = ['Todo', 'In Progress', 'Completed'];
const firstNames = ['Nguyen Van', 'Tran Thi', 'Le Minh', 'Pham Gia', 'Hoang Anh', 'Do Thanh', 'Bui Ngoc', 'Dang Quoc', 'Vo Minh', 'Phan Nhat'];
const lastNames = ['An', 'Binh', 'Chi', 'Dung', 'Giang', 'Ha', 'Khanh', 'Linh', 'Minh', 'Nam', 'Phuc', 'Quyen', 'Son', 'Thao', 'Uyen', 'Vy', 'Xuan', 'Yen', 'Tuan', 'Hieu'];
const taskTitles = [
  'Thiết kế bảng điều khiển',
  'Tổng hợp báo cáo KPI',
  'Kiểm tra dữ liệu nhân viên',
  'Cập nhật quy trình nội bộ',
  'Xử lý yêu cầu khách hàng',
  'Phân tích hiệu suất công việc',
  'Rà soát công việc quá hạn',
  'Chuẩn bị tài liệu demo',
  'Kiểm thử chức năng chat',
  'Tối ưu giao diện di động'
];

function pad(number) {
  return String(number).padStart(2, '0');
}

function dateFromOffset(offset) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
}

function monthOffset(offset) {
  const date = new Date();
  date.setMonth(date.getMonth() + offset);
  return date.toISOString().slice(0, 7);
}

function pick(list, index) {
  return list[index % list.length];
}

function createDemoData() {
  const users = [
    {
      id: 1,
      name: 'Quản trị viên Demo',
      email: 'admin@example.com',
      password_hash: hashPassword('123456'),
      role: 'Admin',
      department: 'Management',
      position: 'Quản trị hệ thống',
      manager_rating: 100,
      active: true,
      created_at: dateFromOffset(-120)
    }
  ];

  for (let index = 1; index <= 3; index += 1) {
    users.push({
      id: users.length + 1,
      name: `Quản lý ${departments[index - 1]}`,
      email: `manager${index}@example.com`,
      password_hash: hashPassword('123456'),
      role: 'Manager',
      department: departments[index - 1],
      position: 'Quản lý phòng ban',
      manager_rating: 88 + index,
      active: true,
      created_at: dateFromOffset(-110 + index)
    });
  }

  for (let index = 0; index < 20; index += 1) {
    users.push({
      id: users.length + 1,
      name: `${pick(firstNames, index)} ${pick(lastNames, index)}`,
      email: `employee${pad(index + 1)}@example.com`,
      password_hash: hashPassword('123456'),
      role: 'Employee',
      department: pick(departments, index),
      position: index % 3 === 0 ? 'Chuyên viên cao cấp' : 'Chuyên viên',
      manager_rating: 68 + ((index * 7) % 30),
      active: true,
      created_at: dateFromOffset(-100 + index)
    });
  }

  const projects = Array.from({ length: 10 }, (_, index) => ({
    id: index + 1,
    name: [
      'Hội nhập nhân sự',
      'Bảng điều khiển KPI',
      'Hiệu suất kinh doanh',
      'Cổng thông tin nhân viên',
      'Đào tạo nội bộ',
      'Quy trình tuyển dụng',
      'Chuẩn hóa dữ liệu',
      'Trải nghiệm di động',
      'Tự động hóa quy trình',
      'Demo bảo vệ đồ án'
    ][index],
    description: `Dự án demo số ${index + 1}`,
    department: pick(departments, index),
    status: index < 8 ? 'Active' : 'Planning',
    created_at: dateFromOffset(-90 + index)
  }));

  const employees = users.filter((user) => user.role === 'Employee');
  const tasks = [];
  for (let index = 0; index < 200; index += 1) {
    const status = index % 10 < 4 ? 'Completed' : index % 10 < 7 ? 'In Progress' : 'Todo';
    const dueOffset = (index % 55) - 28;
    const dueDate = dateFromOffset(dueOffset);
    const completedLate = index % 6 === 0;
    const completedAt = status === 'Completed' ? dateFromOffset(dueOffset + (completedLate ? 2 : -1)) : null;
    tasks.push({
      id: index + 1,
      project_id: (index % projects.length) + 1,
      title: `${pick(taskTitles, index)} #${index + 1}`,
      description: `Mô tả công việc demo ${index + 1}`,
      assignee_id: employees[index % employees.length].id,
      status,
      priority: pick(priorities, index + Math.floor(index / 5)),
      difficulty: pick(difficulties, index + Math.floor(index / 3)),
      due_date: dueDate,
      completed_at: completedAt,
      created_at: dateFromOffset(-35 + (index % 35))
    });
  }

  const db = {
    users,
    projects,
    tasks,
    kpi_records: [],
    notifications: []
  };

  for (let offset = -11; offset <= 0; offset += 1) {
    db.kpi_records.push(...calculatePeriodKpis(db, 'month', monthOffset(offset)));
  }

  const recentTasks = tasks.slice(0, 16);
  for (const task of recentTasks) {
    addNotification(db, {
      type: task.status === 'Completed' ? 'Completed' : 'Task',
      title: task.status === 'Completed' ? 'Công việc đã hoàn thành' : 'Công việc đã được cập nhật',
      message: task.status === 'Completed'
        ? `${users.find((user) => user.id === task.assignee_id).name} đã hoàn thành công việc "${task.title}"`
        : `Quản trị viên vừa tạo công việc "${task.title}"`,
      task_id: task.id,
      user_id: task.assignee_id,
      created_at: new Date(Date.now() - task.id * 60 * 60 * 1000).toISOString()
    });
  }

  const currentKpis = calculatePeriodKpis(db, 'month', monthOffset(0)).slice(0, 5);
  for (const row of currentKpis) {
    addNotification(db, {
      type: 'KPI',
      title: 'Điểm KPI đã được cập nhật',
      message: `KPI của ${row.employee_name} hiện là ${row.kpi_score} điểm, xếp loại ${row.kpi_rank}`,
      user_id: row.user_id,
      created_at: new Date(Date.now() - row.user_id * 30 * 60 * 1000).toISOString()
    });
  }

  return db;
}

module.exports = {
  createDemoData,
  departments,
  priorities,
  difficulties
};
