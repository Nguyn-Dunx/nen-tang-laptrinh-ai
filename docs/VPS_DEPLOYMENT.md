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
| 50 kết nối liên tục, trang và API lẫn lộn | 240 request/giây, p95 622 ms, không lỗi |
| 50 kết nối liên tục, chỉ API công khai | 503 request/giây, p95 164 ms, không lỗi |
| 30 lượt đăng nhập cùng lúc | Xong trong 4,2 giây, không lỗi |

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

## 2. Build và gửi lên VPS

Build trên máy của bạn. Build Maven và Next.js ngay trên VPS 4 GB sẽ tranh RAM với hệ thống đang chạy. Chạy từ repo root:

```bash
export VPS=user@ip-cua-vps
export TAG=$(git rev-parse --short HEAD)
docker build --platform linux/amd64 -t edusky/backend:$TAG backend
docker build --platform linux/amd64 -t edusky/web:$TAG --build-arg BACKEND_URL=http://backend:8080 frontend
docker save edusky/backend:$TAG edusky/web:$TAG | gzip | ssh $VPS 'gunzip | docker load'
scp -r infra/docker-compose.vps.yml infra/vps $VPS:edusky/
```

Lần đầu, tạo file cấu hình từ [mẫu](../infra/vps.env.example):

```bash
scp infra/vps.env.example $VPS:edusky/.env
```

## 3. Chạy

Trên VPS, trong `~/edusky`, điền `DOMAIN`, `TAG` và các mật khẩu vào `.env`. Tạo mật khẩu bằng `openssl rand -hex 24`.

```bash
cd ~/edusky && chmod 600 .env && nano .env
docker compose up -d --wait
docker compose ps
docker stats --no-stream
```

Mở `https://<DOMAIN>`. Ba tài khoản `learner@`, `author@` và `admin@edusky.test` dùng mật khẩu `SEED_*` trong `.env`.

Khi có Judge0 riêng, điền các biến `JUDGE0_*`, đặt `COMPOSE_PROFILES=db,grading` và `SANDBOX_SUBMISSIONS_ENABLED=true`, rồi chạy lại `docker compose up -d --wait`. ID Python bằng 0 làm worker khởi động lại liên tục.

## 4. Vận hành

**Cập nhật:** lặp lại bước 2, sửa `TAG` trong `.env`, chạy `docker compose up -d --wait`. API gián đoạn trong lúc khởi động lại, ước tính 15–20 giây (khởi động đo được 11 giây trên máy dev). Quay lại `TAG` cũ nếu có lỗi và schema tương thích.

**Dọn ổ đĩa:** sau khi bản mới chạy ổn, xóa image không còn dùng quá 7 ngày. Lệnh này không động tới volume dữ liệu.

```bash
docker image prune -a --filter "until=168h"
df -h / && docker system df
```

**Sao lưu hằng ngày:** thêm vào `crontab -e` trên VPS. Lệnh giữ 7 bản và cần sao chép thêm ra máy khác.

```cron
0 3 * * * cd ~/edusky && mkdir -p backup && umask 077 && docker compose exec -T postgres pg_dump -U edusky -Fc edusky > backup/tmp.dump && mv backup/tmp.dump backup/edusky-$(date +\%u).dump
```

Diễn tập khôi phục theo [hướng dẫn restore](DEPLOYMENT.md#diễn-tập-backup-và-restore).

**Khi nào cần nâng cấp:** API thường xuyên trên 900 MB, swap tăng liên tục, hoặc p95 vượt 1 giây trong giờ học.

## Checklist

- [ ] `docker compose ps` báo `healthy` và HTTPS hoạt động.
- [ ] `.env` có quyền 600, mật khẩu khác nhau và không nằm trong Git.
- [ ] Bản sao lưu đã khôi phục thử và có một bản nằm ngoài VPS.
