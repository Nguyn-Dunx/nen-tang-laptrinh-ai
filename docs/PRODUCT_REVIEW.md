# EduSky · Rà soát trước buổi demo

- **Mục đích** Chọn việc cần hoàn thiện để học viên đi trọn một vòng học, luyện tập và ôn lại.
- **Đối tượng** Leader, frontend, backend và người phụ trách demo.
- **Cập nhật lần cuối** 26/12/2026, dựa trên `master` tại `33ef40d` và bản nâng cấp trải nghiệm học viên.
- **Owner đề xuất** Tech Lead.

## Kết luận

Giữ kiến trúc Spring Boot modular monolith, Next.js và worker chấm bài riêng. Điểm yếu hiện tại nằm ở dữ liệu thực hành, việc kết nối dịch vụ thật và sự liền mạch giữa các màn hình. Nếu chỉ còn một tuần, hãy ưu tiên một lộ trình có thể hoàn thành từ bài đầu vào tới lúc ôn bài sai. Dành riêng thời gian chạy thử trên đúng môi trường sẽ trình diễn.

## Phạm vi đã xác minh

Đọc source, migration và [OpenAPI](api/openapi.yaml), kiểm tra dữ liệu tổng hợp trên bản sao DB demo `dev,pilot`. Mở các màn hình khách, học viên, tác giả và quản trị bằng Chromium. Số liệu dưới đây thuộc bản demo, không đại diện cho máy chủ đang triển khai. Đây là đánh giá kỹ thuật và UX, chưa có nghiên cứu người dùng.

| Nhóm | Đã có | Điểm cần hoàn thiện |
| --- | --- | --- |
| RM | [Sơ đồ, danh sách](../frontend/src/features/roadmaps/roadmap-explorer.tsx), [trình dựng](../frontend/src/features/roadmaps/roadmap-editor.tsx), [kiểm tra đầu vào](../frontend/src/features/roadmaps/placement-form.tsx), tiến độ theo phiên bản | Bản sao DB local có một [lộ trình 7 chặng, 5 câu đầu vào](../frontend/scripts/publish-local-path.mjs). Tài khoản thử hoàn thành chặng đầu vẫn có 14% sau khi tải lại. Chưa xác nhận nội dung trên VPS. |
| CR | 11 khóa công khai, 46 bài, 46 bài có quiz. Có ghi chú, bookmark, ôn câu sai, [duyệt và khôi phục bài](../backend/src/main/java/vn/edu/codelearn/platform/content/EditorialReviewService.java). | Chưa thấy luồng blog hay MDX riêng trong [routes](../frontend/src/app) và OpenAPI. Mỗi khóa ngoài Python cơ bản hiện chỉ có 4 bài. |
| SB | [Web Playground](../frontend/src/features/playground/web-playground.tsx) chạy HTML/CSS/JS trong iframe. Python có [worker](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionWorker.java), [SSE](../frontend/src/features/sandbox/use-submission.ts) và lời giải mẫu. | 6 bài chấm tự động đều ở Python cơ bản, tổng cộng 21 test case và 6 lời giải. Chưa thấy Pyodide. Web có ví dụ thực hành riêng. |
| AI | [Spring AI](../backend/src/main/java/vn/edu/codelearn/platform/tutor/SpringAiTutorProvider.java), quota mặc định 30 tin/ngày/học viên, ngưỡng mặc định 2/4/6, backend kiểm soát [mức gợi ý và lời giải](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorContextReader.java). | [Panel](../frontend/src/features/tutor/tutor-panel.tsx) gửi câu hỏi và định danh bài. Backend bổ sung trích đoạn, đề, verdict gần nhất. Chỉ gửi thêm mã khi người học đính kèm và gửi câu hỏi. [Bản xem trước](../frontend/src/features/tutor/snippet.ts) giới hạn 600 ký tự, tính chung trong 1.000 ký tự của câu hỏi. [Bộ lọc](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorText.java) che email, một số mẫu khóa và thông tin xác thực, chưa bao phủ mọi dữ liệu cá nhân. |
| AC/AD | Đăng nhập email, đặt lại mật khẩu, phân quyền, [phân công nội dung](../backend/src/main/java/vn/edu/codelearn/platform/content/EditorialService.java), dashboard, thống kê và cấu hình. | Chưa thấy Google/GitHub OAuth trong API đăng nhập. Cần thử SMTP thật và đường dẫn email trên domain demo. |
| CM | Có [thư viện thực hành](../frontend/src/features/courses/practice-catalog.tsx). | Chưa thấy Q&A, bảng xếp hạng hay phỏng vấn thử trong routes và OpenAPI. Nếu là tiêu chí bắt buộc, thống nhất phạm vi tối thiểu trước khi chốt MVP. |

## Giao diện và hiệu năng

- **Trang chủ và lộ trình** có nhận diện riêng, hành động chính rõ. Giữ hiệu ứng ngắn trong tranh minh họa, phản hồi khi chỉnh CSS và đổi mục tiêu. Không thêm chuyển động tự chạy vào khu đọc bài.
- **Trang bài học** có đủ mục lục, bài đọc và Tutor. Giao diện báo khi Tutor chưa được cấu hình. Trạng thái này không đo kết nối thực tế. Trên laptop, ưu tiên nội dung bài học và cho phép mở lại Tutor bằng một thao tác.
- **Thực hành và Playground** còn khác lề, kiểu nút và màu nhấn so với trang khóa học. Dùng chung khung chiều rộng và token từ [sky.css](../frontend/src/app/sky.css). Giữ cam cho hành động chạy mã nếu cả nhóm dùng nhất quán. Thêm bộ lọc chưa làm, chưa đạt và đã đạt.
- **Tác giả và Admin** có đủ phần lớn thao tác cốt lõi. Nên đặt màn hình so sánh thay đổi cạnh nội dung chờ duyệt, gom nút lưu/kiểm tra/xuất bản thành một thanh cố định khi chỉnh sơ đồ. Với biểu đồ không có dữ liệu, ghi lý do và thời gian đang lọc.
- **Đo trước khi nâng cấp** trên Chromium 1440 × 900, mở trực tiếp từng trang với khách. Ghi nhận 6 request API ở trang chủ, 13 ở thư viện và 9 ở thực hành Python. Đây là số lượt gọi, chưa phải phép đo tải hệ thống. [CatalogItem](../frontend/src/features/courses/course-catalog.tsx) gọi chi tiết từng khóa để đếm số bài. [PracticeCatalog](../frontend/src/features/courses/practice-catalog.tsx) hiện gọi [một API theo khóa](../backend/src/main/java/vn/edu/codelearn/platform/learning/PracticeQuery.java). Với khách trên Chromium 1366 × 768, Thực hành Python còn 3 request gồm phiên, danh sách khóa và danh sách bài tập. Tìm kiếm khóa đang lọc trong một trang dữ liệu.
- **Đề xuất API** trả `lessonCount` ngay trong `CourseSummary`, phân trang truy vấn bài tập theo khóa khi dữ liệu tăng, đưa tìm kiếm vào backend. Cập nhật OpenAPI và sinh lại schema. Nghiệm thu với hơn 12 khóa và một khóa 30 bài. Tìm được khóa ở trang 2 và số request khởi tạo không tăng theo số thẻ.

## Bàn giao P0 trên máy local

1. Vào [Lộ trình](http://127.0.0.1:3000/roadmaps) bằng tài khoản học viên. Làm bài đầu vào, chọn nút bắt đầu, mở bài học, đánh dấu hoàn thành và tải lại.
2. Mở [Thực hành](http://127.0.0.1:3000/practice), chọn Python, tìm `nguong diem` và mở bài. Dùng **Hỏi gia sư** để chọn gợi ý, đính kèm, sửa và bỏ mã. Xem lại nội dung trước khi gửi. Không đưa thông tin cá nhân hoặc khóa thật vào trình soạn thảo.
3. Mở [Playground](http://127.0.0.1:3000/playground), chọn bộ đếm, nhấn Ctrl + Enter trong vùng mã và bấm tăng. Kiểm tra console, chuyển sang chiều rộng 375 px, đổi mẫu rồi quay lại kiểm tra bản nháp.
4. Khi có worker, kiểm tra trạng thái **Đã thử** và **Đã giải** sau khi nộp sai và đúng. Cấu hình [Compose dev](../infra/docker-compose.dev.yml) mặc định tắt chấm Python. Cờ **submissionsEnabled** không phát hiện worker dừng đột ngột. Theo dõi hàng đợi và tắt nhận bài khi thiếu worker.
5. Kiểm thử tích hợp dùng provider mô phỏng, Judge0 giả lập và Mailpit. Trên môi trường triển khai, người vận hành cần xác nhận AI trả lời bằng model đã chọn, thư đến hộp thư thử và liên kết trỏ đúng domain. Nhóm triển khai đã báo Judge0 hoạt động trên VPS. Các kết quả đo ở đây chỉ áp dụng cho bản local.

## Kế hoạch gốc cho ba người

| Ưu tiên | Phụ trách gợi ý | Việc và tiêu chí nghiệm thu |
| --- | --- | --- |
| P0 · Ngày 1–2 | Leader, nội dung | Dùng Admin phát hành một lộ trình ngắn với bài kiểm tra đầu vào, nhánh Web/Python và tài nguyên thật. Học viên mới nhận được điểm bắt đầu, học một bài, tải lại và vẫn thấy tiến độ. |
| P0 · Ngày 1–2 | Sandbox | Kiểm tra API, Redis, worker và Judge0 trên môi trường demo. Thử Accepted, Wrong Answer và case ẩn. Khi thiếu worker, tắt nhận bài qua `SANDBOX_SUBMISSIONS_ENABLED=false` và báo ngay trên UI. Cờ đã được truyền qua Compose dev. |
| P0 · Ngày 1–2 | AI và tích hợp | Dùng provider đã chọn, chạy thử 0/2/4/6 lần sai, Accepted, hết quota và timeout. Ở ngưỡng mở khóa, lấy lời giải tác giả. Kiểm tra đường dẫn xác minh email và reset mật khẩu. |
| P1 · Ngày 3–4 | Leader và sandbox | Thêm tối thiểu hai bài cho mỗi khóa Python xử lý dữ liệu và Thuật toán căn bản. Mỗi bài có ví dụ, case biên, case ẩn, lời giải đã chạy qua bộ test. Gắn một thử thách nhỏ vào từng khóa HTML/CSS/JS. |
| P1 · Ngày 3–4 | Frontend và AI | Đã cập nhật Thực hành, trạng thái cấu hình và cơ chế đính kèm mã có xem trước ở local. Không gửi test ẩn hay lời giải. |
| P1 · Ngày 5 | Cả nhóm | Đo lại số request, chạy CI và diễn tập với hai tài khoản tách biệt. Kiểm tra restore trên DB tạm theo [script](../infra/verify-postgres-restore.sh). Ghi lại phiên bản image có thể rollback. |
| P2 · Sau khi luồng chính ổn định | Cả nhóm | Xếp thứ tự OAuth, blog, hỏi đáp và phỏng vấn theo tiêu chí chấm. Chỉ thêm bảng xếp hạng khi đã thống nhất cách tính điểm và xử lý nộp lặp. |

## Checklist trước khi trình diễn

- [ ] Khách chọn mục tiêu, thử CSS, mở bài công khai và đăng nhập quay lại đúng bài.
- [ ] Học viên làm đầu vào, sai một câu quiz, ôn riêng câu sai, nộp bài và nhận phản hồi.
- [ ] Tác giả gửi duyệt, Admin yêu cầu sửa rồi xuất bản, khách chỉ thấy phiên bản đã phát hành.
- [ ] Thử khi Tutor hoặc hệ chấm bài không sẵn sàng. Không để học viên chờ vô hạn hoặc mất bản nháp.
- [ ] Chạy [kiểm thử local](../README.md) và xác nhận kết quả [CI](../.github/workflows/frontend-ci.yml). Phân biệt test giả lập và smoke test với dịch vụ thật.
