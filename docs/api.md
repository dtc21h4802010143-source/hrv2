# API List

Base URL: `http://localhost:3000`

Tat ca API tru `/api/auth/login` can header:

```text
Authorization: Bearer <jwt>
```

## Authentication

| Method | URL | Role | Body |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | Public | `{ "email": "...", "password": "..." }` |
| POST | `/api/auth/logout` | Logged in | none |
| GET | `/api/me` | Logged in | none |

## Dashboard

| Method | URL | Role | Note |
| --- | --- | --- | --- |
| GET | `/api/dashboard` | Admin, Employee | Tong nhan vien, du an, cong viec, qua han, KPI trung binh va chart data |

## Projects

| Method | URL | Role | Note |
| --- | --- | --- | --- |
| GET | `/api/projects` | Admin, Employee | Danh sach du an seed data |

## Notifications

| Method | URL | Role | Note |
| --- | --- | --- | --- |
| GET | `/api/notifications` | Admin, Manager, Employee | Lay thong bao he thong/chat noi bo gan nhat |

## Users

| Method | URL | Role | Body |
| --- | --- | --- | --- |
| GET | `/api/users` | Admin, Employee | Admin xem tat ca, Employee xem minh |
| POST | `/api/users` | Admin | Tao nhan vien |
| PUT | `/api/users/:id` | Admin | Sua nhan vien |
| DELETE | `/api/users/:id` | Admin | Xoa nhan vien va cong viec cua nhan vien |

## Tasks

| Method | URL | Role | Body |
| --- | --- | --- | --- |
| GET | `/api/tasks` | Admin, Employee | Admin xem tat ca, Employee xem task cua minh |
| POST | `/api/tasks` | Admin | Tao cong viec voi project, assignee, priority, difficulty |
| PUT | `/api/tasks/:id` | Admin, assignee | Admin sua day du, Employee cap nhat status |
| DELETE | `/api/tasks/:id` | Admin | Xoa cong viec |

## KPI

| Method | URL | Role | Note |
| --- | --- | --- | --- |
| GET | `/api/kpis` | Admin, Manager, Employee | Tinh KPI ngay/tuan/thang va cap nhat `kpi_records` |

## Chatbot

| Method | URL | Role | Body |
| --- | --- | --- | --- |
| POST | `/api/chatbot` | Admin, Employee | `{ "question": "KPI cua toi bao nhieu?" }` |

Chatbot co the tra loi ve KPI cua toi, cong viec qua han, task con lai, top nhan vien KPI, ty le hoan thanh va goi y cai thien KPI. Neu `.env` co `OPENAI_API_KEY`, service se thu goi OpenAI; neu khong co key hoac loi mang, he thong fallback sang chatbot noi bo de demo on dinh.
