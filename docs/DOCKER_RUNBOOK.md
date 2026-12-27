- **Mục đích** Hướng dẫn chạy, kiểm tra sức khỏe, dọn dẹp và xử lý sự cố với các stack Docker Compose trong repo.
- **Đối tượng đọc** Sinh viên, dev và reviewer.
- **Cập nhật lần cuối** 2026-12-27
- **Owner** DevOps

# Hướng dẫn chạy và kiểm thử Docker Compose

Tài liệu này mô tả thao tác thực tế với 3 tệp Docker Compose hiện có trong thư mục `infra/`: local dev, staging và VPS.

## 1. Tổng quan các stack Docker Compose

| Stack | Tên project (`name`) | Dịch vụ | Profile | Cổng mở ra host | Network | Volume |
| --- | --- | --- | --- | --- | --- | --- |
| [`infra/docker-compose.dev.yml`](../infra/docker-compose.dev.yml) | `codelearn-dev` | `postgres`, `redis`, `backend` | `app` (bật `backend`) | `127.0.0.1:${DB_PORT:-5432}:5432`, `127.0.0.1:${REDIS_PORT:-6379}:6379`, `127.0.0.1:${SERVER_PORT:-8080}:8080` | Mặc định | `postgres_data` |
| [`infra/docker-compose.staging.yml`](../infra/docker-compose.staging.yml) | `codelearn-staging` | `postgres`, `redis`, `backend`, `worker` | `grading` (bật `worker`) | `127.0.0.1:${API_PORT:-18080}:8080` | `data` (`internal: true`), `outbound` | `postgres_data`, `redis_data` |
| [`infra/docker-compose.vps.yml`](../infra/docker-compose.vps.yml) | `edusky` | `caddy`, `web`, `backend`, `worker`, `postgres`, `redis` | `db` (bật `postgres`), `grading` (bật `worker`) | `${HTTP_PORT:-80}:80`, `${HTTPS_PORT:-443}:443` (TCP/UDP qua `caddy`) | `edge`, `data` | `caddy_data`, `postgres_data`, `redis_data` |

## 2. Quy trình chạy và kiểm thử local dev

1. Sao chép tệp mẫu [`.env.example`](../.env.example) thành `.env` tại gốc repo (không commit `.env`):

```powershell
Copy-Item .env.example .env
```

2. Kiểm tra cú pháp và nội suy biến môi trường trước khi chạy:

```powershell
docker compose --env-file .env -f infra/docker-compose.dev.yml config
```

3. Chỉ khởi động PostgreSQL và Redis (phù hợp khi chạy backend trực tiếp từ IDE hoặc `mvnw`):

```powershell
docker compose --env-file .env -f infra/docker-compose.dev.yml up -d
```

4. Hoặc chạy cả backend trong container bằng profile `app`:

```powershell
docker compose --env-file .env -f infra/docker-compose.dev.yml --profile app up -d --build
```

5. Kiểm tra trạng thái container, log và readiness của backend:

```powershell
docker compose -f infra/docker-compose.dev.yml ps
docker compose -f infra/docker-compose.dev.yml logs -f backend
Invoke-RestMethod 'http://127.0.0.1:8080/actuator/health/readiness'
```

Kỳ vọng: các service ở trạng thái `healthy`/`running` và endpoint readiness trả về `status: UP`.

## 3. Kiểm tra Staging và VPS (tóm tắt)

### Staging

Sao chép [`infra/staging.env.example`](../infra/staging.env.example) thành `infra/staging.env`, điền `BACKEND_IMAGE` theo digest đã duyệt và các secret riêng, rồi khởi động theo thứ tự:

```powershell
docker compose --env-file infra/staging.env -f infra/docker-compose.staging.yml up -d --wait backend
Invoke-RestMethod 'http://127.0.0.1:18080/actuator/health/readiness'
# Tùy chọn: bật worker khi đã sẵn sàng host Judge0 cô lập
docker compose --env-file infra/staging.env -f infra/docker-compose.staging.yml --profile grading up -d worker
```

### VPS (2 vCPU, 4 GB RAM, 40 GB disk)

Stack VPS dùng [`infra/vps.env.example`](../infra/vps.env.example) (sao chép thành `.env` cạnh file Compose với `chmod 600`), reverse proxy [`infra/vps/Caddyfile`](../infra/vps/Caddyfile) và script [`infra/vps/deploy.sh`](../infra/vps/deploy.sh). Giới hạn bộ nhớ cấu hình sẵn:

- `caddy`: `128m`
- `web`: `512m`
- `backend`: `1024m`
- `worker`: `512m` (chỉ chạy khi bật profile `grading`)
- `postgres`: `768m` (chỉ chạy khi bật profile `db`)
- `redis`: `128m` (dùng `--maxmemory-policy noeviction` để không tự xóa hàng đợi chấm bài)

Chi tiết triển khai và HTTPS xem tại [Triển khai VPS](VPS_DEPLOYMENT.md).

## 4. Dừng và dọn dẹp an toàn

- Dừng container nhưng **giữ lại dữ liệu** (volume `postgres_data`, `redis_data`, ...):

```powershell
docker compose -f infra/docker-compose.dev.yml --profile app down
```

- Dừng container và **xóa toàn bộ volume dữ liệu** (chỉ dùng ở local khi muốn tạo lại DB sạch từ đầu):

```powershell
docker compose -f infra/docker-compose.dev.yml --profile app down -v
```

## 5. Xử lý sự cố thường gặp

| Triệu chứng | Nguyên nhân phổ biến | Cách kiểm tra / khắc phục |
| --- | --- | --- |
| Lỗi báo thiếu biến môi trường (`:?Copy .env.example to .env first` hoặc `:?Set ...`) | Chưa tạo `.env` hoặc chưa truyền `--env-file` | Sao chép tệp `*.env.example` tương ứng, điền đủ biến bắt buộc rồi chạy lại `docker compose ... config`. |
| Không bind được cổng `5432`, `6379`, `8080` hoặc `18080` | Cổng host đã bị tiến trình hoặc container khác chiếm | Kiểm tra `docker ps` hoặc đổi `DB_PORT`, `REDIS_PORT`, `SERVER_PORT`, `API_PORT` trong `.env`. |
| `backend` hoặc `worker` đứng ở trạng thái chờ / chưa `healthy` | `postgres`/`redis` chưa qua healthcheck hoặc JVM đang khởi động (VPS có `start_period: 120s`) | Chạy `docker compose -f <file> ps` và `docker compose -f <file> logs <service>` để xem nguyên nhân cụ thể. |

## 6. Liên kết tham chiếu

- [Triển khai và rollback](DEPLOYMENT.md)
- [Cài đặt local](ENVIRONMENT_SETUP.md)
- [Triển khai VPS](VPS_DEPLOYMENT.md)
- [Git workflow](GIT_WORKFLOW.md)
- [`.env.example`](../.env.example) · [`infra/staging.env.example`](../infra/staging.env.example) · [`infra/vps.env.example`](../infra/vps.env.example)
- [`infra/docker-compose.dev.yml`](../infra/docker-compose.dev.yml) · [`infra/docker-compose.staging.yml`](../infra/docker-compose.staging.yml) · [`infra/docker-compose.vps.yml`](../infra/docker-compose.vps.yml)
- [`infra/vps/Caddyfile`](../infra/vps/Caddyfile) · [`infra/vps/deploy.sh`](../infra/vps/deploy.sh)
