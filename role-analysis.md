# Phân tích phân quyền hệ thống

## Hiện trạng

Hệ thống hiện có 3 vai trò trong dữ liệu:

- `Admin`: quản trị viên hệ thống.
- `Manager`: quản lý phòng ban/nhóm.
- `Employee`: nhân viên.

Các API hiện tại đã dùng JWT và kiểm tra role ở backend. Frontend là ứng dụng một trang, điều hướng bằng các nút sidebar nội bộ, không dùng router riêng.

## Quyền hiện tại

### Admin

- Đăng nhập/đăng xuất.
- Xem dashboard tổng quan.
- Xem danh sách người dùng.
- Thêm/sửa/xóa người dùng.
- Xem danh sách dự án.
- Xem/tạo/sửa/xóa công việc.
- Xem KPI.
- Xem thông báo.
- Dùng chatbot nội bộ.

### Manager

- Đăng nhập/đăng xuất.
- Xem dashboard.
- Xem danh sách người dùng.
- Xem/tạo/sửa/xóa công việc.
- Xem KPI.
- Xem thông báo.
- Dùng chatbot nội bộ.

### Employee

- Đăng nhập/đăng xuất.
- Xem dashboard.
- Xem thông tin cá nhân.
- Xem công việc được giao.
- Cập nhật trạng thái công việc của mình.
- Xem KPI cá nhân.
- Xem thông báo liên quan.
- Dùng chatbot nội bộ.

## Quyền bị trùng hoặc quá rộng

- Manager đang được xem nhiều dữ liệu giống Admin.
- Manager có thể truy cập form quản lý nhân viên nếu frontend chỉ kiểm tra `Admin` hoặc `Manager` chung.
- Backend đang có một số chỗ dùng cùng helper cho Admin và Manager, làm quyền quản trị tài khoản bị rộng hơn yêu cầu.

## Quyền thiếu hoặc chưa rõ

- Chưa có bảng team riêng, nên phạm vi nhóm của Manager cần suy ra từ `department`.
- Chưa có API tạo/sửa dự án riêng.
- Chưa có API export riêng; có thể export phía frontend từ dữ liệu đã được phân quyền.

## Đề xuất tối ưu

- Giữ nguyên database schema.
- Giữ nguyên API path hiện có.
- Tách helper quyền:
  - `isAdmin`: chỉ Admin.
  - `isManager`: Admin hoặc Manager.
  - `sameDepartment`: Manager chỉ thấy nhân viên/công việc cùng phòng ban.
- Frontend ẩn menu/form không thuộc quyền:
  - Admin: đầy đủ.
  - Manager: dashboard, nhân viên dạng xem, công việc, KPI nhóm, chat/thông báo.
  - Employee: dashboard cá nhân, công việc của tôi, KPI cá nhân, chat/thông báo.
- Không xóa chức năng cũ; chỉ giới hạn hiển thị và quyền ghi theo vai trò.
