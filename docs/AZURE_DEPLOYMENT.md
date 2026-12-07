- **Mục đích** Sizing, triển khai và nghiệm thu EduSky trên Azure.
- **Đối tượng đọc** Leader, Backend và vận hành.
- **Cập nhật lần cuối** 2026-12-07
- **Owner** Backend và DevOps

# Triển khai pilot trên Azure

## Cấu hình đề xuất

**[GIẢ ĐỊNH]** Azure Southeast Asia, 20–50 người dùng đồng thời, Python là ngôn ngữ chấm duy nhất, một worker ban đầu. Đây là cấu hình khởi điểm cho pilot. Kiểm tra SKU, quota và mức giá theo subscription trước khi tạo tài nguyên. [Azure Pricing Calculator](https://azure.microsoft.com/en-us/pricing/calculator/)

| Thành phần | Cấu hình ban đầu | Điều kiện tăng |
| --- | --- | --- |
| Web Next.js | Container Apps Consumption, 0,5 vCPU và 1 GiB, min 1 / max 2, ingress HTTPS public, cổng 3000 | Đo p95 và CPU khi nhiều khách vào cùng lúc. |
| API Spring Boot | Container Apps Consumption, 1 vCPU và 2 GiB, min 1 / max 2, ingress nội bộ, cổng 8080 | Tăng replica khi CPU, kết nối DB và p95 cho phép. Chạy hai replica ở production nếu yêu cầu sẵn sàng cao. |
| Worker Spring Boot | Container Apps Consumption, 1 vCPU và 2 GiB, min 1 / max 1 lúc đầu, tắt ingress | Tăng khi thời gian đợi hàng chấm và CPU Judge0 cho thấy còn năng lực thực thi. |
| PostgreSQL Flexible Server | Pilot Burstable B2s, 2 vCore và 4 GiB, 32 GiB, sao lưu 7 ngày, private networking | Production khởi điểm General Purpose 2 vCore, 8 GiB, 64 GiB, backup 14 ngày. Chọn HA nếu cần mục tiêu sẵn sàng. |
| Azure Managed Redis | Balanced B0 0,5 GB hoặc B1 nếu B0 chưa có tại region. Chọn NoCluster, private endpoint, TLS | Kiểm tra khối lượng queue, keys giới hạn, eviction và kết nối. Bật HA cho production. |
| Judge0 CE | Linux VM Standard_D2as_v5, 2 vCPU và 8 GiB, managed disk 64 GiB, subnet riêng, không public IP | Khi runner bão hòa và queue tăng, thử D4as_v5 4 vCPU và 16 GiB rồi đo lại theo bài có nhiều test. |

Dùng Azure Container Registry Basic với managed identity để pull image, Key Vault và Azure Monitor hoặc Log Analytics. Tính phí cả mức replica tối thiểu, VM, ổ lưu trữ, managed database, Redis, log, egress, SMTP và nhà cung cấp AI. Đặt budget alert và retention log trước khi pilot. [Container Apps](https://learn.microsoft.com/en-us/azure/container-apps/workload-profiles-overview) · [PostgreSQL](https://learn.microsoft.com/en-us/azure/postgresql/flexible-server/concepts-compute-storage) · [Azure Managed Redis](https://learn.microsoft.com/en-us/azure/redis/plan-tiers-and-capacity) · [VM Dasv5](https://learn.microsoft.com/en-us/azure/virtual-machines/sizes/general-purpose/dasv5-series?tabs=sizebasic)

~~~mermaid
flowchart LR
    U["Trình duyệt HTTPS"] --> W["Next.js public ingress"]
    W -->|"Proxy cùng origin /api/v1"| A["API Spring Boot nội bộ"]
    A --> P[("PostgreSQL Flexible Server")]
    A --> R[("Azure Managed Redis không chia shard phía client")]
    G["Worker Spring Boot riêng subnet"] --> P
    G --> R
    G -->|"Mạng riêng, token runner"| J["Judge0 VM Linux"]
    A -->|"HTTPS khi bật Tutor"| T["API nhà cung cấp mô hình"]
~~~

## 1. Chuẩn bị subscription, mạng và secrets

1. Tạo Resource Group, VNet, vùng triển khai và budget. Cấp subnet riêng cho Container Apps Environment chạy Web/API, cho Worker, cho PostgreSQL delegated subnet và cho VM Judge0. Đặt Web/API cùng environment để dùng DNS nội bộ. Tách Worker qua environment khác cùng VNet nếu chỉ Worker được kết nối Judge0 ở mức NSG.
2. Dùng private DNS cho PostgreSQL và private endpoint Redis. Liên kết zone với VNet có Web/API và Worker. Chọn NoCluster cho Redis vì ứng dụng dùng kết nối Redis đơn và các khóa quota có thao tác nhiều khóa. Với cấu hình Redis hiện tại, dùng access key lưu trong Key Vault, TLS và cổng lấy từ endpoint của cache, thông thường là 10000. [Redis clustering](https://learn.microsoft.com/en-us/azure/redis/choose-clustering-policy) · [Azure Managed Redis](https://learn.microsoft.com/en-us/azure/redis/overview)
3. Tạo container registry và managed identities. Cấp quyền pull registry cho từng danh tính theo chế độ quyền registry. Cấp Key Vault Secrets User cho danh tính của app chỉ trên secret mà app dùng. Chèn secret vào Container Apps bằng tham chiếu Key Vault và env dạng `secretref:<name>`. [Secret và managed identity](https://learn.microsoft.com/en-us/azure/container-apps/manage-secrets)
4. Lấy domain web và HTTPS, địa chỉ gửi email, endpoint SMTP 587 có STARTTLS nếu bật xác minh hoặc reset. Chuẩn bị dữ liệu khóa học thật, người phụ trách Admin và tài khoản QA cho khách, học viên, hai tác giả và Admin. Profile `pilot` chỉ dùng nếu cần seed demo tương ứng. Profile `staging` dùng migration mặc định và giữ cookie secure.

## 2. Đặt cấu hình và đưa image lên ACR

| Phạm vi | Cấu hình |
| --- | --- |
| API và Worker | `DB_URL=jdbc:postgresql://<postgres-fqdn>:5432/<database>?sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory`, `DB_USER`, `DB_PASSWORD`, `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, `REDIS_TLS=true`. JDBC dùng trust store Java. Nếu vận hành cấp một file CA riêng cho PGJDBC, dùng `sslmode=verify-full&sslrootcert=/path/to/verified-ca.pem` thay cho `sslfactory` và mount file theo cấu hình hạ tầng. |
| API | `SPRING_PROFILES_ACTIVE=staging`, `FRONTEND_ORIGINS=https://<web-domain>`, `READINESS_COMPONENTS=readinessState,db,redis`. Startup probe và liveness `/actuator/health/liveness`, readiness `/actuator/health/readiness`. Đặt thời gian startup đủ để Flyway hoàn tất. Giữ `SANDBOX_SUBMISSIONS_ENABLED=false` và `TUTOR_ENABLED=false` trong lần lên đầu. |
| Worker | `SPRING_PROFILES_ACTIVE=worker`, `JUDGE0_BASE_URL`, `JUDGE0_PYTHON_LANGUAGE_ID` và `JUDGE0_AUTH_TOKEN`. Tắt ingress, giữ ít nhất một replica. Worker chạy không có HTTP server và dùng schema do API migrate. [Scaling worker](https://learn.microsoft.com/en-us/azure/container-apps/scale-app) |
| Web | Port 3000. `BACKEND_URL` là build arg cho image Next vì rewrite có đích tại thời điểm build. Dùng FQDN nội bộ ổn định của API. Browser chỉ dùng `/api/v1` trên domain web. |
| Email và Tutor | Chỉ API nhận SMTP và khóa mô hình. Bật xác minh bắt buộc sau khi đường gửi email, link reset và xác minh đã qua smoke. Cấu hình Tutor theo bảng bên dưới. |

Tạo ba Container Apps qua Portal hoặc CLI với thông số trên. Với app đã tạo, có thể xây image từ checkout đã review và đưa revision mới lên bằng CLI. Biến `$api`, `$web`, `$worker`, `$rg` và `$acr` trỏ đến tên tài nguyên của nhóm.

~~~powershell
$release = (git rev-parse --short HEAD).Trim()
az acr build --registry $acr --image "edusky/backend:$release" --file Dockerfile ./backend
$login = az acr show --name $acr --query loginServer -o tsv
$backendDigest = az acr repository show --name $acr --image "edusky/backend:$release" --query digest -o tsv
$backendImage = "$login/edusky/backend@$backendDigest"

az containerapp update --resource-group $rg --name $api --image $backendImage
# Chờ API readiness UP, Flyway thành công, rồi mới cập nhật worker.
az containerapp update --resource-group $rg --name $worker --image $backendImage
$apiFqdn = az containerapp show --resource-group $rg --name $api --query properties.configuration.ingress.fqdn -o tsv
az acr build --registry $acr --image "edusky/web:$release" --file Dockerfile --build-arg "BACKEND_URL=https://$apiFqdn" ./frontend
$webDigest = az acr repository show --name $acr --image "edusky/web:$release" --query digest -o tsv
az containerapp update --resource-group $rg --name $web --image "$login/edusky/web@$webDigest"
~~~

Kiểm tra readiness nội bộ từ Container Apps Environment và kiểm tra route qua web từ trình duyệt. Ghi lại revision/digest cũ trước rollout. Rollback về digest cũ khi schema tương thích và diễn tập restore trước khi dùng dữ liệu thật. SSE ứng dụng giới hạn 60 giây. Kiểm tra truyền từng event qua proxy, và polling tiếp tục khi stream đóng. [Ingress Container Apps](https://learn.microsoft.com/en-us/azure/container-apps/ingress) · [Health probes](https://learn.microsoft.com/en-us/azure/container-apps/health-probes) · [Restore và rollback](DEPLOYMENT.md)

Đăng ký và xác minh tài khoản người quản trị đầu tiên qua web. Người vận hành DB có quyền truy cập qua mạng quản trị có thể cấp `ADMIN` một lần bằng ID tài khoản đã đối chiếu. Ví dụ dưới nhận tham số `admin_id` của `psql` và cần trả đúng một hàng. Đăng xuất rồi đăng nhập lại để nạp quyền mới. Lưu người cấp quyền và mốc thời gian trong nhật ký vận hành.

```sql
UPDATE account
SET role = 'ADMIN'
WHERE id = :'admin_id'::bigint
  AND role = 'LEARNER'
  AND email_verified_at IS NOT NULL
RETURNING id, role;
```

## 3. Judge0 hiện chạy thế nào

Dev Compose chỉ cung cấp PostgreSQL, Redis và API tùy profile. E2E có `judge0-stub` riêng và chạy worker qua profile `worker`. Compose staging có service worker theo profile `grading` và nhận URL Judge0 do hạ tầng cấp. Runner thật được vận hành riêng.

1. API nhận mã Python, kiểm tra hạn mức, ghi bài nộp vào PostgreSQL và trả `202`. Sau commit gửi ID vào hàng đợi Redis. PostgreSQL giữ trạng thái gốc để worker quét lại khi mất queue hoặc sau restart.
2. Worker nhận lease, tải bộ test của bài tập và gọi Judge0 qua `POST /submissions?base64_encoded=false&wait=false` cho từng test. Worker poll `GET /submissions/{token}`. Payload đặt `enable_network=false`, yêu cầu một lần chạy và truyền thời gian, RAM, số tiến trình và giới hạn file.
3. Worker tổng hợp verdict rồi ghi PostgreSQL. SSE phát trạng thái `QUEUED`, `RUNNING`, `DONE` hoặc `FAILED`. FE lấy chi tiết đã lọc từ API của hệ thống. Kết quả học viên giữ kín đầu vào và đầu ra của test ẩn.
4. Admin quản lý bản nháp bài tập, bộ test và lời giải trong trang biên tập bài học. Phát hành tạo bài tập cùng bộ test trong một transaction. Bộ test của bản đã phát hành được giữ cố định để các lượt chấm đang xếp hàng dùng đúng dữ liệu.

### Điều kiện bật chấm mã thật

- Dùng VM Linux riêng, stock Judge0 CE từ bản phát hành đã kiểm tra cập nhật bảo mật. Kiểm tra yêu cầu Docker, Linux và cgroups của release đã chọn trên VM dành riêng. Ghim image đã kiểm thử. Judge0 chạy DB và Redis riêng của runner. [Release Judge0 chính thức](https://github.com/judge0/judge0/releases)
- Runner có private IP, chỉ cho subnet Worker gọi cổng runner, ưu tiên HTTPS nội bộ và một token riêng. Đặt deny rõ ràng với phần còn lại của VNet trước luật mặc định. Không có đường từ runner sang PostgreSQL, Redis, Key Vault của EduSky hoặc Internet trong lúc thực thi. Chặn đường tới Azure Instance Metadata khỏi môi trường chạy mã và kiểm chứng trên runner. Dùng kênh quản trị riêng cho cập nhật.
- Đặt `ALLOW_ENABLE_NETWORK=false` và `ENABLE_NETWORK=false` trên runner. Kiểm tra `GET /languages` từ Worker với header `X-Auth-Token`, chọn đúng ID Python của instance thay vì dùng ID mặc định phỏng đoán. Kiểm tra một bài Python thử nghiệm, đủ verdict, timeout, giới hạn đầu ra, ẩn test và thời gian xếp hàng. Điều kiện nhận mã thật là smoke đạt trên đúng VM và mạng staging.
- Bật `SANDBOX_SUBMISSIONS_ENABLED=true` cho API sau nghiệm thu. Theo dõi số bài queued/running, tuổi bài chờ, lỗi Judge0, số lần phục hồi và độ trễ chấm. Khi runner lỗi, tắt nhận bài mới trong lúc xử lý, giữ lịch sử hiện có.

## 4. Đổi nhà cung cấp AI

Tutor dùng Spring AI `ChatClient` với Chat Completions. Bậc gợi ý, quota 30 lượt/ngày mặc định và quyền xem lời giải được tính tại backend. Khi bật, provider nhận phần tiêu đề và trích đoạn công khai có giới hạn, đề công khai, verdict và câu hỏi đã che email theo mẫu. Lời giải tác giả lấy trong PostgreSQL khi đã Accepted hoặc có ít nhất 6 lần chưa đạt. Lời giải, test ẩn, mã riêng và lỗi thô không được tự đưa vào prompt.

| Tài khoản đang có | Cấu hình |
| --- | --- |
| OpenAI trực tiếp | `TUTOR_PROVIDER=openai`, `TUTOR_MODEL=<model-id>`, `TUTOR_API_KEY=<secretref>`. Bỏ trống `TUTOR_API_BASE_URL` để dùng `https://api.openai.com/v1`. Adapter gửi `max_completion_tokens` và `store:false`. |
| Azure OpenAI / Microsoft Foundry v1 | `TUTOR_PROVIDER=azure-openai`, `TUTOR_API_BASE_URL=https://<resource>.openai.azure.com/openai/v1` hoặc endpoint v1 do Foundry cấp, `TUTOR_MODEL=<deployment-name>` và key của resource. Adapter gửi `max_completion_tokens`. |
| API tương thích OpenAI | `TUTOR_PROVIDER=openai-compatible`, `TUTOR_API_BASE_URL=https://<provider>/<api-base>`, `TUTOR_MODEL=<provider-model-id>`, `TUTOR_API_KEY=<secretref>`. Gateway cần nhận Bearer API key, `POST <base>/chat/completions` và tham số `max_tokens`. |
| API gốc khác định dạng | Cần tên provider, URL tài liệu/endpoint, cơ chế auth và model hoặc deployment ID để nối `ChatModel` tương ứng. Giữ key ở Key Vault hoặc môi trường backend. |

Trong Azure, tạo secret `tutor-key` từ Key Vault và đặt env `TUTOR_API_KEY=secretref:tutor-key`. Đặt `TUTOR_ENABLED=true` sau khi kiểm tra đúng endpoint và hạn mức. Base URL là phần trước `/chat/completions`. Cấu hình cũ `OPENAI_API_KEY` và `OPENAI_MODEL` còn dùng được làm fallback. Giữ `TUTOR_MAX_PER_MINUTE=4`, `TUTOR_MAX_PER_USER_DAY=30` và `TUTOR_MAX_TOTAL_PER_DAY=150` ở pilot hoặc điều chỉnh theo chi phí đã duyệt. [Spring AI Chat](https://docs.spring.io/spring-ai/reference/2.0/api/chat/openai-chat.html) · [Microsoft Foundry v1](https://learn.microsoft.com/en-us/azure/ai-foundry/openai/api-version-lifecycle)

Nghiệm thu với provider thật bằng tài khoản QA và dữ liệu mẫu. Kiểm tra bậc 1, 2, 3, quota, trường hợp upstream lỗi và độ bám bậc khi người học xin lời giải sớm. Chốt chính sách lưu trữ của nhà cung cấp trước khi dùng với lớp học. Lượt hỏi hiện độc lập ở server. Khả năng lưu hội thoại, gửi code có đồng ý và lỗi đã lọc thuộc phạm vi tiếp theo.

## Checklist pilot

- [ ] Đã kiểm tra giá và quota ở region đã chọn, đặt budget alert, lưu model/digest đã thử và người chịu trách nhiệm rollback.
- [ ] Web cùng origin, API và worker truy cập DB/cache qua private network, migration và diễn tập restore đạt.
- [ ] Admin phân công, tác giả duyệt vòng sửa, khách đọc đúng bản công khai, học viên làm bài đầu vào.
- [ ] Judge0 thật vượt các bước nghiệm thu trên và SSE có fallback polling qua HTTPS.
- [ ] SMTP, quyền truy cập Key Vault, Tutor mẫu trên provider thật và quy tắc dữ liệu đã nghiệm thu.
