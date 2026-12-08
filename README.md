- **Mục đích** Giới thiệu EduSky và hướng dẫn chạy, kiểm thử, triển khai dự án.
- **Đối tượng đọc** Thành viên mới, reviewer và người triển khai.
- **Cập nhật lần cuối** 2026-12-07
- **Owner** Nhóm EduSky

# EduSky

EduSky là nền tảng học lập trình cho sinh viên và người mới. Người học khám phá lộ trình, đọc bài Markdown, luyện Python có chấm tự động và hỏi gia sư AI trong ngữ cảnh bài đang học. Tác giả soạn bài trong khóa được giao, còn quản trị viên duyệt và phát hành nội dung.

## Tính năng trong bản pilot

| Khu vực | Luồng hiện có |
| --- | --- |
| Học tập | Danh mục khóa, bài Markdown, tiến độ theo tài khoản, Tiếp tục học, Roadmap năm cấp và bài kiểm tra đầu vào. |
| Biên tập | Phân công tác giả, lưu bản nháp trên máy chủ, gửi duyệt, yêu cầu sửa, xuất bản và khôi phục phiên bản bài học. Admin dựng Roadmap và phát hành bài tập Python cùng bộ test. |
| Thực hành | Try it cho HTML, CSS và JavaScript trong iframe. Bài tập Python dùng worker và Judge0, có test công khai và ẩn, lịch sử riêng, SSE và polling dự phòng. |
| Tutor | Spring AI gọi OpenAI, Azure OpenAI v1 hoặc API tương thích OpenAI. Backend tính bậc gợi ý, quota và điều kiện mở lời giải tác giả. |
| Tài khoản | Đăng ký, đăng nhập, xác minh email, đặt lại mật khẩu và các quyền `LEARNER`, `AUTHOR`, `ADMIN`. Khách đọc nội dung đã công khai. |

Phạm vi tiếp theo và các điều kiện nghiệm thu staging được theo dõi trong [Hiện trạng dự án](docs/PROJECT_STATUS.md).

## Chạy local

Cài **JDK 21**, **Node.js 24**, **Git** và **Docker Compose v2**. Trên Windows, dùng Docker Desktop ở chế độ Linux containers. Node.js 24 là phiên bản CI dùng để kiểm thử.

**Terminal 1** — từ thư mục gốc repo, tạo cấu hình local nếu cần và chạy backend.

~~~powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
docker compose --env-file .env -f infra/docker-compose.dev.yml up -d --wait postgres redis
Set-Location backend
.\mvnw.cmd '-Dspring-boot.run.profiles=dev' spring-boot:run
~~~

**Terminal 2** — từ thư mục gốc repo, chạy frontend.

~~~powershell
Set-Location frontend
npm ci
npm run dev
~~~

Mở [EduSky local](http://127.0.0.1:3000), chọn khóa **Python cơ bản** hoặc mở [bài học mẫu](http://127.0.0.1:3000/courses/python-co-ban/lessons/xin-chao-python). Profile `dev` nạp dữ liệu mẫu bằng Flyway. API mặc định dùng cổng `8080`. Next.js proxy `/api/v1` từ cùng origin.

~~~powershell
Invoke-RestMethod http://127.0.0.1:8080/actuator/health/readiness
Invoke-RestMethod 'http://127.0.0.1:8080/api/v1/courses?page=0&size=20'
~~~

Chạy lệnh E2E ở mục dưới để thử email, Tutor và vòng chấm Python với dữ liệu kiểm thử. Cấu hình worker Judge0 và Tutor cho môi trường kết nối dịch vụ thật nằm trong runbook. [macOS/Linux, đổi cổng và xử lý lỗi local](docs/ENVIRONMENT_SETUP.md) · [Biến môi trường staging](infra/staging.env.example)

<<<<<<< Updated upstream
## Kiến trúc và mã nguồn
=======
- Chạy trên macOS/Linux, đổi cổng, dừng DB và chạy test với PostgreSQL. [Cài đặt local](docs/ENVIRONMENT_SETUP.md) · [Kiểm thử](docs/TESTING_STRATEGY.md)
- Chạy cả backend và PostgreSQL bằng Docker Compose hoặc thử luồng tài khoản qua PowerShell. [Compose local](docs/ENVIRONMENT_SETUP.md#chạy-cả-backend-bằng-compose) · [Thử API tài khoản](docs/AUTH_SECURITY.md#thử-api-tài-khoản)
- Tích hợp và thay đổi API. [Hướng dẫn API](docs/API.md) · [OpenAPI](docs/api/openapi.yaml) · [Quy ước API](docs/API_GUIDELINES.md)
- Deploy backend trên Azure với PostgreSQL và Redis bên ngoài. [Hướng dẫn Azure](docs/AZURE_DEPLOYMENT.md) · [Triển khai và rollback](docs/DEPLOYMENT.md)
- Chạy và kiểm thử nộp bài/chấm sandbox. [Thiết lập local](docs/ENVIRONMENT_SETUP.md#sandbox-nộp-bài-và-worker) · [Trạng thái hiện tại](docs/PROJECT_STATUS.md) · [Đặc tả sandbox](docs/sandbox/)
- Hiểu module, migration và mốc triển khai. [Kiến trúc](docs/ARCHITECTURE.md) · [Cấu trúc thư mục](docs/FOLDER_STRUCTURE.md) · [Dữ liệu](docs/DATABASE.md) · [Lộ trình](docs/ROADMAP.md)
- Bắt đầu một thay đổi. [Onboarding](docs/ONBOARDING.md) · [Đóng góp](CONTRIBUTING.md) · [Hướng dẫn agent](AGENTS.md) · [Changelog](CHANGELOG.md)
- Kiểm tra mức sẵn sàng của bộ khung. [Tự rà soát và rủi ro còn lại](docs/RELEASE_READINESS.md)
>>>>>>> Stashed changes

Backend là **modular monolith** dùng Spring Boot, Java 21, PostgreSQL 16 và Flyway. API và worker dùng chung image với hai cấu hình chạy. PostgreSQL giữ trạng thái bài nộp, Redis chuyển ID đến worker và áp hạn mức. Worker gửi từng test cho Judge0 và ghi verdict về PostgreSQL. Next.js dùng TypeScript được sinh từ OpenAPI. [Sơ đồ và ranh giới module](docs/ARCHITECTURE.md) · [Luồng chấm bài](docs/sandbox/ARCHITECTURE.md)

| Thư mục | Nội dung |
| --- | --- |
| [`frontend/`](frontend/) | Next.js, React, TypeScript, Playwright và Dockerfile web |
| [`backend/`](backend/) | REST API, worker, migrations, unit test và integration test |
| [`infra/`](infra/) | Docker Compose, môi trường E2E, giám sát và khôi phục dữ liệu |
| [`docs/`](docs/) | Kiến trúc, hợp đồng API, bàn giao, vận hành và kế hoạch |

## Kiểm thử

| Phạm vi | Lệnh | Điều kiện |
| --- | --- | --- |
| Backend từ `backend/` | `.\mvnw.cmd clean verify` | PostgreSQL và Redis QA, đặt `TEST_DB_URL`, `TEST_DB_USER`, `TEST_DB_PASSWORD` và `REDIS_*` theo hướng dẫn. |
| Frontend từ `frontend/` | `npm run check` | Đã chạy `npm ci`. Gồm lint, TypeScript, unit test và production build. |
| E2E từ `frontend/` | `npx playwright install chromium`, sau đó `npm run e2e` | Docker đang chạy. Harness tự tạo PostgreSQL, Redis, Mailpit, Judge0 và Tutor giả lập, rồi dọn stack khi kết thúc. |

Khi đổi hợp đồng, chạy `npm run api:generate` từ `frontend/` và đưa type sinh lại vào cùng thay đổi với OpenAPI. [OpenAPI](docs/api/openapi.yaml) · [Thiết lập dữ liệu kiểm thử](docs/ENVIRONMENT_SETUP.md) · [Giải thích bộ E2E](infra/e2e/README.md)

## Triển khai

Runbook Azure mô tả cách build và đưa image lên ACR, thiết lập PostgreSQL và Redis qua mạng riêng, cấp secret từ Key Vault, triển khai Judge0 trên VM riêng và đổi nhà cung cấp AI. Trước khi mở pilot, chạy migration, kiểm tra restore và nghiệm thu HTTPS, SMTP, Judge0 và provider AI trên staging. [Runbook Azure](docs/AZURE_DEPLOYMENT.md) · [Staging và rollback](docs/DEPLOYMENT.md)

## Đóng góp

Đọc [hướng dẫn đóng góp](CONTRIBUTING.md) và [quy ước agent](AGENTS.md) trước khi sửa. Bắt đầu từ [bản bàn giao tích hợp](docs/CORE_BACKEND_DELIVERY.md), xem [Changelog](CHANGELOG.md) để biết hành vi mới, và giữ secret trong cấu hình môi trường riêng.
