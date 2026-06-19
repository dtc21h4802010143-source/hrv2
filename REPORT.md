# REPORT - HRMS KPI MVP Stabilization

## Phase 1 - System Analysis

### Chuc nang dang hoat dong

- Dang nhap/dang xuat bang tai khoan seed data.
- Phan quyen co ban Admin/Employee.
- Admin quan ly nhan vien.
- Admin quan ly cong viec; Employee cap nhat trang thai task cua minh.
- KPI, dashboard va chatbot noi bo chay tren localhost.
- Database local tu dong tao tai `data/database.json`.

### Bug List da phat hien

- Auth cu chi dung session token trong RAM, chua co JWT checking.
- KPI cu tinh theo thang diem 0-1 cho quality va chua co priority/difficulty/trend/rank.
- Dashboard thieu tong du an, task qua han va cac chart theo yeu cau.
- Chatbot chua tach AI service, chua doc `.env`, chua truy cap projects.
- API chua validate email/date/status/role day du.
- Frontend render `innerHTML` tu du lieu user/task ma chua escape, co rui ro XSS trong demo.
- Loi encoding trong pattern tieng Viet o chatbot cu lam nhan dien cau hoi khong on dinh.

### Technical Debt

- Project dang dung JSON file thay vi DB server de uu tien demo localhost; can SQLite/PostgreSQL neu mo rong.
- Password hash SHA-256 chua co salt; chap nhan cho demo, nen doi sang bcrypt/argon2 khi production.
- JWT secret co fallback local; khi demo nen cau hinh `JWT_SECRET` trong `.env`.
- Chua co test framework tu dong vi muc tieu la khong them dependency.

### Dead Code

- Da loai bo cac thu muc legacy Frappe/Vue/Roster/node_modules tu giai doan MVP truoc.
- Hien tai khong con component/API/service khong duoc tham chieu trong source chinh.

### Duplicate Code

- Logic KPI da duoc gom ve `app/services/kpiEngine.js`.
- Logic chatbot/AI da duoc gom ve `app/services/aiService.js`.
- Logic JWT da duoc gom ve `app/services/authService.js`.

## Phase 2 - Clean Code

- Chuan hoa folder structure:
  - `app/server.js`: HTTP API layer.
  - `app/db.js`: seed, doc/ghi database, migration nhe.
  - `app/services/kpiEngine.js`: KPI calculation.
  - `app/services/aiService.js`: chatbot local/OpenAI fallback.
  - `app/services/authService.js`: JWT create/verify.
  - `app/public`: frontend.
- Them input validation cho user/task/chatbot.
- Them server logging theo request.
- Giu giao dien hien co, chi bo sung field/chart can thiet.

## Phase 3 - KPI Engine

Input moi:

- Assigned Tasks
- Completed Tasks
- On-time Tasks
- Task Priority
- Task Difficulty
- Manager Rating

Cong thuc:

- Productivity = `(Completed / Assigned) * 100`
- Timeliness = `(OnTime / Completed) * 100`
- Final KPI = `Productivity*35% + Timeliness*25% + Quality*20% + Priority*10% + Difficulty*10%`

Output moi:

- `kpi_score`
- `kpi_rank`
- `kpi_trend`

## Phase 4 - Dashboard

Da them:

- Tong nhan vien
- Tong du an
- Tong cong viec
- Cong viec hoan thanh
- Cong viec qua han
- KPI trung binh
- KPI theo thang
- KPI theo nhan vien
- Task Completion Rate
- Performance Ranking

## Phase 5 - AI Chatbot

- Doc `OPENAI_API_KEY` va `OPENAI_MODEL` tu `.env`.
- Khong hardcode API key.
- Neu khong co key hoac loi network, fallback sang chatbot noi bo de dam bao demo.
- Chatbot doc duoc users, tasks, KPI records va projects.

## Phase 6 - Security

- Them JWT HMAC HS256 khong can dependency ngoai.
- Role checking cho API Admin.
- Validate input email/date/status/role/priority/difficulty.
- Escape HTML tren frontend khi render du lieu.
- Handle exception va tra loi loi JSON thong nhat.
- Logging request tren server.

## Loi con ton tai / Gioi han co chu y

- Khong the commit git vi thu muc hien tai khong phai git repository.
- Khong cai OpenAI dependency; service dung Node `https` de tranh lam `npm install` phu thuoc mang.
- UI duoc implement local theo phong cach Tailwind/shadcn/Lucide/Recharts de dam bao localhost on dinh, khong can bundler/CDN.
- Chatbot OpenAI chi hoat dong khi may co network va `.env` co `OPENAI_API_KEY`; local fallback van hoat dong.
- Database JSON phu hop demo, khong phu hop ghi dong thoi nhieu nguoi dung trong production.

## Phase 7 - Demo Mode hoan chinh

- `npm run seed` tu sinh 1 admin, 3 manager, 20 employee, 10 project, 200 task, KPI records va notifications.
- Dashboard co card thong ke, KPI line chart, task status pie chart, employee ranking bar chart, task theo phong ban va recent activities.
- Chat noi bo tu dong sinh notification khi tao task, doi status, hoan thanh task, qua han va KPI thay doi.
- Chatbot doc du lieu that trong he thong va tra loi: KPI cua toi, ai KPI cao nhat, task qua han, task moi hom nay, ty le hoan thanh va tom tat tinh hinh.
