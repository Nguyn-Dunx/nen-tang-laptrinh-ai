- **Mục đích** Theo dõi phạm vi đã triển khai và điều kiện mở pilot.
- **Đối tượng đọc** Leader, dev, frontend và QA.
- **Cập nhật lần cuối** 2026-12-20
- **Owner** Nhóm EduSky

# Hiện trạng EduSky

Backend Spring Boot dùng chung một image cho API và worker. Next.js đã nối các luồng học, thực hành và quản trị. PostgreSQL lưu dữ liệu nghiệp vụ, Redis chuyển tín hiệu chấm và áp hạn mức. Flyway V18 bổ sung sổ tay theo tài khoản. V19 thêm [UC13 và quiz](AUTHOR_ASSESSMENTS.md). [Kiến trúc](ARCHITECTURE.md) · [OpenAPI](api/openapi.yaml) · [Đối chiếu nghiệp vụ desktop](DESKTOP_ROLE_AUDIT.md)

| Module | Đã triển khai | Tiếp theo |
| --- | --- | --- |
| Khóa học và biên tập | Catalog, bài Markdown, mục lục, bookmark, ghi chú riêng, bài cần ôn, phân công tác giả, bản nháp, phản hồi duyệt và khôi phục phiên bản. Có quiz chấm trên server và khóa Python mẫu cho `dev` và `pilot`. | Nghiệm thu nội dung pilot và triển khai Blog. |
| Roadmap và tiến độ | Đồ thị năm cấp, trình dựng kéo-thả, bản nháp và phát hành, kiểm tra đầu vào và tiến độ theo node. | Biên soạn lộ trình thực tế và bổ sung node quiz. |
| Sandbox và chấm bài | Try it Web, CMS bài tập Python của Admin, kiểm tra lời giải và duyệt bài do Tác giả soạn, bộ test công khai và ẩn, worker Judge0, SSE và polling dự phòng, lịch sử riêng. | Nghiệm thu Judge0 thật và bổ sung Pyodide. |
| AI Tutor | Spring AI, trích đoạn công khai, bậc gợi ý theo lịch sử chấm, quota và quyền xem lời giải. | Đánh giá model, chi phí và chính sách dữ liệu trên provider thật. |
| Tài khoản và quản trị | Session, CSRF, giới hạn thao tác, xác minh email, đặt lại mật khẩu, quản lý vai trò học viên, tác giả và Admin. | SMTP thật, OAuth và chỉnh sửa hồ sơ cá nhân. |
| Cộng đồng | Trang luyện tập tổng hợp bài tập từ các khóa. | Q&A, bảng xếp hạng và phỏng vấn thử. |
| Vận hành | Compose dev/staging, Dockerfile API và web, readiness, metrics, kiểm thử phục hồi và runbook Azure. | Cấp hạ tầng thật, cấu hình cảnh báo và nghiệm thu staging. |

## Điều kiện mở pilot

Bản tích hợp đã qua kiểm thử với PostgreSQL, Redis, Chromium và fixture cho các dịch vụ bên ngoài. Trên staging, kiểm tra HTTPS cùng origin, SMTP và vai trò, migration và restore, cô lập Judge0, SSE và fallback qua proxy, chất lượng Tutor, hạn mức chi phí và cảnh báo. [Bàn giao tích hợp và kết quả QA](CORE_BACKEND_DELIVERY.md) · [Runbook Azure](AZURE_DEPLOYMENT.md)

PostgreSQL tiếp tục giữ bài chờ khi mất tín hiệu Redis. Worker kiểm tra quyền sở hữu lease trước khi ghi kết quả. Theo dõi tuổi hàng đợi, retry, lỗi Judge0 và CPU runner trước khi tăng số worker. [Luồng Sandbox](sandbox/ARCHITECTURE.md) · [Quan sát hệ thống](OBSERVABILITY.md)

[Bàn giao FE](FRONTEND_HANDOFF.md) · [Đề xuất ban đầu](BACKEND_HANDOFF_CORE.md) · [Lộ trình](ROADMAP.md)
