- **Mục đích** Chạy toàn bộ EduSky trên một VPS 2 vCPU, 4 GB RAM, 40 GB ổ đĩa.
- **Đối tượng đọc** Backend, DevOps và người vận hành.
- **Cập nhật lần cuối** 2026-12-23
- **Owner** Backend và DevOps

# Triển khai trên một VPS nhỏ

[Compose](../infra/docker-compose.vps.yml) gồm Caddy (HTTPS), web, API, worker, PostgreSQL và Redis. Chỉ cổng 80 và 443 mở ra ngoài.

## Phân bổ tài nguyên

| Service | Giới hạn RAM | Đo khi tải | Cấu hình chính |
| --- | --- | --- | --- |
| API | 1024 MB | 593 MB | Heap 512 MB, SerialGC, 50 thread Tomcat, 10 kết nối DB |
| PostgreSQL | 768 MB | 63 MB | `shared_buffers` 256 MB, tối đa 40 kết nối |
| Worker | 512 MB | 246 MB | Heap 192 MB, 4 kết nối DB, ưu tiên CPU thấp |
| Web | 512 MB | 119 MB | Heap Node 320 MB |
| Redis | 128 MB | 6 MB | Dữ liệu tối đa 64 MB, không tự xóa key vì giữ hàng đợi chấm bài |
| Caddy | 128 MB | 29 MB | Nén zstd và gzip, HTTP/3 |

Tổng giới hạn 3 GB, còn khoảng 1 GB cho hệ điều hành. Log mỗi container tối đa 30 MB.

Số đo lấy trên máy dev, ép mọi container vào 2 core, dữ liệu mẫu, worker chưa chấm bài. CPU của VPS có thể chậm hơn.

| Kịch bản | Kết quả |
| --- | --- |
| 50 kết nối liên tục, trang và API lẫn lộn | 439 request/giây, p95 473 ms, không lỗi |
| 50 kết nối liên tục, chỉ API công khai | 980 request/giây, p95 121 ms, không lỗi |
| 30 lượt đăng nhập cùng lúc | Xong trong 1,6 giây, không lỗi |
| Tạo lại container API khi có 5 kết nối đang gọi | Không request nào lỗi, chậm nhất 8 giây |

## Reverse proxy

[Caddyfile](../infra/vps/Caddyfile) là cổng vào duy nhất:

| Đường dẫn | Đích | Ghi chú |
| --- | --- | --- |
| `/api/v1/*` | API | Không đi vòng qua Next.js. Body tối đa 2 MB, SSE được gửi ngay |
| `/actuator*` | Trả `404` | Metrics và health chỉ dùng trong mạng nội bộ |
| Còn lại | Web | Body tối đa 1 MB |

- Caddy ghi đè `X-Forwarded-For` do client gửi, và API đọc IP từ đó qua `SERVER_FORWARD_HEADERS_STRATEGY=native`. Nhờ vậy hạn mức đăng nhập tính theo IP thật. Nếu đặt thêm CDN hoặc proxy phía trước, cần khai báo `trusted_proxies` trong Caddyfile, nếu không mọi người dùng sẽ chung IP của proxy đó.
- Khi container đang khởi động lại, Caddy giữ request tối đa 30 giây rồi mới báo lỗi.
- HSTS có hiệu lực 1 năm: sau lần truy cập đầu, trình duyệt chỉ mở domain này bằng HTTPS.

**Không chạy Judge0 trên VPS này.** Judge0 chạy mã của học viên với container `privileged`, cần máy riêng theo [yêu cầu bảo mật](sandbox/SECURITY.md). Khi chưa có, để `SANDBOX_SUBMISSIONS_ENABLED=false`, các phần còn lại vẫn hoạt động.

## 1. Chuẩn bị VPS

Trỏ bản ghi DNS của domain về IP của VPS và mở cổng 80, 443. Ví dụ cho Ubuntu 24.04:

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER

# Swap 2 GB để chịu được lúc RAM tăng đột biến
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
printf 'vm.swappiness=10\nvm.overcommit_memory=1\n' | sudo tee /etc/sysctl.d/90-edusky.conf
sudo sysctl --system
mkdir -p ~/edusky
```

Đăng xuất rồi đăng nhập lại để dùng Docker không cần `sudo`.

## 2. Cấu hình lần đầu

Từ repo root trên máy của bạn, gửi [file mẫu](../infra/vps.env.example) lên VPS:

```bash
export VPS=user@ip-cua-vps
ssh $VPS 'mkdir -p ~/edusky'
scp infra/vps.env.example $VPS:edusky/.env
```

Trên VPS, điền `DOMAIN` và các mật khẩu trong `~/edusky/.env`, mỗi mật khẩu tạo bằng `openssl rand -hex 24`, rồi chạy `chmod 600 ~/edusky/.env`. `TAG` do CI/CD tự ghi.

Ba tài khoản `learner@`, `author@` và `admin@edusky.test` dùng mật khẩu `SEED_*` trong file này.

## 3. CI/CD

[Workflow deploy](../.github/workflows/deploy-vps.yml) chạy khi có thay đổi trên `master`, trừ khi chỉ sửa file Markdown:

```mermaid
flowchart LR
    M["Merge vào master"] --> T["Backend CI và Frontend CI, gồm E2E"]
    T --> I["Build image, đẩy lên GHCR"]
    I --> S["SSH vào VPS"]
    S --> B["Sao lưu DB"]
    B --> U["Chạy bản mới, chờ healthy"]
    U -->|"Lỗi"| R["Quay lại bản cũ"]
```

VPS không giữ thông tin đăng nhập registry: token tạm của lần chạy được truyền qua SSH rồi xóa. [Script deploy](../infra/vps/deploy.sh)

### Khai báo trên GitHub

Tạo khóa SSH chỉ dùng cho deploy:

```bash
ssh-keygen -t ed25519 -N '' -C edusky-deploy -f ~/.ssh/edusky_deploy
ssh-copy-id -i ~/.ssh/edusky_deploy.pub $VPS
ssh-keyscan -t ed25519 ip-cua-vps
```

So fingerprint của kết quả `ssh-keyscan` với `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` chạy trên VPS. Sau đó vào **Settings → Secrets and variables → Actions**:

| Loại | Tên | Giá trị |
| --- | --- | --- |
| Secret | `VPS_SSH_KEY` | Toàn bộ nội dung file `~/.ssh/edusky_deploy` |
| Secret | `VPS_KNOWN_HOSTS` | Dòng do `ssh-keyscan` in ra, không gồm dòng bắt đầu bằng `#` |
| Variable | `VPS_USER` | User SSH, thuộc nhóm `docker` |
| Variable | `VPS_PORT` | Bỏ trống nếu là 22. Nếu khác, thêm `-p <cổng>` khi chạy `ssh-keyscan` |
| Variable | `VPS_HOST` | IP hoặc hostname của VPS. **Khai báo cuối cùng**, vì có biến này thì deploy mới bật |

User thuộc nhóm `docker` có quyền tương đương root, nên giữ kỹ khóa này. Muốn duyệt tay trước mỗi lần deploy, thêm required reviewers cho environment `production` nếu gói GitHub của repo hỗ trợ.

Chạy lần đầu bằng **Actions → Deploy to VPS → Run workflow** trên nhánh `master`.

### Judge0

Khi có Judge0 riêng, điền các biến `JUDGE0_*` trong `.env` trên VPS, đặt `COMPOSE_PROFILES=db,grading` và `SANDBOX_SUBMISSIONS_ENABLED=true`, rồi chạy `docker compose up -d --wait`. ID Python bằng 0 làm worker khởi động lại liên tục.

### Deploy tay khi không có GitHub Actions

```bash
export TAG=$(git rev-parse HEAD)
docker build --platform linux/amd64 -t edusky/backend:$TAG backend
docker build --platform linux/amd64 -t edusky/web:$TAG --build-arg BACKEND_URL=http://backend:8080 frontend
docker save edusky/backend:$TAG edusky/web:$TAG | gzip | ssh $VPS 'gunzip | docker load'
scp -r infra/docker-compose.vps.yml infra/vps $VPS:edusky/
```

Trên VPS, sửa `TAG` và đặt `IMAGE_PREFIX=edusky` trong `.env`, rồi chạy `docker compose up -d --wait`.

## 4. Vận hành

**Cập nhật:** merge vào `master`. Trong lúc API khởi động lại, request chờ vài giây thay vì báo lỗi. Các luồng SSE đang mở sẽ ngắt và client chuyển sang polling.

**Rollback:** nếu bản mới không healthy, script tự quay lại bản cũ. Nếu lỗi chỉ lộ ra sau đó, chạy workflow bằng tay và nhập SHA đầy đủ của commit cũ vào `existing_tag`. Code quay lại nhưng schema thì không, nên kiểm tra migration trước. Bản dump trước mỗi lần deploy nằm ở `~/edusky/backup/pre-deploy-*.dump`, giữ 5 bản gần nhất.

**Ổ đĩa:** mỗi lần deploy tự xóa image EduSky cũ, chỉ giữ bản hiện tại và bản liền trước. Kiểm tra bằng `df -h /` và `docker system df`.

**Sao lưu hằng ngày:** thêm vào `crontab -e` trên VPS. Lệnh giữ 7 bản và cần sao chép thêm ra máy khác.

```cron
0 3 * * * cd ~/edusky && mkdir -p backup && umask 077 && docker compose exec -T postgres pg_dump -U edusky -Fc edusky > backup/tmp.dump && mv backup/tmp.dump backup/edusky-$(date +\%u).dump
```

Diễn tập khôi phục theo [hướng dẫn restore](DEPLOYMENT.md#diễn-tập-backup-và-restore).

**Khi nào cần nâng cấp:** API thường xuyên trên 900 MB, swap tăng liên tục, hoặc p95 vượt 1 giây trong giờ học.

## Khóa bảo vệ AI Tutor

Sau khi triển khai, Admin mở **Cấu hình → AI Tutor**. Chọn nhà cung cấp, nhập URL, model và API key, kiểm tra kết nối rồi lưu. Kiểm tra chỉ gửi một yêu cầu thử, không lưu thay đổi. Nếu chuyển URL hoặc chuẩn API, nhập lại key. Khi xóa key trên giao diện, Gia sư AI cũng bị tắt. Bật lại với key mới hoặc cấu hình môi trường cùng đích.

- Backend ưu tiên `APP_TUTOR_CONFIG_SECRET` đã cấp. Nếu đang dùng biến này, giữ nguyên và sao lưu riêng bằng trình quản lý secret. Script không sao chép giá trị này.
- Nếu chưa có secret, backend tự tạo khóa 32 byte trong volume `tutor_keys` tại `/var/lib/edusky/tutor/tutor.key`. Chỉ API gắn volume. Giữ volume khi cập nhật container.
- Khi khởi động với bản ghi đã mã hóa, backend không tự tạo khóa thay thế nếu file mất. Sai khóa, mất khóa hoặc dữ liệu mã hóa hỏng sẽ chặn thay đổi cấu hình và không chuyển ngầm sang key từ môi trường.
- Với key cũ dạng văn bản, Admin lưu lại cấu hình cùng đích để mã hóa. Không bật log request body. Xử lý các bản sao DB cũ như dữ liệu nhạy cảm.

### Sao lưu và khôi phục

Sau mỗi lần phát hành qua GitHub Actions, script kiểm tra bản sao tại `$HOME/.config/edusky/tutor.key` (quyền 600). File nằm ngoài thư mục chứa bản dump. Nếu bản sao khác khóa hiện tại, script giữ bản cũ và cảnh báo. Bản sao trên cùng máy không bảo vệ khi mất cả VPS. Lưu thêm một bản mã hóa bên ngoài VPS, tách khỏi bản dump và gắn nhãn theo môi trường.

Chạy dưới cùng user deploy tại VPS. Lệnh đầu kiểm tra hoặc tạo bản sao. Chỉ chạy lệnh thứ hai nếu thiếu file khóa trong volume và đã xác nhận bản sao đúng với DB. Không chạy đồng thời với deploy.

```bash
cd "$HOME/edusky"
bash vps/bin/tutor-key.sh backup
# Chỉ khi cần khôi phục khóa tự sinh đã mất
bash vps/bin/tutor-key.sh restore
```

Khôi phục từ chối ghi đè file hiện có. Nếu sai khóa, giữ file hiện tại để điều tra, kiểm tra đúng volume và biến môi trường trước. Khi dùng secret do vận hành cấp, khôi phục chính biến gốc rồi tạo lại container backend. Sau khi phục hồi, kiểm tra trạng thái **API key đã được mã hóa** và thử kết nối trong Admin. Không dán khóa vào log hoặc ticket.

## Checklist

- [ ] Workflow `Deploy to VPS` chạy xanh và rollback đã diễn tập một lần.
- [ ] `docker compose ps` báo `healthy` và HTTPS hoạt động.
- [ ] `.env` có quyền 600, mật khẩu khác nhau và không nằm trong Git.
- [ ] Bản sao lưu đã khôi phục thử và có một bản nằm ngoài VPS.
