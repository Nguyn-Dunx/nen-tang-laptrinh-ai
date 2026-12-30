# EduSky · Nền tảng học lập trình tích hợp AI

*Dành cho thành viên, người đánh giá và người vận hành · Nhóm EduSky · Cập nhật 30/12/2026*

**[Chạy local](#chạy-local) · [Thử ba vai trò](#nạp-bộ-demo-mở-rộng) · [Đặc tả dự án](docs/REPO_SPEC.md) · [API](docs/api/openapi.yaml) · [Kiểm thử](#kiểm-thử) · [Vận hành](#triển-khai)**

EduSky giúp người học trả lời ba câu hỏi trong cùng một bài học. **Học gì tiếp theo? Vì sao chương trình sai? Khi nào đã đạt kỹ năng?** Người học chọn một nghề, đọc bài, làm quiz và nộp chương trình. Hệ thống kết hợp kết quả thực hành với tiến độ học để đề xuất bước tiếp theo. Gia sư AI nhận ngữ cảnh bài đang học và gợi ý theo lịch sử chấm.

Ví dụ, một chương trình phải in `PASS` khi điểm **từ 5 trở lên**. Cả `score > 5` và `score >= 5` đều cho cùng kết quả ở 4 và 6. Thử đúng **5** giúp học viên phát hiện lỗi. Trong EduSky, học viên có thể quay lại bài rẽ nhánh, xin gợi ý rồi nộp lại để kiểm chứng.

| Bạn muốn làm gì? | Bắt đầu từ đâu? |
| --- | --- |
| Xem sản phẩm | [Trang web của nhóm](https://edusky.duckdns.org/) hoặc chạy bản local bên dưới. Dữ liệu giữa hai nơi độc lập. |
| Hiểu cách hệ thống hoạt động | [Kiến trúc và quyết định thiết kế](docs/REPO_SPEC.md#kien-truc) · [Các luồng nghiệp vụ](docs/REPO_SPEC.md#nghiep-vu) |
| Sửa một tính năng | [Bản đồ module](docs/REPO_SPEC.md#module) · [Cách tìm file backend](docs/REPO_SPEC.md#sap-xep-be) · [Tra cứu API](docs/REPO_SPEC.md#danh-muc-api) |
| Chuẩn bị demo hoặc bàn giao | [Kịch bản local](docs/LOCAL_PILOT.md) · [Giới hạn của bản hiện tại](docs/REPO_SPEC.md#gioi-han) · [Triển khai VPS](docs/VPS_DEPLOYMENT.md) |

## Chọn cách chạy

| Mục tiêu | Cần có | Kết quả mong đợi |
| --- | --- | --- |
| Dùng thử trên máy cá nhân | Docker Desktop, Linux containers, Docker Compose v2 trở lên | Web, API, PostgreSQL, Redis, khóa Python, quiz và Playground Web |
| Demo Học viên, Tác giả, Admin | Thêm Node.js 24.15+ và bộ seed local | Ba tài khoản riêng, khóa học và lộ trình nghề nghiệp mẫu |
| Phát triển trực tiếp | JDK 21, Node.js 24, Docker cho DB và Redis | Maven Wrapper chạy API, Next.js chạy ở chế độ dev |
| Chấm Python hoặc hỏi AI thật | Worker và Judge0 cho Python, nhà cung cấp mô hình cho AI | Bật từng dịch vụ độc lập theo [hướng dẫn](#dịch-vụ-tùy-chọn) |

> **Bản demo mặc định** chưa chạy Worker, Judge0 hoặc nhà cung cấp AI. Bạn vẫn có thể hoàn thành bài học, làm quiz và thử HTML/CSS/JavaScript. Đọc đề Python không đồng nghĩa máy chấm đã sẵn sàng.

## Chạy local

**Windows · PowerShell · Docker Desktop ở chế độ Linux containers.** Docker build cả Java và Next.js. Bạn không cần cài JDK, Node.js hay có API key để thử luồng học. Lần đầu cần Internet để tải image và dependency.

### 1. Mở thư mục gốc

Nếu đã có repo, mở PowerShell tại thư mục chứa `README.md`, `backend/`, `frontend/` và `infra/`. Nếu tải mới, chạy hai lệnh sau.

~~~powershell
git clone https://github.com/Nguyn-Dunx/nen-tang-laptrinh-ai.git
Set-Location nen-tang-laptrinh-ai
~~~

### 2. Khởi động dữ liệu và API

Chạy các bước 2–3 **trong cùng cửa sổ PowerShell**. Nếu đã tạo demo và chỉ muốn mở lại, dùng bước 4. Dự án Compose `edusky-demo` có volume PostgreSQL riêng. Các cổng chỉ mở trên máy local. Hai cổng dữ liệu được đổi để tránh trùng với PostgreSQL và Redis đã cài trên máy.

~~~powershell
docker info --format '{{.ServerVersion}}'
if ($LASTEXITCODE -ne 0) { throw "Hãy khởi động Docker Desktop trước." }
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

Nếu API trả `UP` nhưng web không có danh sách khóa, kiểm tra [cách xử lý lỗi](#xử-lý-lỗi-thường-gặp). Chỉ dùng thông tin trong `.env.example` cho máy thử riêng. Giữ `.env`, tệp tài khoản, khóa mã hóa và bản sao DB ngoài Git.

### 4. Dừng và mở lại

Chạy ở gốc repo. Nếu mở PowerShell mới, khai báo lại các biến cổng và `$dc` như bước 2.

~~~powershell
# Tạm dừng, giữ nguyên volume và tài khoản
docker stop edusky-demo-web
docker compose @dc stop

# Mở lại khi mã nguồn không thay đổi
docker compose @dc up -d --wait
docker start edusky-demo-web
~~~

Chờ [readiness](http://127.0.0.1:8080/actuator/health/readiness) trả `UP`. Sau khi đổi backend, chạy lại bước 2. Nếu cần thay bản web, kiểm tra đúng container, dừng và gỡ riêng `edusky-demo-web` rồi chạy lại bước 3. **Tránh `down -v`** vì lệnh có thể xóa cả dữ liệu học và khóa bảo vệ cấu hình Tutor.

## Thử các vai trò

### Thử trải nghiệm học cá nhân

1. Mở [Python cơ bản](http://127.0.0.1:3000/courses/python-co-ban). Dữ liệu mẫu cài mới có **6 bài học, 18 câu quiz và 6 bài tập Python**. Khách có thể đọc bài và dùng [Playground web](http://127.0.0.1:3000/playground).
2. [Tạo tài khoản](http://127.0.0.1:3000/register) với mật khẩu từ 15 đến 128 ký tự. Tài khoản mới có vai trò `LEARNER`.
3. Mở [Rẽ nhánh với if và else](http://127.0.0.1:3000/courses/python-co-ban/lessons/dieu-kien). Ghi chú, đánh dấu bài, chọn đủ ba đáp án rồi bấm **Chấm quiz**. Đọc giải thích, làm lại và tải lại trang để kiểm tra điểm cao nhất.
4. Bấm **Hoàn thành bài học** rồi mở [Góc học tập](http://127.0.0.1:3000/dashboard). Điểm quiz và trạng thái hoàn thành được lưu độc lập.

Để thử tiếp, chọn mục tiêu tuần, làm lại câu sai và kiểm tra [sổ tay trong Góc học tập](http://127.0.0.1:3000/dashboard). Điểm quiz, bài đã đọc và kết quả chấm là ba loại dữ liệu khác nhau. [Xem cách tính tiến độ](docs/REPO_SPEC.md#tien-do).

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

[Script seed](infra/demo/seed.mjs) có kiểm tra project và dịch vụ Docker, tạo tài khoản local và nạp học liệu nghề nghiệp. Nếu phát hiện xung đột, kiểm tra nguồn dữ liệu và tệp tài khoản trước khi thử lại. Đừng xóa volume để xử lý lỗi seed.

**Tùy chọn.** Trên **DB demo riêng**, chạy các script sau để xuất bản lộ trình thực hành và Blog mẫu. Cần web ở cổng 3000, API ở 8080 và các tài khoản vừa nạp. Hai script `publish-local-*` có ghi dữ liệu, script cuối kiểm tra bộ mẫu.

~~~powershell
npm ci --prefix frontend
npx --prefix frontend playwright install chromium
node frontend/scripts/publish-local-path.mjs
node frontend/scripts/publish-local-blog.mjs
node frontend/scripts/check-local-pilot.mjs
~~~

### Kịch bản kiểm tra theo vai trò

Dùng các hồ sơ trình duyệt độc lập để tránh dùng chung cookie.

| Vai trò | Thao tác | Cách biết đã đúng |
| --- | --- | --- |
| Học viên | Mở [Lộ trình](http://127.0.0.1:3000/roadmaps), chọn nghề và bậc, thực hiện một kỹ năng | Tải lại vẫn thấy mục tiêu. Kỹ năng còn thiếu bài tập sẽ chỉ đến bài cần làm. |
| Tác giả | Mở [Bàn biên soạn](http://127.0.0.1:3000/author), chọn khóa được giao, soạn và gửi duyệt | Học viên vẫn thấy bản đã phát hành trong khi bản mới chờ duyệt. |
| Admin | Mở [Rà soát nội dung](http://127.0.0.1:3000/admin/reviews) hoặc [duyệt bài tập và quiz](http://127.0.0.1:3000/admin/reviews/assessments) | Yêu cầu sửa có lý do, sau đó phê duyệt và xuất bản bản đã sửa. |
| Tác giả và Admin khác người viết | Gửi bài ở [Biên tập Blog](http://127.0.0.1:3000/blog/editor), chuyển sang [hàng đợi Blog](http://127.0.0.1:3000/admin/reviews?tab=blog) | Admin khác người viết duyệt một lần để xuất bản. Nếu Admin tự viết, cần một Admin thứ hai. |
| Admin quản lý lộ trình | Mở [trình biên tập](http://127.0.0.1:3000/admin/roadmaps), xuất gói rồi xem trước trên máy thử | Kiểm tra xung đột và số bản ghi sẽ thêm trước khi xác nhận. Bản nháp cần xuất bản để học viên thấy. |

Chi tiết về [đồng bộ dữ liệu](docs/REPO_SPEC.md#dong-bo), [quy trình bài tập](docs/AUTHOR_ASSESSMENTS.md) và [bộ demo](docs/LOCAL_PILOT.md). Bài tập Python của tác giả cần Worker kiểm tra lời giải trước khi gửi duyệt.

## Kiến trúc

EduSky dùng **Modular Monolith**. Một dự án Maven sinh ra một image backend. API phục vụ HTTP và Worker xử lý tác vụ nền chạy thành hai tiến trình. Cách tách này giữ logic chấm bài ngoài luồng HTTP, đồng thời cho phép dùng chung hợp đồng và dữ liệu.

~~~mermaid
flowchart LR
  U["Trình duyệt"] --> C{"Caddy trên VPS"}
  C -->|Trang web| W["Next.js · React"]
  C -->|/api/v1| A["Spring Boot API"]
  A <--> P[("PostgreSQL")]
  A -->|ID sau commit| R[("Redis")]
  R --> K["Worker"]
  K <--> P
  K <--> J["Judge0"]
  A <-->|Spring AI| T["Nhà cung cấp AI"]
  A -.-> M["SMTP"]
~~~

**Local** dùng [Next.js rewrite](frontend/next.config.ts) thay cho [Caddy](infra/vps/Caddyfile). PostgreSQL lưu bài nộp và kết quả. Redis đưa ID vào hàng đợi và hỗ trợ giới hạn tần suất. Worker có thể tìm lại bài chờ từ DB. Xem [sơ đồ tuần tự](docs/REPO_SPEC.md#cham-bai) và [quyết định tách Worker](docs/adr/0002-sandbox-worker-and-queue.md).

| Thư mục | Điểm vào |
| --- | --- |
| [frontend/src](frontend/src/) | [Trang](frontend/src/app/), [tính năng](frontend/src/features/), [client và kiểu dữ liệu](frontend/src/lib/api/) |
| [backend](backend/) | [Mã Java](backend/src/main/java/vn/edu/codelearn/platform/), [migration](backend/src/main/resources/db/migration/), [test](backend/src/test/java/vn/edu/codelearn/platform/) |
| [infra](infra/) | Compose, [bộ demo](infra/demo/), [E2E](infra/e2e/), [cấu hình VPS](infra/vps/) |
| [docs](docs/) | [Đặc tả](docs/REPO_SPEC.md), [OpenAPI](docs/api/openapi.yaml), [ADR](docs/adr/) |

## Phát triển

Dùng **JDK 21**, **Node.js 24** và Docker khi cần sửa mã. Dừng bản demo ở bước 4 trước để giải phóng cổng. Các lệnh bên dưới dùng lại dữ liệu `edusky-demo`. Mở hai terminal mới ở thư mục gốc sau khi đã tạo `.env`. Nếu `.env` có `DB_URL`, kiểm tra URL này trỏ đúng database thử vì nó có thể thay thế cấu hình `DB_PORT`.

**Terminal 1 · API**

~~~powershell
$env:DB_PORT = "15432"
$env:REDIS_PORT = "16379"
$env:SERVER_PORT = "8080"
$env:SANDBOX_SUBMISSIONS_ENABLED = "false"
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

Đoạn lệnh trên tắt chấm Python khi chạy API trực tiếp vì chỉ có hai container dữ liệu. Khi đã có Worker và Judge0, đặt lại cờ theo bảng dưới và khởi động lại API.

Dừng hai tiến trình bằng `Ctrl+C`. Dừng hai container dữ liệu bằng `docker stop edusky-demo-redis-1 edusky-demo-postgres-1`. [Cài đặt trên macOS và Linux](docs/ENVIRONMENT_SETUP.md)

### Dịch vụ tùy chọn

| Tính năng | Cách bật |
| --- | --- |
| Python | Sau khi API migrate xong, chạy thêm tiến trình với profile `worker`. Đặt `SANDBOX_SUBMISSIONS_ENABLED=true` trên API sau khi kiểm tra worker. Truyền `DB_URL`, thông tin DB và Redis, `JUDGE0_BASE_URL`, `JUDGE0_PYTHON_LANGUAGE_ID` và token nếu cần. [Cấu hình worker](docs/ENVIRONMENT_SETUP.md#sandbox-nộp-bài-và-worker) |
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

Trên VPS, cấu hình [Compose](infra/docker-compose.vps.yml) có profile `grading` cho Worker và `db` cho PostgreSQL cục bộ. Judge0 do nhóm vận hành cung cấp riêng. Giữ bản sao của cả DB và khóa Tutor tương ứng trước khi thay máy. Xem [phương án staging](infra/docker-compose.staging.yml) nếu cần thử bản mới ở môi trường khác.

## Xử lý lỗi thường gặp

| Hiện tượng | Cách kiểm tra |
| --- | --- |
| Docker không kết nối được | Mở Docker Desktop, chọn Linux containers và kiểm tra `docker info`. |
| Cổng đã được dùng | Kiểm tra `Get-NetTCPConnection -State Listen -LocalPort 3000,8080,15432,16379 -ErrorAction SilentlyContinue`. Đổi cổng host bị trùng ở bước 2 hoặc 3. Nếu đổi cổng web, cập nhật `FRONTEND_ORIGINS` và khởi động lại API. |
| Tên `edusky-demo-web` đã tồn tại | Dùng bước 4 để mở lại container đã tạo. Chỉ tạo lại web khi cần build bản mới. |
| Web mở được nhưng không có khóa | Kiểm tra `docker logs --tail 60 edusky-demo-backend-1`, readiness và lệnh kiểm tra proxy ở bước 3. Kiểm tra cả tên mạng lẫn `BACKEND_URL` khi build. |
| Không thấy quiz | Đăng nhập, kiểm tra bài đã xuất bản. Seed giữ nguyên bài mẫu đã được sửa hoặc có nháp. Xem [quy tắc nâng cấp](docs/AUTHOR_ASSESSMENTS.md). |
| Chấm mã chờ lâu | Kiểm tra profile `worker`, kết nối DB, Redis, Judge0 và ID Python. Xem [hướng dẫn worker](docs/ENVIRONMENT_SETUP.md#sandbox-nộp-bài-và-worker). |
| Blog của Admin vẫn chờ duyệt | Đăng nhập bằng Admin khác và chọn tab **Blog** ở Rà soát nội dung. |
| Tutor thử kết nối được nhưng lưu thất bại | Kiểm tra trạng thái khóa bảo vệ, quyền ghi volume và cấu hình đích. Không tạo đè khóa đang dùng. |
| Import lộ trình trả 413 | Kiểm tra dung lượng ở cả proxy và API, thử xuất từng nghề. Xem [giới hạn triển khai](docs/REPO_SPEC.md#gioi-han). |

## Đóng góp

Đọc [CONTRIBUTING.md](CONTRIBUTING.md), [AGENTS.md](AGENTS.md) và [CHANGELOG.md](CHANGELOG.md). Ghi rõ phạm vi thay đổi và bằng chứng kiểm thử khi gửi PR.

### Checklist trước khi demo

- [ ] API trả `UP`, trang web hiển thị khóa Python qua proxy.
- [ ] Hai tài khoản giữ điểm quiz và tiến độ riêng sau khi tải lại.
- [ ] Tác giả chỉ biên tập khóa được giao, Admin duyệt và xuất bản bằng tài khoản khác.
- [ ] Nếu giới thiệu chấm mã hoặc Tutor thật, kiểm tra trước worker, Judge0, nhà cung cấp AI và hạn mức.
