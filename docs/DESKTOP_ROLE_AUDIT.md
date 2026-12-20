- **Mục đích** Đối chiếu UC01–UC14 với bản web desktop, xác định phần có thể demo và việc còn thiếu.
- **Đối tượng đọc** Leader, hai thành viên UX, người nghiệm thu.
- **Cập nhật lần cuối** 2026-12-20
- **Owner** Leader EduSky

# Nghiệm thu nghiệp vụ web desktop

Đối chiếu bản mô tả ba vai trò với `ab9245b` và thay đổi local của nhánh `feat/learner-practice-review`. Phạm vi gồm desktop, API và dữ liệu. Mobile timeline và chức năng nội bộ của Admin nằm ngoài lần đánh giá này. Vẫn kiểm tra ranh giới quyền của Admin. Không quy đổi số UC thành phần trăm hoàn thành vì mỗi UC có nhiều điều kiện độc lập.

**Kết luận** Luồng đọc bài, đánh dấu, ghi chú, luyện tập, ôn lại và nhận gợi ý đã đủ để thử trên môi trường local có dữ liệu mẫu. Chưa thể nghiệm thu toàn bộ ba vai trò. Khoảng trống lớn nhất trong vòng đời nội dung là UC13. Chỉ Admin tạo bài tập trên server. Khách và Học viên còn thiếu các tính năng cộng đồng, Blog và một số khả năng của Roadmap, Playground, AI.

- **Có** nghĩa là hành vi ghi trong hàng đã có code. **Một phần** nghĩa là còn điều kiện nghiệp vụ chưa đáp ứng. **Thiếu** nghĩa là chưa tìm thấy luồng hoàn chỉnh cho vai trò đó.
- Các nhận định thiếu route đã đối chiếu [cây route Next.js](../frontend/src/app), [API](api/openapi.yaml), [các module Java](../backend/src/main/java/vn/edu/codelearn/platform) và [migrations](../backend/src/main/resources/db/migration). Bản thiết kế và file kế hoạch không được tính là chức năng đã chạy.

## Khách

| UC | Mức | Đã có trong bản desktop | Khác biệt và tiêu chí còn lại |
| --- | --- | --- | --- |
| UC01 · Roadmap | Một phần | [Đồ thị](../frontend/src/features/roadmaps/roadmap-graph.tsx), [panel node](../frontend/src/features/roadmaps/published-roadmap.tsx) có mô tả, thời lượng nếu cấu hình, nút trước/sau và nút mở tài nguyên. | Đang là các nhóm cấp độ, chưa có tab lọc. [Tên cấp](../frontend/src/features/roadmaps/roadmap-model.ts) hiện là Beginner, Foundation, Intermediate, Advanced, Senior. Cần hiển thị Beginner, Fresher, Junior, Middle, Senior. Mỗi [node](../backend/src/main/java/vn/edu/codelearn/platform/learning/LearningPathViews.java) có một tài nguyên, chưa có danh sách nhiều liên kết. |
| UC02 · Khóa và bài học | Một phần | [Trang chủ](../frontend/src/app/page.tsx), [danh mục](../frontend/src/features/courses/course-catalog.tsx), [bài đã xuất bản](../frontend/src/features/courses/lesson-reader.tsx) và [tổng hợp bài tập](../frontend/src/features/courses/practice-catalog.tsx). | [Markdown](../frontend/src/components/markdown.tsx) hỗ trợ GFM và bỏ HTML thô. Chưa có trình render Mermaid, SVG chuyên dụng, tô cú pháp đầy đủ hoặc MDX. |
| UC02 · Blog và cộng đồng | Thiếu | Có trang luyện tập. | Chưa có Blog, tag, danh mục, thời gian đọc, bài liên quan, Q&A công khai và bảng xếp hạng. Đối chiếu [navigation](../frontend/src/components/site-header.tsx) và [API](api/openapi.yaml). |
| UC03, UC09 · Try it | Một phần | [Web Playground](../frontend/src/features/playground/web-playground.tsx) trong bài và ở trang riêng, iframe sandbox. [Giới hạn](../frontend/src/features/playground/preview-document.ts) 20.000 ký tự mỗi ô, HTML/CSS/JS. | Chưa có Pyodide. Giới hạn kích thước áp dụng chung, chưa có quota riêng theo số lần chạy của khách. |
| UC04 · Tài khoản và giao diện | Một phần | [Email, session, đăng ký và đăng nhập](../backend/src/main/java/vn/edu/codelearn/platform/identity/AuthController.java), [khôi phục mật khẩu](../frontend/e2e/account-security.spec.ts). | Thiếu OAuth Google/GitHub, chuyển sáng/tối toàn site và chọn Việt/Anh. Theme editor không phải theme toàn ứng dụng. |
| Giới hạn quyền | Có trên các API hiện hữu | [Spring Security](../backend/src/main/java/vn/edu/codelearn/platform/common/SecurityConfiguration.java) cho đọc công khai, bảo vệ ghi tiến độ, sổ tay, nộp bài, Tutor và CMS. [Test khách](../frontend/e2e/notebook.spec.ts). | Khách không cần bản ghi account. Phiên kỹ thuật phục vụ CSRF có thể tồn tại. Quyền ghi Q&A chỉ kiểm tra được khi module đó có thật. |

## Học viên

Học viên dùng được chức năng công khai. Nộp bài và dùng Tutor đi qua `idForRestrictedAction()`, cần xác minh email trong luồng pilot. Đánh dấu và ghi chú chỉ yêu cầu tài khoản đang đăng nhập.

| UC | Mức | Đã có trong bản desktop | Khác biệt và tiêu chí còn lại |
| --- | --- | --- | --- |
| UC05 · RM-05 | Một phần | [Placement](../frontend/src/features/roadmaps/placement-form.tsx) là tùy chọn. [Server](../backend/src/main/java/vn/edu/codelearn/platform/learning/LearningPathService.java) chấm theo phiên bản, đề xuất cấp và node. Người học có thể mở trực tiếp node khác. | Chưa có thao tác đặt cấp bắt đầu riêng hoặc nút bỏ qua về Beginner. Cần thống nhất nhãn với UC01. |
| UC06 · RM-03 | Một phần | [Tiến độ node](../backend/src/main/java/vn/edu/codelearn/platform/learning/LearningPathResources.java) suy ra từ tiến độ khóa, bài học hoặc Accepted. Tổng là trung bình % của các node đang phục vụ. | `UNAVAILABLE` là tài nguyên bị gỡ, không phải `SKIPPED`. Chưa có ghi đè thủ công 4 trạng thái. [Giao diện](../frontend/src/features/roadmaps/published-roadmap.tsx) hiển thị % tổng, cần thanh tiến độ. |
| UC06 · AC-02 | Một phần | [Dashboard](../frontend/src/features/learning/dashboard.tsx), [Tiếp tục học](../frontend/src/features/learning/continue-learning.tsx), [Bài cần ôn](../frontend/src/features/revision/practice-review.tsx), [hồ sơ](../frontend/src/features/auth/account-profile.tsx) hiển thị email, ID, vai trò, xác minh và đặt lại mật khẩu. | Chưa lưu node gần nhất độc lập với bài học. Hồ sơ chưa cho chỉnh tên hiển thị hoặc ảnh. |
| UC07 · CR-03 | Có | [Đánh dấu hoàn thành](../frontend/src/features/learning/lesson-progress.tsx) và [lưu mốc đầu tiên](../backend/src/main/java/vn/edu/codelearn/platform/learning/LearningRepository.java). Mở lại không mất trạng thái. | Giữ độc lập giữa đọc xong và giải đúng bài tập. |
| UC07 · CR-06 | Có trên nhánh local | [Sổ tay bài học](../frontend/src/features/notebook/lesson-notebook.tsx), [danh sách cá nhân](../frontend/src/features/notebook/saved-lessons.tsx), [kiểm tra quyền và phiên bản](../backend/src/main/java/vn/edu/codelearn/platform/learning/NotebookService.java). | Một ghi chú văn bản riêng cho mỗi người và mỗi bài, tối đa 4.000 ký tự Unicode. Lưu thủ công, Ctrl/Cmd + Enter. Bỏ dấu trang giữ ghi chú và ngược lại. |
| UC07 · CR-07 | Thiếu | Có bài placement cấp lộ trình. | Chưa có quiz gắn từng bài, chấm lựa chọn và trả giải thích. Không dùng điểm placement thay cho quiz cuối bài. |
| UC09 · SB-07 | Một phần | Có Playground Web và [nháp Python trong tab](../frontend/src/features/sandbox/use-draft-code.ts) ở trang bài tập. | Chưa có lưu mã Playground theo tài khoản, chia sẻ liên kết hoặc môi trường chạy Python nhẹ độc lập. |
| UC10 · Nộp, chấm, lịch sử | Một phần | [CodeMirror](../frontend/src/features/sandbox/code-editor.tsx), [giới hạn và hàng đợi](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionService.java), [worker](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionWorker.java), [Judge0](../backend/src/main/java/vn/edu/codelearn/platform/sandbox/Judge0Client.java), [6 verdict, điểm theo trọng số](../backend/src/main/java/vn/edu/codelearn/platform/submission/GradingRules.java), [SSE và polling](../frontend/src/features/sandbox/use-submission.ts), [lịch sử và mã đã nộp](../frontend/e2e/pilot.spec.ts). | Editor hiện tại là CodeMirror thay vì Monaco. Bản pilot chấm Python OUTPUT_MATCH. Cần kiểm tra Judge0 thật, giới hạn CPU/RAM/thời gian và chặn mạng trên máy chạy thực tế. |
| UC10 · Dữ liệu test ẩn | Có trên nhánh local | [Truy vấn](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionRepository.java) và [giao diện](../frontend/src/features/sandbox/submission-results.tsx) giữ vị trí, cờ ẩn và đạt/chưa đạt. Chi tiết riêng của test ẩn là null. | Kết quả tổng bài vẫn có verdict, điểm, thời gian và bộ nhớ nếu có. Kiểm tra cả API đọc kết quả và chi tiết lịch sử trong [test tích hợp](../backend/src/test/java/vn/edu/codelearn/platform/submission/SubmissionIntegrationTest.java). |
| UC11 · AI-05 | Có ở mức quy tắc | [TutorContextReader](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorContextReader.java) và [cấu hình](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorConfigService.java) mặc định bậc 1/2/3 tại 0/2/4 lần chưa đạt, lời giải tác giả trực tiếp khi ≥6 hoặc đã Accepted. Có [feedback và hạn mức](../backend/src/main/java/vn/edu/codelearn/platform/tutor/TutorService.java), mặc định 30/ngày/tài khoản. | Cấu hình có thể khác mặc định. Phải có lời giải tác giả đã lưu. Cần kiểm thử chất lượng thực tế của câu trả lời và khả năng tránh làm hộ. |
| UC11 · Chat | Một phần | [Panel Tutor](../frontend/src/features/tutor/tutor-panel.tsx) ở bài học và bài tập. Gửi câu hỏi tối đa 1.000 ký tự. Server bổ sung trích đoạn, đề và verdict gần nhất. | Trả JSON sau khi sinh xong, chưa streaming SSE. Chưa tự nạp code đang viết hay traceback để chỉ dòng sai. [Prompt](../backend/src/main/java/vn/edu/codelearn/platform/tutor/SpringAiTutorProvider.java) có hướng dẫn bám chủ đề, chưa có cơ chế từ chối độc lập và kiểm chứng được. |
| UC08 · AC-04 | Thiếu | Có phản hồi chấm trong trang làm bài. | Thiếu hỏi đáp, thông báo lưu được sau khi rời trang và bảng xếp hạng. Đề xuất đếm bài phân biệt đã Accepted, không đếm lượt nộp. |

## Tác giả / Biên tập

| UC | Mức | Đã có trong bản desktop | Khác biệt và tiêu chí còn lại |
| --- | --- | --- | --- |
| Kế thừa quyền học viên | Có cho phần đã triển khai | [Phân quyền](../backend/src/main/java/vn/edu/codelearn/platform/common/SecurityConfiguration.java), [chuyển khu vực](../frontend/src/components/site-header.tsx), [kiểm tra sổ tay riêng của AUTHOR](../backend/src/test/java/vn/edu/codelearn/platform/learning/NotebookIntegrationTest.java). | Dùng cùng API học tập theo chủ tài khoản. Quyền biên tập không cấp quyền xem ghi chú hay mã nộp của học viên. |
| UC12 · Bài học | Một phần | [Server lesson desk](../frontend/src/features/author/server-lesson-desk.tsx) soạn và xem trước Markdown. [EditorialService](../backend/src/main/java/vn/edu/codelearn/platform/content/EditorialService.java) kiểm tra khóa được giao, chủ bản nháp và revision. | Chưa kiểm tra đủ các mục nội dung, quiz, tô cú pháp, sơ đồ hay liên kết hai chiều giữa bài học, blog và roadmap. |
| UC12 · Blog | Thiếu | Có luồng duyệt bài học để tham chiếu. | Chưa có loại nội dung Blog, SEO, tag và danh mục. |
| UC13 · Bài tập và test | Thiếu cho AUTHOR | [DTO](../backend/src/main/java/vn/edu/codelearn/platform/sandbox/ExerciseDraftViews.java) và [kho lưu](../backend/src/main/java/vn/edu/codelearn/platform/sandbox/ExerciseDraftRepository.java) đã hỗ trợ đề, starter, độ khó, điểm, lời giải riêng và test có trọng số cho Admin. | [Service](../backend/src/main/java/vn/edu/codelearn/platform/sandbox/ExerciseDraftService.java) gọi `admin()` ngay cả khi tạo nháp. [Test quyền](../backend/src/test/java/vn/edu/codelearn/platform/sandbox/ExerciseDraftIntegrationTest.java) xác nhận giới hạn. Chưa có author draft, phân công, gửi duyệt bài tập, chọn ngôn ngữ khác hoặc chấm DOM. |
| UC14 · Kiểm duyệt | Một phần | [Quy trình bài học](../backend/src/main/java/vn/edu/codelearn/platform/content/EditorialViews.java) DRAFT → IN_REVIEW → APPROVED → PUBLISHED, có CHANGES_REQUESTED và lịch sử nhận xét. | Preview Markdown chưa tương đương chạy thử mọi ví dụ hoặc xác minh lời giải với bộ test. Chưa có thông báo kết quả duyệt độc lập. Luồng duyệt chưa bao phủ bài tập và Blog. |
| Ranh giới CMS | Có cho bài học | [Test quyền tác giả](../backend/src/test/java/vn/edu/codelearn/platform/content/EditorialWorkflowIntegrationTest.java) kiểm tra khác chủ, thu hồi phân công và quyền xuất bản. [Security](../backend/src/main/java/vn/edu/codelearn/platform/common/SecurityConfiguration.java) dành quản lý người dùng, cấu hình và thiết kế roadmap cho Admin. | Không cấp toàn bộ `/admin/**` để giải quyết UC13. |

## Thứ tự đề xuất trước hạn

**[GIẢ ĐỊNH]** Có 7 ngày, có thể thêm 1 tuần. Các mục dưới là đề xuất. Kế hoạch hai thành viên vẫn theo [bản duyệt UX](UX_PLAN_REVIEW.md). CR-06 cho bài học đã được leader xử lý, người 1 chỉ cần review điểm gắn giao diện. Chưa mở rộng bookmark sang bài tập.

| Mốc | Leader | Người 1 | Người 2 |
| --- | --- | --- | --- |
| Ngày 1–2 | Review V18, hợp đồng notebook và quyền test ẩn. Chuẩn bị tài khoản demo, chốt UC13 với nhóm. | A1–A3, đối chiếu nhãn 5 cấp. | B1–B2, giữ test ẩn chỉ hiển thị đạt/chưa đạt. |
| Ngày 3–5 | Ưu tiên một luồng UC13 Python giới hạn nếu bắt buộc theo rubric. Nếu chưa đủ thời gian kiểm quyền thì giữ quy trình Admin và công khai giới hạn. | Quiz 1–3 câu cho bài mẫu nếu A1–A3 xong, có giải thích và đáp án do server chấm. | Review DTO, test công khai/ẩn, kiểm tra lời giải và quyền của tác giả. |
| Hai ngày cuối | Đóng tính năng. Tổng duyệt trên desktop, kiểm tra staging và dự phòng demo local. | Kiểm thử từ khách đến hoàn thành bài. | Kiểm thử worker, 6 verdict, gián đoạn SSE và lịch sử. |
| Nếu thêm một tuần | Hoàn thiện UC13–14 trước. | RM-03 với trạng thái bỏ qua hoặc CR-07 nếu chưa xong. | Kiểm tra ví dụ trước gửi duyệt và kết quả chấm thật. |

**Điều kiện nhận UC13**. Tác giả chỉ sửa nháp trong phạm vi được giao. Đóng băng phiên bản đã gửi, giữ nội dung cũ cho tới khi Admin xuất bản. Kiểm thử hai tác giả khác nhau, gỡ phân công khi đang sửa, từ chối có lý do, gửi lại, cấm tự duyệt và giữ nguyên kết quả lịch sử sau phát hành. Không cho quyền học viên đọc lời giải qua API CMS.

**[CẦN XÁC NHẬN]** Đối chiếu rubric về Monaco, OAuth, Q&A và Blog trước khi chốt phạm vi. Nếu không bắt buộc, giữ CodeMirror, đăng nhập email và AI Provider hiện tại. Ưu tiên luồng học và duyệt nội dung trước các thay đổi nền tảng.

## Bằng chứng kiểm tra local

| Kiểm tra | Kết quả ngày 20/12/2026 |
| --- | --- |
| `spotless:apply verify` với PostgreSQL 16 và Redis 7 riêng | 109/109 test, gồm [5 test sổ tay](../backend/src/test/java/vn/edu/codelearn/platform/learning/NotebookIntegrationTest.java), 0 lỗi Checkstyle. |
| Nâng cấp dữ liệu | Chạy SQL V1–17 trong schema thử có tài khoản, bài học và tiến độ, áp V18. Dòng tiến độ vẫn còn. EXPLAIN trên 20.000 dòng sổ tay dùng `lesson_notebook_recent_idx` cho 4 bài mới nhất. |
| `npm run check` và `npm run e2e` | Lint, typecheck, build thành công. 27/27 test frontend và 38/38 test Chromium, không bỏ qua test. [Kịch bản notebook](../frontend/e2e/notebook.spec.ts) kiểm tra Khách, Ctrl + Enter, đọc lại, xóa độc lập và hai tab xung đột. |
| Thử trên desktop | Trình đọc có sổ tay mở ở 1024, 1280, 1440 px không tràn ngang. Từ dashboard mở được ghi chú đúng bài. |
| [Sandbox](../infra/e2e/sandbox-checks.mjs) | 30 lượt nộp đồng thời, đủ 6 verdict, không trả chi tiết test ẩn, khôi phục lượt đang chờ sau restart Redis và worker. |

Không dùng kết quả môi trường giả lập làm bằng chứng cho Judge0, SMTP, AI Provider thật hoặc Azure. Chạy lại sau khi tích hợp các nhánh của nhóm.

## Checklist demo desktop

- [ ] Khách mở bài, chạy thử ví dụ Web, không thấy sổ tay, truy vấn API sổ tay nhận 401.
- [ ] Học viên đã xác minh mở `/courses/python-co-ban/lessons/dieu-kien`, đánh dấu, lưu ghi chú bằng Ctrl + Enter. Mở lại từ `/dashboard`. Bỏ dấu trang vẫn còn ghi chú.
- [ ] Mở hai tab, lưu từ tab thứ nhất. Tab thứ hai phải thấy cảnh báo khi lưu bản cũ và giữ nội dung đang sửa. Tài khoản khác không thấy ghi chú.
- [ ] Nộp sai, kiểm tra test công khai và ẩn, mở **Bài cần ôn**, nộp đúng và xem lịch sử. Mở Tutor, kiểm tra bậc và gửi phản hồi.
- [ ] Tác giả sửa nháp được giao, gửi duyệt, xem phản hồi. Kiểm tra không tự phát hành được. Ghi rõ UC13 vẫn do Admin thao tác.
- [ ] Xác nhận lại đăng nhập, email, Judge0 và AI thật trên staging trước khi tuyên bố sẵn sàng triển khai.
