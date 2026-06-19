# Database Schema

Database local duoc luu tai `data/database.json`. He thong dung file JSON de demo localhost on dinh, khong can database server.

## users

| Field | Type | Note |
| --- | --- | --- |
| id | number | Primary key |
| name | string | Ho ten |
| email | string | Email dang nhap, unique |
| password_hash | string | SHA-256 password hash |
| role | string | `Admin`, `Manager` hoac `Employee` |
| department | string | Phong ban |
| position | string | Chuc vu |
| manager_rating | number | Diem danh gia quan ly, 0-100 |
| active | boolean | Trang thai tai khoan |
| created_at | string | `YYYY-MM-DD` |

## projects

| Field | Type | Note |
| --- | --- | --- |
| id | number | Primary key |
| name | string | Ten du an |
| description | string | Mo ta ngan |
| status | string | Trang thai du an |
| created_at | string | Ngay tao |

## tasks

| Field | Type | Note |
| --- | --- | --- |
| id | number | Primary key |
| project_id | number | Foreign key toi `projects.id` |
| title | string | Ten cong viec |
| description | string | Mo ta ngan |
| assignee_id | number | Foreign key toi `users.id` |
| status | string | `Todo`, `In Progress`, `Completed` |
| priority | string | `Low`, `Medium`, `High`, `Critical` |
| difficulty | string | `Easy`, `Medium`, `Hard` |
| due_date | string | Han xu ly `YYYY-MM-DD` |
| completed_at | string/null | Ngay hoan thanh |
| created_at | string | Ngay tao |

## kpi_records

| Field | Type | Note |
| --- | --- | --- |
| user_id | number | Foreign key toi `users.id` |
| employee_name | string | Ten nhan vien tai thoi diem tinh |
| month | string | Ky KPI `YYYY-MM` |
| assigned_tasks | number | Tong cong viec duoc giao |
| completed_tasks | number | Cong viec hoan thanh |
| on_time_tasks | number | Cong viec hoan thanh dung han |
| productivity | number | `(Completed / Assigned) * 100` |
| timeliness | number | `(OnTime / Completed) * 100` |
| priority_score | number | Diem uu tien trung binh |
| difficulty_score | number | Diem do kho trung binh |
| quality | number | Manager Rating |
| kpi_score | number | KPI cuoi cung |
| kpi_rank | string | `Excellent`, `Good`, `Average`, `Needs Improvement` |
| kpi_trend | string | `Up`, `Down`, `Stable` |
| calculated_at | string | Ngay tinh |

## notifications

| Field | Type | Note |
| --- | --- | --- |
| id | number | Primary key |
| type | string | `Task`, `Completed`, `Overdue`, `KPI`, `System` |
| title | string | Tieu de thong bao |
| message | string | Noi dung hien thi trong chat noi bo |
| actor_id | number/null | User tao hanh dong |
| task_id | number/null | Task lien quan |
| user_id | number/null | Nhan vien lien quan |
| created_at | string | ISO datetime |
