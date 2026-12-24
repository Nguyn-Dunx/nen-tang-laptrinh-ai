# Báo cáo thực hành mô phỏng Git merge conflict

- **Dự án:** EduSky – nền tảng học lập trình tích hợp AI
- **Ngày thực hiện:** 2026-12-24
- **Phạm vi:** Thực hành Git cục bộ; không push, không sửa `master`, không thay đổi cấu hình chạy thật

## Mục tiêu

Mô phỏng tình huống hai nhánh phát triển cùng sửa một dòng, nhận diện conflict, thống nhất nội dung cần giữ và hoàn tất merge bằng commit.

## Kịch bản

Tạo file lab `docs/conflict-lab.txt` với giá trị ban đầu `API_PORT=8080`, rồi tạo hai nhánh từ cùng điểm xuất phát:

| Nhánh | Thay đổi |
| --- | --- |
| `lab/feature-a` | `API_PORT=8081` |
| `lab/feature-b` | `API_PORT=8082` |

Merge `lab/feature-a` vào `lab/conflict-base` trước. Khi merge tiếp `lab/feature-b`, Git báo `CONFLICT (content)` tại `docs/conflict-lab.txt`, vì cả hai nhánh sửa cùng một dòng.

## Cách giải quyết

Đối chiếu hai thay đổi và chọn `API_PORT=8081` làm giá trị được chấp nhận cho bài lab. Xóa các conflict marker, stage file và tạo commit:

```text
docs(lab): resolve conflicting API port
```

Giá trị sau khi giải quyết:

```text
API_PORT=8081
```

Đây là quyết định minh họa trong bài lab, không phải cấu hình được áp dụng cho môi trường EduSky.

## Kết quả và kiểm tra

- Conflict đã được tái hiện thực tế rồi giải quyết thành công.
- `git diff --cached --check` không phát hiện lỗi whitespace trước commit.
- Worktree sạch sau khi commit trên `lab/conflict-base`.
- `master` vẫn ở commit `7bc3838`; `origin/master` cũng ở `7bc3838`.
- Không chạy build/test ứng dụng vì thay đổi chỉ nằm trong file lab, không sửa mã nguồn.
- Không push nên không có CI GitHub chạy; bài lab này xác nhận thao tác merge cục bộ, không thay thế kiểm tra CI/PR.

## Lịch sử nhánh làm bằng chứng

| Nhánh/commit | Commit |
| --- | --- |
| `lab/conflict-base` – thêm file ban đầu | `63da3a0` |
| `lab/feature-a` – đặt cổng 8081 | `e7ca639` |
| `lab/feature-b` – đặt cổng 8082 | `052ad47` |
| `lab/conflict-base` – giải quyết conflict | `7204fb6` |

Các nhánh lab được giữ cục bộ để xem lại. Dùng lệnh sau để xem đồ thị:

```powershell
git log --oneline --graph --decorate --all
```

## Bài học rút ra

Conflict không tự quyết định giá trị nào đúng. Thành viên cần kiểm tra yêu cầu, trao đổi với người sở hữu thay đổi, chỉnh file để bỏ toàn bộ marker, rồi kiểm tra diff trước khi commit. Với bài tập DevOps đầy đủ, nên bổ sung PR, review và CI xanh; không nên đưa giá trị giả của bài lab vào cấu hình staging/production.
