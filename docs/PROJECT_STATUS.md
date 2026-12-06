- **Mục đích** Báo cáo tiến độ, kiến trúc và mức sẵn sàng của từng module.
- **Đối tượng đọc** Leader, dev, frontend và QA.
- **Cập nhật lần cuối** 2026-12-03
- **Owner** Backend

# Hiện trạng backend

Backend dùng Java 21, Spring Boot 4.1, JDBC, PostgreSQL 16 và Flyway. Một artifact chạy API và worker riêng. Redis hỗ trợ hàng đợi và các hạn mức. Next.js đã có giao diện đọc bài, nộp bài và quản trị. [Kiến trúc và ranh giới](ARCHITECTURE.md) · [ADR worker](adr/0002-sandbox-worker-and-queue.md)

| Module | Đã triển khai | Tiếp theo |
| --- | --- | --- |
| Khóa học (`content`) | Catalog, bài trước/sau, bài tập theo slug, ADMIN biên tập và xuất bản. Giao diện đã nối. Có 6 bài và 3 bài tập Python cho `dev` hoặc `pilot`. | Duyệt nội dung với người phụ trách và UAT trên staging của nhóm. |
| Tài khoản (`identity`) | Tài khoản, phiên, CSRF, hạn mức Redis, xác minh email và reset mật khẩu thu hồi phiên. | Nối màn hình xác minh/reset, kiểm tra SMTP thật và hạn mức tại proxy. |
| Sandbox (`sandbox`, `submission`) | Bài tập, nộp Python, polling, lịch sử và quyền sở hữu. Worker có lease/retry/recovery. Chromium và bài kiểm tra 30 lượt nộp đã chạy với stub. | Nghiệm thu Judge0 thật trên máy cô lập, đo tải và giới hạn runner. |
| Tiến độ và AI (`learning`, `tutor`) | Tiến độ riêng, Tiếp tục học, roadmap tuyến tính và gợi ý JSON qua OpenAI adapter với hạn mức. | Nối màn hình mới; kiểm tra chất lượng và chi phí trên provider thật khi cấp cấu hình. |
| Vận hành | Compose staging, readiness DB/Redis, metrics có bearer token, rule cảnh báo và diễn tập backup/restore. | Cấp máy, HTTPS, registry, kênh cảnh báo và chạy nghiệm thu trên môi trường dùng chung. |

[Bàn giao frontend](FRONTEND_HANDOFF.md) · [OpenAPI](api/openapi.yaml) · [Kế hoạch Khóa học 6 tuần](COURSE_MODULE_PLAN.md)

## Luồng Sandbox

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant API as API
    participant PG as PostgreSQL
    participant R as Redis
    participant W as Worker
    participant J as Judge0
    FE->>API: Nộp bài Python
    API->>PG: Lưu QUEUED
    API->>R: Enqueue ID sau commit
    API-->>FE: 202 và submission_id
    R-->>W: ID bài nộp
    W->>PG: Claim attempt và gia hạn lease trước mỗi lượt
    W->>J: Chạy mã với giới hạn
    J-->>W: Kết quả thực thi
    W->>PG: Lưu verdict nếu attempt vẫn hợp lệ
    FE->>API: Poll trạng thái của bài mình nộp
```

V7 cấp 16 giới hạn Sandbox ở mọi môi trường. V8 cập nhật lease. PostgreSQL vẫn giữ bài khi mất tín hiệu Redis, còn worker kiểm tra attempt trước khi ghi trạng thái và kết quả. [Triển khai](DEPLOYMENT.md) · [Bảo mật Sandbox](sandbox/SECURITY.md)

Migration V10 bổ sung token và phiên bản xác thực, V11 lưu tiến độ và V12 thêm index phục vụ theo dõi lỗi chấm. Bộ E2E mở bài Python, nộp và xem lại lịch sử sau reload. Bài kiểm tra 30 lượt nộp xác nhận đủ sáu verdict với stub, quyền sở hữu, che input/output test ẩn và phục hồi bài mất tín hiệu Redis. [Bộ kiểm thử](FRONTEND_HANDOFF.md#8-checklist-nhận-bàn-giao)

## Đánh giá

- **Sẵn sàng cho tích hợp nội bộ.** Luồng Khóa học và Sandbox đã chạy qua browser. Staging Compose đã chạy cục bộ với mail thử nghiệm, metrics và restore PostgreSQL.
- **Cần hoàn tất trước pilot.** Nghiệm thu runner thật và SMTP trên staging, kiểm tra HTTPS, hạn mức ingress, cảnh báo tới người trực và duyệt khóa Python. FE có thể nối tiếp các màn hình ở tài liệu bàn giao.
- **Chi phí vận hành chính.** API, worker, PostgreSQL, Redis và Judge0 cần theo dõi riêng. Theo dõi tuổi hàng đợi, số retry, lỗi Judge0 và quyền truy cập trước khi tăng số worker. [Rà soát bộ khung](RELEASE_READINESS.md)
