- **Mục đích** Triển khai lại EduSky trên Azure bằng 100 USD credit của gói sinh viên, thay Neon và Upstash.
- **Đối tượng đọc** Backend, DevOps và người vận hành.
- **Cập nhật lần cuối** 2026-12-23
- **Owner** Backend và DevOps

# Triển khai trên Azure for Students

Tài liệu dành cho môi trường demo hoặc pilot nhỏ, ưu tiên chi phí thấp. Cấu hình dùng dịch vụ quản lý và mạng riêng nằm ở [Triển khai pilot trên Azure](AZURE_DEPLOYMENT.md).

> **[CẦN XÁC NHẬN]** Stack compose đã chạy thử trên máy dev với PostgreSQL local. Các lệnh Azure, bước restore và Judge0 chưa được chạy thử trên subscription thật.

## Kiến trúc

```mermaid
flowchart LR
    U["Trình duyệt HTTPS"] --> C["Caddy"]
    subgraph VM1["VM app"]
        C --> W["Next.js"]
        W -->|"/api/v1"| A["API Spring Boot"]
        A --> R[("Redis")]
        G["Worker Spring Boot"] --> R
    end
    A --> P[("Azure PostgreSQL Flexible Server")]
    G --> P
    G -->|"Mạng riêng, token"| J["VM Judge0"]
```

| Trước đây | Thay bằng |
| --- | --- |
| Neon | Azure Database for PostgreSQL Flexible Server B1ms |
| Upstash | Container Redis trên VM app, lưu bằng AOF |
| Container Apps | Docker Compose trên VM app |

Mã nguồn vẫn ở GitHub, image nền lấy từ Docker Hub và chứng chỉ HTTPS do Let's Encrypt cấp. Ứng dụng và dữ liệu chạy trên Azure.

## Chi phí

Giá Southeast Asia tra ngày 2026-12-23, tính 730 giờ/tháng, chưa gồm thuế và băng thông vượt mức miễn phí.

| Tài nguyên | USD/tháng |
| --- | --- |
| VM app `Standard_B2als_v2`, 2 vCPU, 4 GB, chạy 24/7 | 34,5 |
| VM Judge0 `Standard_B2ats_v2`, 1 GB | 0 (750 giờ/tháng trong 12 tháng) |
| PostgreSQL B1ms, 32 GB dữ liệu, 32 GB backup | 0 (750 giờ/tháng trong 12 tháng) |
| 2 ổ Standard SSD 32 GB và 2 IP tĩnh | khoảng 12 |
| **Tổng** | **khoảng 47** |

- 100 USD dùng được khoảng 2 tháng nếu chạy 24/7. Nếu chỉ bật VM app 10 giờ/ngày, chi phí còn khoảng 26 USD/tháng, dùng được gần 4 tháng.
- Ưu đãi 12 tháng dành cho người chưa từng có tài khoản Azure. Nếu không còn ưu đãi, PostgreSQL tốn thêm khoảng 23 USD/tháng và VM Judge0 khoảng 9 USD/tháng.
- Khi hết credit, subscription bị vô hiệu hóa. Đặt cảnh báo ở mức 50 và 80 USD trong Cost Management → Budgets, và kiểm tra credit còn lại hằng tuần.

## 1. Chuẩn bị

Cần Docker, Git, OpenSSH và Azure CLI trên máy triển khai. Ví dụ dùng Bash. Trên Fedora:

```bash
sudo dnf install azure-cli
az login
az account show --query "{ten:name,trangthai:state}" -o table
az policy assignment list --query "[].{ten:displayName,thamso:parameters}" -o json
az vm list-skus -l southeastasia --size Standard_B2 --all -o table
```

Gói sinh viên thường giới hạn region bằng policy. Nếu `southeastasia` không được phép hoặc thiếu VM size, đổi `LOC` ở bước 2 và tra lại giá.

## 2. Tạo tài nguyên

Tạo file biến **ngoài repo**. File chứa mật khẩu, không commit.

```bash
umask 077
cat > ~/edusky-azure.env <<EOF
export LOC=southeastasia
export RG=rg-edusky-student
export LABEL=edusky-$(openssl rand -hex 3)
export PG=edusky-pg-$(openssl rand -hex 3)
export PGV=16
export DB_PASSWORD=Aa1$(openssl rand -hex 16)
export REDIS_PASSWORD=$(openssl rand -hex 24)
export JUDGE0_AUTH_TOKEN=$(openssl rand -hex 24)
export SEED_LEARNER_PASSWORD=$(openssl rand -hex 12)
export SEED_AUTHOR_PASSWORD=$(openssl rand -hex 12)
export SEED_ADMIN_PASSWORD=$(openssl rand -hex 12)
EOF
source ~/edusky-azure.env
```

Chạy `source ~/edusky-azure.env` mỗi khi mở terminal mới. `PGV` là major version của PostgreSQL: nếu giữ dữ liệu cũ, chạy `SELECT version();` trên Neon và sửa `PGV` cho trùng.

### Mạng và firewall

```bash
for p in Compute Network DBforPostgreSQL; do az provider register -n Microsoft.$p --wait; done
az group create -n $RG -l $LOC

az network vnet create -g $RG -n vnet --address-prefix 10.0.0.0/16 \
  --subnet-name app --subnet-prefix 10.0.1.0/24
az network vnet subnet create -g $RG --vnet-name vnet -n judge --address-prefix 10.0.2.0/24
az network nsg create -g $RG -n nsg-app
az network nsg create -g $RG -n nsg-judge

MYIP=$(curl -4s https://ifconfig.me)
az network nsg rule create -g $RG --nsg-name nsg-app -n web --priority 100 \
  --access Allow --protocol Tcp --destination-port-ranges 80 443
for n in app judge; do
  az network nsg rule create -g $RG --nsg-name nsg-$n -n ssh --priority 110 \
    --access Allow --protocol Tcp --source-address-prefixes $MYIP --destination-port-ranges 22
done

# Chỉ VM app gọi được Judge0. Judge0 không gọi được vào mạng nội bộ.
az network nsg rule create -g $RG --nsg-name nsg-judge -n from-app --priority 100 \
  --access Allow --protocol Tcp --source-address-prefixes 10.0.1.4 --destination-port-ranges 2358
az network nsg rule create -g $RG --nsg-name nsg-judge -n deny-in --priority 200 \
  --access Deny --protocol '*' --source-address-prefixes VirtualNetwork --destination-port-ranges '*'
az network nsg rule create -g $RG --nsg-name nsg-judge -n deny-out --priority 200 --direction Outbound \
  --access Deny --protocol '*' --destination-address-prefixes VirtualNetwork --destination-port-ranges '*'
```

Khi IP mạng của bạn đổi, cập nhật rule SSH:

```bash
for n in app judge; do
  az network nsg rule update -g $RG --nsg-name nsg-$n -n ssh \
    --source-address-prefixes $(curl -4s https://ifconfig.me)
done
```

### Hai VM và PostgreSQL

```bash
az vm create -g $RG -n vm-app --image Ubuntu2404 --size Standard_B2als_v2 \
  --admin-username azureuser --generate-ssh-keys --vnet-name vnet --subnet app \
  --private-ip-address 10.0.1.4 --nsg nsg-app --public-ip-sku Standard \
  --public-ip-address-dns-name $LABEL --storage-sku StandardSSD_LRS --os-disk-size-gb 32
az vm create -g $RG -n vm-judge --image Ubuntu2204 --size Standard_B2ats_v2 \
  --admin-username azureuser --generate-ssh-keys --vnet-name vnet --subnet judge \
  --private-ip-address 10.0.2.4 --nsg nsg-judge --public-ip-sku Standard \
  --storage-sku StandardSSD_LRS --os-disk-size-gb 32

cat >> ~/edusky-azure.env <<EOF
export APP_IP=$(az vm show -d -g $RG -n vm-app --query publicIps -o tsv)
export JUDGE_IP=$(az vm show -d -g $RG -n vm-judge --query publicIps -o tsv)
EOF
source ~/edusky-azure.env

az postgres flexible-server create -g $RG -n $PG -l $LOC --tier Burstable \
  --sku-name Standard_B1ms --storage-size 32 --version $PGV --backup-retention 7 \
  --admin-user eduskyadmin --admin-password "$DB_PASSWORD" --public-access $APP_IP
```

PostgreSQL có endpoint public, firewall chỉ nhận IP của VM app và kết nối dùng TLS. Đây là đánh đổi so với private networking trong tài liệu pilot.

### Docker và database

```bash
for ip in $APP_IP $JUDGE_IP; do
  ssh azureuser@$ip 'curl -fsSL https://get.docker.com | sudo sh && sudo usermod -aG docker azureuser'
done
ssh azureuser@$APP_IP "docker run --rm -e PGPASSWORD='$DB_PASSWORD' postgres:$PGV \
  psql 'host=$PG.postgres.database.azure.com user=eduskyadmin dbname=postgres sslmode=require' \
  -c 'CREATE DATABASE edusky'"
```

## 3. Chuyển dữ liệu từ Neon

Bỏ qua bước này nếu bắt đầu với database mới.

1. Dừng API và worker cũ để dữ liệu không đổi trong lúc dump.
2. Ghi lại `SPRING_PROFILES_ACTIVE` của API cũ để dùng ở bước 5.
3. Lấy connection string trực tiếp của Neon, host không có `-pooler`.
4. Dump và restore **trước khi API mới khởi động lần đầu**.

```bash
export NEON_URL='postgresql://...'
(umask 077; docker run --rm postgres:$PGV pg_dump "$NEON_URL" -Fc --no-owner --no-privileges > ~/edusky.dump)
ssh azureuser@$APP_IP "docker run --rm -i -e PGPASSWORD='$DB_PASSWORD' postgres:$PGV pg_restore \
  -d 'host=$PG.postgres.database.azure.com user=eduskyadmin dbname=edusky sslmode=require' \
  --no-owner --no-privileges --exit-on-error" < ~/edusky.dump
```

Upstash không cần chuyển. Redis giữ hàng đợi và bộ đếm hạn mức, còn trạng thái bài nộp nằm trong PostgreSQL và được worker quét lại.

## 4. Build image

Azure đang tạm dừng ACR Tasks với credit miễn phí, vì vậy `az acr build` có thể không chạy. Build tại máy rồi gửi qua SSH, không cần Container Registry. Chạy từ thư mục gốc của repo:

```bash
export TAG=$(git rev-parse --short HEAD)
docker build --platform linux/amd64 -t edusky/backend:$TAG backend
docker build --platform linux/amd64 -t edusky/web:$TAG \
  --build-arg BACKEND_URL=http://backend:8080 frontend
docker save edusky/backend:$TAG edusky/web:$TAG | gzip | ssh azureuser@$APP_IP 'gunzip | docker load'
```

`BACKEND_URL` được ghi vào image lúc build. `backend` là tên service trong Compose.

## 5. Chạy ứng dụng

VM này dùng chung [compose cho VPS 2 vCPU, 4 GB](../infra/docker-compose.vps.yml), đã giới hạn RAM và xoay log sẵn. `COMPOSE_PROFILES` để trống vì PostgreSQL nằm ngoài VM. [Phân bổ tài nguyên](VPS_DEPLOYMENT.md)

```bash
ssh azureuser@$APP_IP 'mkdir -p ~/edusky'
scp -r infra/docker-compose.vps.yml infra/vps azureuser@$APP_IP:edusky/
```

Từ máy triển khai, tạo `.env` trên VM bằng các biến đã có:

```bash
ssh azureuser@$APP_IP 'umask 077; cat > ~/edusky/.env' <<EOF
COMPOSE_FILE=docker-compose.vps.yml
COMPOSE_PROFILES=
DOMAIN=$LABEL.$LOC.cloudapp.azure.com
TAG=$TAG
DB_URL=jdbc:postgresql://$PG.postgres.database.azure.com:5432/edusky?sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory
DB_USER=eduskyadmin
DB_PASSWORD=$DB_PASSWORD
REDIS_PASSWORD=$REDIS_PASSWORD
API_PROFILES=staging,pilot
SANDBOX_SUBMISSIONS_ENABLED=false
JUDGE0_BASE_URL=http://10.0.2.4:2358
JUDGE0_PYTHON_LANGUAGE_ID=0
JUDGE0_AUTH_TOKEN=$JUDGE0_AUTH_TOKEN
SEED_ACCOUNTS_ENABLED=true
SEED_LEARNER_PASSWORD=$SEED_LEARNER_PASSWORD
SEED_AUTHOR_PASSWORD=$SEED_AUTHOR_PASSWORD
SEED_ADMIN_PASSWORD=$SEED_ADMIN_PASSWORD
EOF
```

Profile `pilot` nạp khóa học mẫu. Dùng `API_PROFILES=staging` nếu không cần. Nếu đã restore từ Neon, giữ đúng profile của bản cũ: bỏ `pilot` khi database từng chạy nó có thể làm Flyway báo lỗi validate.

Trên VM app:

```bash
cd ~/edusky
docker compose up -d
docker compose logs -f backend   # chờ "Started CodeLearnApplication", rồi Ctrl+C
docker compose exec web node -e "fetch('http://backend:8080/actuator/health/readiness').then(r=>r.text()).then(console.log)"
```

Khi readiness là `UP`, mở `https://<LABEL>.<LOC>.cloudapp.azure.com`.

### Tài khoản có sẵn cho ba vai trò

Khi `SEED_ACCOUNTS_ENABLED=true`, API tạo ba tài khoản đã xác minh email ngay lúc khởi động:

| Vai trò | Email | Mật khẩu |
| --- | --- | --- |
| `LEARNER` | `learner@edusky.test` | `SEED_LEARNER_PASSWORD` |
| `AUTHOR` | `author@edusky.test` | `SEED_AUTHOR_PASSWORD` |
| `ADMIN` | `admin@edusky.test` | `SEED_ADMIN_PASSWORD` |

Xem mật khẩu trên máy triển khai bằng `grep SEED_ ~/edusky-azure.env`. Không dùng mật khẩu mặc định của profile `dev` trên server public vì chúng nằm trong Git.

- Mật khẩu cần ít nhất 15 ký tự. Thiếu mật khẩu thì API dừng khi khởi động và nêu tên biến còn thiếu.
- Email đã tồn tại được giữ nguyên, kể cả mật khẩu và vai trò. Đổi biến `SEED_*` sau đó không đổi mật khẩu. Nếu database restore từ Neon đã có ba email này, mật khẩu cũ vẫn có hiệu lực.
- Địa chỉ `.test` không nhận được email nên không dùng được chức năng quên mật khẩu.
- Sau lần chạy đầu, có thể đặt `SEED_ACCOUNTS_ENABLED=false`. Tài khoản đã tạo vẫn còn.

## 6. Judge0

SSH vào VM Judge0. Judge0 1.13.1 cần cgroup v1, và VM 1 GB cần thêm swap:

```bash
sudo fallocate -l 4G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
echo 'GRUB_CMDLINE_LINUX="$GRUB_CMDLINE_LINUX systemd.unified_cgroup_hierarchy=0"' \
  | sudo tee /etc/default/grub.d/99-judge0.cfg
sudo update-grub && sudo reboot
```

Đăng nhập lại. `stat -fc %T /sys/fs/cgroup` phải in ra `tmpfs`. Tiếp tục:

```bash
sudo apt-get update && sudo apt-get install -y unzip
wget https://github.com/judge0/judge0/releases/download/v1.13.1/judge0-v1.13.1.zip
unzip judge0-v1.13.1.zip && cd judge0-v1.13.1
nano judge0.conf
```

Sửa các giá trị sau. Hai mật khẩu là của riêng Judge0, không dùng lại mật khẩu EduSky.

```ini
REDIS_PASSWORD=<ngau-nhien>
POSTGRES_PASSWORD=<ngau-nhien>
AUTHN_TOKEN=<trung JUDGE0_AUTH_TOKEN>
ALLOW_ENABLE_NETWORK=false
ENABLE_NETWORK=false
COUNT=1
RAILS_SERVER_PROCESSES=1
```

```bash
docker compose up -d db redis && sleep 10 && docker compose up -d
```

Từ VM app, lấy ID của Python:

```bash
cd ~/edusky
curl -H "X-Auth-Token: $(grep '^JUDGE0_AUTH_TOKEN=' .env | cut -d= -f2)" http://10.0.2.4:2358/languages
```

Trong `.env`, điền `JUDGE0_PYTHON_LANGUAGE_ID`, đặt `COMPOSE_PROFILES=grading` và `SANDBOX_SUBMISSIONS_ENABLED=true`, rồi chạy:

```bash
docker compose up -d --wait
docker compose logs -f worker
```

Nộp thử bài đúng, bài sai, bài lặp vô hạn và bài gọi Internet. Đối chiếu [yêu cầu bảo mật sandbox](sandbox/SECURITY.md) trước khi mở cho học viên. RAM 1 GB rất sát với Judge0: nếu chấm chậm hoặc tiến trình bị kill, tăng cỡ VM (có tính phí).

## 7. Vận hành

### Cập nhật và rollback

Lặp lại bước 4 với commit mới. Trên VM app, ghi lại `TAG` cũ, sửa `TAG` trong `.env`, rồi chạy:

```bash
docker compose up -d --wait
```

Rollback bằng cách đặt lại `TAG` cũ khi schema tương thích. Tạo dump trước mỗi bản có migration. [Restore và rollback](DEPLOYMENT.md)

### Tiết kiệm credit

```bash
az vm auto-shutdown -g $RG -n vm-app --time 1700   # UTC, tức 00:00 giờ Việt Nam
az vm deallocate -g $RG -n vm-app                  # tắt và ngừng tính phí compute
az vm start -g $RG -n vm-app                       # bật lại
```

Lệnh `shutdown` bên trong VM vẫn bị tính phí compute. Ổ đĩa và IP tĩnh vẫn tính phí khi VM tắt.

### Dừng hệ thống cũ

1. Workflow deploy vào Container Apps đã được thay bằng [CI/CD qua SSH](VPS_DEPLOYMENT.md#3-cicd). Xóa secret `AZURE_CREDENTIALS`, `ACR_USERNAME` và `ACR_PASSWORD` trên GitHub. Rule SSH ở bước 2 chỉ nhận IP của bạn, nên VM này cần deploy tay hoặc self-hosted runner.
2. Chạy ổn định vài ngày, đối chiếu số tài khoản, khóa học và bài nộp.
3. Giữ `edusky.dump` ở nơi riêng tư, rồi xóa resource group `rg-edusky-prod`, project Neon và Upstash.

## Tính năng chưa bật

| Tính năng | Điều kiện |
| --- | --- |
| Email xác minh và quên mật khẩu | SMTP của Azure Communication Services cần app và client secret trong Microsoft Entra, tài khoản trường có thể chặn. Một phần dịch vụ này ngừng nhận khách mới từ 2026-10-23. **[CẦN XÁC NHẬN]** Email còn dùng được với tài nguyên mới hay không. |
| AI Tutor | Đặt `TUTOR_PROVIDER=azure-openai` theo [hướng dẫn provider](AZURE_DEPLOYMENT.md#4-đổi-nhà-cung-cấp-ai). Chi phí trừ vào credit. |

## Nguồn

[Azure for Students](https://azure.microsoft.com/en-us/free/students/) · [Azure Retail Prices](https://prices.azure.com/api/retail/prices) · [ACR Tasks](https://learn.microsoft.com/en-us/azure/container-registry/container-registry-tasks-overview) · [Judge0 releases](https://github.com/judge0/judge0/releases) · [SMTP trên Azure](https://learn.microsoft.com/en-us/azure/communication-services/quickstarts/email/send-email-smtp/smtp-authentication)

## Checklist

- [ ] Region, quota và ưu đãi miễn phí đã kiểm tra, budget alert đã đặt.
- [ ] Dữ liệu sau restore khớp với Neon, đăng nhập và bài học hoạt động qua HTTPS.
- [ ] Judge0 chỉ nhận kết nối từ VM app và các bài thử cho đúng verdict.
- [ ] Workflow cũ đã tắt, dump được giữ riêng tư và secret nằm ngoài Git.
