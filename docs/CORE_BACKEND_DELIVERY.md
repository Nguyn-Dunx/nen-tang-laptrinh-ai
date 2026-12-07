- **Mục đích** Bàn giao API biên tập bài học, Roadmap tổng thể và Tutor cho FE, QA và leader.
- **Đối tượng đọc** Backend, FE, QA và vận hành.
- **Cập nhật lần cuối** 2026-12-07
- **Owner** Backend

# Bàn giao các luồng backend cốt lõi

Mốc `feat/core-backend` triển khai ưu tiên bài học, lộ trình nhiều khóa và Tutor. Nhánh tích hợp pilot `feat/pilot-azure` nối màn tác giả, Admin duyệt bài, Roadmap và bài đầu vào với các hợp đồng này. [OpenAPI](api/openapi.yaml) · [Bàn giao FE](FRONTEND_HANDOFF.md) · [Triển khai Azure và cấu hình provider](AZURE_DEPLOYMENT.md)

## Cập nhật tích hợp pilot

- Admin phân công tác giả tại trang khóa học. Tác giả chọn khóa được giao, lưu bản trên máy chủ và gửi duyệt. Admin xử lý hàng đợi, đối chiếu bản công khai và phát hành. Các thao tác trao đổi bằng tệp vẫn có trên bàn soạn.
- Roadmap có màn lưu và mở bản máy chủ, xuất bản, kéo-thả vị trí, gắn khóa, bài học hoặc bài tập và quản lý câu hỏi đầu vào. Người học đọc bản đã phát hành, làm bài đầu vào và xem tiến độ theo node.
- Admin tạo và sửa bản nháp bài tập Python, tách test công khai và ẩn, rồi phát hành bộ test cố định. Chức năng này dùng quyền Admin. Luồng tác giả gửi duyệt bài tập và quản lý vòng đời phiên bản bài tập cần làm tiếp.
- FE nghe SSE cho bài đang chấm và dùng GET để tải chi tiết hoặc tiếp tục polling khi stream đóng. Nút lời giải gọi API riêng và kiểm tra đủ điều kiện tại server.
- Tutor dùng trích đoạn bài học công khai và hỗ trợ OpenAI, Azure OpenAI v1, hoặc gateway tương thích OpenAI qua biến môi trường. Nghiệm thu LLM, Judge0 và SMTP thật thực hiện trên staging.

## Biên tập và phát hành bài học

| FE thực hiện | API sau prefix `/api/v1` |
| --- | --- |
| Admin phân công tài khoản AUTHOR | `GET /admin/courses/{courseSlug}/authors`, `PUT` và `DELETE /admin/courses/{courseSlug}/authors/{authorId}` |
| Tác giả chọn khóa trong phạm vi được giao | `GET /author/courses` |
| Mở danh sách và tạo bản nháp | `GET` và `POST /author/courses/{courseId}/lesson-drafts` |
| Đọc và lưu | `GET` và `PUT /author/lesson-drafts/{draftId}` |
| Gửi duyệt và xem lịch sử | `POST /author/lesson-drafts/{draftId}/review-submissions`, `GET /author/lesson-drafts/{draftId}/reviews` và `GET /author/lesson-drafts/{draftId}/reviews/{reviewId}` |
| Admin tìm và đối chiếu bản cần duyệt | `GET /admin/review-queue?status=IN_REVIEW&courseId=…&page=0&size=20`, `GET /admin/reviews/{reviewId}` |
| Admin duyệt hoặc yêu cầu sửa | `POST /admin/reviews/{reviewId}/decisions` với `{decision:"APPROVE"}` hoặc `{decision:"REQUEST_CHANGES",comment:"…"}` |
| Admin xuất bản và khôi phục | `POST /admin/reviews/{reviewId}/publication`, `POST /admin/reviews/{reviewId}/restorations` |

- Tạo bản nháp bằng `{slug,title,bodyMarkdown}`. Admin có thể thêm `authorId` của tác giả đã được giao khóa. Để đưa bài có sẵn vào quy trình, Admin tạo bản nháp với slug của bài đó. Slug giữ nguyên sau khi tạo. Tác giả thấy bản của mình nếu vẫn được giao khóa.
- Khi lưu gửi `{revision,title,bodyMarkdown}`. F5 hoặc phiên khác đọc lại trạng thái từ server. Khi gửi duyệt chỉ gửi `{revision}`. Review lưu nội dung đã gửi và các quyết định có actor, thời gian và nhận xét.
- Response `201` có `Location` trỏ tới bản nháp hoặc review vừa tạo. Đọc URL bằng cùng phiên. Backend kiểm tra quyền sở hữu và phân công ở mỗi lần đọc.
- `DRAFT → IN_REVIEW → APPROVED → PUBLISHED`. `REQUEST_CHANGES` mở lại quyền lưu. Bản sửa có revision mới và cần gửi lại. Nếu bài gốc đổi trước khi phát hành, backend trả `CONTENT_TARGET_CHANGED`. Admin dùng yêu cầu sửa để chuyển bản đã duyệt về luồng chỉnh sửa, và lịch sử giữ cả hai quyết định.
- Xuất bản qua review giữ nguyên ID bài học và các liên kết tiến độ, bài tập đã có. Bài chỉ xuất hiện trên API công khai khi khóa đã xuất bản. Lưu hoặc gửi duyệt revision mới giữ nguyên bản đang công khai.
- Khôi phục dùng ID review từng xuất bản và `{revision}` của bản đang hoạt động. Chỉ cho phép khi bản hiện hành ở `PUBLISHED`. Thao tác tạo revision và mốc xuất bản mới với `restoredFromReviewId`.
- Lấy lại dữ liệu nếu gặp `409 DRAFT_REVISION_CONFLICT` hoặc `REVIEW_STATE_CONFLICT`. Khi thiếu quyền trên bản của tác giả khác, backend trả `404`. Client tiếp tục lấy CSRF mới cho các thao tác ghi.
- **[GIẢ ĐỊNH]** Admin có thể duyệt bản do mình soạn trong pilot. Tác giả AUTHOR không có quyền quyết định. Phạm vi vòng này là bài học Markdown. Blog, quiz, bài tập và bộ test cần API biên tập riêng.

## Roadmap tổng thể

`/learning-paths` phục vụ đồ thị nhiều khóa. `/roadmaps/{courseSlug}` tiếp tục dùng cho mục lục tuyến tính của một khóa. Admin có thể mở lại draft qua `GET /admin/learning-paths`, tạo qua `POST` và lưu hoặc mở `/admin/learning-paths/{id}/draft`.

| Mục đích | Hợp đồng |
| --- | --- |
| Lưu đồ thị | `PUT /admin/learning-paths/{id}/draft` gửi `{revision,title,description,nodes,edges,placement}`. Lưu toàn bộ trong một transaction. Tọa độ `x,y` tùy chọn, `position` là thứ tự trong cấp. |
| Mở bản đang công khai | `GET /learning-paths/{slug}` trả snapshot có `version, levels, nodes, edges, hasPlacement`. `POST /admin/learning-paths/{id}/publication` dùng revision hiện tại. |
| Trắc nghiệm đầu vào | `GET /learning-paths/{slug}/placement` trả câu hỏi và lựa chọn. Gửi `{version,answers:[{questionId,choiceId}]}` đến `POST /me/learning-paths/{id}/placement-attempts`. `GET` cùng path trả lịch sử. Thêm `/{attemptId}` để đọc kết quả tại `Location` trong response `201`. |
| Đọc tiến độ | `GET /me/learning-paths/{id}/progress` trả phần trăm tổng và từng node. Dùng `nodeId` để nối với đồ thị. |

```json
{
  "id": "intro-python",
  "level": "BEGINNER",
  "title": "Lệnh in đầu tiên",
  "description": "Mở bài mẫu và đánh dấu hoàn thành",
  "position": 0,
  "x": 160,
  "y": 120,
  "resource": {
    "type": "LESSON",
    "courseSlug": "python-co-ban",
    "lessonSlug": "xin-chao-python"
  }
}
```

- Cấp cố định gồm `BEGINNER`, `FOUNDATION`, `INTERMEDIATE`, `ADVANCED`, `SENIOR`. Cạnh là `{fromNodeId,toNodeId}`. Backend kiểm tra node trùng, cạnh sai, chu trình, câu hỏi và tài nguyên khi phát hành. Dùng `nodeId`, `fromNodeId`, `toNodeId` hoặc `questionId` trong Problem Detail để đánh dấu lỗi trên FE.
- `COURSE` dùng `courseSlug`, `LESSON` dùng hai slug đã có, `EXERCISE` dùng `exerciseId`. Sau lần phát hành đầu tiên, dùng ID mới khi đổi tài nguyên của node. Kéo-thả, sửa tiêu đề hoặc đổi vị trí giữ nguyên ID.
- Draft mới giữ riêng với snapshot đã phát hành. Có thể lưu tham chiếu chưa công khai trong draft. Phát hành đòi hỏi tài nguyên khả dụng. Khi tài nguyên bị thu hồi sau phát hành, node trả `available:false`, tiến độ `UNAVAILABLE`. FE nên vô hiệu điều hướng của node đó.
- **[GIẢ ĐỊNH]** Điểm đầu vào chỉ đề xuất nơi bắt đầu. Điểm chia các mốc 20, 40, 60, 80. Với bài đầu vào cũ, tải lại đề khi server báo `ROADMAP_REVISION_CONFLICT`. Public API chỉ trả phương án, đáp án giữ phía server.
- **[GIẢ ĐỊNH]** Tiến độ ROADMAP là trung bình phần trăm của node khả dụng. Khóa tính theo tỷ lệ bài công khai đã hoàn thành. Node bài đạt 100 khi hoàn thành. Node bài tập đạt 100 khi có verdict `ACCEPTED` của tài khoản. Kết quả đầu vào không thay đổi tiến độ học.

## Tutor và lời giải tác giả

`POST /tutor/hints` giữ payload và response JSON hiện có. Adapter sử dụng Spring AI 2.0.3 `ChatClient` với OpenAI Chat Completions trên Spring Boot 4.1. Phiên môi trường vẫn dùng cờ `TUTOR_ENABLED`, `OPENAI_API_KEY` và `OPENAI_MODEL`. Cấu hình mặc định 30 lượt/ngày/tài khoản UTC, giới hạn toàn hệ thống và theo phút vẫn áp dụng. [Spring AI và phiên bản Spring Boot](https://spring.io/blog/2026/11/20/spring-ai-2-1-0-GA-available-now/) · [OpenAI Chat trong Spring AI](https://docs.spring.io/spring-ai/reference/2.0/api/chat/openai-chat.html)

- Backend tính gợi ý bậc 1, 2 và 3 từ mốc 0, 2 và 4 verdict chưa đạt của đúng tài khoản và bài tập. Bài chưa hoàn tất và lỗi hạ tầng được bỏ qua. Lời giải đầy đủ qua `GET /exercises/{exerciseId}/solution` khi đã Accepted hoặc có ít nhất sáu lần chưa đạt. `423 SOLUTION_LOCKED` giữ nút lời giải ở trạng thái khóa. API lời giải đọc PostgreSQL, hoạt động cả khi Tutor tắt và giữ lời giải riêng khỏi prompt.
- Dữ liệu gửi provider là tiêu đề, trích đoạn công khai, đề công khai, verdict tổng hợp và câu hỏi đã che email. Hệ thống phân tách chỉ dẫn và dữ liệu người dùng trong các message. Request có timeout và không tự gửi lại. Chế độ OpenAI đặt `store:false`. FE giữ code editor, code bài nộp và lỗi thô ngoài prompt tự động.
- Cần bộ đánh giá gợi ý trên provider thật trước pilot. Nội dung bài đầy đủ, code đang viết, lỗi đã lọc, hội thoại dài và SSE cần được chốt thêm về dữ liệu và trải nghiệm. [Cấu hình Tutor](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorConfiguration.java)

## Kiểm thử trước bàn giao

| Phạm vi | Kết quả đã kiểm tra |
| --- | --- |
| Backend | `mvnw clean verify` đạt 82/82 với PostgreSQL và Redis. Có các ca phân quyền, CSRF, xung đột phiên bản, lịch sử duyệt, đồ thị sai, ngưỡng lời giải, dữ liệu riêng trên SSE, phát hành bài tập và nâng cấp Flyway đến V15. Spotless và Checkstyle đạt. |
| Hợp đồng AI | HTTP stub kiểm tra OpenAI, Azure OpenAI v1 và OpenAI-compatible, thông điệp và trích đoạn bài, tham số giới hạn token, xử lý lỗi và số lần gửi. |
| Frontend | `npm run check` đạt lint, TypeScript, 24 unit test và production build. OpenAPI sinh lại type TypeScript nhất quán. |
| Docker | Compose dev/staging hợp lệ. Image Next.js standalone chạy non-root và trả HTTP 200 khi chạy Docker. |
| E2E | 30/30 ca Chromium đạt, gồm hai tác giả có quyền tách biệt, vòng yêu cầu sửa và phát hành bài, Roadmap và Placement, CMS bài tập và mở khóa lời giải bằng kết quả chấm. Kiểm tra thêm 30 bài nộp đồng thời, sáu verdict, dữ liệu test ẩn, quyền đọc SSE và phục hồi qua lần khởi động lại Redis và worker. |

Nghiệm thu staging cần provider và Judge0 trên hạ tầng của nhóm. Bộ kiểm thử local dùng dữ liệu và dịch vụ giả lập riêng cho hai tích hợp bên ngoài.

## Đối chiếu phạm vi báo cáo

| Nhóm | Có trong bản bàn giao và hệ thống hiện tại | Còn thiếu để đủ phạm vi |
| --- | --- | --- |
| RM | Đồ thị năm cấp, kéo-thả trong trình dựng, bản nháp và phát hành, kiểm tra đầu vào và tiến độ theo node đã nối API. | Biên soạn, duyệt đồ thị năng lực thực tế và bổ sung node quiz khi có module quiz. |
| CR | CMS Markdown cũ, phân công và vòng đời bài học qua review, lịch sử và restore. | Blog, bookmark, ghi chú, quiz, MDX theo danh sách component an toàn, lọc danh mục theo ngôn ngữ và cấp độ, quy trình duyệt khóa, blog, bài tập. Duyệt bộ nội dung theo cấu trúc bài chuẩn. |
| SB | Redis queue, worker, adapter Judge0, sáu verdict, SSE và polling dự phòng, test công khai và ẩn, Admin CMS bài tập. FE có Try it Web bằng iframe. | Pyodide, duyệt bản nháp bài tập từ tác giả, thu hồi/phiên bản thay thế. Nghiệm thu Judge0 thật, cô lập mạng, giới hạn thật và tải trên hạ tầng nhóm. Lưu test ẩn của bài đánh giá qua CMS riêng, tách khỏi seed demo. |
| AI | Spring AI, ba cấu hình provider, trích đoạn bài học, ba bậc gợi ý, nút lời giải đủ điều kiện, quota 30 lượt/ngày/tài khoản mặc định. | Hội thoại lưu trên server và streaming AI nếu cần. Chốt giới hạn dữ liệu code/lỗi và đánh giá chất lượng với provider thật. |
| CM | Có khu luyện tập lấy bài từ khóa. | Q&A và kiểm duyệt, bảng xếp hạng, phỏng vấn thử. |
| AC/AD | Khách ẩn danh, ba role có tài khoản, email/password, reset, xác minh, Tiếp tục học, phân công tác giả, review và Roadmap Admin. | Google/GitHub OAuth, quản lý tài khoản và thay quyền trên UI, cấu hình AI/Sandbox trên Admin, audit tập trung và thống kê nghiệp vụ. |

1. Chạy staging với migration đến V15 và xác minh SMTP thật. Duyệt nội dung pilot, lộ trình mẫu có nhánh rẽ và thử với hai tác giả, quản trị, học viên và khách.
2. Dựng Judge0 trên hạ tầng cô lập của nhóm. Đo đủ verdict, tải và fallback polling qua HTTPS. Bổ sung vòng duyệt bài tập từ tác giả và quy trình thay thế bài đã phát hành.
3. Đánh giá Tutor trên API thật theo từng bậc. Chốt dữ liệu riêng và giới hạn chi phí trước khi thêm ngữ cảnh, đồng thời làm quiz, bookmark và ghi chú.
4. Bổ sung blog, OAuth, quản trị và thống kê theo phạm vi pilot. Sau đó triển khai Q&A, xếp hạng và phỏng vấn thử.

[Quy ước API](API_GUIDELINES.md) · [Triển khai staging](DEPLOYMENT.md) · [Lộ trình](ROADMAP.md)
