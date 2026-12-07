- **Mục đích** Chốt ranh giới nghiệp vụ và đường đi của dữ liệu.
- **Đối tượng đọc** Dev, reviewer và vận hành.
- **Cập nhật lần cuối** 2026-12-03
- **Owner** Backend

# Kiến trúc backend

Backend dùng Modular Monolith với một Maven build và một PostgreSQL. Cùng artifact Spring Boot chạy hai tiến trình, API và worker chấm bài. API truy cập PostgreSQL và Redis. Worker nhận việc qua Redis, chốt trạng thái vào PostgreSQL và gọi Judge0 qua adapter. [ADR 0001](adr/0001-modular-monolith.md) · [ADR 0002](adr/0002-sandbox-worker-and-queue.md) · [Hiện trạng](PROJECT_STATUS.md)

## C4 Context và Container

```mermaid
flowchart LR
    Learner["Khách và học viên"] -->|"Học, nộp bài, hỏi AI"| Product["Nền tảng học lập trình"]
    Staff["Tác giả và quản trị"] -->|"Soạn và xuất bản"| Product
    Product -->|"Chấm bài"| Judge["Judge0 cô lập"]
    Product -->|"Gia sư AI khi bật"| Provider["OpenAI"]
```

```mermaid
flowchart LR
    Users["Người dùng"]
    subgraph Platform["Nền tảng học lập trình"]
        Web["Web frontend"]
        API["Spring Boot API"]
        Worker["Spring Boot worker"]
        DB[("PostgreSQL")]
        Redis[("Redis")]
        Web -->|"REST và polling qua HTTPS"| API
        API -->|"JDBC"| DB
        API -->|"Enqueue và rate limit"| Redis
        Redis -->|"ID bài nộp"| Worker
        Worker -->|"Claim, lease và kết quả"| DB
    end
    Users -->|"HTTPS"| Web
    Worker -->|"API chấm qua mạng riêng"| Judge["Judge0 trên máy hoặc VM riêng"]
    API -->|"Xác minh và reset"| Mail["SMTP"]
    API -->|"Gợi ý khi bật"| Tutor["OpenAI"]
```

## Ranh giới

| Module | Kiến trúc nội bộ | Trạng thái |
| --- | --- | --- |
| `content` | `CatalogController → CatalogService → CatalogRepository` cho API đọc. `CourseAdminController → CourseAdminService → CourseAdminRepository` cho biên tập và xuất bản. | Catalog, điều hướng, quản trị ADMIN và tìm bài tập theo slug. |
| `identity` | Auth service và account action service quản lý credential, token, phiên. `CurrentUser` cung cấp ID và kiểm tra email cho thao tác giới hạn. | Tài khoản, hồ sơ, xác minh, reset mật khẩu và hạn mức. |
| `sandbox` | `ExerciseController → ExerciseService → ExerciseRepository` đọc bài tập và view test công khai. `SandboxClient` là port, `Judge0Client` là adapter của worker. | API bài tập, cấu hình giới hạn và adapter có test với stub. |
| `submission` | `SubmissionController → SubmissionService → SubmissionRepository`. Worker dùng `GradingService` và `GradingRepository`, nối Redis qua `SubmissionQueue`. | Nộp bài, polling, lịch sử và verdict Python có kiểm thử. |
| `common` | Security filter, health, request ID, Problem Detail và Redis window limiter. | Dùng chung cho các API. |
| `learning` | `LearningController → LearningService → LearningRepository`. Ghi bảng tiến độ, đọc `PublishedCatalog` và view `published_lesson`. | Tiến độ, Tiếp tục học và roadmap chỉ đọc. |
| `learning` Roadmap tổng thể | `LearningPathService` phát hành snapshot đồ thị và bài đầu vào. Read model tính tiến độ theo tài nguyên công khai và dữ liệu phiên. | Bản nháp, phát hành, phân loại đầu vào và tiến độ từng node. |
| `tutor` | Controller và service gọi `TutorContextReader`, Redis quota, rồi `TutorProvider` qua Spring AI `ChatClient`. | Gợi ý theo bậc và lời giải tác giả có điều kiện. |

- Mỗi module ghi bảng của mình qua repository nội bộ. Module gọi nhau qua API Java công khai và model biên. Một PR thêm dependency phải kiểm tra hướng phụ thuộc và tránh chu trình để giữ khả năng tách module.
- PostgreSQL là nguồn dữ liệu chuẩn cho bài nộp. Sau commit, API enqueue ID qua Redis. Worker có thể lấy bài chờ từ PostgreSQL, cập nhật lease trước từng test case và chỉ ghi kết quả nếu còn giữ đúng attempt. Rollout runner thực cần môi trường cô lập và nghiệm thu riêng. [Thiết kế Sandbox](sandbox/ARCHITECTURE.md)
- Khóa học sở hữu view `published_lesson` để Catalog, Sandbox và Submission dùng chung quy tắc hiển thị. `ExerciseCatalog` cho phép Catalog đọc tóm tắt bài tập theo ID nội bộ của bài học. [Hợp đồng Khóa học](COURSE_MODULE.md) · [OpenAPI](api/openapi.yaml)
- `content` lưu phiên bản soạn và snapshot review riêng khỏi bảng bài công khai. Khi xuất bản, cập nhật bài và trạng thái review trong một transaction, dưới cùng khóa ghi theo khóa học. [Bàn giao cốt lõi](CORE_BACKEND_DELIVERY.md)

Ví dụ ranh giới Java khi đọc ngữ cảnh công khai.

```java
// ✅ Tutor đọc ngữ cảnh công khai qua hợp đồng của Content.
var context = publishedCatalog.findLessonRef(courseSlug, lessonSlug);
// ❌ Tutor truy cập trực tiếp repository nội bộ của Content.
// var context = catalogRepository.findPublishedLesson(courseSlug, lessonSlug);
```

[Cấu trúc thư mục](FOLDER_STRUCTURE.md) · [Dữ liệu](DATABASE.md) · [Bảo mật](AUTH_SECURITY.md) · [Deploy](DEPLOYMENT.md)

## Checklist

- [ ] Mỗi thay đổi có một module sở hữu dữ liệu hoặc hành vi.
- [ ] Dependency mới đi qua hợp đồng công khai và không tạo chu trình.
- [ ] Tích hợp gửi dữ liệu ra ngoài đã đối chiếu quy tắc bảo mật.
