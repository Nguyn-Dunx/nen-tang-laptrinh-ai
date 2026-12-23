- **Mục đích** Chạy Spring Boot và test PostgreSQL trên máy dev.
- **Đối tượng đọc** Dev mới và reviewer cần tái lập.
- **Cập nhật lần cuối** 2026-12-23
- **Owner** Backend

# Thiết lập môi trường local

Cần Git, JDK 21, Docker với Compose v2 và Linux containers. Khi chạy Bash Wrapper trên macOS/Linux, cài `unzip` để Wrapper dùng bản ZIP đã ghim checksum. Windows dùng quick start trong [README](../README.md). Lệnh Maven chạy từ `backend/`, nên profile `dev` tìm được `../.env`.

```bash
# ✅ Từ repo root trên macOS/Linux, giữ .env nếu đã có.
test -f .env || cp .env.example .env
docker compose --env-file .env -f infra/docker-compose.dev.yml up -d --wait
cd backend
bash ./mvnw -Dspring-boot.run.profiles=dev spring-boot:run
# ❌ git add .env
```

| Biến | Cách dùng |
| --- | --- |
| `DB_NAME`, `DB_PORT` | Tên DB local và cổng host của Compose. Mặc định `learn_platform` và `5432`. |
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | Datasource. Ngoài profile `dev`, cung cấp đủ ba biến. |
| `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD` | Redis cho rate limit và hàng đợi submission. Compose dev chỉ bind Redis vào loopback. |
| `SERVER_PORT`, `SERVER_ADDRESS` | Cổng mặc định `8080`. Address của profile `dev` mặc định `127.0.0.1`. |
| `FRONTEND_ORIGINS` | Danh sách origin phân cách bằng dấu phẩy. Local mặc định localhost và 127.0.0.1 cổng 3000. |
| `SEED_ACCOUNTS_ENABLED`, `SEED_LEARNER_PASSWORD`, `SEED_AUTHOR_PASSWORD`, `SEED_ADMIN_PASSWORD` | Tạo tài khoản mẫu cho ba vai trò. Mặc định tắt, kể cả ở `dev`. Khi bật cần ba mật khẩu riêng từ 15 ký tự. |
| `TEST_DB_URL`, `TEST_DB_USER`, `TEST_DB_PASSWORD` | Datasource riêng cho integration test. |

Tạo `codelearn_test` một lần từ repo root khi dùng cấu hình mẫu. Đổi user, password và cổng theo `.env` local nếu khác.

```powershell
docker compose --env-file .env -f infra/docker-compose.dev.yml exec -T postgres createdb -U learn codelearn_test
Set-Location backend
$env:TEST_DB_URL = 'jdbc:postgresql://127.0.0.1:5432/codelearn_test'
$env:TEST_DB_USER = 'learn'
$env:TEST_DB_PASSWORD = [System.Net.NetworkCredential]::new("", (Read-Host "DB_PASSWORD trong .env" -AsSecureString)).Password
$env:REDIS_HOST = '127.0.0.1'
$env:REDIS_PORT = '6379'
$env:REDIS_PASSWORD = [System.Net.NetworkCredential]::new("", (Read-Host "REDIS_PASSWORD trong .env" -AsSecureString)).Password
.\mvnw.cmd verify
```

Trên macOS/Linux, export các biến `TEST_DB_*` và `REDIS_*` tương ứng rồi chạy `bash ./mvnw verify`. Dùng PostgreSQL và Redis local dành cho phát triển. Nếu cổng DB bị chiếm, đổi `DB_PORT` và URL test. Nếu readiness lỗi, xem `docker compose --env-file .env -f infra/docker-compose.dev.yml ps` và log Flyway. Dừng API bằng `Ctrl+C`. Từ repo root, chạy `docker compose --env-file .env -f infra/docker-compose.dev.yml down` để giữ volume.

## Tài khoản mẫu

Dùng [bộ demo local](../README.md#nạp-bộ-demo-mở-rộng) để tạo ba tài khoản có mật khẩu ngẫu nhiên kèm khóa học Web. Tài khoản có đuôi `@edusky.example.test`. Chỉ lưu thông tin đăng nhập trong `.local/`.

Nếu cần khởi tạo tài khoản khi API khởi động, đặt `SEED_ACCOUNTS_ENABLED=true` và cung cấp đủ ba mật khẩu riêng qua biến môi trường. API tạo `learner@edusky.test`, `author@edusky.test` và `admin@edusky.test` khi email chưa tồn tại. Tắt biến sau khi tạo. Đổi mật khẩu hoặc khóa các tài khoản cũ đã dùng mật khẩu mẫu công khai. Tắt seed không thu hồi tài khoản đã tồn tại.

## Sandbox: nộp bài và worker

Compose dev khởi động PostgreSQL và Redis. API trong profile `dev` nhận submission và đưa ID vào Redis; chạy API không tự chạy mã học viên. Worker là tiến trình riêng, profile `worker`, và cần kết nối tới một Judge0 đã được dựng trong môi trường cô lập.

Flyway V7 cấp đủ giới hạn Sandbox ở cả môi trường ngoài `dev` và giữ giá trị đã tùy chỉnh. V8 thêm lease cho worker. Khởi động API và áp xong migration trước khi bật worker.

Không khởi động worker trỏ tới Judge0 dùng chung hoặc production để thử mã tùy ý. Chưa xác minh Judge0 thật, cô lập mạng/tài nguyên, hay các bài nghiệm thu N2/N4; hiện CI và test local chỉ dùng HTTP stub an toàn.

Worker cần các biến `DB_URL`, `DB_USER`, `DB_PASSWORD`, `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, `JUDGE0_BASE_URL` và `JUDGE0_PYTHON_LANGUAGE_ID`. Chỉ đặt `JUDGE0_AUTH_TOKEN` nếu Judge0 yêu cầu. Chạy riêng trong terminal đã được cấu hình các biến môi trường:

```bash
cd backend
bash ./mvnw -Dspring-boot.run.profiles=worker spring-boot:run
```

Submission API hỗ trợ SSE tại `GET /api/v1/submissions/{submissionId}/events`. FE dùng polling dự phòng khi stream đóng hoặc không kết nối được. [OpenAPI](api/openapi.yaml)

### Thử nộp bài từ một bài học

Chạy backend với profile `dev` và dùng terminal PowerShell khác. Thực hiện bước đăng ký hoặc đăng nhập để có `$accountSession` theo [hướng dẫn tài khoản](AUTH_SECURITY.md#thử-api-tài-khoản). Chạy các lệnh sau trong cùng terminal với phiên đó, trước bước đăng xuất.

```powershell
$api = 'http://127.0.0.1:8080/api/v1'
$lessonUrl = "$api/courses/python-co-ban/lessons/dieu-kien"
Invoke-RestMethod $lessonUrl | Select-Object title, previousLessonSlug, nextLessonSlug
$exercises = Invoke-RestMethod "$lessonUrl/exercises"
$exerciseId = $exercises[0].id
Invoke-RestMethod "$api/exercises/$exerciseId"

$csrf = Invoke-RestMethod "$api/auth/csrf" -WebSession $accountSession
$submission = @{
    language = 'python'
    source_code = 'print("PASS" if int(input()) >= 5 else "RETRY")'
} | ConvertTo-Json
$receipt = Invoke-RestMethod "$api/exercises/$exerciseId/submissions" -Method Post `
    -WebSession $accountSession -Headers @{'X-CSRF-TOKEN' = $csrf.token} `
    -ContentType 'application/json' -Body $submission
Invoke-RestMethod "$api/submissions/$($receipt.submission_id)" -WebSession $accountSession
```

Trên dữ liệu mẫu mới, bài `dieu-kien` có một bài tập với hai test công khai. API nộp bài trả `202` và `submission_id`. Nếu chỉ chạy API, trạng thái là `QUEUED`. Khi worker và Judge0 hoạt động, gọi lại lệnh cuối để xem `DONE`, `ACCEPTED` và điểm `100`. Luồng kiểm thử tự động dùng Judge0 stub để xác minh hành vi tích hợp.

## Chạy cả backend bằng Compose

Từ repo root có `.env`, bật profile `app` để build và khởi động cả backend. Cách này dùng JDK trong Docker image. Nếu backend chạy bằng Maven Wrapper đã chiếm cổng, dừng tiến trình đó hoặc đổi `SERVER_PORT` trong `.env` trước khi chạy.

```powershell
docker compose --env-file .env -f infra/docker-compose.dev.yml --profile app up -d --build
Invoke-RestMethod http://127.0.0.1:8080/actuator/health/readiness
docker compose --env-file .env -f infra/docker-compose.dev.yml --profile app down
```

Chờ readiness báo `UP` sau khi backend khởi động và áp migration. Thay `8080` trong URL nếu đã đổi `SERVER_PORT`.

[Biến mẫu](../.env.example) · [Kiểm thử](TESTING_STRATEGY.md) · [Deploy](DEPLOYMENT.md)

## Checklist

- [ ] Local dùng profile `dev` và readiness báo `UP`.
- [ ] DB test tách DB phát triển và `.env` không vào Git.
