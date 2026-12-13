- **Mục đích** Đưa backend lên môi trường dùng chung và kiểm tra khả năng phục hồi.
- **Đối tượng đọc** Vận hành, dev và reviewer.
- **Cập nhật lần cuối** 2026-12-09
- **Owner** Sandbox, AI và DevOps

# Triển khai và rollback

Compose local chạy PostgreSQL, Redis và profile `app` cho backend. Compose staging dùng cùng image đã kiểm thử cho API và worker. Repo **chưa có Compose để chạy Judge0 thật**; `infra/docker-compose.e2e.yml` chỉ khởi chạy HTTP stub phục vụ test. CI chạy Maven với PostgreSQL/Redis, xác thực cấu hình Compose và build image non-root. [CI backend](../.github/workflows/backend-ci.yml) · [Dockerfile](../backend/Dockerfile)

```mermaid
flowchart LR
    Client["Trình duyệt"] -->|"HTTPS"| Proxy["Reverse proxy chung origin"]
    subgraph Host["Máy ứng dụng"]
        Proxy --> Web["Frontend"]
        Proxy --> App["Spring Boot API"]
        Worker["Spring Boot worker"]
        App --> PG[("PostgreSQL riêng theo môi trường")]
        App --> Redis[("Redis")]
        Redis --> Worker
        Worker --> PG
    end
    Worker -->|"Mạng riêng"| Judge["Judge0 trên máy hoặc VM riêng"]
```

- Mỗi môi trường có DB và secret riêng. Dùng cấu hình ngoài profile `dev` để seed mẫu chỉ xuất hiện ở local/test.
- Khởi động API để Flyway áp migration và cấp cấu hình Sandbox, sau đó khởi động cùng image với profile `worker`. Smoke test bài đã xuất bản, kết nối Redis và vòng đời một bài nộp trên staging. [ADR worker](adr/0002-sandbox-worker-and-queue.md) · [Cấu hình local](ENVIRONMENT_SETUP.md)
- Trước release, ghi digest cũ và mới, sao lưu khi có migration, thử migration trên staging và kiểm tra khả năng chạy mã cũ với schema mới. Sau release, kiểm tra readiness, API bài học và SSE qua proxy khi đã bật.
- Nếu smoke lỗi, dừng rollout. Quay lại digest cũ khi schema tương thích. Nếu schema không tương thích, chọn bản sửa tiến hoặc khôi phục backup sau khi xác nhận nguy cơ mất dữ liệu với người phụ trách. Diễn tập restore trước bàn giao.
- Bật nộp mã thật khi môi trường Judge0 riêng đã xác minh quyền kết nối, cô lập mỗi lần chạy và giới hạn tài nguyên. Bật cảnh báo sau khi cấu hình ngưỡng và nơi nhận. [Bảo mật](AUTH_SECURITY.md) · [Observability](OBSERVABILITY.md)

## Dựng Judge0 bằng Docker Compose trên VM riêng

Judge0 thực thi mã không tin cậy, vì vậy không ghép nó vào Compose của ứng dụng hoặc chạy trên cùng VM với API, worker, PostgreSQL hay Redis. Hướng dẫn này dùng gói phát hành chính thức của Judge0 CE; không thêm image Judge0 vào các Compose trong repo.

**[CẦN XÁC NHẬN]** Tại thời điểm cập nhật, GitHub đánh dấu `v1.13.1` (phát hành ngày 2024-04-18) là release mới nhất của Judge0 CE. Release này đã sửa các lỗ hổng nghiêm trọng ở phiên bản trước, nhưng đã lâu chưa có release mới; cần đánh giá advisory, image và khả năng vá trước khi cho phép mã người dùng chạy. Không xem các lệnh bên dưới là nghiệm thu production.

1. Cấp một VM Linux riêng, theo đúng yêu cầu hệ điều hành/kernel/cgroup của release đã duyệt. Judge0 upstream yêu cầu Linux; một số bản hướng dẫn deployment có yêu cầu cgroup riêng. Xác minh cấu hình trên VM mới và lên lịch reboot nếu thay đổi kernel/GRUB; không áp dụng thay đổi đó trên máy dùng chung.
2. Tải đúng archive từ trang release chính thức và giải nén. Ví dụ dưới đây chỉ để tái lập release đang được upstream đánh dấu mới nhất, không thay thế bước rà soát bảo mật:

   ```bash
   curl -fL -o judge0-v1.13.1.zip \
     https://github.com/judge0/judge0/releases/download/v1.13.1/judge0-v1.13.1.zip
   unzip judge0-v1.13.1.zip
   cd judge0-v1.13.1
   ```

3. Trước khi khởi chạy, rà `docker-compose.yml` và `judge0.conf` trong archive. Tạo mật khẩu riêng, ngẫu nhiên cho `POSTGRES_PASSWORD`, `REDIS_PASSWORD` và token dài, ngẫu nhiên cho `AUTHN_TOKEN`; không commit các giá trị này. Judge0 mặc định nhận token qua header `X-Auth-Token`, tương ứng với `JUDGE0_AUTH_TOKEN` của worker.
4. Chỉnh cổng `2358` chỉ bind vào IP private của VM (không bind `0.0.0.0`/IP public). Firewall/security group chỉ cho phép IP nguồn của worker tới cổng này; chặn truy cập từ browser, Internet và API. Compose upstream dùng `privileged: true` cho server và worker: chỉ triển khai trên VM biệt lập, rà lại quyền cần thiết theo hướng dẫn Judge0 và không gỡ quyền đó nếu chưa xác minh sandbox vẫn hoạt động an toàn. Pin image theo digest đã rà soát nếu quy trình phát hành hỗ trợ.
5. Hạn chế egress từ VM và từ tiến trình chạy submission; bảo đảm bài chạy không thể truy cập Internet, mạng nội bộ, metadata endpoint hay VM ứng dụng. `enable_network=false` do worker gửi là một lớp bảo vệ, không thay thế firewall/isolation ở host. Dùng Docker Compose đúng theo release để khởi động DB/Redis trước, rồi các service còn lại:

   ```bash
   docker compose config --quiet
   docker compose up -d db redis
   docker compose ps
   docker compose up -d
   docker compose ps
   ```

   Nếu API chưa sẵn sàng, xem log từng service và chờ database khởi tạo xong trước khi tiếp tục; không mở cổng public để tiện kiểm tra.
6. Từ mạng riêng của worker, kiểm tra endpoint Judge0 có yêu cầu token và lấy danh sách `/languages`. Điền `JUDGE0_BASE_URL` bằng URL private, `JUDGE0_AUTH_TOKEN` bằng secret đã cấp và `JUDGE0_PYTHON_LANGUAGE_ID` bằng ID Python đọc từ đúng instance/release. Không giả định ID cố định giữa các bản cài đặt.
7. Chạy các kiểm tra cách ly, giới hạn tài nguyên, lỗi/timeout và tải theo [checklist bảo mật sandbox](sandbox/SECURITY.md). Chỉ sau khi có bằng chứng đạt, đặt `SANDBOX_SUBMISSIONS_ENABLED=true` và khởi động worker ở [staging](#chạy-staging). Giữ API/Judge0 trong mạng riêng; mã nguồn, stdin, output và token không được ghi vào log.

Nguồn chính thức: [Judge0 releases](https://github.com/judge0/judge0/releases) · [quy trình deploy của Judge0](https://github.com/judge0/judge0/blob/master/CHANGELOG.md#deployment-procedure) · [Compose upstream](https://github.com/judge0/judge0/blob/master/docker-compose.yml). Nếu upstream đổi cấu trúc release, hãy dùng tài liệu đúng tag thay vì sao chép Compose từ `master`.

## Chạy staging

1. Sao chép `infra/staging.env.example` thành `infra/staging.env`. Cấp riêng database, mật khẩu Redis, bearer token metrics và `BACKEND_IMAGE` tại digest đã duyệt. Chỉ bật thêm profile `pilot` nếu môi trường cần khóa mẫu mới. Dùng `API_PROFILES=staging` cho dữ liệu do nhóm tự quản lý.
2. Proxy HTTPS đưa `/api/v1` tới `127.0.0.1:18080`, hoặc đặt `BACKEND_URL` của Next tới API nội bộ. Chuyển origin HTTPS chính xác vào `FRONTEND_ORIGINS`. Giữ endpoint metrics và giao diện vận hành trong mạng riêng. Đặt hạn mức đăng nhập ở proxy.
3. Chạy API và chờ readiness `UP` trước khi chạy worker. Đặt `JUDGE0_BASE_URL` tới host runner cô lập, chọn `JUDGE0_PYTHON_LANGUAGE_ID` theo host đó và cấp token nếu runner yêu cầu. Sau khi nghiệm thu, đặt `SANDBOX_SUBMISSIONS_ENABLED=true` rồi tạo lại container API.
4. Với xác minh và reset, đặt `AUTH_MAIL_ENABLED=true`, `AUTH_MAIL_FROM`, `AUTH_LINK_ORIGIN` và `SPRING_MAIL_*`. Dùng SMTP có STARTTLS ở staging. Với Tutor, cấu hình `TUTOR_PROVIDER`, `TUTOR_API_KEY` và `TUTOR_MODEL`, rồi bật `TUTOR_ENABLED=true` sau khi chốt quota và chính sách dữ liệu. Chỉ cấp secret cho API. [Cấu hình Azure và kết nối provider](AZURE_DEPLOYMENT.md)

```powershell
docker compose --env-file infra/staging.env -f infra/docker-compose.staging.yml up -d --wait backend
Invoke-RestMethod 'http://127.0.0.1:18080/actuator/health/readiness'
docker compose --env-file infra/staging.env -f infra/docker-compose.staging.yml --profile grading up -d worker
```

Redis staging có AOF để hạn mức giữ qua khởi động lại. PostgreSQL và Redis dùng mạng dữ liệu nội bộ trong Compose. Worker kết nối Judge0 qua tuyến mạng do hạ tầng cấp. Cấu hình firewall cho runner và giới hạn truy cập ở máy chủ trước khi nhận mã thật. [Cấu hình staging](../infra/docker-compose.staging.yml) · [Dựng Judge0 bằng Docker Compose](#dựng-judge0-bằng-docker-compose-trên-vm-riêng)

## Diễn tập backup và restore

Chạy trên máy vận hành đã có Git Bash hoặc Bash. Lưu file dump ở vùng lưu trữ riêng tư. Script tạo dump mới, phục hồi vào database ngẫu nhiên cùng PostgreSQL, kiểm tra bảng nghiệp vụ rồi xóa riêng database phục hồi. Ghi thời gian chạy, đối chiếu số liệu và tiến hành trước giai đoạn dùng dữ liệu thật.

```bash
bash infra/verify-postgres-restore.sh .local/pilot-restore.dump \
  --env-file infra/staging.env -f infra/docker-compose.staging.yml
```

Diễn tập restore đã chạy trên stack staging cục bộ với dữ liệu khóa học, tài khoản và tiến độ. Nghiệm thu tiếp trên máy của nhóm với cùng digest, lưu trữ backup và kênh cảnh báo thực tế. [Script restore](../infra/verify-postgres-restore.sh) · [Bàn giao QA cho FE](FRONTEND_HANDOFF.md#7-môi-trường-và-nghiệm-thu)

```powershell
# ✅ BACKEND_IMAGE chứa image đã kiểm thử, ở dạng registry/repo@sha256:<digest>.
docker pull $env:BACKEND_IMAGE
# ❌ docker pull codelearn/backend:latest
```

[Dữ liệu](DATABASE.md) · [Changelog](../CHANGELOG.md) · [Roadmap](ROADMAP.md)

Hướng dẫn deploy backend lên Azure Container Apps và kết nối PostgreSQL/Redis bên ngoài: [Deploy trên Azure](AZURE_DEPLOYMENT.md).

## Checklist

- [ ] Digest, cấu hình, smoke và phương án rollback có thể tái lập.
- [ ] Đã kiểm tra migration, restore và điều kiện bật tính năng liên quan.
