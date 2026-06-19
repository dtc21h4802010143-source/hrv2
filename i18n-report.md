# Báo cáo chuẩn hóa ngôn ngữ

## Chuỗi đã chuẩn hóa

### Giao diện

- `Dashboard` -> `Bảng điều khiển`
- `Employees` -> `Nhân viên`
- `Tasks` -> `Công việc`
- `Notifications` -> `Thông báo`
- `Dark mode` -> `Chế độ tối`
- `Logout` -> `Đăng xuất`
- `Executive Dashboard` -> `Bảng điều khiển tổng quan`
- `Recent Activities` -> `Hoạt động gần đây`
- `Employee Ranking` -> `Xếp hạng nhân viên`

### KPI

- `Productivity` -> `Năng suất`
- `Timeliness` -> `Tiến độ`
- `Quality` -> `Chất lượng`
- `Rank` -> `Xếp hạng`
- `Trend` -> `Xu hướng`
- `Average KPI` -> `KPI trung bình`

### Trạng thái và vai trò

- `Admin` -> `Quản trị viên`
- `Manager` -> `Quản lý`
- `Employee` -> `Nhân viên`
- `Todo` -> `Cần làm`
- `In Progress` -> `Đang thực hiện`
- `Completed` -> `Hoàn thành`
- `Low` -> `Thấp`
- `Medium` -> `Trung bình`
- `High` -> `Cao`
- `Critical` -> `Khẩn cấp`
- `Easy` -> `Dễ`
- `Hard` -> `Khó`

### Chatbot

- Trả lời KPI cá nhân bằng tiếng Việt.
- Trả lời công việc quá hạn bằng tiếng Việt.
- Trả lời tỷ lệ hoàn thành bằng tiếng Việt.
- Trả lời tóm tắt hệ thống bằng tiếng Việt.
- Prompt OpenAI được chuyển sang tiếng Việt và yêu cầu trả lời hoàn toàn bằng tiếng Việt.

### Thông báo

- `Task Created` -> `Công việc mới đã được tạo`
- `Task Updated` -> `Công việc đã được cập nhật`
- `Task Completed` -> `Công việc đã hoàn thành`
- `KPI Updated` -> `Điểm KPI đã được cập nhật`
- `Overdue Task` -> `Công việc đã quá hạn`

## Chuỗi chưa dịch có chủ ý

- `Admin`, `Manager`, `Employee`, `Todo`, `In Progress`, `Completed`, `Low`, `Medium`, `High`, `Critical`, `Easy`, `Hard`: giữ trong database/API để không phá schema hoặc business logic; frontend dịch khi hiển thị.
- `KPI`, `HRMS`, `Email`, `JWT`, `API`, `OpenAI`: thuật ngữ kỹ thuật/phổ biến, giữ nguyên.
- Tên file, tên function, class CSS, endpoint API: không dịch vì là mã nguồn kỹ thuật.

## File đã tác động

- `app/public/index.html`
- `app/public/app.js`
- `app/server.js`
- `app/services/aiService.js`
- `app/services/notificationService.js`
- `app/services/demoData.js`

## Ghi chú

Không thay đổi database hiện có. Một số notification cũ trong `data/database.json` có thể vẫn giữ nội dung cũ cho đến khi chạy seed hoặc phát sinh notification mới.
