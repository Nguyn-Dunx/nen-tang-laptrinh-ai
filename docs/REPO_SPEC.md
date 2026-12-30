# EduSky · Đặc tả chức năng và thiết kế hệ thống

**Mục đích** — Giải thích cách EduSky đưa người học từ chọn nghề đến thực hành, cách hệ thống bảo vệ dữ liệu của từng người và cách truy vết hành vi từ giao diện đến mã kiểm thử.

**Đối tượng** — Thành viên mới, người bảo trì, nhóm bảo vệ và người đánh giá. **Phụ trách** — Nhóm EduSky. **Cập nhật** — 30/12/2026.

**Phạm vi đối chiếu** — [Mã nguồn trên master tại c81f037](https://github.com/Nguyn-Dunx/nen-tang-laptrinh-ai/tree/c81f03752f6a72cb8b750fdbd327d3e93ed4d43d). Số liệu bên dưới mô tả mã và cấu hình trong repository. Dữ liệu đã xuất bản, biến môi trường và hiệu năng trên máy chủ có thể khác. [README](../README.md) hướng dẫn chạy. [OpenAPI](api/openapi.yaml) định nghĩa hợp đồng máy đọc được.

| Cần trả lời | Đọc phần |
| --- | --- |
| EduSky phục vụ ai, có những gì? | [1. Phạm vi](#pham-vi) · [2. Công nghệ](#stack) |
| Vì sao dùng một backend nhưng hai tiến trình? | [3. Kiến trúc](#kien-truc) · [4. Module](#module) |
| Request nào thay đổi dữ liệu nào? | [5. API](#api) · [6. Dữ liệu](#du-lieu) · [Danh mục 137 thao tác](#danh-muc-api) |
| Khi nào một kỹ năng được tính là đạt? | [7.1. Tiến độ](#tien-do) · [7.2. Đồng bộ lộ trình](#dong-bo) |
| Ai được xuất bản và khi nào? | [7.3. Biên tập](#bien-tap) · [8. Phân quyền](#quyen) |
| Vì sao có điểm mà chưa đạt, hoặc AI chưa mở lời giải? | [7.4. Chấm bài](#cham-bai) · [7.5. Gia sư](#gia-su) |
| Làm sao vận hành, đánh giá và sửa tiếp? | [9. Tích hợp](#tich-hop) · [10. Kiểm thử và phát hành](#kiem-thu) · [11. Giới hạn](#gioi-han) · [12. Cấu trúc backend](#sap-xep-be) |

<a id="pham-vi"></a>

## 1. Mục tiêu và phạm vi sản phẩm

**Vấn đề.** Việc đọc xong một bài, hiểu khái niệm và viết được chương trình là ba kết quả khác nhau. EduSky lưu chúng riêng để người học có thể nhận ra bước còn thiếu. Chẳng hạn, người đã đọc bài điều kiện và đạt quiz vẫn cần nộp đúng bài tập nếu kỹ năng có yêu cầu đó.

~~~mermaid
flowchart LR
  A["Chọn nghề và bậc"] --> B["Chọn kỹ năng"]
  B --> C["Đọc bài và ghi chú"]
  C --> D{"Đã đủ yêu cầu?"}
  D -->|Thiếu quiz| E["Ôn và làm lại"]
  D -->|Thiếu bài lập trình| F["Thử và nộp mã"]
  E --> D
  F --> G{"Được chấp nhận?"}
  G -->|Chưa| H["Đọc lỗi hoặc hỏi gia sư"]
  H --> F
  G -->|Rồi| D
  D -->|Đủ| I["Chuyển sang kỹ năng kế tiếp"]
~~~

| Phân hệ sản phẩm | Hiện có trong mã | Điều kiện, giới hạn |
| --- | --- | --- |
| RM · Lộ trình | Nghề, bốn bậc, đầu vào, mục tiêu, kỹ năng và bài tổng hợp. Admin soạn phiên bản, chuyển gói và quản lý vòng đời. | Cần xuất bản. Bộ dữ liệu năm nghề là dữ liệu mẫu, số nghề có thể thay đổi. |
| CR · Học liệu | Khóa, bài Markdown, ví dụ Web, quiz, lịch sử, ghi chú, bookmark, Blog và duyệt độc lập. | Trình soạn Markdown không cấp quyền chạy tùy ý component MDX. |
| SB · Thực hành | Playground Web, chạy thử Python, bài nộp có điểm, lịch sử và ôn lỗi. | Web chạy trong trình duyệt. Chấm chính thức hiện nhận `python`. |
| AI · Gia sư | Câu hỏi theo bài, gợi ý theo bậc, phản hồi theo luồng, đánh giá và mở lời giải tác giả. | Hỏi mô hình cần cấu hình riêng. Lời giải đã soạn do backend kiểm tra và trả trực tiếp. |
| CM · Hỗ trợ học | [Trang thực hành](../frontend/src/app/practice/), bài cần ôn và học liệu Blog. | Chưa có luồng Q&A cộng đồng, bảng xếp hạng hay phỏng vấn thử hoàn chỉnh trong các route và hợp đồng hiện tại. |
| AC/AD · Tài khoản và quản trị | Phiên đăng nhập, xác minh, khôi phục, quyền, phân công khóa, thống kê, cấu hình dịch vụ. | OAuth và mail phụ thuộc cấu hình. Quản lý vai trò khác với khóa hoặc xóa tài khoản. |

Trang chủ và nội dung công khai phục vụ khách. Các thao tác lưu tiến độ gắn với tài khoản. Xem [cây trang](../frontend/src/app/), [các tính năng](../frontend/src/features/) và [SecurityConfiguration](../backend/src/main/java/vn/edu/codelearn/platform/common/SecurityConfiguration.java).

<a id="stack"></a>

## 2. Nền tảng kỹ thuật

| Thành phần | Công nghệ | Lý do và phạm vi sử dụng |
| --- | --- | --- |
| Web | Next.js 16 App Router, React 19, TypeScript, TanStack Query 5 | Định tuyến theo file, quản lý yêu cầu và dữ liệu phía client. [package.json](../frontend/package.json) · [lockfile](../frontend/package-lock.json) |
| Nội dung và editor | React Markdown, remark-gfm, CodeMirror, CSS Modules | Kết xuất bài, sửa mã và xem trước. [Trình đọc](../frontend/src/features/courses/lesson-reader.tsx) · [Playground](../frontend/src/features/playground/) |
| HTTP và nghiệp vụ | Java 21, Spring Boot 4.1.0, Spring MVC, Validation, Security, Session JDBC | API REST, kiểm tra đầu vào và phân quyền theo phiên. [POM](../backend/pom.xml) · [khởi động](../backend/src/main/java/vn/edu/codelearn/platform/CodeLearnApplication.java) |
| Dữ liệu | PostgreSQL 16, Spring JDBC, Flyway, Redis 7 | SQL có tham số, giao dịch và khóa bản ghi cho dữ liệu bền vững. Redis cho hàng đợi và hạn mức. [Compose dev](../infra/docker-compose.dev.yml) |
| Tích hợp | Spring AI 2.0.3, Judge0 HTTP, SMTP, OAuth2 Client | Tách việc gọi hệ thống ngoài khỏi logic quyết định điểm, quyền xem lời giải và danh tính. [Cấu hình](../backend/src/main/resources/application.yml) |
| Phát hành | Maven Wrapper, Node.js 24 trong CI, Docker, GHCR, Caddy, GitHub Actions | Build image theo phiên bản, chạy API và Worker từ cùng artifact. [Workflows](../.github/workflows/) · [VPS](../infra/docker-compose.vps.yml) |

Node.js ≥22 là điều kiện trong `package.json`. Nhóm nên dùng Node.js 24.15+ để chạy cả [script seed](../infra/demo/seed.mjs) dùng `argon2Sync`. Chỉ chạy Docker demo cơ bản thì không cần cài JDK và Node trên máy.

<a id="kien-truc"></a>

## 3. Kiến trúc và cách thiết kế

### 3.1. Ranh giới triển khai

Backend là **Modular Monolith** theo [ADR 0001](adr/0001-modular-monolith.md). [ADR 0002](adr/0002-sandbox-worker-and-queue.md) cập nhật cách chạy Worker. Cả hai dùng chung một Maven project, mã nghiệp vụ và schema. Tách tiến trình cho phép khởi động lại Worker độc lập và tránh giữ request chờ từng phép thử. Đổi lại, phải phối hợp phiên bản API, Worker và DB khi thay đổi schema.

~~~mermaid
flowchart TB
  U["Khách, học viên, tác giả, quản trị viên"] -->|HTTPS| C["Caddy"]
  subgraph VPS["Dịch vụ ứng dụng theo cấu hình VPS"]
    C -->|Trang và tài nguyên| W["Next.js"]
    C -->|REST, SSE, NDJSON| A["Spring Boot API"]
    A <--> D[("PostgreSQL")]
    A -->|Hạn mức và ID công việc| R[("Redis")]
    R --> K["Spring Boot Worker"]
    K <--> D
  end
  K <-->|Thực thi từng ca| J["Judge0"]
  A <-->|Spring AI| L["Nhà cung cấp mô hình"]
  A --> M["SMTP"]
  A <--> O["Google hoặc GitHub"]
~~~

- **VPS** — [Caddyfile](../infra/vps/Caddyfile) đưa `/api/v1/*` thẳng vào `backend:8080`, chuyển trang tới `web:3000` và trả 404 cho `/actuator` từ ngoài. `flush_interval -1` phục vụ phản hồi theo luồng. PostgreSQL có thể dùng profile `db` hoặc đặt ngoài máy.
- **Local** — Trình duyệt gọi đường dẫn tương đối. [Next.js](../frontend/next.config.ts) rewrite sang `BACKEND_URL`. Web trong container dùng DNS `backend`, còn dev server chạy trực tiếp dùng `127.0.0.1`. [Compose dev](../infra/docker-compose.dev.yml) cung cấp DB, Redis và API tùy profile.
- **Worker** — [Profile worker](../backend/src/main/resources/application-worker.yml) tắt web server và Flyway. Cần chạy migration từ API trước. [Compose VPS](../infra/docker-compose.vps.yml) bật Worker bằng `grading`. Địa chỉ Judge0 là cấu hình bên ngoài. Sơ đồ mô tả kết nối logic, không xác nhận vị trí vật lý của máy chấm.

### 3.2. Spring MVC nằm ở đâu?

**MVC** là cách Spring nhận và điều phối HTTP. **Chia package theo nghiệp vụ** là cách tổ chức source. Bên trong nhiều package, mã đi theo các tầng Controller → Service → Repository. Controller trả DTO được tuần tự hóa thành JSON, React hiển thị kết quả. Các file `*Views.java` thường chứa cấu trúc dữ liệu trả về. Dự án dùng JDBC và SQL tường minh thay cho mô hình entity JPA.

~~~mermaid
sequenceDiagram
  actor U as Học viên
  participant F as Next.js
  participant S as Bộ lọc bảo mật
  participant C as LearningController
  participant L as LearningService
  participant R as LearningRepository
  participant P as PostgreSQL
  U->>F: Hoàn thành bài
  F->>S: PUT tiến độ, cookie và CSRF
  S->>C: Phiên và yêu cầu hợp lệ
  C->>L: update(courseSlug, lessonSlug, input)
  L->>R: recordView(userId, courseSlug, lessonSlug, true)
  R->>P: Tìm bài công khai và ghi tiến độ
  alt Có bài phù hợp
    P-->>R: Dữ liệu sau ghi
    R-->>L: LessonProgress
    L-->>C: Kết quả
    C-->>F: 200 và trạng thái COMPLETED
  else Không tìm thấy bài
    R-->>L: Không có kết quả
    L-->>F: 404 LESSON_NOT_FOUND qua bộ xử lý lỗi
  end
~~~

| Bước | Trách nhiệm | File đọc trước |
| --- | --- | --- |
| Xác định người dùng | Kiểm tra phiên và phiên bản thông tin đăng nhập | [AccountSessionFilter](../backend/src/main/java/vn/edu/codelearn/platform/common/AccountSessionFilter.java) · [AuthenticatedCurrentUser](../backend/src/main/java/vn/edu/codelearn/platform/identity/AuthenticatedCurrentUser.java) |
| Nhận yêu cầu | Lấy slug từ URL, kiểm tra body `Update` | [LearningController](../backend/src/main/java/vn/edu/codelearn/platform/learning/LearningController.java) · [LearningViews](../backend/src/main/java/vn/edu/codelearn/platform/learning/LearningViews.java) |
| Thực hiện ca sử dụng | Lấy user từ phiên, đặt ranh giới giao dịch, ánh xạ lỗi khi thiếu bài | [LearningService](../backend/src/main/java/vn/edu/codelearn/platform/learning/LearningService.java) |
| Ghi và đọc lại | SQL lọc user và bài, lưu lần xem và thời điểm hoàn thành | [LearningRepository](../backend/src/main/java/vn/edu/codelearn/platform/learning/LearningRepository.java) |
| Bảo vệ hành vi | Kiểm tra hai tài khoản và trạng thái khi đọc lại | [LearningIntegrationTest](../backend/src/test/java/vn/edu/codelearn/platform/learning/LearningIntegrationTest.java) |

### 3.3. Các lựa chọn thiết kế có thể kiểm tra trong mã

| Cách thiết kế | Ví dụ | Giá trị và giới hạn |
| --- | --- | --- |
| Giao diện công khai của module | [PublishedCatalog](../backend/src/main/java/vn/edu/codelearn/platform/content/PublishedCatalog.java), [CurrentUser](../backend/src/main/java/vn/edu/codelearn/platform/identity/CurrentUser.java), [GradingHistory](../backend/src/main/java/vn/edu/codelearn/platform/submission/GradingHistory.java) | Bên gọi yêu cầu dữ liệu cần dùng. Có thể thay đổi truy vấn nội bộ. Vẫn phải kiểm soát những chỗ đọc bảng chéo. |
| Adapter cho dịch vụ ngoài | [SandboxClient](../backend/src/main/java/vn/edu/codelearn/platform/sandbox/SandboxClient.java) → [Judge0Client](../backend/src/main/java/vn/edu/codelearn/platform/sandbox/Judge0Client.java), [TutorProvider](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorProvider.java) → [DynamicTutorProvider](../backend/src/main/java/vn/edu/codelearn/platform/tutor/DynamicTutorProvider.java) | Thử bằng dịch vụ giả lập, thay cấu hình nhà cung cấp mà vẫn giữ luật chấm và mở gợi ý trên máy chủ. |
| Dữ liệu đầu vào và đầu ra riêng | [SubmissionViews](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionViews.java), [TutorViews](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorViews.java) | Chỉ trả trường cần thiết. Bản ghi nội bộ và dữ liệu test ẩn cần phép chiếu riêng trước khi trả. |
| Phiên bản và khóa | [BlogService](../backend/src/main/java/vn/edu/codelearn/platform/content/BlogService.java), [CareerEditor](../backend/src/main/java/vn/edu/codelearn/platform/learning/CareerEditor.java) | Đối chiếu revision khi ghi kết hợp khóa DB. Khi hai người cùng sửa, người lưu sau cần tải lại bản mới. |
| Hành động sau commit và khôi phục | [SubmissionService](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionService.java), [SubmissionWorker](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionWorker.java) | Worker đọc được bài đã commit. Nếu Redis mất thông điệp, DB vẫn còn dữ liệu để xử lý lại. |
| Quy tắc tính toán tách rời | [GradingRules](../backend/src/main/java/vn/edu/codelearn/platform/submission/GradingRules.java) | Kiểm tra phép so sánh, trọng số và ánh xạ lỗi mà không gọi Judge0. |

Đây là thiết kế lai thực dụng. Một số service dùng trực tiếp `JdbcClient`. Không có ranh giới biên dịch riêng cho từng module hay quy tắc bắt buộc mọi tính năng phải đi qua cùng số lớp.

### 3.4. Thiết kế frontend

1. [App Router](../frontend/src/app/) nhận tham số đường dẫn. Ví dụ [trang lộ trình](../frontend/src/app/roadmaps/page.tsx) đọc tham số rồi chuyển cho [Roadmaps](../frontend/src/features/learning/roadmaps.tsx).
2. [Features](../frontend/src/features/) gom component, hook, logic hiển thị và CSS theo công việc. [Components](../frontend/src/components/) chứa phần dùng lại. [Layout](../frontend/src/app/layout.tsx) đặt khung chung. [DESIGN.md](../DESIGN.md) mô tả hướng trình bày.
3. [API client](../frontend/src/lib/api/client.ts) thêm tiền tố URL, lấy CSRF khi ghi, đọc lỗi và phản hồi theo luồng. [Kiểu sinh](../frontend/src/lib/api/schema.d.ts) xuất phát từ OpenAPI. [Kiểu dùng trong ứng dụng](../frontend/src/lib/api/types.ts) giúp component không phải đọc YAML.
4. React Query quản lý dữ liệu lấy từ server. Trạng thái editor và bản nháp cục bộ là dữ liệu riêng. [Hook lưu nháp](../frontend/src/features/sandbox/use-draft-code.ts) không thay thế lịch sử nộp bài trên server.
5. [Playground](../frontend/src/features/playground/web-playground.tsx) dựng [tài liệu xem trước](../frontend/src/features/playground/preview-document.ts) trong iframe. Học viên thấy kết quả Web mà không tạo một bản ghi chấm Python.

### 3.5. Cách tổ chức màn hình và trạng thái

[Quy chuẩn giao diện](../DESIGN.md) và [CSS toàn cục](../frontend/src/app/globals.css) dùng Be Vietnam Pro cho giao diện tiếng Việt và JetBrains Mono cho mã. Các tính năng dùng chung kiểu chữ, khoảng cách và trạng thái tương tác, còn bố cục thay đổi theo nhiệm vụ.

| Không gian | Ưu tiên giao diện | File nên mở |
| --- | --- | --- |
| Trang giới thiệu | Cho khách thử tương tác trước khi tạo tài khoản. Hoạt ảnh tôn trọng tùy chọn giảm chuyển động. | [Landing](../frontend/src/features/landing/) · [SkyEffects](../frontend/src/features/landing/sky-effects.tsx) |
| Học viên | Đưa người học trở về bài gần nhất, đọc tài liệu và mở trợ giúp trong ngữ cảnh của bài. | [Dashboard](../frontend/src/features/learning/dashboard.tsx) · [LessonReader](../frontend/src/features/courses/lesson-reader.tsx) |
| Thực hành | Đặt đề, trình soạn thảo, thao tác chạy và kết quả gần nhau. Phân biệt lỗi biên dịch với sai đầu ra. | [ExerciseWorkspace](../frontend/src/features/sandbox/exercise-workspace.tsx) · [Kết quả](../frontend/src/features/sandbox/submission-results.tsx) |
| Tác giả | Chọn phạm vi được giao, soạn, ghi nhận xét và gửi lại một phiên bản cụ thể. | [Author](../frontend/src/features/author/) · [Assessment](../frontend/src/features/assessment/) |
| Quản trị | Chọn hàng đợi, đối chiếu thay đổi, ghi quyết định. Trình biên tập lộ trình có thao tác xem trước riêng. | [Điều hướng](../frontend/src/features/admin/admin-shared.tsx) · [So sánh nội dung](../frontend/src/features/admin/content-diff.tsx) · [Studio](../frontend/src/features/roadmaps/career-studio.tsx) |

**Ví dụ đổi tài khoản khi đang soạn ghi chú.** Tab A mở bài với tài khoản thứ nhất. Tab B đăng nhập tài khoản thứ hai và thay đổi cookie. Khi tab A lưu, [NotebookService](../backend/src/main/java/vn/edu/codelearn/platform/learning/NotebookService.java) so sánh `expectedAccountId` với phiên hiện tại. Nếu khác, trả `409 NOTEBOOK_ACCOUNT_CHANGED`. Khi hai tab cùng tài khoản sửa nội dung khác nhau, revision giúp phát hiện bản cũ. Nhờ đó, thông tin trên màn hình không tự quyết định chủ sở hữu bản ghi.

<a id="module"></a>

## 4. Bản đồ module backend

Gốc Java [vn.edu.codelearn.platform](../backend/src/main/java/vn/edu/codelearn/platform/) có 165 file ứng dụng, gồm lớp khởi động và 164 file trong tám package. Số lượng dùng để tìm nơi tập trung trách nhiệm, không đo chất lượng theo số file.

| Package | File | Trách nhiệm và điểm vào | Dữ liệu hoặc hợp đồng chính |
| --- | ---: | --- | --- |
| [identity](../backend/src/main/java/vn/edu/codelearn/platform/identity/) | 25 | [AuthController](../backend/src/main/java/vn/edu/codelearn/platform/identity/AuthController.java), [AuthService](../backend/src/main/java/vn/edu/codelearn/platform/identity/AuthService.java), [SocialLogin](../backend/src/main/java/vn/edu/codelearn/platform/identity/SocialLogin.java), [AccountActionService](../backend/src/main/java/vn/edu/codelearn/platform/identity/AccountActionService.java), [UserAdminService](../backend/src/main/java/vn/edu/codelearn/platform/identity/UserAdminService.java) | `account`, `external_login`, token, phiên, `CurrentUser` |
| [common](../backend/src/main/java/vn/edu/codelearn/platform/common/) | 8 | [SecurityConfiguration](../backend/src/main/java/vn/edu/codelearn/platform/common/SecurityConfiguration.java), [RequestIdFilter](../backend/src/main/java/vn/edu/codelearn/platform/common/RequestIdFilter.java), [ApiExceptionHandler](../backend/src/main/java/vn/edu/codelearn/platform/common/ApiExceptionHandler.java), [RedisWindowRateLimiter](../backend/src/main/java/vn/edu/codelearn/platform/common/RedisWindowRateLimiter.java) | Kiểm tra yêu cầu, lỗi HTTP, định danh truy vết, ghi nhật ký cấu hình |
| [content](../backend/src/main/java/vn/edu/codelearn/platform/content/) | 18 | [CatalogController](../backend/src/main/java/vn/edu/codelearn/platform/content/CatalogController.java), [CourseAdminService](../backend/src/main/java/vn/edu/codelearn/platform/content/CourseAdminService.java), [EditorialService](../backend/src/main/java/vn/edu/codelearn/platform/content/EditorialService.java), [EditorialReviewService](../backend/src/main/java/vn/edu/codelearn/platform/content/EditorialReviewService.java), [BlogService](../backend/src/main/java/vn/edu/codelearn/platform/content/BlogService.java) | Khóa, bài, phân công, bản duyệt, Blog, `PublishedCatalog` |
| [learning](../backend/src/main/java/vn/edu/codelearn/platform/learning/) | 36 | [LearningService](../backend/src/main/java/vn/edu/codelearn/platform/learning/LearningService.java), [LessonQuizService](../backend/src/main/java/vn/edu/codelearn/platform/learning/LessonQuizService.java), [NotebookService](../backend/src/main/java/vn/edu/codelearn/platform/learning/NotebookService.java), [StudyService](../backend/src/main/java/vn/edu/codelearn/platform/learning/StudyService.java), [CareerEditor](../backend/src/main/java/vn/edu/codelearn/platform/learning/CareerEditor.java), [LearningPathService](../backend/src/main/java/vn/edu/codelearn/platform/learning/LearningPathService.java) | Tiến độ, mục tiêu, sổ tay, quiz, nghề và đường học nhiều khóa |
| [sandbox](../backend/src/main/java/vn/edu/codelearn/platform/sandbox/) | 29 | [ExerciseService](../backend/src/main/java/vn/edu/codelearn/platform/sandbox/ExerciseService.java), [ProposalService](../backend/src/main/java/vn/edu/codelearn/platform/sandbox/ProposalService.java), [SandboxSettingsService](../backend/src/main/java/vn/edu/codelearn/platform/sandbox/SandboxSettingsService.java), [Judge0Client](../backend/src/main/java/vn/edu/codelearn/platform/sandbox/Judge0Client.java) | Đề, ca thử, đáp án tham chiếu, đề xuất của tác giả, giới hạn thực thi |
| [submission](../backend/src/main/java/vn/edu/codelearn/platform/submission/) | 26 | [TrialRunService](../backend/src/main/java/vn/edu/codelearn/platform/submission/TrialRunService.java), [SubmissionService](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionService.java), [SubmissionWorker](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionWorker.java), [GradingService](../backend/src/main/java/vn/edu/codelearn/platform/submission/GradingService.java), [PracticeReviewService](../backend/src/main/java/vn/edu/codelearn/platform/submission/PracticeReviewService.java) | Lượt thử, bài nộp, lịch sử, kết quả, hàng đợi và SSE |
| [tutor](../backend/src/main/java/vn/edu/codelearn/platform/tutor/) | 19 | [TutorService](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorService.java), [TutorContextReader](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorContextReader.java), [TutorQuota](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorQuota.java), [TutorConfigService](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorConfigService.java) | Gợi ý, quyền xem lời giải, cấu hình, phản hồi và hạn mức |
| [analytics](../backend/src/main/java/vn/edu/codelearn/platform/analytics/) | 3 | [AnalyticsAdminController](../backend/src/main/java/vn/edu/codelearn/platform/analytics/AnalyticsAdminController.java), [AnalyticsService](../backend/src/main/java/vn/edu/codelearn/platform/analytics/AnalyticsService.java), [AnalyticsViews](../backend/src/main/java/vn/edu/codelearn/platform/analytics/AnalyticsViews.java) | Tổng hợp qua các lớp `*AnalyticsReader` của từng module |

### Ai gọi ai?

Mũi tên dưới đây biểu diễn **phụ thuộc qua import Java**, có lược bớt các mũi tên tới `identity` và `common`. Sơ đồ này không biểu diễn mạng hay hàng đợi.

~~~mermaid
flowchart LR
  A[analytics] --> C[content]
  A --> L[learning]
  A --> S[submission]
  A --> T[tutor]
  A --> I[identity]
  T -->|GradingHistory| S
  T -->|PlacementContext| L
  T -->|ExerciseCatalog| X[sandbox]
  T -->|PublishedCatalog| C
  S -->|SandboxClient và ProposalChecks| X
  C -->|ExerciseCatalog| X
  X -->|PublishedCatalog| C
  X -->|QuizBank| L
  L -->|PublishedCatalog| C
  I -->|ApiException| M[common]
  M -->|AccountSessions| I
~~~

**Quy tắc tìm mã.** Đề bài và test case thuộc `sandbox`. Lần nộp và điểm thuộc `submission`. Quyền xem lời giải đi qua `tutor`. Kỹ năng có được tính hoàn thành hay chưa cần xem cả `learning` và [career-plan.tsx](../frontend/src/features/roadmaps/career-plan.tsx). Tên màn hình không nhất thiết trùng tên package.

<a id="api"></a>

## 5. Hợp đồng giữa web và backend

[OpenAPI 3.0.3](api/openapi.yaml) khai báo **116 đường dẫn, 137 thao tác và 160 schema**. Số thao tác tính theo cặp phương thức và đường dẫn, gồm hai probe Actuator. Mỗi mục trong phụ lục ghép đúng phương thức, đường dẫn và `operationId`. Hai cách trả kết quả Tutor trên cùng một POST vẫn là một thao tác trong hợp đồng.

### 5.1. Cách gọi API

- Web dùng tiền tố `/api/v1`. Trong các phần sau, đường dẫn rút gọn như `/courses` đều dùng tiền tố này trừ `/actuator/*` và đường dẫn trang web.
- Lấy `GET /auth/csrf` kèm cookie. Với yêu cầu ghi, gửi giá trị `token` ở header có tên trong `headerName`. Dùng cùng phiên và lấy token mới sau khi thay đổi phiên. Xem [client.ts](../frontend/src/lib/api/client.ts).
- Slug dùng cho khóa, bài, nghề và Blog công khai. ID dùng cho bài tập, lượt nộp, bản duyệt. Trường `revision` xác định phiên bản đang chỉnh. Không dùng ID bài học thay cho ID bài tập.
- Ví dụ `GET /courses?page=0&size=20` bắt đầu ở trang 0, kích thước 1–50 theo [CatalogController](../backend/src/main/java/vn/edu/codelearn/platform/content/CatalogController.java). Tra từng operation trước khi dùng lại quy ước phân trang.
- DTO dùng cả camelCase và snake_case. Đọc đúng `source_code`, `submission_id` từ [SubmissionViews](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionViews.java) và `courseSlug`, `hintLevel` từ [TutorViews](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorViews.java). Không chuyển đổi toàn bộ key ở một interceptor chung.

### 5.2. Ví dụ có thể đối chiếu

**Đọc danh mục.** Lệnh PowerShell chỉ đọc qua web local.

~~~powershell
$base = "http://127.0.0.1:3000/api/v1"
$page = Invoke-RestMethod "$base/courses?page=0&size=20"
$page.items | Select-Object title, slug
~~~

**Nộp Python.** Ví dụ minh họa `POST /exercises/{exerciseId}/submissions`. Dùng ID của đề đang mở, phiên và token thực của người học. Đoạn mã cố tình sai tại giá trị biên 5.

~~~json
{
  "language": "python",
  "source_code": "score = int(input())\nprint('PASS' if score > 5 else 'RETRY')"
}
~~~

API trả `202 Accepted` và `Location: /api/v1/submissions/{id}`. Dưới đây là dữ liệu minh họa cho biên nhận. Trạng thái có thể thay đổi trước khi trình duyệt truy vấn lại.

~~~json
{
  "submission_id": 42,
  "status": "QUEUED",
  "verdict": null,
  "created_at": "2026-12-30T08:00:00Z"
}
~~~

**Theo dõi kết quả.** [use-submission.ts](../frontend/src/features/sandbox/use-submission.ts) mở `GET /submissions/42/events`, lắng nghe sự kiện `status` và đọc lại trạng thái khi cần. Khi luồng kết thúc, dùng `GET /submissions/42` hoặc `/detail` để lấy phần dữ liệu được phép hiển thị. [SubmissionEventStream](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionEventStream.java) giới hạn 60 giây mỗi luồng, tối đa 3 luồng/người và 32 luồng trên một tiến trình. API đọc trạng thái từ PostgreSQL với chu kỳ 1,5 giây.

~~~text
event: status
data: {"submission_id":42,"status":"DONE"}
~~~

**Hỏi gia sư.** Cùng `POST /tutor/hints` có hai cách nhận kết quả. Mặc định API trả JSON gồm `interactionId`, `answer`, `hintLevel`. Với `X-Tutor-Stream: 1`, [TutorStream](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorStream.java) ghi từng dòng `application/x-ndjson`. Đọc đến `result`, không coi dòng `delta` đầu tiên là phản hồi hoàn tất. Nếu lỗi sau khi đã gửi header, [TutorController](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorController.java) có thể gửi dòng `error`.

~~~json
{
  "courseSlug": "python-co-ban",
  "lessonSlug": "dieu-kien",
  "question": "Vì sao chương trình trả RETRY khi điểm bằng 5?"
}
~~~

Ví dụ trên hỏi theo bài học. Muốn nhận bậc gợi ý của một bài tập, thêm `exerciseId` hợp lệ của chính bài học đó. Luồng trả lời minh họa như sau.

~~~text
{"delta":"Hãy kiểm tra dấu so sánh."}
{"result":{"interactionId":17,"answer":"Hãy kiểm tra dấu so sánh.","hintLevel":1}}
~~~

### 5.3. Xử lý lỗi tại giao diện

| HTTP | Ví dụ thực tế | Hành động phù hợp |
| --- | --- | --- |
| 400 | `QUIZ_INVALID_ANSWERS`, `LANGUAGE_NOT_SUPPORTED` | Sửa số lượng câu trả lời, chỉ số hoặc ngôn ngữ. |
| 401 | Phiên hết hạn | Giữ phần người dùng đang viết nếu phù hợp, yêu cầu đăng nhập lại. |
| 403 | Thiếu CSRF, `EMAIL_VERIFICATION_REQUIRED`, `BLOG_INDEPENDENT_REVIEW_REQUIRED` | Phân biệt lỗi phiên với thiếu quyền. Chuyển người duyệt khi bị chặn tự duyệt. |
| 404 | `LESSON_NOT_FOUND`, `EXERCISE_NOT_FOUND` | Kiểm tra slug, quan hệ cha con, quyền sở hữu và trạng thái phát hành. |
| 409 | `QUIZ_VERSION_CONFLICT`, `BLOG_VERSION_CONFLICT`, `CAREER_IN_USE` | Đọc lại phiên bản hoặc giữ lộ trình ở trạng thái lưu trữ. Tránh tự ghi đè. |
| 413 | `SOURCE_CODE_TOO_LARGE`, `CAREER_FILE_TOO_LARGE` hoặc lỗi proxy | Đo kích thước byte và xác định tầng từ chối. |
| 423 | Chưa đủ điều kiện đọc lời giải | Hiển thị điều kiện mở khóa, cho phép luyện tiếp. |
| 429 | Quá hạn mức hoặc quá nhiều bài chờ | Đọc `Retry-After` khi có và tránh gửi trùng. |
| 502 / 503 | Nhà cung cấp lỗi hoặc tính năng chưa sẵn sàng | Giữ câu hỏi, kiểm tra cấu hình dịch vụ. Không biến lỗi hạ tầng thành lần làm sai. |

[ApiExceptionHandler](../backend/src/main/java/vn/edu/codelearn/platform/common/ApiExceptionHandler.java) và [ApiError](../frontend/src/lib/api/client.ts) là điểm đối chiếu các trường `code`, `detail`, `traceId`. Client có thể đọc `X-Request-Id` nếu phản hồi không có trace ID trong body. Proxy, lỗi trước controller và phản hồi sau khi bắt đầu streaming có thể khác định dạng JSON thông thường.

<a id="du-lieu"></a>

## 6. Dữ liệu và tính nhất quán

Có **30 migration đánh số từ V1 đến V30** trong [db/migration](../backend/src/main/resources/db/migration/). [Dữ liệu mẫu](../backend/src/main/resources/db/demo/), [thư viện nghề](../backend/src/main/resources/db/careers/) và [seed local](../infra/demo/seed.mjs) có mục đích khác nhau. Việc chạy đến V30 không tự bảo đảm mọi máy có cùng bộ nội dung.

### 6.1. Quan hệ cốt lõi

Sơ đồ lược bỏ cột kỹ thuật, bảng phiên và lịch sử để làm rõ hai trục. Nội dung thuộc về khóa và bài. Kết quả thuộc về người dùng và đối tượng đã học.

~~~mermaid
erDiagram
  COURSE ||--o{ LESSON : contains
  LESSON ||--o{ LESSON_PROGRESS : tracks
  ACCOUNT ||--o{ LESSON_PROGRESS : reads
  LESSON ||--o{ LESSON_NOTEBOOK : annotates
  ACCOUNT ||--o{ LESSON_NOTEBOOK : owns
  LESSON ||--o{ LESSON_QUIZ : versions
  LESSON_QUIZ ||--o{ LESSON_QUIZ_RESULT : scores
  ACCOUNT ||--o{ LESSON_QUIZ_RESULT : answers
  LESSON ||--o{ EXERCISE : practices
  EXERCISE ||--o{ TEST_CASE : checks
  EXERCISE ||--o{ SUBMISSION : receives
  ACCOUNT ||--o{ SUBMISSION : submits
  SUBMISSION ||--o{ SUBMISSION_TEST_RESULT : produces
  CAREER_STAGE ||--o{ CAREER_SKILL : groups
  LESSON ||--o{ CAREER_SKILL : supports
  EXERCISE o|--o{ CAREER_SKILL : validates
~~~

### 6.2. Bảng nào trả lời câu hỏi nào?

| Câu hỏi | Nguồn dữ liệu | Điểm phải giữ đúng |
| --- | --- | --- |
| Ai đang thao tác? | `account`, `external_login`, `spring_session`, `spring_session_attributes`, `account_action_token` | Phiên xác định tài khoản. Kiểm tra lại trạng thái thông tin đăng nhập khi dùng phiên. |
| Nội dung nào đang hiển thị? | `course`, `lesson`, view `published_lesson` | Đọc bản hợp lệ qua [PublishedCatalog](../backend/src/main/java/vn/edu/codelearn/platform/content/PublishedCatalog.java). Nội dung nháp còn nằm trong luồng riêng. |
| Ai được gửi và duyệt? | `course_author_assignment`, `lesson_draft`, `lesson_review`, `lesson_review_decision` | Giữ phiên bản gửi duyệt và quyết định. Kiểm tra bài đích khi phát hành. |
| Blog nào đã công khai? | `blog_post`, `blog_review` | `published_revision` trỏ đến nội dung đã duyệt. Bản sửa mới có thể đang chờ. |
| Người học còn thiếu bước gì? | `lesson_progress`, `lesson_notebook`, `weekly_learning_goal`, `learning_plan`, `quiz_study_day` | Một người có tiến độ riêng theo bài. Lịch hoạt động và số bài hoàn thành tuần có ý nghĩa khác nhau. |
| Điểm quiz cũ còn hợp lệ? | `lesson_quiz`, `lesson_quiz_result` | Kết quả gắn với user và phiên bản quiz. [QuizBank](../backend/src/main/java/vn/edu/codelearn/platform/learning/QuizBank.java) tạo bản quiz mới khi xuất bản. |
| Lộ trình đang dùng bản nào? | `career_track`, `career_version`, `career_stage`, `career_skill` | `revision` là phiên bản làm việc, `live` là bản công khai. Tài liệu JSONB giữ ảnh chụp phiên bản. |
| Người học đã chọn gì? | `career_goal`, `career_attempt`, `career_check` | Lưu bậc mục tiêu, điểm đầu vào và tự đánh giá riêng với kết quả học thật. |
| Đã chuyển hoặc xóa gói nào? | `career_import`, `career_deletion` | Giữ thông tin người thực hiện và phiên bản. Ticket xem trước có thời hạn. |
| Sơ đồ nhiều khóa lưu ở đâu? | `learning_path`, `learning_path_release`, `learning_path_node_identity`, `learning_path_choice`, `learning_path_placement_attempt` | Khác cấu trúc bốn bậc theo nghề. Không trộn mã node với mã kỹ năng. |
| Ai tạo đề và test? | `author_proposal`, `proposal_event`, `exercise_draft`, `exercise`, `exercise_reference_solution`, `test_case` | Tách nội dung biên soạn, đáp án, ca công khai và ca ẩn. |
| Đó là lần thử hay bài nộp? | `trial_run`, `trial_run_test_result` so với `submission`, `submission_test_result` | Chỉ bài nộp đủ điều kiện tham gia lịch sử chấm dùng cho Tutor. |
| Ai đã đổi cấu hình? | `sandbox_limit_config`, `tutor_config`, `config_audit_log`, `tutor_interaction` | Cấu hình có vòng đời riêng. Thống kê tương tác và phản hồi không phải là lịch sử toàn bộ nội dung hội thoại. |

### 6.3. Ba tình huống ghi đồng thời

- **Hai tab cùng hoàn thành bài.** [LearningRepository](../backend/src/main/java/vn/edu/codelearn/platform/learning/LearningRepository.java) dùng `ON CONFLICT (user_id, lesson_id)`. `GREATEST` giữ lần xem mới nhất, `COALESCE` giữ lần hoàn thành đầu tiên. Mở lại bài không tạo thêm lượt hoàn thành.
- **Hai người sửa cùng một nội dung.** So sánh revision dưới khóa DB trong [BlogService](../backend/src/main/java/vn/edu/codelearn/platform/content/BlogService.java) và [CareerEditor](../backend/src/main/java/vn/edu/codelearn/platform/learning/CareerEditor.java). Nếu dữ liệu đã đổi, trả xung đột để người đang sửa đọc lại.
- **Hai Worker cùng nhìn thấy một ID.** [GradingRepository](../backend/src/main/java/vn/edu/codelearn/platform/submission/GradingRepository.java) quản lý quyền nhận việc có thời hạn và số lần xử lý. Việc hoàn tất phải khớp lần nhận việc còn hiệu lực. Redis chuyển tín hiệu, DB quyết định trạng thái cuối.

Khi thay đổi schema, tạo migration kế tiếp sau khi kiểm tra số mới nhất trên nhánh đích. Chạy thử trên DB mới và bản sao của phiên bản trước. Xem [quy ước database](DATABASE.md), [kiểm thử nâng cấp khóa](../backend/src/test/java/vn/edu/codelearn/platform/CourseMigrationIntegrationTest.java) và [kiểm thử schema chấm bài](../backend/src/test/java/vn/edu/codelearn/platform/SandboxSchemaIntegrationTest.java).

<a id="nghiep-vu"></a>

## 7. Luồng nghiệp vụ và trường hợp biên

<a id="tien-do"></a>

### 7.1. Chọn nghề, làm bài đầu vào và học tiếp

| Khái niệm | Điểm vào | Ý nghĩa |
| --- | --- | --- |
| Career Roadmap | `/careers`, `/me/learning/careers`, [trình biên tập](../frontend/src/features/roadmaps/career-studio.tsx) | Lộ trình chính theo nghề, bốn bậc Fresher → Junior → Middle → Senior. |
| Learning Path | `/learning-paths`, `/me/learning-paths/*`, [LearningPathService](../backend/src/main/java/vn/edu/codelearn/platform/learning/LearningPathService.java) | Sơ đồ node và điều kiện giữa nội dung nhiều khóa. Có phiên bản và bài đầu vào riêng. |
| Mục lục một khóa | `/roadmaps/{courseSlug}`, [LearningService](../backend/src/main/java/vn/edu/codelearn/platform/learning/LearningService.java) | Danh sách bài của một khóa theo thứ tự công khai. |

**Bước 1.** Khách đọc nghề đã phát hành. Người đã đăng nhập có thể làm đầu vào. [CareerPlacement](../backend/src/main/java/vn/edu/codelearn/platform/learning/CareerPlacement.java) đọc câu hỏi theo `live`, loại đáp án trước khi trả và kiểm tra revision khi chấm. Điểm `s` trên `n` câu cho chỉ số bậc `floor(4s / (n + 1))` tính từ 0. Đúng 4/7 cho chỉ số 2, tức Middle. Học viên vẫn có thể chọn mục tiêu khác.

**Bước 2.** Người học mở bài từ kỹ năng, ghi chú trong [NotebookService](../backend/src/main/java/vn/edu/codelearn/platform/learning/NotebookService.java) và đánh dấu hoàn thành. Phần trăm khóa bằng phần nguyên của `100 × số bài hoàn thành / số bài công khai`. Khóa rỗng cho 0%. Mở lại không mất mốc hoàn thành.

**Bước 3.** [LessonQuizService](../backend/src/main/java/vn/edu/codelearn/platform/learning/LessonQuizService.java) chỉ gửi câu hỏi và lựa chọn trước khi có kết quả. Lúc nộp, server kiểm tra `quizId`, số lượng và chỉ số đáp án. Kết quả gồm điểm lượt này, điểm tốt nhất, số lần làm và giải thích từng câu. Nếu quiz đã được thay, học viên cần tải lại thay vì ghép đáp án cũ vào đề mới.

**Bước 4.** [CareerRepository](../backend/src/main/java/vn/edu/codelearn/platform/learning/CareerRepository.java) đọc bằng chứng học. [career-plan.tsx](../frontend/src/features/roadmaps/career-plan.tsx) ghép chúng thành điều kiện hiển thị. Một kỹ năng đạt khi thỏa đồng thời ba dòng sau.

| Điều kiện | Khi cần | Nếu còn thiếu |
| --- | --- | --- |
| Đã hoàn thành bài | Mọi kỹ năng được xét | Trở lại bài đọc |
| Điểm tốt nhất bằng tổng số câu | `needsQuiz` bật | Mở phần quiz |
| Có bài nộp `ACCEPTED` | Kỹ năng gắn `exerciseId` | Mở bài thực hành |

Tử số của bậc là số kỹ năng **bắt buộc** đã đạt cộng một nếu có bài tổng hợp đã đạt. Mẫu số là số kỹ năng bắt buộc cộng một nếu có bài tổng hợp. Với bốn kỹ năng bắt buộc, ba kỹ năng đạt và bài tổng hợp chưa đạt, kết quả là **3/5**. Tự đánh dấu checklist không nâng thành 4/5.

**Bước 5.** [StudyService](../backend/src/main/java/vn/edu/codelearn/platform/learning/StudyService.java), [StudyActivity](../backend/src/main/java/vn/edu/codelearn/platform/learning/StudyActivity.java) và [StudyPlan](../backend/src/main/java/vn/edu/codelearn/platform/learning/StudyPlan.java) phục vụ Góc học tập. Tuần học theo múi giờ `Asia/Ho_Chi_Minh`. Mục tiêu đếm lần đầu hoàn thành từng bài. Một ngày làm quiz hoặc có bài nộp được chấm có thể tính hoạt động dù mục tiêu tuần không tăng.

<a id="dong-bo"></a>

### 7.2. Vòng đời nghề và đồng bộ giữa hai máy

[CareerDocument](../backend/src/main/java/vn/edu/codelearn/platform/learning/CareerDocument.java) và [CareerEditor](../backend/src/main/java/vn/edu/codelearn/platform/learning/CareerEditor.java) tách điều kiện lưu nháp với điều kiện xuất bản. Khi phát hành, hệ thống kiểm tra đủ bốn bậc, thông tin từng bậc, tối thiểu ba câu đầu vào, đáp án hợp lệ, kỹ năng bắt buộc và liên kết tới tài nguyên. Không được dùng lại cùng bài học cho hai kỹ năng trong một tài liệu hoặc lặp bài tập ở nhiều vị trí.

~~~mermaid
sequenceDiagram
  actor A as Admin
  participant F as Trình biên tập
  participant T as CareerTransfer
  participant DB as PostgreSQL
  A->>F: Chọn JSON đã xuất từ máy nguồn
  F->>T: POST preview
  T->>DB: Đối chiếu tài nguyên và revision đích
  alt Gói xung đột hoặc không thay đổi
    T-->>F: Báo cáo, không cấp ticket thực thi
  else Có thể nhập
    T->>DB: Giữ ticket gắn người dùng và fingerprint
    T-->>F: Danh sách thay đổi và ticket
    A->>F: Xác nhận các mục mở lại hoặc thay nháp
    F->>T: POST confirm với cùng gói và ticket
    T->>DB: Kiểm tra lại và ghi trong một giao dịch
    T-->>F: Kết quả hoặc 409 nếu dữ liệu đã đổi
  end
~~~

| Kết quả xem trước | Hành vi |
| --- | --- |
| `CREATE` | Tạo lộ trình mới ở dạng nháp. |
| `SKIP` | Nội dung tương đương, bỏ qua phần này. |
| `UPDATE` | Tạo phiên bản làm việc mới trong khi bản công khai vẫn có hiệu lực. |
| `REPLACE` | Có nháp khác bản công khai. Cần xác nhận thay thế đích danh slug. |
| `REOPEN` | Mở lại lộ trình lưu trữ thành nháp. Cần đồng ý và xuất bản lại. |

**Bảo toàn dữ liệu.** [CareerTransferController](../backend/src/main/java/vn/edu/codelearn/platform/learning/CareerTransferController.java) nhận JSON. [CareerTransfer](../backend/src/main/java/vn/edu/codelearn/platform/learning/CareerTransfer.java) kiểm tra nội dung, lập kế hoạch và ghi nhận ticket. [CareerTransferStore](../backend/src/main/java/vn/edu/codelearn/platform/learning/CareerTransferStore.java) ánh xạ tài nguyên tại đích. Phải gửi đúng tập `resolve` cho các mục cần đồng ý. Ticket dùng một lần trong 15 phút. Nếu có xung đột, xử lý tại nguồn hoặc đích và xem trước lại. Không chuyển tài khoản hoặc kết quả học bằng gói này. Gói có thể chứa đáp án, lời giải và ca kiểm thử, chỉ chia sẻ cho người có trách nhiệm.

**Sau khi nhập.** Kiểm tra bản nháp và so sánh với bản công khai. Chỉ xuất bản sau khi kiểm tra liên kết. Kết quả cũ vẫn gắn với ID học liệu cũ. Thay yêu cầu hoặc đổi liên kết có thể làm tỷ lệ hiển thị thay đổi dù không xóa bản ghi học. So sánh cùng một tài khoản trước và sau cập nhật.

**Ẩn và xóa.** Dùng `ARCHIVE` nếu chỉ cần ẩn. `UNARCHIVE` mở lại ở chế độ riêng tư. `RESTORE` lấy nội dung lịch sử để tạo phiên bản mới. [CareerDeletion](../backend/src/main/java/vn/edu/codelearn/platform/learning/CareerDeletion.java) chỉ cho purge khi là Admin, đúng revision, nhập đúng slug, đã lưu trữ và vượt qua kiểm tra tham chiếu cả các phiên bản cũ. `CAREER_IN_USE` là tín hiệu dừng. Không xóa tiến độ để vượt kiểm tra.

Xem [giao diện chuyển gói](../frontend/src/features/roadmaps/career-transfer.tsx), [quy trình thao tác](LOCAL_PILOT.md) và [E2E phục hồi](../frontend/e2e/zzzzzz-career-recovery.spec.ts).

<a id="bien-tap"></a>

### 7.3. Soạn, duyệt và xuất bản

Ba loại nội dung có các bước khác nhau. Dùng đúng hàng đợi để tránh nhầm giữa phê duyệt và công khai.

| Loại | Người tạo và nơi xử lý | Điều kiện công khai |
| --- | --- | --- |
| Bài học | Tác giả được phân công, trang `/author`. Admin duyệt ở `/admin/reviews`. | Phê duyệt rồi xuất bản. Kiểm tra bản bài học đích trước khi ghi. |
| Quiz và bài tập đề xuất | Tác giả vào `/author/assessments`. Admin vào `/admin/reviews/assessments`. | Quiz kiểm tra dữ liệu câu hỏi. Đề Python phải kiểm tra lời giải mẫu thành công trước khi gửi. Sau đó duyệt và xuất bản. |
| Blog | Tác giả hoặc Admin tạo ở `/blog/editor`. Người duyệt vào `/admin/reviews?tab=blog`. | Một Admin khác người viết duyệt là phát hành. Trả sửa cần lý do. |

#### Bài học và đề xuất của tác giả

~~~mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> IN_REVIEW: Bài học hoặc quiz hợp lệ
  DRAFT --> CHECKING: Kiểm tra lời giải Python
  CHECKING --> VERIFIED: Đạt các ca thử
  CHECKING --> CHECK_FAILED: Cần sửa
  CHECK_FAILED --> DRAFT: Sửa đề xuất
  VERIFIED --> IN_REVIEW: Gửi bản đã kiểm tra
  IN_REVIEW --> CHANGES_REQUESTED: Yêu cầu sửa
  CHANGES_REQUESTED --> DRAFT: Biên tập lại
  IN_REVIEW --> APPROVED: Phê duyệt
  APPROVED --> PUBLISHED: Xuất bản
~~~

Sơ đồ rút gọn các nhánh thường dùng. Các trạng thái `CHECKING`, `VERIFIED` và `CHECK_FAILED` chỉ áp dụng cho đề xuất cần chạy lời giải. Xem [EditorialViews](../backend/src/main/java/vn/edu/codelearn/platform/content/EditorialViews.java) và [ProposalViews](../backend/src/main/java/vn/edu/codelearn/platform/sandbox/ProposalViews.java) để biết tập trạng thái từng loại.

- [EditorialService](../backend/src/main/java/vn/edu/codelearn/platform/content/EditorialService.java) xử lý nháp và gửi duyệt. [EditorialReviewService](../backend/src/main/java/vn/edu/codelearn/platform/content/EditorialReviewService.java) kiểm tra trạng thái, nội dung đích và thời điểm cập nhật trước khi xuất bản. Phục hồi bản từng phát hành tạo dấu vết duyệt mới.
- [ProposalService](../backend/src/main/java/vn/edu/codelearn/platform/sandbox/ProposalService.java) kiểm tra phân công và revision. [ProposalCheckWorker](../backend/src/main/java/vn/edu/codelearn/platform/submission/ProposalCheckWorker.java) nhận việc qua [ProposalChecks](../backend/src/main/java/vn/edu/codelearn/platform/sandbox/ProposalChecks.java) từ DB. Đây là luồng kiểm tra lời giải tác giả, tách khỏi bài nộp của học viên. Khi phát hành, hệ thống đưa đề và ca thử vào kho hoặc tạo quiz qua [QuizBank](../backend/src/main/java/vn/edu/codelearn/platform/learning/QuizBank.java).
- Admin còn có công cụ quản trị trực tiếp ở [CourseAdminController](../backend/src/main/java/vn/edu/codelearn/platform/content/CourseAdminController.java) và [ExerciseDraftController](../backend/src/main/java/vn/edu/codelearn/platform/sandbox/ExerciseDraftController.java). Không suy ra mọi chỉnh sửa của Admin đều đi qua đề xuất tác giả. [Quy trình biên tập](AUTHOR_ASSESSMENTS.md) mô tả cách thử.

#### Blog và nguyên tắc duyệt độc lập

~~~mermaid
sequenceDiagram
  actor W as Người viết
  participant API as BlogController và BlogService
  participant DB as PostgreSQL
  actor R as Admin duyệt
  W->>API: Gửi nháp với revision hiện tại
  API->>DB: Chuyển sang REVIEW và tăng revision
  R->>API: Xem hàng đợi và nội dung chờ
  R->>API: POST decision với revision đã xem
  API->>DB: Khóa bài và kiểm tra trạng thái
  alt Người duyệt là người viết
    API-->>R: 403 BLOG_INDEPENDENT_REVIEW_REQUIRED
  else Phiên bản khác bản đã xem
    API-->>R: 409 BLOG_VERSION_CONFLICT
  else Yêu cầu sửa có lý do
    API->>DB: Lưu lịch sử và trả về DRAFT
  else Phê duyệt
    API->>DB: Lưu snapshot và cập nhật published_revision
    API-->>R: PUBLISHED
  end
~~~

[BlogController](../backend/src/main/java/vn/edu/codelearn/platform/content/BlogController.java) cung cấp danh sách biên tập ở `GET /author/blog`, số bài chờ ở `GET /admin/blog/pending-count` và quyết định ở `POST /admin/blog/{id}/decision`. [BlogService](../backend/src/main/java/vn/edu/codelearn/platform/content/BlogService.java) ghép bản công khai theo `published_revision`, nên sửa bản nháp không tự đổi bài đang hiển thị. [AdminContentReview](../frontend/src/features/admin/admin-content-review.tsx) chọn tab, [BlogQueue](../frontend/src/features/blog/editor.tsx) hiển thị bài và quyết định. Với một tài khoản Admin duy nhất, dùng Tác giả viết bài và để Admin duyệt.

<a id="cham-bai"></a>

### 7.4. Playground, chạy thử và chấm Python

| Thao tác | Thực thi | Dữ liệu và hệ quả |
| --- | --- | --- |
| Thử HTML/CSS/JS | iframe của trình duyệt | Kết quả trực quan, không tính vào lịch sử Judge0. |
| `POST /exercises/{exerciseId}/trial-runs` | [TrialRunService](../backend/src/main/java/vn/edu/codelearn/platform/submission/TrialRunService.java) → hàng đợi riêng → Worker → Judge0 | Giới hạn `trial_max_tests`, chỉ chạy ca công khai. Theo dõi bằng `GET /trial-runs/{trialRunId}`. Có hạn mức và thời gian dọn riêng. |
| `POST /exercises/{exerciseId}/submissions` | [SubmissionService](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionService.java) → hàng đợi bài nộp → Worker → Judge0 | Chấm bộ ca công khai và ẩn. Kết quả chính thức có thể góp vào tiến độ, ôn tập và bậc gợi ý. |
| Kiểm tra lời giải mẫu | Worker nhận đề xuất qua PostgreSQL | Điều kiện biên tập. Không tạo thành tích học viên. |

~~~mermaid
sequenceDiagram
  participant Web as Trang thực hành
  participant API as API
  participant DB as PostgreSQL
  participant Q as Redis
  participant K as Worker
  participant J as Judge0
  Web->>API: POST submissions
  API->>API: Kiểm tra người dùng, đề, kích thước và hạn mức
  API->>DB: Khóa tài khoản, kiểm tra số bài chờ, ghi QUEUED
  DB-->>API: Commit và mã bài
  API->>Q: Sau commit, gửi mã bài
  API-->>Web: 202 và Location
  Web->>API: Mở SSE theo mã bài
  alt Nhận được tín hiệu
    Q-->>K: Mã bài nộp
  else Mất tín hiệu
    K->>DB: Tìm bài chờ đủ điều kiện xử lý
  end
  K->>DB: Nhận việc và đánh dấu RUNNING
  loop Từng ca cần thực thi
    K->>J: Gửi chương trình, đầu vào và giới hạn
    J-->>K: Kết quả chạy và tài nguyên sử dụng
  end
  K->>DB: Ghi kết quả theo lần nhận việc
  API->>DB: Đọc trạng thái theo chủ sở hữu
  API-->>Web: Sự kiện status hoặc kết quả GET
~~~

**Xử lý đồng thời.** [SubmissionService](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionService.java) kiểm tra cờ dịch vụ, bài đã xuất bản, ngôn ngữ, kích thước UTF-8 và giới hạn. Khóa tài khoản trước khi đếm bài đang chờ giúp tránh hai yêu cầu cùng vượt ngưỡng. Chỉ đưa ID lên [RedisSubmissionQueue](../backend/src/main/java/vn/edu/codelearn/platform/submission/RedisSubmissionQueue.java) sau commit. Không suy ra API vẫn nhận được bài khi toàn bộ Redis mất kết nối vì bước kiểm tra hạn mức cũng dùng Redis.

**Phục hồi.** Worker nhận quyền xử lý tạm thời gọi là *lease*. Nếu công việc bị kẹt, [SubmissionWorker](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionWorker.java) kiểm tra hạn xử lý và chính sách thử lại. Không coi việc gọi Judge0 chỉ xảy ra đúng một lần. Phải giới hạn quyền ghi kết quả bằng lần nhận việc hiện hành. [GradingService](../backend/src/main/java/vn/edu/codelearn/platform/submission/GradingService.java) xử lý việc chạy và tổng hợp.

| Trạng thái | Diễn giải cho học viên | Hành động giao diện |
| --- | --- | --- |
| `QUEUED` | Đã lưu, đang chờ | Giữ ID, theo dõi cùng yêu cầu |
| `RUNNING` | Đang thực thi | Cập nhật trạng thái, tránh tạo bản nộp mới khi tải lại |
| `DONE` | Đã có kết luận | Đọc `verdict` và điểm. Chỉ `ACCEPTED` là đạt. |
| `FAILED` | Không thể kết thúc xử lý bình thường | Báo lỗi dịch vụ. Không mặc định chương trình sai. |

**Chấm điểm.** [GradingRules](../backend/src/main/java/vn/edu/codelearn/platform/submission/GradingRules.java) chuẩn hóa xuống dòng và khoảng trắng cuối dòng, xử lý trường hợp vượt tài nguyên và phân loại kết quả. Sáu verdict là `ACCEPTED`, `WRONG_ANSWER`, `TIME_LIMIT`, `MEMORY_LIMIT`, `RUNTIME_ERROR` và `COMPILE_ERROR`. Lỗi biên dịch cho 0 điểm. Nếu nhiều ca còn lại có lỗi khác nhau, thứ tự ưu tiên của verdict là lỗi thực thi, vượt bộ nhớ, vượt thời gian, rồi sai đáp án. Khi tính theo trọng số, hệ thống lấy `điểm tối đa × tổng trọng số đạt / tổng trọng số` và cắt xuống hai chữ số thập phân. Với điểm tối đa 100 và ba ca trọng số 1, 2, 3, đạt hai ca đầu cho **50,00 điểm**, chưa đạt toàn bộ.

**Trường hợp biên để bảo vệ.** Với quy tắc in `PASS` từ điểm 5, thử ba giá trị sau. Đây là bộ minh họa, không suy ra nội dung ca ẩn.

| Đầu vào | Kỳ vọng | `score > 5` | `score >= 5` |
| ---: | --- | --- | --- |
| 4 | RETRY | RETRY | RETRY |
| 5 | PASS | RETRY | PASS |
| 6 | PASS | PASS | PASS |

**Quyền đọc.** [SubmissionRepository](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionRepository.java) lọc theo chủ bài và giới hạn dữ liệu trả về từ ca ẩn. Dùng [màn hình kết quả](../frontend/src/features/sandbox/submission-results.tsx) để kiểm tra phản hồi công khai. [PracticeReviewService](../backend/src/main/java/vn/edu/codelearn/platform/submission/PracticeReviewService.java) phục vụ danh sách bài cần ôn.

<a id="gia-su"></a>

### 7.5. Gia sư AI và điều kiện mở lời giải

~~~mermaid
flowchart TD
  A["Học viên đang học hoặc làm bài"] --> Q{"Muốn làm gì?"}
  Q -->|Hỏi gợi ý| B["Kiểm tra phiên, nhà cung cấp và nội dung công khai"]
  B --> C["Đọc trình độ, đề và lịch sử chấm nếu có"]
  C --> D["Chọn bậc ở backend và giữ hạn mức"]
  D --> E["Lọc dữ liệu rồi gọi Spring AI"]
  E --> F["JSON hoặc NDJSON và mã tương tác"]
  Q -->|Xem lời giải| G["Tìm lời giải của tác giả"]
  G --> H{"Đã đạt hoặc đủ số lần sai?"}
  H -->|Có| I["Đọc lời giải từ kho bài tập"]
  H -->|Chưa| K["423 và tiếp tục luyện tập"]
~~~

1. [Giao diện Tutor](../frontend/src/features/tutor/tutor-panel.tsx) gửi câu hỏi theo bài. [snippet.ts](../frontend/src/features/tutor/snippet.ts) hỗ trợ ghép đoạn mã khi cần. [TutorViews](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorViews.java) giới hạn câu hỏi ở 1.000 code point. Không có trường cho client tự đặt số lần sai.
2. [TutorContextReader](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorContextReader.java) xem trích đoạn bài đã công khai, kiểm tra đề thuộc đúng bài và lấy verdict gần nhất. [PlacementContext](../backend/src/main/java/vn/edu/codelearn/platform/learning/PlacementContext.java) ưu tiên kết quả đánh giá nghề còn khớp phiên bản công khai, sau đó mới tìm bài đánh giá theo learning path. Ngữ cảnh được lấy trực tiếp, chưa có pipeline RAG hay vector database.
3. [GradingHistory](../backend/src/main/java/vn/edu/codelearn/platform/submission/GradingHistory.java) do [SubmissionRepository](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionRepository.java) hiện thực. Chỉ đếm các kết quả `DONE` khác `ACCEPTED` của cùng tài khoản và bài tập. Lượt thử, lỗi hạ tầng, câu hỏi gửi Tutor và việc sửa mã không làm tăng bộ đếm.
4. [TutorQuota](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorQuota.java) giữ hạn mức qua Redis. Mặc định là 4 lượt/phút, 30 lượt/người/ngày và 150 lượt/ngày toàn hệ thống. Bộ đếm ngày dùng khoảng 86.400 giây theo Unix epoch, khác mốc ngày của lịch học. Khi provider báo `Unavailable`, [TutorService](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorService.java) gọi `refund` và ghi lỗi.
5. [TutorText](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorText.java) lọc các mẫu thông tin nhạy cảm trước khi gọi [SpringAiTutorProvider](../backend/src/main/java/vn/edu/codelearn/platform/tutor/SpringAiTutorProvider.java). Dữ liệu tự do vẫn có thể chứa thông tin bộ lọc bỏ sót. Người học cần kiểm tra đoạn mã gửi đi. API ghi nhận tương tác để phục vụ đánh giá qua `PUT /tutor/interactions/{interactionId}/feedback`.

| Ngưỡng mặc định | Quyền và mục tiêu |
| --- | --- |
| Hỏi theo bài hoặc 0–1 lần sai | Bậc 1, gợi khái niệm và câu hỏi tự kiểm tra |
| 2–3 lần sai | Bậc 2, định hướng cách giải hoặc vùng mã nên xem |
| Từ 4 lần sai | Bậc 3, hướng dẫn cụ thể hơn theo quy tắc prompt |
| Từ 6 lần sai hoặc đã từng đạt | Có quyền đọc lời giải tác giả qua `GET /exercises/{exerciseId}/solution` nếu tồn tại. Hỏi Tutor vẫn dùng bậc gợi ý. |

Ngưỡng có thể thay đổi qua Admin. Nếu chưa có lời giải, trả `404 SOLUTION_NOT_FOUND`. Quyền truy cập dữ liệu được kiểm tra bằng code. Chất lượng phản hồi và việc mô hình có tuân thủ mọi chỉ dẫn sư phạm hay không cần đánh giá riêng.

<a id="quyen"></a>

## 8. Danh tính và phân quyền

### 8.1. Phiên và kiểm tra truy cập

[AuthService](../backend/src/main/java/vn/edu/codelearn/platform/identity/AuthService.java) đăng ký tài khoản `LEARNER`. Mật khẩu đăng ký dài 15–128 ký tự Unicode theo [AuthDtos](../backend/src/main/java/vn/edu/codelearn/platform/identity/AuthDtos.java) và service. Spring Security xác thực và dùng phiên phía server. [Cấu hình chung](../backend/src/main/resources/application.yml) đặt cookie `CODELEARN_SESSION`, HttpOnly, SameSite=Lax, Secure và timeout phiên 30 phút. [Profile dev](../backend/src/main/resources/application-dev.yml) hạ Secure để chạy HTTP local.

- [SecurityConfiguration](../backend/src/main/java/vn/edu/codelearn/platform/common/SecurityConfiguration.java) cho phép các route công khai cụ thể, kiểm tra nhóm role với các route còn lại rồi từ chối route ngoài danh sách. CSRF vẫn cần cho thao tác ghi qua web, kể cả khi chưa đăng nhập.
- [AccountSessions](../backend/src/main/java/vn/edu/codelearn/platform/identity/AccountSessions.java) đối chiếu phiên bản thông tin xác thực. [UserAdminService](../backend/src/main/java/vn/edu/codelearn/platform/identity/UserAdminService.java) chặn tự hạ quyền Admin, bảo vệ Admin cuối và thu hồi phiên của tài khoản đổi quyền.
- [AuthenticatedCurrentUser](../backend/src/main/java/vn/edu/codelearn/platform/identity/AuthenticatedCurrentUser.java) cung cấp ID từ phiên. `idForRestrictedAction()` kiểm tra email khi bật `AUTH_REQUIRE_VERIFIED_EMAIL`. Đây là bước riêng với xác thực mật khẩu.
- [AccountActionService](../backend/src/main/java/vn/edu/codelearn/platform/identity/AccountActionService.java) và [AccountActionMail](../backend/src/main/java/vn/edu/codelearn/platform/identity/AccountActionMail.java) phục vụ xác minh và đặt lại mật khẩu. [SocialLogin](../backend/src/main/java/vn/edu/codelearn/platform/identity/SocialLogin.java) và [ExternalAccounts](../backend/src/main/java/vn/edu/codelearn/platform/identity/ExternalAccounts.java) xử lý danh tính ngoài. `GET /auth/providers` cho biết nhà cung cấp được cấu hình.

### 8.2. Ma trận quyền theo hành động

| Hành động | Khách | Learner | Author | Admin | Điều kiện khác |
| --- | :---: | :---: | :---: | :---: | --- |
| Đọc tài liệu công khai, thử Web | Có | Có | Có | Có | Nội dung đã phát hành |
| Lưu mục tiêu, ghi chú, chấm quiz | — | Có | Có | Có | Gắn với tài khoản đang đăng nhập |
| Nộp Python, hỏi Tutor | — | Có | Có | Có | Cờ bật, quyền email nếu áp dụng, hạn mức |
| Đọc kết quả cá nhân | — | Có | Có | Có | Route cá nhân kiểm tra chủ sở hữu, kể cả với Admin |
| Biên soạn khóa và đề xuất | — | — | Theo phân công | Quản trị | Có kiểm tra theo đối tượng và loại nghiệp vụ |
| Gửi Blog | — | — | Có | Có | Đúng chủ bản viết và revision |
| Duyệt Blog | — | — | — | Có | Phải khác người viết |
| Xuất bản học liệu, chuyển lộ trình, đổi cấu hình, xem tổng hợp | — | — | — | Có | Kiểm tra trạng thái của từng tài nguyên |

Khách là trạng thái chưa đăng nhập. Dấu gạch ngang biểu thị không có quyền trên luồng tương ứng. Quyền xem thống kê tổng hợp không thay thế kiểm tra chủ sở hữu trên route cá nhân.

<a id="tich-hop"></a>

## 9. Tích hợp và vận hành dịch vụ ngoài

| Dịch vụ | Cấu hình cần đối chiếu | Nếu gặp lỗi |
| --- | --- | --- |
| PostgreSQL | `DB_URL`, `DB_USER`, `DB_PASSWORD` và Flyway | Đọc readiness, lịch sử migration và kết nối từng tiến trình. Không chạy seed để chữa lỗi schema. |
| Redis | `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, `REDIS_TLS` nếu dùng | Tách lỗi giới hạn truy cập với lỗi sau commit. Kiểm tra bài đã ghi trong DB trước khi yêu cầu người dùng nộp lại. |
| Judge0 | Worker dùng `JUDGE0_BASE_URL`, `JUDGE0_PYTHON_LANGUAGE_ID` và token nếu cần | Kiểm tra từ mạng của Worker và chạy ca đối chứng. API trả UP không chứng minh Worker gọi được Judge0. |
| Tutor | `TUTOR_ENABLED`, `TUTOR_PROVIDER`, `TUTOR_MODEL`, `TUTOR_API_BASE_URL` và key hoặc cấu hình Admin | Phân biệt lỗi kết nối mô hình, lỗi lưu khóa và hết hạn mức. |
| SMTP | `AUTH_MAIL_ENABLED`, `AUTH_MAIL_FROM`, `AUTH_LINK_ORIGIN` và kết nối SMTP | Kiểm tra thư và liên kết xác minh trước khi bật hạn chế email. |
| Google, GitHub | `OAUTH_PUBLIC_ORIGIN` và cặp client ID/secret tương ứng | Đối chiếu origin, callback `/api/v1/auth/callback/{registrationId}` và danh sách provider. |

Kiểm tra [biến ứng dụng](../backend/src/main/resources/application.yml) cùng [danh sách biến chuyển vào container](../infra/docker-compose.vps.yml). Đặt một tên trong tệp môi trường không bảo đảm mọi tiến trình đều được cấp biến đó.

### 9.1. Cấu hình AI trong Admin

1. Kiểm tra [màn hình cấu hình](../frontend/src/features/admin/admin-settings.tsx). Chọn chuẩn API, đích, model, hạn mức và ngưỡng. [TutorConfigService](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorConfigService.java) kiểm tra cấu hình và xử lý việc dùng lại hoặc đổi key.
2. `POST /admin/settings/tutor/test` thử kết nối. Thao tác này có thể dùng key vừa nhập mà chưa lưu. `PUT /admin/settings/tutor` mới ghi cấu hình. Khi chuyển đích, không mang key cũ sang đích khác.
3. [TutorKeyFile](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorKeyFile.java) ưu tiên khóa bảo vệ do người vận hành cung cấp qua `APP_TUTOR_CONFIG_SECRET`. Với triển khai dùng khóa tệp, `TUTOR_KEY_FILE` phải nằm trên nơi lưu bền vững. [TutorSecretBox](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorSecretBox.java) mã hóa key nhà cung cấp bằng AES-GCM. Khóa bảo vệ khác API key và không thể thay thế lẫn nhau.
4. Sau khi lưu, tải lại và kiểm tra sau khi tạo lại container ở môi trường thử. Nếu khóa bảo vệ cũ mất, không ghi đè bằng khóa khác để thử giải mã. Đối chiếu [quy trình sao lưu](VPS_DEPLOYMENT.md#khóa-bảo-vệ-ai-tutor) và [script vận hành](../infra/vps/tutor-key.sh).

### 9.2. Theo dõi và điều tra lỗi

[AnalyticsService](../backend/src/main/java/vn/edu/codelearn/platform/analytics/AnalyticsService.java) tổng hợp dữ liệu tài khoản, nội dung, học tập, nộp bài và Tutor qua các reader riêng. [AnalyticsAdminController](../backend/src/main/java/vn/edu/codelearn/platform/analytics/AnalyticsAdminController.java) nhận `GET /admin/analytics?days=30`, cho phép 1–90 ngày. Service chuẩn hóa 1–7 thành 7 ngày, 8–89 thành 30 ngày và 90 thành 90 ngày. Ví dụ yêu cầu 14 ngày trả kỳ tổng hợp 30 ngày. Khi trình bày số liệu, đọc kỳ thực tế trong phản hồi. Bảng Admin phục vụ nghiệp vụ. [Actuator](../backend/src/main/resources/application.yml), [SubmissionMetrics](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionMetrics.java) và số liệu provider phục vụ vận hành. Khi báo lỗi, cung cấp thời điểm, đường dẫn, mã HTTP, mã lỗi và mã truy vết. Không đính kèm cookie, tệp cấu hình, câu hỏi cá nhân, mã nguồn người học hoặc đáp án ẩn.

<a id="kiem-thu"></a>

## 10. Kiểm thử, phát hành và bàn giao

### 10.1. Cách lấy bằng chứng đúng phạm vi

| Phạm vi | Cách chạy | Bằng chứng hoặc giới hạn |
| --- | --- | --- |
| Java | Trong `backend/` chạy `.\mvnw.cmd clean verify` với `TEST_DB_URL`, `TEST_DB_USER`, `TEST_DB_PASSWORD` và `REDIS_*` dành riêng cho test | Kiểm tra báo cáo Surefire và số ca bỏ qua. Xem [backend CI](../.github/workflows/backend-ci.yml) và [cài đặt](ENVIRONMENT_SETUP.md). |
| Hợp đồng | Trong `frontend/` chạy `npm ci` rồi `npm run api:generate`, kiểm tra `git diff --exit-code -- src/lib/api/schema.d.ts` | Xác nhận kiểu sinh khớp OpenAPI. Chưa đủ để khẳng định controller và mọi phản hồi khớp schema. |
| Web | `npm run check` từ `frontend/` | Lint, TypeScript, kiểm thử Node và build theo [package.json](../frontend/package.json). |
| Tích hợp trình duyệt | `npx playwright install chromium` rồi `npm run e2e` từ `frontend/` với Docker | [Bộ chạy](../infra/e2e/run-e2e.mjs) và [Compose E2E](../infra/docker-compose.e2e.yml) dùng PostgreSQL, Redis, Worker và dịch vụ mô phỏng. Không dùng kết quả này để xác nhận độ trễ, độ chính xác AI hoặc cấu hình cô lập của Judge0 thật. |
| Môi trường đã cấu hình | Trên máy thử được cấp quyền, thực hiện kịch bản dưới đây | Ghi mã phiên bản, môi trường, thời điểm, kỳ vọng và kết quả quan sát. Loại dữ liệu nhạy cảm khỏi ảnh và log. |

### 10.2. Kịch bản nghiệm thu theo rủi ro

| ID | Bước kiểm tra | Kỳ vọng | Bằng chứng trong repo |
| --- | --- | --- | --- |
| AC-01 | Đổi quyền tài khoản thử rồi gọi lại từ phiên cũ | Phiên cũ không tiếp tục dùng quyền ban đầu | [UserAdminIntegrationTest](../backend/src/test/java/vn/edu/codelearn/platform/identity/UserAdminIntegrationTest.java) |
| RM-01 | Đổi revision trong lúc học viên đang làm bài đầu vào | Từ chối chấm theo đề cũ, cho tải lại | [CareerIntegrationTest](../backend/src/test/java/vn/edu/codelearn/platform/learning/CareerIntegrationTest.java) |
| RM-02 | Xem trước rồi thay bản đích, thử xác nhận ticket cũ | Không áp dụng gói cũ, xem trước lại | [E2E chuyển gói](../frontend/e2e/zzzzz-career-transfer.spec.ts) |
| RM-03 | Lưu trữ nghề có lịch sử học, thử xóa ở DB test | Giữ dữ liệu, chặn xóa khi còn tham chiếu | [E2E phục hồi](../frontend/e2e/zzzzzz-career-recovery.spec.ts) |
| CR-01 | Sửa bài đã xuất bản, gửi lại rồi trả sửa | Khách vẫn đọc bản đã xuất bản | [EditorialWorkflowIntegrationTest](../backend/src/test/java/vn/edu/codelearn/platform/content/EditorialWorkflowIntegrationTest.java) |
| CR-02 | Admin gửi Blog, tự duyệt rồi dùng Admin thứ hai duyệt | Chặn tự duyệt. Chỉ bản hợp lệ mới công khai. | [BlogIntegrationTest](../backend/src/test/java/vn/edu/codelearn/platform/content/BlogIntegrationTest.java) |
| CR-03 | Làm quiz tốt rồi làm lại với điểm thấp hơn | Hiển thị kết quả mới, giữ điểm tốt nhất cùng phiên bản | [E2E đánh giá](../frontend/e2e/assessments.spec.ts) |
| SB-01 | Chạy thử rồi nộp có chấm | Hai ID thuộc hai luồng riêng, chỉ bài nộp tính vào lịch sử chính thức | [TrialRunIntegrationTest](../backend/src/test/java/vn/edu/codelearn/platform/submission/TrialRunIntegrationTest.java) |
| SB-02 | Mô phỏng mất tín hiệu hàng đợi và mất quyền xử lý | Phục hồi từ DB, Worker cũ không ghi đè kết quả | [Queue](../backend/src/test/java/vn/edu/codelearn/platform/submission/SubmissionQueueIntegrationTest.java) · [Grading](../backend/src/test/java/vn/edu/codelearn/platform/submission/GradingRepositoryIntegrationTest.java) |
| AI-01 | Kiểm tra các mốc 0, 2, 4, 6 lần sai và trường hợp đã đạt | Bậc theo cấu hình và chỉ mở lời giải khi thỏa điều kiện | [TutorIntegrationTest](../backend/src/test/java/vn/edu/codelearn/platform/tutor/TutorIntegrationTest.java) |
| AD-01 | Đổi đích provider và thử đọc khi thiếu khóa bảo vệ | Không tự chuyển key cũ sang đích mới, không ghi đè bản mã không đọc được | [SettingsAdminIntegrationTest](../backend/src/test/java/vn/edu/codelearn/platform/tutor/SettingsAdminIntegrationTest.java) |

Các file dẫn chiếu là điểm bắt đầu kiểm tra. Bảng là **kế hoạch nghiệm thu**, không phải biên bản đã chạy thành công trên production.

### 10.3. Đường phát hành thực tế

~~~mermaid
flowchart LR
  A["Push master có thay đổi ngoài Markdown"] --> B["Backend CI"]
  A --> F["Frontend CI và E2E"]
  B --> I["Build hai image theo SHA"]
  F --> I
  I --> G["GHCR"]
  G --> S["SSH tới VPS khi đủ cấu hình"]
  S --> D["Sao lưu và cập nhật Compose"]
  D --> Q{"Dịch vụ sẵn sàng?"}
  Q -->|Có| P["Kiểm tra web, API và bản sao khóa"]
  Q -->|Lỗi| R["Thử khôi phục bản triển khai trước"]
~~~

[deploy-vps.yml](../.github/workflows/deploy-vps.yml) bỏ qua push chỉ sửa Markdown, gọi [backend CI](../.github/workflows/backend-ci.yml) và [frontend CI](../.github/workflows/frontend-ci.yml) cho luồng build thông thường. Có đường thủ công dùng `existing_tag` để dùng lại image cũ, bỏ qua test và build. Kiểm tra tag và khả năng tương thích DB trước khi chọn.

[deploy.sh](../infra/vps/deploy.sh) xử lý bản phát hành và có nhánh quay về bản trước. Sao lưu PostgreSQL trong script phụ thuộc có bản triển khai cũ và PostgreSQL cục bộ đang chạy. Với DB ngoài, chủ động kiểm tra chính sách sao lưu. **Khôi phục image không hoàn tác migration.** Tách kế hoạch phục hồi dữ liệu và phục hồi khóa Tutor. Xem [runbook VPS](VPS_DEPLOYMENT.md) và [kiểm tra khôi phục DB](../infra/verify-postgres-restore.sh). Tài liệu Azure là phương án tham khảo, không phải workflow phát hành đang có trong nhánh này.

<a id="gioi-han"></a>

## 11. Giới hạn cần công bố và hướng hoàn thiện

| Ưu tiên đề xuất | Phát hiện từ mã hoặc cấu hình | Cách kiểm chứng và xử lý |
| --- | --- | --- |
| Trước khi chuyển gói lớn | [Caddy](../infra/vps/Caddyfile) quy định `max_size 2MB` với API. [CareerTransfer](../backend/src/main/java/vn/edu/codelearn/platform/learning/CareerTransfer.java) giới hạn 5 MiB. | Gói có thể bị proxy từ chối trước khi tới Spring. Trước mắt xuất từng nghề. Nếu cần, thống nhất giới hạn cho riêng preview và confirm, kiểm thử ngay dưới và trên ngưỡng qua HTTPS. |
| Trước demo máy chấm | Profile `grading`, cờ nhận bài và kết nối Judge0 là ba điều kiện riêng. | Thử một ca đạt, một ca sai, một lần mất kết nối ở môi trường thử. Xác nhận mạng, CPU, RAM và giới hạn tiến trình tại máy thực thi. |
| Trước thay VPS | DB chứa cấu hình đã mã hóa. Khóa bảo vệ có vòng đời khác DB. | Khôi phục bằng bản sao tách biệt và xác nhận đọc lại được cấu hình. Tránh ghi key vào ticket hoặc log. |
| Sau bảo vệ | Còn vòng phụ thuộc package. Các luật đọc tiến độ nằm cả phía Java lẫn TypeScript. | Kiểm thử cùng bộ tình huống về điểm, bài tổng hợp và đổi tài nguyên. Đặt quy tắc kiểm tra phụ thuộc mới trước khi tách package. |
| Khi tăng tải | Số luồng SSE bị giới hạn theo tiến trình và mỗi luồng đọc DB định kỳ. | Đo số kết nối, truy vấn, tuổi bài chờ và thời gian hoàn tất ở tải mục tiêu rồi mới thay đổi cách phát sự kiện. |
| Khi mở rộng sản phẩm | Chưa có số liệu chứng minh hiệu quả sư phạm của AI, hỗ trợ đầy đủ nhiều ngôn ngữ chấm hay các chức năng cộng đồng mở rộng. | Lập bộ câu hỏi đánh giá theo bậc, thử trên dịch vụ thật, lấy phản hồi người học trước khi mở rộng. |

<a id="sap-xep-be"></a>

## 12. Backend hiện tại có dễ đọc không?

**Dễ tìm module, khó tìm ranh giới của một số tính năng.** Giữ cách chia theo nghiệp vụ cho nhóm ba người. Không cần chuyển toàn bộ sang các thư mục `controller/`, `service/`, `repository/` ở gốc. Làm vậy sẽ phân tán các file cần đọc cùng nhau khi sửa một tính năng.

### 12.1. Ba đường đọc mã cho người mới

| Việc cần làm | Theo thứ tự này | Điểm dễ nhầm |
| --- | --- | --- |
| Sửa phần trăm khóa | [LearningController](../backend/src/main/java/vn/edu/codelearn/platform/learning/LearningController.java) → [LearningService](../backend/src/main/java/vn/edu/codelearn/platform/learning/LearningService.java) → [LearningRepository](../backend/src/main/java/vn/edu/codelearn/platform/learning/LearningRepository.java) → [test](../backend/src/test/java/vn/edu/codelearn/platform/learning/LearningIntegrationTest.java) | Phần trăm khóa khác với phần trăm bậc nghề. |
| Tìm nguyên nhân bài bị treo | [SubmissionController](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionController.java) → [SubmissionService](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionService.java) → [RedisSubmissionQueue](../backend/src/main/java/vn/edu/codelearn/platform/submission/RedisSubmissionQueue.java) → [SubmissionWorker](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionWorker.java) → [GradingRepository](../backend/src/main/java/vn/edu/codelearn/platform/submission/GradingRepository.java) → [Judge0Client](../backend/src/main/java/vn/edu/codelearn/platform/sandbox/Judge0Client.java) | Chưa thấy sự kiện SSE không đủ để kết luận chấm thất bại. Kiểm tra trạng thái trong DB và quyền chủ bài. |
| Sửa điều kiện gợi ý | [TutorController](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorController.java) → [TutorContextReader](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorContextReader.java) → [GradingHistory](../backend/src/main/java/vn/edu/codelearn/platform/submission/GradingHistory.java) → [SubmissionRepository](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionRepository.java) | Đổi prompt không thay đổi phép đếm hoặc quyền xem lời giải. |

### 12.2. Điểm nên cải thiện sau khi đóng băng phiên bản

| Quan sát | Hệ quả | Đề xuất theo mức độ can thiệp |
| --- | --- | --- |
| `learning` có 36 file cùng cấp, `sandbox` 29, `submission` 26. | Khó phân biệt kiểm tra đầu vào nghề, sơ đồ cũ và quiz trong một danh sách dài. | Tách thử một nhóm nội bộ khi có yêu cầu sửa, bắt đầu bằng notebook. Giữ file cùng ca sử dụng cạnh nhau. |
| [BlogService](../backend/src/main/java/vn/edu/codelearn/platform/content/BlogService.java) vừa xử lý nghiệp vụ vừa thực thi SQL. [CareerEditor](../backend/src/main/java/vn/edu/codelearn/platform/learning/CareerEditor.java) quản lý phiên bản cùng nhiều truy vấn. | Review một thay đổi về quyền có thể phải đọc cả câu SQL dài. | Khi sửa tiếp, tách truy vấn danh sách hoặc phần ghi thành repository nội bộ nếu giảm số lý do phải sửa service. Giữ giao dịch ở ca sử dụng. |
| [TutorConfigService](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorConfigService.java) 470 dòng, [TrialRunRepository](../backend/src/main/java/vn/edu/codelearn/platform/submission/TrialRunRepository.java) 375, [SecurityConfiguration](../backend/src/main/java/vn/edu/codelearn/platform/common/SecurityConfiguration.java) 373 tại bản đối chiếu. | Nhiều nhánh độc lập trong cùng file gây khó tìm. Độ dài chỉ là dấu hiệu. | Tách kiểm tra đích provider với lưu cấu hình, tách nhóm truy vấn claim và kết quả, gom quy tắc truy cập theo nhóm HTTP khi có test bảo vệ. |
| `common ↔ identity` và `content ↔ sandbox` có import hai chiều. Còn đường `sandbox → learning → content → sandbox`. | Các package này khó thay đổi độc lập. Vòng import package không tự chứng minh có vòng khởi tạo Spring bean. | Xem lại vị trí bộ lọc phiên và phần phối hợp danh mục. Ưu tiên hợp đồng hẹp cho bên gọi. Không đẩy mọi DTO vào `common`. |
| Bảy file test tích hợp đặt trực tiếp dưới package gốc, phần còn lại đặt theo nghiệp vụ. | Người mới có thể bỏ sót test khi chỉ xem thư mục tên module. | Di chuyển test đơn module khi chạm tới nó. Giữ bài kiểm thử xuyên module ở vị trí có tên rõ và kiểm tra lại phát hiện test của Maven. |

**Ví dụ sắp xếp đề xuất, chưa áp dụng vào source.** Chỉ di chuyển phần có lý do rõ. Ví dụ dưới đây giữ nguyên dịch vụ học chung ở vị trí cũ. Mỗi nhánh khác là hướng tổ chức nếu thực sự cần tách.

~~~text
platform/
├── learning/
│   ├── LearningService.java
│   ├── notebook/       NotebookController, NotebookService, NotebookRepository, NotebookViews
│   ├── career/         CareerEditor, CareerDocument, CareerTransfer, CareerDeletion, ...
│   ├── path/           LearningPathService, LearningPathRules, ...
│   └── quiz/           LessonQuizService, LessonQuizRepository, ...
├── content/
│   ├── blog/           BlogController, BlogService, ...
│   └── editorial/      EditorialController, EditorialService, EditorialReviewService, ...
└── submission/
    ├── trial/          TrialRunController, TrialRunService, TrialRunRepository, ...
    └── grading/        GradingService, GradingRepository, GradingRules, ...
~~~

**Lưu ý Java.** Subpackage không thừa hưởng quyền truy cập package-private từ package cha. Ví dụ [CareerPlacement](../backend/src/main/java/vn/edu/codelearn/platform/learning/CareerPlacement.java) dùng `LearningPathRepository.JSON`. Chuyển một file đơn lẻ có thể làm hỏng build. Trước khi chuyển, kiểm kê cả kiểu lồng nhau, mapper, hằng số, test cùng package và các nơi import. Không mở `public` hàng loạt chỉ để hết lỗi compile.

**Thứ tự an toàn.** Ghi test cho hành vi hiện tại → tách một nhóm file kèm test → kiểm tra biên dịch và toàn bộ integration → so sánh OpenAPI và luồng trình duyệt → quyết định có áp dụng tiếp. Một thay đổi chỉ tổ chức lại package không nên đổi URL, schema SQL hoặc định dạng phản hồi. Có thể bổ sung ArchUnit để chặn vòng mới sau khi thống nhất đường phụ thuộc được phép.

<a id="danh-muc-api"></a>

## Phụ lục · Tra cứu hợp đồng HTTP

Tra theo đường dẫn hoặc tìm `operationId` trong [OpenAPI](api/openapi.yaml) và [schema TypeScript](../frontend/src/lib/api/schema.d.ts). Danh mục dưới đây được đối chiếu theo phương thức và URL ở bản mã đã nêu. Tất cả đường dẫn bắt đầu bằng `/` ở đây đều đầy đủ. Mở từng nhóm để đọc. Khi có chênh lệch với handler, tái hiện bằng test và đồng bộ cả hai phía.

<details>
<summary>Tài khoản và quyền (14)</summary>

| HTTP | Đường dẫn | operationId |
| --- | --- | --- |
| `GET` | `/api/v1/auth/providers` | `listSocialProviders` |
| `GET` | `/api/v1/auth/authorize/{registrationId}` | `startSocialLogin` |
| `GET` | `/api/v1/auth/callback/{registrationId}` | `completeSocialLogin` |
| `GET` | `/api/v1/auth/csrf` | `getCsrfToken` |
| `POST` | `/api/v1/auth/register` | `registerAccount` |
| `POST` | `/api/v1/auth/login` | `loginWithEmail` |
| `GET` | `/api/v1/auth/me` | `getCurrentAccount` |
| `POST` | `/api/v1/auth/logout` | `logoutAccount` |
| `POST` | `/api/v1/auth/email-verification/request` | `requestEmailVerification` |
| `POST` | `/api/v1/auth/email-verification/confirm` | `confirmEmailVerification` |
| `POST` | `/api/v1/auth/password-reset/request` | `requestPasswordReset` |
| `POST` | `/api/v1/auth/password-reset/confirm` | `confirmPasswordReset` |
| `GET` | `/api/v1/admin/users` | `listAdminUsers` |
| `PUT` | `/api/v1/admin/users/{userId}/role` | `updateAdminUserRole` |

</details>

<details>
<summary>Blog (9)</summary>

| HTTP | Đường dẫn | operationId |
| --- | --- | --- |
| `GET` | `/api/v1/blog` | `listBlog` |
| `GET` | `/api/v1/blog/{slug}` | `readBlog` |
| `GET` | `/api/v1/author/blog` | `blogWorkspace` |
| `POST` | `/api/v1/author/blog` | `createBlog` |
| `PUT` | `/api/v1/author/blog/{id}` | `editBlog` |
| `POST` | `/api/v1/author/blog/{id}/submit` | `submitBlog` |
| `GET` | `/api/v1/author/blog/{id}/history` | `blogHistory` |
| `GET` | `/api/v1/admin/blog/pending-count` | `pendingBlogCount` |
| `POST` | `/api/v1/admin/blog/{id}/decision` | `decideBlog` |

</details>

<details>
<summary>Thực hành và chấm bài (12)</summary>

| HTTP | Đường dẫn | operationId |
| --- | --- | --- |
| `GET` | `/api/v1/courses/{courseSlug}/practice` | `listCoursePractice` |
| `GET` | `/api/v1/courses/{courseSlug}/lessons/{lessonSlug}/exercises` | `listPublishedLessonExercises` |
| `GET` | `/api/v1/exercises/{exerciseId}` | `getExercise` |
| `POST` | `/api/v1/exercises/{exerciseId}/submissions` | `createSubmission` |
| `GET` | `/api/v1/exercises/{exerciseId}/submissions` | `listExerciseSubmissions` |
| `POST` | `/api/v1/exercises/{exerciseId}/trial-runs` | `createTrialRun` |
| `GET` | `/api/v1/trial-runs/{trialRunId}` | `getTrialRun` |
| `GET` | `/api/v1/submissions/quota` | `getSubmissionQuota` |
| `GET` | `/api/v1/submissions/{submissionId}` | `getSubmission` |
| `GET` | `/api/v1/submissions/{submissionId}/events` | `watchSubmissionStatus` |
| `GET` | `/api/v1/submissions/{submissionId}/detail` | `getSubmissionDetail` |
| `GET` | `/api/v1/admin/exercises` | `listAdminExercises` |

</details>

<details>
<summary>Học tập cá nhân và quiz (14)</summary>

| HTTP | Đường dẫn | operationId |
| --- | --- | --- |
| `GET` | `/api/v1/me/learning/availability` | `getLearningAvailability` |
| `GET` | `/api/v1/me/learning/courses/{courseSlug}` | `getCourseProgress` |
| `PUT` | `/api/v1/me/learning/courses/{courseSlug}/lessons/{lessonSlug}` | `updateLessonProgress` |
| `GET` | `/api/v1/me/learning/notebook` | `listNotebookLessons` |
| `GET` | `/api/v1/me/learning/courses/{courseSlug}/lessons/{lessonSlug}/notebook` | `getLessonNotebook` |
| `PUT` | `/api/v1/me/learning/courses/{courseSlug}/lessons/{lessonSlug}/notebook` | `putLessonNotebook` |
| `GET` | `/api/v1/me/learning/study` | `getMyStudyWeek` |
| `PUT` | `/api/v1/me/learning/study` | `setMyStudyGoal` |
| `PUT` | `/api/v1/me/learning/study/plan` | `personalizeStudy` |
| `GET` | `/api/v1/me/learning/study/practice` | `lessonPracticeTotals` |
| `GET` | `/api/v1/me/learning/continue` | `getContinueLearning` |
| `GET` | `/api/v1/me/learning/practice-review` | `getPracticeReview` |
| `GET` | `/api/v1/me/learning/courses/{courseSlug}/lessons/{lessonSlug}/quiz` | `readLessonQuiz` |
| `POST` | `/api/v1/me/learning/courses/{courseSlug}/lessons/{lessonSlug}/quiz` | `gradeLessonQuiz` |

</details>

<details>
<summary>Khóa học, bài học và duyệt nội dung (30)</summary>

| HTTP | Đường dẫn | operationId |
| --- | --- | --- |
| `GET` | `/api/v1/admin/courses` | `listAdminCourses` |
| `POST` | `/api/v1/admin/courses` | `createDraftCourse` |
| `GET` | `/api/v1/admin/courses/{courseSlug}` | `getAdminCourse` |
| `PUT` | `/api/v1/admin/courses/{courseSlug}` | `updateDraftCourse` |
| `PUT` | `/api/v1/admin/courses/{courseSlug}/publication` | `setCoursePublication` |
| `POST` | `/api/v1/admin/courses/{courseSlug}/lessons` | `createDraftLesson` |
| `GET` | `/api/v1/admin/courses/{courseSlug}/lessons/{lessonSlug}` | `getAdminLesson` |
| `PUT` | `/api/v1/admin/courses/{courseSlug}/lessons/{lessonSlug}` | `updateDraftLesson` |
| `PUT` | `/api/v1/admin/courses/{courseSlug}/lessons/{lessonSlug}/publication` | `setLessonPublication` |
| `PUT` | `/api/v1/admin/courses/{courseSlug}/lesson-order` | `setLessonOrder` |
| `GET` | `/api/v1/courses` | `listCourses` |
| `GET` | `/api/v1/courses/{courseSlug}` | `getCourse` |
| `GET` | `/api/v1/courses/{courseSlug}/lessons/{lessonSlug}` | `getLesson` |
| `GET` | `/api/v1/author/courses` | `listAuthorCourses` |
| `GET` | `/api/v1/author/courses/{courseId}/lesson-drafts` | `listLessonDrafts` |
| `POST` | `/api/v1/author/courses/{courseId}/lesson-drafts` | `createLessonDraft` |
| `GET` | `/api/v1/author/lesson-drafts/{draftId}` | `getLessonDraft` |
| `PUT` | `/api/v1/author/lesson-drafts/{draftId}` | `updateLessonDraft` |
| `POST` | `/api/v1/author/lesson-drafts/{draftId}/review-submissions` | `submitLessonDraftForReview` |
| `GET` | `/api/v1/author/lesson-drafts/{draftId}/reviews` | `listLessonReviewHistory` |
| `GET` | `/api/v1/author/lesson-drafts/{draftId}/reviews/{reviewId}` | `getOwnLessonReview` |
| `GET` | `/api/v1/admin/review-queue` | `listEditorialReviewQueue` |
| `GET` | `/api/v1/admin/reviews/{reviewId}` | `getEditorialReview` |
| `POST` | `/api/v1/admin/reviews/{reviewId}/decisions` | `decideEditorialReview` |
| `POST` | `/api/v1/admin/reviews/{reviewId}/publication` | `publishEditorialReview` |
| `POST` | `/api/v1/admin/reviews/{reviewId}/restorations` | `restoreEditorialReview` |
| `GET` | `/api/v1/admin/authors` | `listAdminAuthors` |
| `GET` | `/api/v1/admin/courses/{courseSlug}/authors` | `listCourseAuthors` |
| `PUT` | `/api/v1/admin/courses/{courseSlug}/authors/{authorId}` | `assignCourseAuthor` |
| `DELETE` | `/api/v1/admin/courses/{courseSlug}/authors/{authorId}` | `removeCourseAuthor` |

</details>

<details>
<summary>Sơ đồ và mục lục theo khóa (15)</summary>

| HTTP | Đường dẫn | operationId |
| --- | --- | --- |
| `GET` | `/api/v1/roadmaps/{courseSlug}` | `getPublishedRoadmap` |
| `GET` | `/api/v1/learning-paths` | `listPublishedLearningPaths` |
| `GET` | `/api/v1/learning-paths/{slug}` | `getPublishedLearningPath` |
| `GET` | `/api/v1/learning-paths/{slug}/placement` | `getLearningPathPlacement` |
| `GET` | `/api/v1/admin/learning-paths` | `listLearningPathDrafts` |
| `POST` | `/api/v1/admin/learning-paths` | `createLearningPath` |
| `GET` | `/api/v1/admin/learning-paths/{id}/draft` | `getLearningPathDraft` |
| `PUT` | `/api/v1/admin/learning-paths/{id}/draft` | `saveLearningPathDraft` |
| `POST` | `/api/v1/admin/learning-paths/{id}/publication` | `publishLearningPath` |
| `GET` | `/api/v1/me/learning-paths/resume` | `resumeLearningPath` |
| `PUT` | `/api/v1/me/learning-paths/{id}/nodes/{node}` | `markLearningPathNode` |
| `GET` | `/api/v1/me/learning-paths/{id}/progress` | `getLearningPathProgress` |
| `GET` | `/api/v1/me/learning-paths/{id}/placement-attempts` | `listLearningPathPlacementAttempts` |
| `POST` | `/api/v1/me/learning-paths/{id}/placement-attempts` | `gradeLearningPathPlacement` |
| `GET` | `/api/v1/me/learning-paths/{id}/placement-attempts/{attemptId}` | `getPlacementAttempt` |

</details>

<details>
<summary>Gia sư và lời giải (6)</summary>

| HTTP | Đường dẫn | operationId |
| --- | --- | --- |
| `POST` | `/api/v1/tutor/hints` | `createTutorHint` |
| `GET` | `/api/v1/exercises/{exerciseId}/solution` | `getEditorialExerciseSolution` |
| `PUT` | `/api/v1/tutor/interactions/{interactionId}/feedback` | `submitTutorFeedback` |
| `GET` | `/api/v1/admin/settings/tutor` | `getAdminTutorSettings` |
| `PUT` | `/api/v1/admin/settings/tutor` | `updateAdminTutorSettings` |
| `POST` | `/api/v1/admin/settings/tutor/test` | `testAdminTutorConnection` |

</details>

<details>
<summary>Vận hành và thống kê (6)</summary>

| HTTP | Đường dẫn | operationId |
| --- | --- | --- |
| `GET` | `/api/v1/health` | `getHealth` |
| `GET` | `/actuator/health/liveness` | `getLiveness` |
| `GET` | `/actuator/health/readiness` | `getReadiness` |
| `GET` | `/api/v1/admin/settings/sandbox` | `getAdminSandboxSettings` |
| `PUT` | `/api/v1/admin/settings/sandbox` | `updateAdminSandboxSettings` |
| `GET` | `/api/v1/admin/analytics` | `getAdminAnalyticsOverview` |

</details>

<details>
<summary>Biên soạn đề và quiz (15)</summary>

| HTTP | Đường dẫn | operationId |
| --- | --- | --- |
| `GET` | `/api/v1/author/proposals/targets` | `getProposalTargets` |
| `GET` | `/api/v1/author/proposals` | `listOwnProposals` |
| `POST` | `/api/v1/author/proposals` | `createProposal` |
| `GET` | `/api/v1/author/proposals/{id}` | `getProposal` |
| `PUT` | `/api/v1/author/proposals/{id}` | `editProposal` |
| `POST` | `/api/v1/author/proposals/{id}/checks` | `checkProposal` |
| `POST` | `/api/v1/author/proposals/{id}/submissions` | `submitProposal` |
| `GET` | `/api/v1/admin/reviews/proposals` | `listProposalReviews` |
| `GET` | `/api/v1/admin/reviews/proposals/{id}` | `readProposalReview` |
| `POST` | `/api/v1/admin/reviews/proposals/{id}/decisions` | `decideProposal` |
| `GET` | `/api/v1/admin/courses/{courseSlug}/lessons/{lessonSlug}/exercise-drafts` | `listExerciseDrafts` |
| `POST` | `/api/v1/admin/courses/{courseSlug}/lessons/{lessonSlug}/exercise-drafts` | `createExerciseDraft` |
| `GET` | `/api/v1/admin/courses/{courseSlug}/lessons/{lessonSlug}/exercise-drafts/{draftId}` | `getExerciseDraft` |
| `PUT` | `/api/v1/admin/courses/{courseSlug}/lessons/{lessonSlug}/exercise-drafts/{draftId}` | `reviseExerciseDraft` |
| `POST` | `/api/v1/admin/courses/{courseSlug}/lessons/{lessonSlug}/exercise-drafts/{draftId}/publication` | `publishExerciseDraft` |

</details>

<details>
<summary>Lộ trình nghề nghiệp (16)</summary>

| HTTP | Đường dẫn | operationId |
| --- | --- | --- |
| `GET` | `/api/v1/admin/careers/transfer/export` | `career_transfer_export` |
| `POST` | `/api/v1/admin/careers/transfer/preview` | `career_transfer_preview` |
| `POST` | `/api/v1/admin/careers/transfer/confirm/{ticket}` | `career_transfer_confirm` |
| `GET` | `/api/v1/admin/careers/transfer/history` | `career_transfer_history` |
| `GET` | `/api/v1/admin/careers` | `career_drafts` |
| `GET` | `/api/v1/admin/careers/resources` | `career_resources` |
| `GET` | `/api/v1/admin/careers/{slug}/history` | `career_versions` |
| `PUT` | `/api/v1/admin/careers/{slug}` | `career_save` |
| `POST` | `/api/v1/admin/careers/{slug}/actions` | `career_change` |
| `POST` | `/api/v1/admin/careers/{slug}/purge` | `career_purge` |
| `PUT` | `/api/v1/me/learning/careers/{slug}/goal` | `career_goal` |
| `GET` | `/api/v1/me/learning/careers/{slug}/placement` | `career_questions` |
| `POST` | `/api/v1/me/learning/careers/{slug}/placement` | `career_submit` |
| `GET` | `/api/v1/careers` | `careerCatalog` |
| `GET` | `/api/v1/me/learning/careers` | `careerProgress` |
| `PUT` | `/api/v1/me/learning/careers/{stage}/checks/{item}` | `setCareerCheck` |

</details>

## Checklist bảo trì tài liệu

- [ ] Khi thay đổi endpoint, đối chiếu controller, OpenAPI, các kiểu sinh và danh mục phụ lục.
- [ ] Khi đổi luật chấm, quiz hoặc Tutor, kiểm tra cả luồng đạt, chưa đạt và lỗi hạ tầng.
- [ ] Khi thay đổi package, cập nhật liên kết đến mã và kiểm tra ranh giới module.
- [ ] Khi thêm migration hoặc đổi profile, kiểm tra DB cũ, cài sạch và kịch bản phục hồi.
- [ ] Khi báo cáo kết quả, ghi môi trường, phiên bản, số test đạt, lỗi và bỏ qua. Không ghi thông tin đăng nhập.

[Quay lại hướng dẫn chạy](../README.md) · [Quy trình đóng góp](../CONTRIBUTING.md) · [Hướng dẫn tác nhân](../AGENTS.md)
