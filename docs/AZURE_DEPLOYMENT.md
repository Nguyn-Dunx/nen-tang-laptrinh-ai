# Deploy EduSky trên Azure với PostgreSQL bên ngoài

**Mục đích** Hướng dẫn deploy frontend, API và worker lên Azure Container Apps; PostgreSQL có thể do Azure hoặc nhà cung cấp khác quản lý.
**Đối tượng đọc** Dev và người vận hành.
**Cập nhật lần cuối** 2026-12-08
**Owner** Backend và DevOps

## Kiến trúc và điều kiện hiện tại

```mermaid
flowchart LR
    Browser["Trình duyệt HTTPS"] --> Web["Next.js<br/>Container Apps public"]
    Web -->|"BACKEND_URL nội bộ"| API["Spring Boot API<br/>Container Apps internal"]
    API --> PG[("PostgreSQL<br/>Azure hoặc dịch vụ ngoài Azure")]
    API --> Redis[("Redis tương thích")]
    Worker["Spring Boot worker<br/>Container Apps không ingress"] --> PG
    Worker --> Redis
    Worker -.->|"Chỉ khi nghiệm thu sandbox"| Judge["Judge0 cô lập"]
```

Backend hiện cần **cả PostgreSQL và Redis**. PostgreSQL lưu dữ liệu, session và schema Flyway; Redis cung cấp submission queue và rate limit. Không thể bỏ Redis chỉ vì đã tách PostgreSQL sang dịch vụ riêng.

| Thành phần | Cấu hình trong repo | Lưu ý triển khai |
| --- | --- | --- |
| Frontend | `frontend/Dockerfile`, Next.js standalone, cổng `3000` | `BACKEND_URL` là build arg; build lại image nếu API URL thay đổi. |
| API | `backend/Dockerfile`, Spring Boot, cổng `8080` | Dùng profile `staging` hoặc cấu hình mặc định; tuyệt đối không dùng `dev` trên Azure. |
| Worker | Cùng image backend, profile `worker`, không mở ingress | Chỉ triển khai khi Judge0 đã được cô lập và nghiệm thu. |
| PostgreSQL | JDBC qua `DB_URL`; Flyway chạy khi API khởi động | Tài khoản ứng dụng cần quyền migration hiện tại. |
| Redis | `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, `REDIS_TLS` | Chọn dịch vụ tương thích với Spring Data Redis/Lettuce và kiểm tra persistence/eviction. |

Compose hiện là cấu hình local/staging có PostgreSQL và Redis đi kèm; Container Apps không đọc cấu hình Compose này. Cấu hình Azure phải khai báo endpoint dịch vụ bằng environment variables/secrets như hướng dẫn dưới đây.

## 1. Chuẩn bị PostgreSQL

1. Tạo database và tài khoản riêng cho từng môi trường. Không dùng tài khoản quản trị dịch vụ làm tài khoản ứng dụng.
2. Ứng dụng chạy Flyway bằng chính `DB_USER` khi API khởi động. Cấp cho tài khoản đó quyền tạo/cập nhật schema và ghi dữ liệu. Nếu muốn tách migration user khỏi runtime user, cần thiết kế quy trình migration riêng trước khi triển khai.
3. Chọn PostgreSQL phiên bản tương thích; CI hiện kiểm thử với PostgreSQL 16. Bật backup/PITR, retention và cảnh báo dung lượng trước khi đưa dữ liệu thật vào.
4. Bắt buộc TLS. Dùng hostname chính thức của nhà cung cấp trong JDBC URL, ví dụ:

   ```text
   jdbc:postgresql://<postgres-fqdn>:5432/<database>?sslmode=verify-full
   ```

   `verify-full` xác minh chứng chỉ lẫn hostname. Đảm bảo CA của nhà cung cấp nằm trong trust store Java của image; nếu không, lấy CA theo kênh chính thức và cấu hình `sslrootcert`/trust store được mount an toàn. Không hạ xuống `sslmode=disable` để vượt lỗi kết nối. Username và password được truyền riêng bằng `DB_USER`/`DB_PASSWORD`, không nhét vào URL.
5. Dùng endpoint private nếu dịch vụ database hỗ trợ private networking/Private Link và cấu hình DNS cho VNet của Container Apps. Nếu chỉ hỗ trợ endpoint public, giới hạn firewall ở **egress IP cố định** của môi trường ứng dụng. Không dùng IP ingress của web/API làm IP nguồn và không mở database cho `0.0.0.0/0`. Nếu cần IP cố định, cấu hình networking/NAT được hỗ trợ cho loại Container Apps Environment đang dùng.
6. Trước khi phát hành, kiểm tra DNS, port, TLS, quyền migration và kết nối từ đúng mạng của Container Apps; thử migration và restore trên staging.

Azure Database for PostgreSQL Flexible Server là một lựa chọn, không phải yêu cầu. Với dịch vụ PostgreSQL bên ngoài Azure, dùng đúng JDBC hostname/port/database, quy tắc firewall và CA do nhà cung cấp cấp. Kiểm tra yêu cầu connection pooler của họ với JDBC/Flyway trước khi dùng production.

## 2. Chuẩn bị Redis và secrets

- Tạo Redis riêng cho mỗi môi trường, cùng region nếu có thể. Ứng dụng hiện cấu hình TLS qua `REDIS_TLS`; đặt `REDIS_TLS=true` nếu dịch vụ yêu cầu TLS.
- Cấu hình `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`. Với Azure Managed Redis, dùng hostname/port và access key hoặc phương thức xác thực mà instance yêu cầu; xác nhận client kết nối được với chính sách cluster của instance.
- Queue nằm trong Redis. Bật persistence/HA phù hợp, không dùng eviction tùy ý cho queue và kiểm thử phục hồi submission khi Redis restart/failover.
- Lưu DB password, Redis credential, SMTP password, Judge0 token và AI key trong Azure Key Vault hoặc Container Apps secrets. Dùng managed identity để truy cập Key Vault/ACR khi có thể; không đặt secret trong Git, image, build arg hay lệnh lưu vào shell history.

## 3. Tạo tài nguyên Azure và cấu hình Container Apps

Tạo Resource Group, Azure Container Registry (ACR), Key Vault và Container Apps Environment. Đặt các dịch vụ dữ liệu cùng region. Khi PostgreSQL/Redis dùng private endpoint, cấu hình VNet integration và private DNS để API/worker phân giải đúng hostname. Cấp managed identity quyền pull image và đọc đúng secrets cần thiết.

Tạo các Container App sau trong cùng environment:

| App | Ingress | Target port | Cấu hình quan trọng |
| --- | --- | --- | --- |
| API | Internal | `8080` | Profile `staging`; PostgreSQL/Redis và secrets; probes health. |
| Web | External HTTPS | `3000` | Next.js proxy `/api/v1` tới API nội bộ; browser chỉ dùng domain web. |
| Worker | Không ingress | Không có HTTP listener | Profile `worker`; cùng DB/Redis; chỉ bật sau khi Judge0 sẵn sàng. |

### Environment variables

**API**

| Biến | Giá trị |
| --- | --- |
| `SPRING_PROFILES_ACTIVE` | `staging`; không dùng `dev`. |
| `DB_URL` | JDBC URL tới database, có TLS mode phù hợp với CA/hostname của nhà cung cấp. |
| `DB_USER`, `DB_PASSWORD` | Tài khoản ứng dụng; password lấy từ Key Vault/secret. |
| `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD` | Endpoint và credential Redis; password lấy từ Key Vault/secret. |
| `REDIS_TLS` | `true` nếu Redis yêu cầu TLS; mặc định hiện tại là `false`. |
| `FRONTEND_ORIGINS` | Origin HTTPS chính xác của web, ví dụ `https://learn.example.com`; không dùng `*`. |
| `READINESS_COMPONENTS` | `readinessState,db,redis` để readiness kiểm tra cả DB và Redis. |
| `SANDBOX_SUBMISSIONS_ENABLED` | `false` cho lần triển khai đầu; chỉ bật sau nghiệm thu worker/Judge0. |
| `AUTH_REQUIRE_VERIFIED_EMAIL` | `true` nếu luồng xác minh email đã được cấu hình và kiểm thử. |

API dùng cookie `CODELEARN_SESSION` với `Secure`, `HttpOnly`, `SameSite=Lax`. Mô hình web proxy `/api/v1` qua Next.js giữ cùng origin cho browser, nên không cần mở API ra Internet để web gọi API. Chỉ đổi cookie/CORS nếu kiến trúc frontend thực sự khác site và đã kiểm thử CSRF.

**Web**

| Biến | Giá trị |
| --- | --- |
| `BACKEND_URL` | URL nội bộ của app API trong cùng Container Apps Environment, ví dụ `http://edusky-api`. Đây là build arg của `frontend/Dockerfile`, không phải runtime env. |

**Worker (chỉ khi bật chấm bài)**

| Biến | Giá trị |
| --- | --- |
| `SPRING_PROFILES_ACTIVE` | `worker`. Profile này tắt web server và Flyway; cần API chạy migration trước. |
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | Cùng database với API. |
| `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, `REDIS_TLS` | Cùng Redis với API. |
| `JUDGE0_BASE_URL`, `JUDGE0_PYTHON_LANGUAGE_ID` | Endpoint riêng và language ID đọc từ đúng Judge0 instance. |
| `JUDGE0_AUTH_TOKEN` | Chỉ đặt nếu Judge0 yêu cầu; lấy từ secret. |

Chỉ bật `AUTH_MAIL_ENABLED` sau khi cấu hình `AUTH_MAIL_FROM`, `AUTH_LINK_ORIGIN` và `SPRING_MAIL_*` để gửi SMTP STARTTLS. Chỉ bật `TUTOR_ENABLED` sau khi cấu hình provider/model và lưu `TUTOR_API_KEY` trong secret.

### Probes

Cấu hình probes tại Container Apps:

- Startup/readiness: `GET /actuator/health/readiness`, cổng `8080`.
- Liveness: `GET /actuator/health/liveness`, cổng `8080`.
- Dành đủ thời gian startup cho Flyway; chỉ đưa traffic vào revision mới sau khi readiness thành công.

Các endpoint health hiện được phép truy cập và readiness mặc định kiểm tra DB; đặt `READINESS_COMPONENTS=readinessState,db,redis` để kiểm tra Redis như cấu hình staging. Liveness không nên phụ thuộc database để tránh restart vòng lặp khi DB tạm mất kết nối.

## 4. Build, publish và deploy image

Chạy các lệnh dưới đây từ repo root sau khi đăng nhập Azure CLI và có quyền build/push ACR. Thay các giá trị `TEN_*` bằng resource thật. `az acr build` build trong Azure và publish image vào ACR.

```bash
ACR_NAME="TEN_ACR_NAME"
RESOURCE_GROUP="TEN_RESOURCE_GROUP"
API_APP="edusky-api"
WEB_APP="edusky-web"
WORKER_APP="edusky-worker"
RELEASE="$(git rev-parse --short=12 HEAD)"
LOGIN_SERVER="$(az acr show --name "$ACR_NAME" --query loginServer -o tsv)"

az acr build \
  --registry "$ACR_NAME" \
  --image "edusky/backend:$RELEASE" \
  --file Dockerfile \
  ./backend

API_DIGEST="$(az acr repository show --name "$ACR_NAME" --image "edusky/backend:$RELEASE" --query digest -o tsv)"
API_IMAGE="$LOGIN_SERVER/edusky/backend@$API_DIGEST"
az containerapp update --resource-group "$RESOURCE_GROUP" --name "$API_APP" --image "$API_IMAGE"
```

Trước khi build web, tạo app API với internal ingress và xác nhận `BACKEND_URL` phân giải được từ cùng Container Apps Environment:

```bash
BACKEND_URL="http://$API_APP"

az acr build \
  --registry "$ACR_NAME" \
  --image "edusky/web:$RELEASE" \
  --file Dockerfile \
  --build-arg "BACKEND_URL=$BACKEND_URL" \
  ./frontend

WEB_DIGEST="$(az acr repository show --name "$ACR_NAME" --image "edusky/web:$RELEASE" --query digest -o tsv)"
WEB_IMAGE="$LOGIN_SERVER/edusky/web@$WEB_DIGEST"
az containerapp update --resource-group "$RESOURCE_GROUP" --name "$WEB_APP" --image "$WEB_IMAGE"
```

Nếu bật worker, deploy cùng backend digest sau khi API readiness `UP` và migration thành công. Đặt `SPRING_PROFILES_ACTIVE=worker`, tắt ingress, rồi kiểm tra worker log và queue trước khi bật nhận bài:

```bash
az containerapp update --resource-group "$RESOURCE_GROUP" --name "$WORKER_APP" --image "$API_IMAGE"
```

Trước mỗi lần cập nhật, ghi lại revision và digest hiện tại. Deploy digest bất biến, không dùng `latest`; giữ lại digest cũ cho rollback. CI backend hiện chạy Maven `verify`, kiểm tra Compose và build backend image; pipeline đó chưa tự publish/deploy Azure. Chạy frontend check (`npm run check` trong `frontend/`) trước khi build web.

## 5. Kiểm tra sau deploy và rollback

1. Xác nhận API revision healthy, readiness `UP`, log Flyway thành công và không có lỗi kết nối DB/Redis.
2. Từ domain HTTPS của web, thử `/api/v1/health`, trang khóa học, đăng nhập/session và CSRF. Kiểm tra `FRONTEND_ORIGINS` trùng chính xác origin production.
3. Kiểm tra health, log, metric và cảnh báo DB/Redis riêng. Không log URL có credential, token, nội dung email hoặc dữ liệu người học.
4. Giữ `SANDBOX_SUBMISSIONS_ENABLED=false` cho tới khi worker, Judge0 và cách ly thực thi đã qua nghiệm thu. Nếu bật AI/email, smoke test provider thực với dữ liệu được phép trước khi mở cho người dùng.
5. Nếu smoke test lỗi, dừng rollout và quay lại digest trước đó chỉ khi schema còn tương thích. Migration có thể đã đổi schema; không rollback image một cách mù quáng. Chỉ restore DB khi đã đánh giá dữ liệu phát sinh sau backup.

## Đánh giá Compose và Dockerfile trong repo

| Tệp | Đã có | Thiếu / lưu ý |
| --- | --- | --- |
| `infra/docker-compose.dev.yml` | PostgreSQL healthcheck và volume; Redis healthcheck; backend chờ DB/Redis healthy; bind port local vào loopback. | Không có frontend; backend chưa có healthcheck. Compose gắn `SPRING_PROFILES_ACTIVE=dev` và `DB_URL` tới service `postgres`, nên không dùng làm Azure/production config. Redis dev không có volume persistence. |
| `infra/docker-compose.staging.yml` | PostgreSQL và Redis có healthcheck/volume; Redis bật AOF; backend/worker có restart policy; worker không mở port. | `DB_URL` vẫn trỏ service `postgres` nội bộ nên staging Compose chưa dùng được PostgreSQL ngoài nếu không chỉnh file. Backend/worker chưa có healthcheck; `depends_on` chỉ chờ DB/Redis. Không có frontend service. |
| `backend/Dockerfile` | Multi-stage JDK/JRE, Maven Wrapper, runtime chạy non-root. | Build image bỏ qua tests (`maven.test.skip=true`); cần chạy `verify` trước publish. Chưa có Docker `HEALTHCHECK`; Azure probes cần cấu hình riêng. Base image dùng tag, chưa pin digest. |
| `frontend/Dockerfile` | Next standalone, runtime chạy user `node`, build hỗ trợ `BACKEND_URL`. | Chưa có Docker `HEALTHCHECK`; Azure probes cần cấu hình riêng. `BACKEND_URL` được nhúng khi build, nên đổi API URL phải build image web mới. Base image Node dùng tag, chưa pin digest. |

**Kết luận:** Dockerfiles đủ để build/deploy container lên Azure khi cấu hình probes, secrets và networking tại Container Apps. Việc thiếu Docker `HEALTHCHECK` không chặn Azure deployment nếu đã cấu hình probes. Compose phù hợp local hoặc staging tự host, không phải cấu hình Azure; để dùng PostgreSQL ngoài với Compose staging cần parameterize `DB_URL` và bỏ/disable service PostgreSQL cùng volume liên quan.

## Tham khảo

- [Triển khai và rollback hiện tại](DEPLOYMENT.md)
- [Thiết lập local](ENVIRONMENT_SETUP.md)
- [Azure Container Apps: giao tiếp giữa apps](https://learn.microsoft.com/azure/container-apps/connect-apps)
- [Azure Container Apps: health probes](https://learn.microsoft.com/azure/container-apps/health-probes)
- [Azure Container Apps: secrets](https://learn.microsoft.com/azure/container-apps/manage-secrets)
- [PostgreSQL Flexible Server: private networking](https://learn.microsoft.com/azure/postgresql/network/concepts-networking-private)
- [Azure Managed Redis: TLS](https://learn.microsoft.com/azure/redis/tls-configuration)

## Checklist

- [ ] API/worker truy cập được PostgreSQL và Redis qua TLS/mạng giới hạn; không dùng profile `dev`.
- [ ] DB credential, Redis credential và các token/key nằm trong Key Vault hoặc Container Apps secrets.
- [ ] API readiness kiểm tra DB/Redis; web proxy gọi API qua địa chỉ nội bộ.
- [ ] Image được kiểm thử, publish và deploy bằng digest; có phương án rollback và backup/restore.
- [ ] Worker/Judge0 chỉ được bật sau khi nghiệm thu cách ly thực thi.
