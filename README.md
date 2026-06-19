# HRMS KPI MVP

Phien ban do an hoan chinh cho de tai **He thong Quan ly Cong viec va Danh gia KPI Nhan vien**.

Phien ban nay uu tien chay on dinh tren localhost, code ngan gon, de demo va de bao ve do an. He thong khong con phu thuoc Frappe/ERPNext, khong can database server va khong can cai them package.

## Chay localhost bang mot lenh

```sh
npm start
```

Neu dung Windows PowerShell va gap loi execution policy cua `npm.ps1`, chay mot trong hai lenh sau:

```bat
start.bat
```

```bat
npm.cmd start
```

Mo trinh duyet tai:

```text
http://localhost:3000
```

Tai khoan demo:

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@example.com | 123456 |
| Employee | an@example.com | 123456 |
| Employee | binh@example.com | 123456 |

Bat Demo Mode va reset du lieu mau lon:

```sh
npm run seed
```

## Cau truc thu muc

```text
app/
  db.js              # File database helper, seed data, cong thuc KPI
  server.js          # HTTP server va REST API
  services/
    authService.js   # JWT create/verify
    aiService.js     # Chatbot local/OpenAI fallback
    demoData.js      # Tu sinh user/project/task/KPI/notifications
    kpiEngine.js     # KPI engine moi
    notificationService.js
  public/
    index.html       # Giao dien mot trang
    styles.css       # CSS don gian
    app.js           # Frontend logic
data/
  database.json      # Database local duoc tao tu dong khi chay
docs/
  api.md             # Danh sach API
  schema.md          # Database schema toi gian
REPORT.md            # Bao cao phan tich, bug list, technical debt
package.json         # Mot lenh chay MVP
```

## Pham vi chuc nang

- Dang nhap, dang xuat.
- Role demo: Admin, Manager va Employee.
- Admin quan ly nhan vien: them, sua, xoa.
- Admin tao, sua, xoa cong viec va giao cho nhan vien.
- Employee xem cong viec cua minh va cap nhat trang thai.
- Trang thai cong viec: Todo, In Progress, Completed.
- KPI engine:
  - Productivity = Completed Tasks / Assigned Tasks
  - Timeliness = On-time Tasks / Completed Tasks
  - Priority Score = diem tu do uu tien task
  - Difficulty Score = diem tu do kho task
  - Quality = Manager Rating
  - KPI = Productivity*35% + Timeliness*25% + Quality*20% + Priority*10% + Difficulty*10%
- Demo Mode tu sinh 1 admin, 3 manager, 20 employee, 10 project, 200 task, KPI records va notifications.
- Dashboard co stat cards, KPI progress/ranking, recent activities, dark mode, responsive mobile va chart local.
- Chat noi bo tu dong tao notifications khi tao task, doi status, hoan thanh, qua han va KPI thay doi.
- Chatbot noi bo co fallback on dinh, doc tasks/users/KPI/notifications/projects, co the doc `.env` de goi OpenAI neu co `OPENAI_API_KEY`.

## Ghi chu ky thuat

- Database la file JSON local gom 5 bang logic: `users`, `projects`, `tasks`, `kpi_records`, `notifications`.
- Password demo duoc hash SHA-256 trong file database.
- Auth dung JWT HMAC HS256, phu hop cho demo localhost.
- Neu can doi port:

```sh
$env:PORT=4000; npm start
```
