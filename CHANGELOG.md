- **Mục đích** Ghi thay đổi đáng chú ý cho người dùng, bên tích hợp và vận hành.
- **Đối tượng đọc** Dev, bên tích hợp và người chuẩn bị release.
- **Cập nhật lần cuối** 2026-12-23
- **Owner** Backend

# Changelog

## [Unreleased]

### Added

- Giao diện co giãn theo cửa sổ trình duyệt: khung trang và cỡ chữ tăng dần từ 1280px, thư viện và thực hành thêm cột trên màn hình lớn.
- Mười khóa học mẫu với 40 bài và 108 câu quiz (HTML, CSS, JavaScript, Git, Linux, SQL, Java, HTTP, xử lý dữ liệu và thuật toán với Python), nạp khi bật profile `pilot`.
- Trang chủ có ví dụ CSS tương tác và danh sách khóa lấy từ API. Góc học tập có hướng dẫn lần đầu, kế hoạch cá nhân, gợi ý học tiếp, lịch 13 tuần và chuỗi ngày học.
- Ôn riêng câu sai, tổng kết sau khi hoàn thành bài và tự lưu nháp Python/Web trên trình duyệt. [Cách kiểm tra](README.md#thử-trải-nghiệm-học-cá-nhân)
- Flyway V22 thêm kế hoạch và ngày chấm quiz. Dữ liệu trước V22 chỉ có ngày làm gần nhất của từng phiên bản quiz.

- Caddy đưa `/api/v1` thẳng tới API, giới hạn body, chặn `/actuator`, thêm header bảo mật và giữ request khi container khởi động lại. Hạn mức tài khoản trên VPS tính theo IP thật của người dùng.
- CI/CD deploy lên VPS qua SSH và GHCR, sao lưu trước khi cập nhật và tự quay lại bản cũ khi lỗi. Thay workflow Azure Container Apps.
- [Compose cho VPS 2 vCPU, 4 GB RAM](docs/VPS_DEPLOYMENT.md) với HTTPS, giới hạn bộ nhớ, healthcheck và xoay log. Image backend tách lớp để bản cập nhật nhỏ hơn.
- Giới hạn bốn phép băm mật khẩu chạy cùng lúc để nhiều lượt đăng nhập dồn dập không làm API hết bộ nhớ.
- Góc học tập có mục tiêu tuần theo giờ Việt Nam và danh sách quiz cần ôn. Flyway V21 lưu mục tiêu cho từng tài khoản.
- Thư viện có tìm kiếm không dấu và bộ lọc. Trang đọc có chế độ tập trung, chỉnh cỡ chữ, tô màu cú pháp và sao chép mã.
- [Bộ demo local](README.md#nạp-bộ-demo-mở-rộng) bổ sung ba vai trò với mật khẩu ngẫu nhiên, 12 bài Web tương tác và 24 câu quiz.
- Khởi tạo tài khoản `LEARNER`, `AUTHOR` và `ADMIN` khi bật `SEED_ACCOUNTS_ENABLED` và cung cấp ba mật khẩu riêng. Mặc định tắt trên mọi profile. Tài khoản đã có giữ nguyên mật khẩu.
- [UC13 và quiz cuối bài](docs/AUTHOR_ASSESSMENTS.md) với phân công, kiểm tra lời giải Python qua worker, duyệt riêng và lưu điểm theo phiên bản quiz. Flyway V19 bổ sung dữ liệu biên tập và kết quả quiz.
- Sổ tay cá nhân cho từng bài học với dấu trang, ghi chú văn bản, phím tắt lưu và cảnh báo khi bản ở tab khác đã thay đổi. Flyway V18 thêm bảng `lesson_notebook`.
- Bộ tài liệu kiến trúc, phát triển và vận hành cho backend.
- Đăng ký và đăng nhập bằng email, xem hồ sơ và đăng xuất bằng phiên lưu trong PostgreSQL.
- Cấu hình format, lint, kiểm tra Conventional Commit và đóng gói backend bằng Docker.
- Sandbox Python gồm API bài tập, nộp bài, polling, lịch sử, Redis và worker Judge0.
- Quản trị viên có thể biên tập khóa và bài nháp, sắp xếp bài, xuất bản và thu hồi. Khóa Python mẫu có sáu bài, 18 câu quiz và sáu bài tập khi cài mới với profile `dev` hoặc `pilot`.
- API bài học trả bài trước, bài sau và hỗ trợ tìm bài tập theo slug thông qua endpoint riêng.
- Tiến độ bài học theo tài khoản, Tiếp tục học và roadmap công khai theo thứ tự bài đã xuất bản.
- Mục **Bài cần ôn** trong Góc học tập hiển thị các bài tập công khai đã chấm nhưng chưa đạt, kèm kết quả gần nhất, liên kết ôn lý thuyết và nút làm lại. [API theo tài khoản](docs/api/openapi.yaml) chỉ đọc lịch sử nộp bài.
- Hạn mức thao tác tài khoản, xác minh email, đặt lại mật khẩu và thu hồi phiên cũ.
- Gợi ý Tutor theo trích đoạn bài học công khai và verdict của chủ bài nộp. Spring AI hỗ trợ OpenAI, Azure OpenAI v1 và API tương thích OpenAI. Backend kiểm soát quota và điều kiện xem lời giải.
- Cấu hình staging, metrics có bearer token, quy tắc cảnh báo, diễn tập restore và bộ E2E Chromium với worker stub.
- Quy trình phân công tác giả, gửi duyệt, phát hành và khôi phục bài học. Roadmap có bản nháp, bài kiểm tra đầu vào và tiến độ theo node.
- CMS bài tập Python cho Admin với test công khai và ẩn. FE theo dõi trạng thái qua SSE và dùng polling dự phòng.
- Image web Next.js standalone và runbook triển khai Azure.

### Fixed

- Flyway cấp mặc định Sandbox ngoài profile dev và giữ cấu hình đã tùy chỉnh.
- Worker giới hạn body Judge0 trước khi giải mã, và gia hạn lease theo từng test case để tránh recovery nhầm.
- Profile `worker` tắt web server, tránh trùng cổng khi API và worker thừa hưởng cùng `SERVER_PORT`.
- Frontend giữ định dạng gốc của bộ sinh OpenAPI và xử lý request email trả `202` với body rỗng.

### Security

- UC10 giới hạn kết quả riêng của test ẩn ở trạng thái đạt/chưa đạt. Các trường `verdict`, `time_ms`, `memory_kb` và dữ liệu vào/ra của test ẩn là `null`. Client dùng `passed` cho từng test ẩn. Kết quả tổng bài nộp giữ nguyên.

## Quy ước ghi mục

Đưa thay đổi đáng chú ý vào `Unreleased`, chia theo nhóm có nội dung: `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, `Security`. Khi phát hành, tạo mục `[version] - YYYY-MM-DD` theo tag thực, phiên bản mới ở trên. Thêm link so sánh khi có đủ tag để truy vết. [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) · [Git workflow](docs/GIT_WORKFLOW.md) · [Deploy](docs/DEPLOYMENT.md)

Ví dụ minh họa, chỉ ghi mục tương ứng khi thay đổi đã có.

```text
✅ - API danh mục trả 400 khi size lớn hơn 50.
   Kiểm tra: Invoke-RestMethod 'http://127.0.0.1:8080/api/v1/courses?size=51'
❌ - Sửa CatalogController.java.
```

## Checklist

- [ ] Mỗi mục nêu hành vi hoặc tác động.
- [ ] Phiên bản và ngày phát hành khớp tag thật.
