- **Mục đích** Chạy EduSky trên máy cá nhân, thử các vai trò và chọn cấu hình triển khai.
- **Đối tượng đọc** Thành viên dự án, người đánh giá và người vận hành.
- **Cập nhật lần cuối** 2026-12-23
- **Owner** Nhóm EduSky

# EduSky · Nền tảng học lập trình tích hợp AI

EduSky giúp người mới học lập trình đi từ một bài học ngắn đến bài tập có phản hồi. Trong Góc học tập, học viên đặt mục tiêu tuần, tiếp tục bài đang học và ôn lại quiz còn sai. Họ có thể thử HTML, CSS và JavaScript ngay trong trình duyệt, chạy Python qua Judge0 và hỏi gia sư AI khi đã kết nối dịch vụ. Tác giả soạn nội dung theo khóa được giao. Admin kiểm duyệt trước khi phát hành.

**[Chạy local](#chạy-local) · [Tài khoản và bài học mẫu](#nạp-bộ-demo-mở-rộng) · [Thử các vai trò](#thử-các-vai-trò) · [Phát triển](#phát-triển) · [Kiểm thử](#kiểm-thử) · [Triển khai](#triển-khai)**

| Chế độ | Dùng được | Cần chuẩn bị |
| --- | --- | --- |
| Demo local | Khóa Python, roadmap, tài khoản, quiz, tiến độ, sổ tay, Playground HTML/CSS/JS và biên tập | Docker Desktop và mã nguồn |
| Kiểm thử tích hợp | Email, Tutor, quy trình duyệt và chấm bài với dịch vụ giả lập | Docker, Node.js 24 và Chromium của Playwright |
| Kết nối dịch vụ thật | Chạy Python, chấm bài, kiểm tra lời giải tác giả, Tutor và email | Worker, Judge0 cô lập, API của nhà cung cấp AI và SMTP tùy tính năng |

## Chạy local

**Windows · PowerShell · Docker Desktop ở chế độ Linux containers.** Docker build cả Java và Next.js. Bạn không cần cài JDK, Node.js hay có API key để thử luồng học. Lần đầu cần Internet để tải image và dependency.

### 1. Mở thư mục gốc

Nếu đã có repo, mở PowerShell tại thư mục chứa `README.md`, `backend/`, `frontend/` và `infra/`. Nếu tải mới, chạy hai lệnh sau.

~~~powershell
git clone https://github.com/Nguyn-Dunx/nen-tang-laptrinh-ai.git
Set-Location nen-tang-laptrinh-ai
~~~

### 2. Khởi động dữ liệu và API

Chạy các khối lệnh sau **trong cùng cửa sổ PowerShell**. Dự án Compose `edusky-demo` có volume PostgreSQL riêng. Các cổng chỉ mở trên máy local. Hai cổng dữ liệu được đổi để tránh trùng với PostgreSQL và Redis đã cài trên máy.

~~~powershell
docker compose version
if (-not (Test-Path .env)) { Copy-Item .env.example .env }

$env:DB_PORT = "15432"
$env:REDIS_PORT = "16379"
$env:SERVER_PORT = "8080"
$dc = @("-p", "edusky-demo", "--env-file", ".env", "-f", "infra/docker-compose.dev.yml", "--profile", "app")
docker compose @dc up -d --build --wait
if ($LASTEXITCODE -ne 0) { throw "Docker Compose failed" }

$ready = $false
foreach ($attempt in 1..60) {
    try {
        $ready = (Invoke-RestMethod "http://127.0.0.1:8080/actuator/health/readiness" -TimeoutSec 3).status -eq "UP"
    } catch { $ready = $false }
    if ($ready) { break }
    Start-Sleep -Seconds 2
}
if (-not $ready) { docker compose @dc logs --tail 60 backend; throw "API not ready" }
"API ready"
~~~

Chờ `API ready`. Profile `dev` chạy Flyway và nạp khóa Python mẫu. Lệnh trên giữ nguyên file `.env` đã có. Nếu dùng cấu hình tùy chỉnh, kiểm tra `FRONTEND_ORIGINS` có `http://127.0.0.1:3000`.

### 3. Khởi động web

~~~powershell
docker build --build-arg BACKEND_URL=http://backend:8080 -t edusky-demo-web:local ./frontend
if ($LASTEXITCODE -ne 0) { throw "Web build failed" }
docker run -d --name edusky-demo-web --network edusky-demo_default -p 127.0.0.1:3000:3000 edusky-demo-web:local
~~~

Mở **[EduSky trên máy bạn](http://127.0.0.1:3000)**. Dùng cùng địa chỉ `127.0.0.1` trong suốt phiên đăng nhập. Trình duyệt gọi `/api/v1` qua Next.js. Địa chỉ `http://backend:8080` chỉ dùng bên trong mạng Docker và phải được truyền khi build web.

~~~powershell
# Kiểm tra API qua chính web. Kết quả cần có slug python-co-ban.
(Invoke-RestMethod "http://127.0.0.1:3000/api/v1/courses?page=0&size=20").items |
    Select-Object title, slug
~~~

> **Dịch vụ trong bản demo** · Compose dev chạy PostgreSQL, Redis và API. Web chạy riêng ở bước 3. Compose dev mặc định tắt nộp bài và chạy thử Python. Playground Web và quiz vẫn dùng được. Khi thiếu worker, tránh gửi yêu cầu kiểm tra lời giải của tác giả. Tutor và gửi email mặc định tắt.
>
> **Lộ trình và Blog** · Sau khi nạp dữ liệu, xem [quy trình demo P1](docs/LOCAL_PILOT.md) để thử [biên tập lộ trình nghề nghiệp](http://127.0.0.1:3000/admin/roadmaps), bài kiểm tra đầu vào, mục tiêu học tập và năm bài Blog. Hai sơ đồ thực hành Web và Python nằm trong khóa học tương ứng.


### 4. Dừng và mở lại

Dừng bốn container, giữ tài khoản và tiến độ. Chạy được từ cửa sổ PowerShell mới.

~~~powershell
docker stop edusky-demo-web edusky-demo-backend-1
docker stop edusky-demo-redis-1 edusky-demo-postgres-1
~~~

Mở lại khi chưa đổi mã nguồn. Chờ PostgreSQL và Redis báo `healthy` trước khi khởi động API.

~~~powershell
docker start edusky-demo-postgres-1 edusky-demo-redis-1
docker ps --filter "name=edusky-demo"
~~~

Khi cả hai service đã báo `healthy`, chạy tiếp.

~~~powershell
docker start edusky-demo-backend-1 edusky-demo-web
~~~

Đợi [API readiness](http://127.0.0.1:8080/actuator/health/readiness) trả `UP` rồi mở [EduSky](http://127.0.0.1:3000). Trong lúc Spring Boot khởi động, có thể cần tải lại trang readiness sau vài giây.

Sau khi cập nhật mã nguồn, chạy lại bước 2. Nếu web thay đổi, chạy `docker rm -f edusky-demo-web` để thay riêng container web rồi chạy bước 3. Tránh `down -v` nếu cần giữ dữ liệu.

## Thử các vai trò

### Nạp bộ demo mở rộng

Giữ `SEED_ACCOUNTS_ENABLED=false` (mặc định) khi dùng script này. [Tính năng tạo tài khoản khi khởi động API](docs/ENVIRONMENT_SETUP.md#tài-khoản-mẫu) dùng nhóm tài khoản riêng và không nạp khóa Web.

Sau khi API ở bước 2 trả `UP`, chạy tại thư mục gốc trên máy có Node.js 24.15 trở lên và Docker CLI.

~~~powershell
node infra/demo/seed.mjs
~~~

Script chỉ kết nối container PostgreSQL của project `edusky-demo`. Mật khẩu ngẫu nhiên theo máy nằm trong `.local/edusky-demo-accounts.json`. Giữ file này trên máy, không đưa lên Git. Dùng [trang đăng nhập](http://127.0.0.1:3000/login) với một trong ba email sau.

| Vai trò | Email | Nơi bắt đầu |
| --- | --- | --- |
| Học viên | `learner@edusky.example.test` | [Góc học tập](http://127.0.0.1:3000/dashboard) |
| Tác giả | `author@edusky.example.test` | [Soạn bài và quiz](http://127.0.0.1:3000/author/assessments) |
| Admin | `admin@edusky.example.test` | [Quản trị khóa học](http://127.0.0.1:3000/admin/courses) |

Sau migration V29 và seed đầy đủ, bộ dữ liệu local gồm **10 khóa, 132 bài học, 132 quiz (156 câu)** và **40 bài lập trình Python với 158 test case**. Hai khóa Web cơ bản và Python cơ bản có 20 bài mỗi khóa. [Năm lộ trình nghề nghiệp](http://127.0.0.1:3000/roadmaps) bổ sung 80 tình huống có quiz và 20 bài lập trình theo bậc. Admin có thể [chuyển lộ trình giữa hai môi trường](docs/LOCAL_PILOT.md#chuyển-lộ-trình-giữa-hai-môi-trường) bằng tệp JSON. Xem [quy tắc tính tiến độ và cách thử](docs/LOCAL_PILOT.md#dữ-liệu-nghề-nghiệp). Script chỉ thêm dữ liệu còn thiếu, dừng khi có xung đột tài khoản hoặc vị trí bài pilot. Không dùng volume demo cho môi trường công khai.

Khi cả giao diện cổng 3000 và API cổng 8080 đều chạy trên máy, cài dependency trong frontend và xuất bản mẫu tại repo root. Các lệnh này dùng tài khoản demo và dữ liệu local.

~~~powershell
npm ci --prefix frontend
npx --prefix frontend playwright install chromium
node frontend/scripts/publish-local-path.mjs
node frontend/scripts/publish-local-blog.mjs
node frontend/scripts/check-local-pilot.mjs
~~~

Xem [hướng dẫn kiểm tra P1](docs/LOCAL_PILOT.md) để thử biên tập Blog, kiểm tra lộ trình, bật streaming AI và cấu hình Google/GitHub.


Thử đặt mục tiêu tuần trong [Góc học tập](http://127.0.0.1:3000/dashboard), sau đó mở [bài JavaScript](http://127.0.0.1:3000/courses/javascript-can-ban/lessons/su-kien#vi-du), bấm **Chạy thử** rồi tương tác với nút trong khung kết quả. Bấm **Hoàn thành bài học** để ghi nhận tiến độ. Mục **Quiz cần ôn** hiển thị tối đa 5 quiz hiện hành còn câu sai ở lần làm gần nhất, dù trước đó đã đạt điểm tối đa.

### Thử trải nghiệm học cá nhân

1. Mở [trang chủ](http://127.0.0.1:3000/), đổi màu, độ bo góc hoặc góc xoay trong `robot.css`. Ví dụ chạy ngay trên trình duyệt, không cần tài khoản.
2. Sau khi đăng ký, chọn khóa, kinh nghiệm và mục tiêu tại [Góc học tập](http://127.0.0.1:3000/dashboard). Có thể chọn **Để sau** và mở lại bằng **Tạo kế hoạch**. Người mới học theo thứ tự. Người đã học cơ bản được ưu tiên bài dở gần nhất. Mục tiêu luyện tập ưu tiên bài code chưa đạt. Nếu có quiz cần ôn trong khóa đã chọn, hệ thống gợi ý ôn trước khi sang bài lý thuyết.
3. Chấm quiz, mở **Ôn câu sai** rồi trả lời lại. Hệ thống giữ các đáp án đúng và chấm lại toàn bộ quiz. Khi hoàn thành bài học, xem phần tổng kết để biết mục tiêu, điểm quiz và số bài code đã đạt.
4. Thử đóng tab sau khi sửa Python hoặc mã Web rồi mở lại trên cùng trình duyệt. Khi đã đăng nhập, bản nháp nằm trong `localStorage` và bị xóa khi đăng xuất. Khách chỉ giữ nháp trong tab. Nếu trình duyệt chặn lưu trữ, bản nháp chỉ còn trong bộ nhớ. Không nhập khóa API hay mật khẩu vào trình soạn thảo. Không có đồng bộ nháp giữa thiết bị.
5. Xem lịch 13 tuần trên dashboard. Mỗi bài được tính một lần trong ngày khi hoàn thành lần đầu, chấm quiz hoặc có bài nộp được chấm. Hoạt động tính theo giờ Việt Nam. Nếu hôm nay chưa học, chuỗi vẫn được giữ đến hết ngày khi hôm qua có học. Mục tiêu tuần chỉ tính bài hoàn thành lần đầu.

### Khách và Học viên

1. Mở [Python cơ bản](http://127.0.0.1:3000/courses/python-co-ban). Dữ liệu mẫu cài mới có **6 bài học, 18 câu quiz và 6 bài tập Python**. Khách có thể đọc bài và dùng [Playground web](http://127.0.0.1:3000/playground).
2. [Tạo tài khoản](http://127.0.0.1:3000/register) với mật khẩu từ 15 đến 128 ký tự. Tài khoản mới có vai trò `LEARNER`.
3. Mở [Rẽ nhánh với if và else](http://127.0.0.1:3000/courses/python-co-ban/lessons/dieu-kien). Ghi chú, đánh dấu bài, chọn đủ ba đáp án rồi bấm **Chấm quiz**. Đọc giải thích, làm lại và tải lại trang để kiểm tra điểm cao nhất.
4. Bấm **Hoàn thành bài học** rồi mở [Góc học tập](http://127.0.0.1:3000/dashboard). Điểm quiz và trạng thái hoàn thành được lưu độc lập.

### Tác giả và Admin

Nếu đã nạp bộ demo mở rộng, dùng hai tài khoản mẫu và bỏ qua bước cấp quyền. Nếu muốn tự tạo Admin trên DB demo trống, đăng ký `admin-demo@example.test` bằng mật khẩu tự chọn rồi đăng xuất. Chỉ chạy lệnh dưới đây cho tài khoản demo do bạn vừa tạo. Với staging, dùng [quy trình cấp Admin đã xác minh](docs/AZURE_DEPLOYMENT.md).

~~~powershell
@'
UPDATE account
SET role = 'ADMIN'
WHERE email = 'admin-demo@example.test' AND role = 'LEARNER'
RETURNING id, role;
'@ | docker exec -i edusky-demo-postgres-1 sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
~~~

Kiểm tra kết quả `UPDATE 1` rồi đăng nhập lại. Nếu trả `UPDATE 0`, kiểm tra email và vai trò trước khi tiếp tục.

1. Đăng ký một tài khoản thứ hai trong cửa sổ riêng tư. Admin mở [Người dùng](http://127.0.0.1:3000/admin/users), cấp quyền `AUTHOR` rồi [phân công khóa Python](http://127.0.0.1:3000/admin/courses/python-co-ban).
2. Tác giả đăng nhập lại, mở [Bài tập và quiz](http://127.0.0.1:3000/author/assessments), tạo quiz, lưu nháp và gửi duyệt.
3. Admin mở [Hàng đợi duyệt](http://127.0.0.1:3000/admin/reviews/assessments). Thử yêu cầu sửa kèm nhận xét. Sau khi Tác giả gửi lại, chọn **Phê duyệt** rồi **Xuất bản**. Học viên tải lại bài để nhận quiz mới.
4. Với bài Python, worker phải xác nhận lời giải qua cả test công khai và test ẩn trước khi gửi duyệt. Xem [quy trình UC13 và quiz](docs/AUTHOR_ASSESSMENTS.md).

## Xử lý lỗi thường gặp

| Hiện tượng | Cách kiểm tra |
| --- | --- |
| Docker không kết nối được | Mở Docker Desktop, chọn Linux containers và kiểm tra `docker info`. |
| Cổng đã được dùng | Kiểm tra `Get-NetTCPConnection -State Listen -LocalPort 3000,8080,15432,16379 -ErrorAction SilentlyContinue`. Đổi cổng host bị trùng ở bước 2 hoặc 3. Nếu đổi cổng web, cập nhật `FRONTEND_ORIGINS` và khởi động lại API. |
| Tên `edusky-demo-web` đã tồn tại | Dùng bước 4 để mở lại container đã tạo. Chỉ tạo lại web khi cần build bản mới. |
| Web mở được nhưng không có khóa | Kiểm tra `docker logs --tail 60 edusky-demo-backend-1`, readiness và lệnh kiểm tra proxy ở bước 3. Kiểm tra cả tên mạng lẫn `BACKEND_URL` khi build. |
| Không thấy quiz | Đăng nhập, kiểm tra bài đã xuất bản. Seed giữ nguyên bài mẫu đã được sửa hoặc có nháp. Xem [quy tắc nâng cấp](docs/AUTHOR_ASSESSMENTS.md). |
| Chấm mã chờ lâu | Kiểm tra profile `worker`, kết nối DB, Redis, Judge0 và ID Python. Xem [hướng dẫn worker](docs/ENVIRONMENT_SETUP.md#sandbox-nộp-bài-và-worker). |

## Kiến trúc

Backend là [modular monolith](docs/adr/0001-modular-monolith.md). API và [worker](docs/adr/0002-sandbox-worker-and-queue.md) dùng chung một image Spring Boot, chạy ở hai tiến trình riêng. PostgreSQL lưu trạng thái nghiệp vụ. Redis chuyển ID và quản lý hạn mức. Worker lấy yêu cầu kiểm tra lời giải của Tác giả trực tiếp từ PostgreSQL.

~~~mermaid
flowchart LR
    Browser["Trình duyệt"] --> Web["Next.js · React · TypeScript"]
    Web -->|/api/v1| API["Spring Boot · Java 21"]
    API --> DB[("PostgreSQL 16")]
    API --> Cache[("Redis 7")]
    API -.->|Spring AI| Tutor["API gia sư"]
    API -.-> Mail["SMTP"]
    Cache -.-> Worker["Worker chấm bài"]
    Worker -.-> DB
    Worker -.-> Judge["Judge0 trên máy cô lập"]
~~~

Các đường nét đứt cần cấu hình bổ sung. Học viên có thể chạy thử tối đa ba ví dụ công khai trước khi nộp. Bài nộp chính thức được chấm cả test ẩn, có lịch sử và hạn mức. Trình duyệt nhận kết quả qua SSE hoặc polling. Backend quyết định bậc gợi ý AI theo lịch sử chấm.

| Thư mục | Nội dung |
| --- | --- |
| [frontend/](frontend/) | Giao diện Next.js, API types sinh từ OpenAPI và Playwright |
| [backend/](backend/) | Spring Boot, Spring AI, Flyway, API và worker |
| [infra/](infra/) | Compose dev, staging, E2E, giám sát và khôi phục |
| [docs/](docs/) | [Kiến trúc](docs/ARCHITECTURE.md), [dữ liệu](docs/DATABASE.md), [OpenAPI](docs/api/openapi.yaml) và [hiện trạng](docs/PROJECT_STATUS.md) |

## Phát triển

Dùng **JDK 21**, **Node.js 24** và Docker khi cần sửa mã. Dừng bản demo ở bước 4 trước để giải phóng cổng. Các lệnh bên dưới dùng lại dữ liệu `edusky-demo`. Mở hai terminal mới ở thư mục gốc sau khi đã tạo `.env`.

**Terminal 1 · API**

~~~powershell
$env:DB_PORT = "15432"
$env:REDIS_PORT = "16379"
$env:SERVER_PORT = "8080"
docker compose -p edusky-demo --env-file .env -f infra/docker-compose.dev.yml up -d --wait postgres redis
Set-Location backend
.\mvnw.cmd '-Dspring-boot.run.profiles=dev' spring-boot:run
~~~

**Terminal 2 · Web**

~~~powershell
Set-Location frontend
$env:BACKEND_URL = "http://127.0.0.1:8080"
npm ci
npm run dev
~~~

Dừng hai tiến trình bằng `Ctrl+C`. Dừng hai container dữ liệu bằng `docker stop edusky-demo-redis-1 edusky-demo-postgres-1`. [Cài đặt trên macOS và Linux](docs/ENVIRONMENT_SETUP.md)

### Dịch vụ tùy chọn

| Tính năng | Cách bật |
| --- | --- |
| Python | Sau khi API migrate xong, chạy thêm profile `worker`. Đặt `SANDBOX_SUBMISSIONS_ENABLED=true` trên API sau khi kiểm tra worker. Truyền `DB_URL`, thông tin DB và Redis, `JUDGE0_BASE_URL`, `JUDGE0_PYTHON_LANGUAGE_ID` và token nếu cần. [Cấu hình worker](docs/ENVIRONMENT_SETUP.md#sandbox-nộp-bài-và-worker) |
| Tutor | Admin có thể nhập API key trong Cấu hình → AI Tutor với Compose dev, staging và VPS. [Khóa tự sinh và sao lưu](docs/VPS_DEPLOYMENT.md#khóa-bảo-vệ-ai-tutor). Nếu dùng biến môi trường, truyền cho API `TUTOR_ENABLED=true`, `TUTOR_PROVIDER`, `TUTOR_MODEL`, `TUTOR_API_KEY` và `TUTOR_API_BASE_URL` nếu cần. Hỗ trợ `openai`, `azure-openai` và `openai-compatible`. [Cấu hình từng provider](docs/AZURE_DEPLOYMENT.md#4-đổi-nhà-cung-cấp-ai) |
| Email | Cấu hình SMTP, `AUTH_MAIL_ENABLED`, `AUTH_MAIL_FROM` và `AUTH_LINK_ORIGIN` trước khi yêu cầu xác minh. [Mẫu staging](infra/staging.env.example) |

Profile `dev` chạy bằng Maven đọc `../.env` từ thư mục `backend/`. [Compose dev](infra/docker-compose.dev.yml) chỉ truyền các biến được khai báo vào API. Khi thay đổi cấu hình Tutor hoặc máy chấm trong `.env`, chạy lại `docker compose @dc up -d --build --wait` ở bước 2 để cập nhật API. Trạng thái UI phản ánh cấu hình, không kiểm tra kết nối với nhà cung cấp hoặc worker. Giữ secret ở phía server, ngoài Git và ngoài các biến `NEXT_PUBLIC_*`.

## Kiểm thử

| Phạm vi | Chạy từ | Lệnh |
| --- | --- | --- |
| Backend | `backend/` | `.\mvnw.cmd clean verify` với [PostgreSQL và Redis kiểm thử](docs/ENVIRONMENT_SETUP.md). Đặt `TEST_DB_URL`, `TEST_DB_USER`, `TEST_DB_PASSWORD` và `REDIS_*`. Kiểm tra số test bị bỏ qua. |
| Frontend | `frontend/` | `npm ci` rồi `npm run check` để chạy lint, TypeScript, unit test và build. |
| E2E | `frontend/` | Sau `npm ci`, chạy `npx playwright install chromium` rồi `npm run e2e`. Cần Docker đang chạy. |

[Bộ E2E](infra/e2e/README.md) tạo và dọn dữ liệu riêng, dùng Mailpit, Tutor giả lập và Judge0 HTTP stub. Kết quả chỉ xác nhận tích hợp với các dịch vụ thử nghiệm. Khi sửa OpenAPI, chạy `npm run api:generate` từ `frontend/` và commit cả schema đã sinh.

## Triển khai

[Workflow VPS](.github/workflows/deploy-vps.yml) chạy khi push lên `master` có thay đổi ngoài Markdown. Sau khi CI đạt, workflow build và đẩy hai image lên GHCR. Job triển khai qua SSH chỉ chạy khi repo đã cấu hình `VPS_HOST` và thỏa các điều kiện của môi trường `production`. Xem [cấu hình VPS và rollback](docs/VPS_DEPLOYMENT.md) hoặc [hướng dẫn Azure for Students](docs/AZURE_STUDENT_DEPLOYMENT.md).

### Triển khai Azure

**Demo 1–2 người** · Điểm khởi đầu đề xuất là một VM Linux 2 vCPU, 4 GiB RAM chạy web bản production, API, PostgreSQL và Redis. Build image bên ngoài VM. Dùng HTTPS, giữ cổng dữ liệu trong mạng riêng và đặt Judge0 trên máy cô lập. Khi chưa có runner, đặt `SANDBOX_SUBMISSIONS_ENABLED=false` trên API staging và chưa gửi yêu cầu kiểm tra lời giải.

- [Compose staging](infra/docker-compose.staging.yml) gồm API, PostgreSQL, Redis và worker tùy chọn qua profile `grading`. Cần triển khai web và reverse proxy riêng. Dùng `API_PROFILES=staging,pilot` trên DB demo mới nếu cần khóa Python mẫu.
- Kiểm tra đúng tên SKU trong [hạn mức Azure for Students](https://azure.microsoft.com/en-us/free/students/) và [mức sử dụng của subscription](https://learn.microsoft.com/en-us/azure/cost-management-billing/manage/check-free-service-usage). [B2s](https://learn.microsoft.com/en-us/azure/virtual-machines/sizes/general-purpose/bv1-series) có 4 GiB RAM. Trong [dòng Basv2](https://learn.microsoft.com/en-us/azure/virtual-machines/sizes/general-purpose/basv2-series), B2ats_v2 có 1 GiB, B2als_v2 có 4 GiB. Cả ba đều có 2 vCPU. Đừng mặc định máy 4 GiB nằm trong ưu đãi miễn phí.
- [Runbook Azure](docs/AZURE_DEPLOYMENT.md) trình bày phương án pilot lớn hơn, gồm SMTP, mạng riêng, Judge0, cấu hình AI và phục hồi. Xem thêm [vận hành và rollback](docs/DEPLOYMENT.md).

## Đóng góp

Đọc [CONTRIBUTING.md](CONTRIBUTING.md), [AGENTS.md](AGENTS.md) và [CHANGELOG.md](CHANGELOG.md). Ghi rõ phạm vi thay đổi và bằng chứng kiểm thử khi gửi PR.

### Checklist trước khi demo

- [ ] API trả `UP`, trang web hiển thị khóa Python qua proxy.
- [ ] Hai tài khoản giữ điểm quiz và tiến độ riêng sau khi tải lại.
- [ ] Tác giả chỉ biên tập khóa được giao, Admin duyệt và xuất bản bằng tài khoản khác.
- [ ] Nếu giới thiệu chấm mã hoặc Tutor thật, kiểm tra trước worker, Judge0, nhà cung cấp AI và hạn mức.
