- **Mục đích** Quản lý schema PostgreSQL và truy vấn theo module.
- **Đối tượng đọc** Dev backend và reviewer.
- **Cập nhật lần cuối** 2026-12-23
- **Owner** Backend

# Dữ liệu và migration

## ERD hiện tại

```mermaid
erDiagram
    COURSE ||--o{ LESSON : contains
    ACCOUNT ||--o{ LESSON_NOTEBOOK : owns
    LESSON ||--o{ LESSON_NOTEBOOK : annotated
    LESSON_NOTEBOOK {
        bigint user_id PK, FK
        bigint lesson_id PK, FK
        boolean bookmarked
        text note
        uuid revision
        timestamptz updated_at
    }
    SPRING_SESSION ||--o{ SPRING_SESSION_ATTRIBUTES : stores
    COURSE {
        bigint id PK
        varchar slug UK
        timestamptz published_at
    }
    LESSON {
        bigint id PK
        bigint course_id FK
        varchar slug
        integer position
        timestamptz published_at
    }
    ACCOUNT {
        bigint id PK
        varchar email UK
        varchar password_hash
        varchar role
    }
    SPRING_SESSION {
        char primary_id PK
        char session_id UK
        bigint expiry_time
        varchar principal_name
    }
    SPRING_SESSION_ATTRIBUTES {
        char session_primary_id PK, FK
        varchar attribute_name PK
    }
```

`lesson` có hai unique constraint ghép là `(course_id, slug)` và `(course_id, position)`. Xem SQL cho đầy đủ cột và constraint. [Migration V1](../backend/src/main/resources/db/migration/V1__create_catalog.sql)

`account.email` được chuẩn hóa về chữ thường trước khi ghi. Spring Session dùng `principal_name` để tra phiên của tài khoản, và trường này để trống với phiên ẩn danh. Flyway quản lý cả bảng phiên và bảng tài khoản. [Migration V2](../backend/src/main/resources/db/migration/V2__create_identity.sql)

Sandbox nối `exercise.lesson_id` với `lesson`. PostgreSQL giữ bài nộp và verdict. Worker dùng `attempt_count` và `lease_expires_at` để kiểm soát recovery. V7 cấp mặc định mà giữ các giá trị đã cấu hình, V8 bổ sung lease. [Mô hình dữ liệu Sandbox](sandbox/DATA-MODEL.md) · [ADR worker](adr/0002-sandbox-worker-and-queue.md)

V9 thêm view `published_lesson` và kiểm tra vị trí bài duy nhất ở cuối câu lệnh cập nhật. Nhờ vậy một câu lệnh có thể đổi chỗ hai bài mà giữ nguyên ID và liên kết bài tập. Ghi bài học và đổi thứ tự đều khóa row khóa học trong transaction. [Migration V9](../backend/src/main/resources/db/migration/V9__support_course_authoring.sql)

[V22](../backend/src/main/resources/db/migration/V22__learning_plan_and_quiz_days.sql) thêm `learning_plan` với một dòng mỗi tài khoản. Chỉ trả kế hoạch khi khóa còn bài xuất bản. [StudyPlan](../backend/src/main/java/vn/edu/codelearn/platform/learning/StudyPlan.java) chọn bài theo kinh nghiệm, mục tiêu và kết quả chấm. Bài có ít nhất một lần `ACCEPTED` được loại khỏi danh sách bài tập cần luyện.

`quiz_study_day` lưu một dòng theo tài khoản, ngày và bài học trong transaction chấm quiz. Khi nâng cấp, chỉ có thể khôi phục ngày nộp gần nhất của từng phiên bản quiz. [StudyActivity](../backend/src/main/java/vn/edu/codelearn/platform/learning/StudyActivity.java) hợp nhất ngày chấm quiz, ngày hoàn thành bài và ngày tạo submission đã có trạng thái `DONE`. Mỗi cặp ngày và bài chỉ tính một lần theo `Asia/Ho_Chi_Minh`. Chuỗi tính trên toàn bộ lịch sử còn xuất bản, API chỉ trả các ngày có hoạt động trong tuần hiện tại và 12 tuần trước.

[V21](../backend/src/main/resources/db/migration/V21__weekly_learning_goal.sql) lưu mục tiêu `weekly_learning_goal.lessons` từ 1 đến 21 bài mỗi tuần cho từng tài khoản. Khi chưa có dòng dữ liệu, mặc định là 3 bài. [StudyService](../backend/src/main/java/vn/edu/codelearn/platform/learning/StudyService.java) tính từ 00:00 thứ Hai theo `Asia/Ho_Chi_Minh`, dựa trên lần hoàn thành đầu tiên của từng bài còn xuất bản. Chỉ mục `lesson_progress_week_idx` hỗ trợ lọc theo tài khoản và thời gian. [Hướng dẫn nạp dữ liệu demo local](../README.md#nạp-bộ-demo-mở-rộng)

[V19](../backend/src/main/resources/db/migration/V19__author_proposals_and_lesson_quizzes.sql) thêm `author_proposal` và `proposal_event` lưu nháp, trạng thái, snapshot khi gửi duyệt và lease kiểm tra. Unique index giới hạn một bản `CHECKING` mỗi tác giả. `lesson_quiz` lưu các phiên bản bất biến theo bài, chọn ID mới nhất. `lesson_quiz_result` có khóa chính `(user_id, quiz_id)` để cập nhật nguyên tử điểm gần nhất, điểm cao nhất và số lượt. [Luồng UC13](AUTHOR_ASSESSMENTS.md)

[V18](../backend/src/main/resources/db/migration/V18__add_lesson_notebook.sql) thêm sổ tay do module learning quản lý. Mỗi tài khoản có tối đa một dòng cho một bài. Ghi chú trống và bỏ dấu trang sẽ xóa dòng. Thu hồi xuất bản ẩn dữ liệu khỏi API qua `published_lesson`, xuất bản lại cùng ID sẽ khôi phục khả năng đọc. Xóa hẳn bài hoặc tài khoản sẽ xóa dòng liên quan.

[NotebookRepository](../backend/src/main/java/vn/edu/codelearn/platform/learning/NotebookRepository.java) dùng `revision` UUID mới cho mỗi thay đổi, kiểm tra revision khi cập nhật hoặc xóa. Chỉ mục `lesson_notebook_recent_idx` phục vụ truy vấn theo `user_id` và thứ tự `updated_at DESC, lesson_id DESC`. Nội dung ghi chú là văn bản riêng tư, không đưa vào log, danh sách dashboard hoặc prompt Tutor.

- Tên bảng/cột dùng `snake_case`. Đặt khóa chính `id`, khóa ngoại `<table>_id` và cột thời điểm `timestamptz` để việc join và xử lý timezone nhất quán.
- Tạo migration `V<n>__<verb>_<noun>.sql` theo version kế tiếp. Giữ checksum của migration đã áp dụng. Chạy Flyway trên DB trống và DB ở version trước để kiểm tra cài mới lẫn nâng cấp.
- Repository bind tất cả giá trị, chọn cột cần đọc, có `ORDER BY` ổn định khi phân trang. Với index mới, ghi truy vấn đích và kiểm tra kế hoạch bằng `EXPLAIN` trên dữ liệu đại diện.
- Mỗi module ghi bảng của mình. Dùng transaction service cho thao tác nguyên tử, kết thúc transaction trước khi gọi Judge0 hoặc LLM. Seed demo chỉ nạp qua cấu hình local hoặc test đã chỉ định.

```java
// ✅ Giá trị URL được bind qua JdbcClient.
var rows = jdbc.sql("SELECT id FROM course WHERE slug = :slug")
        .param("slug", slug).query(Long.class).list();
// ❌ jdbc.sql("SELECT id FROM course WHERE slug = '" + slug + "'");
```

[Kiến trúc](ARCHITECTURE.md) · [Cài đặt local](ENVIRONMENT_SETUP.md) · [Deploy](DEPLOYMENT.md)

## Checklist

- [ ] Migration mới áp dụng được từ schema trống và version liền trước.
- [ ] Constraint giữ đúng bất biến và truy vấn dùng bind parameter.
