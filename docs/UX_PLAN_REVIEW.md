- **Mục đích** Chốt phạm vi đề xuất, người chịu trách nhiệm và tiêu chí nghiệm thu trước buổi nộp.
- **Đối tượng đọc** Ba thành viên EduSky và người review.
- **Cập nhật lần cuối** 2026-12-20
- **Owner** Leader dự án

# Rà soát kế hoạch UX và đường đi của học viên

Đối chiếu [kế hoạch người 1](UX_PLAN_NGUOI_1.md) và [kế hoạch người 2](UX_PLAN_NGUOI_2.md) với `master` tại `ab9245b`. PR #7 thêm hai tài liệu. Việc merge tài liệu chưa chứng minh 28 đầu việc đã được triển khai.

**Đề xuất duyệt 5 việc cho tuần đầu** gồm A1–A3, B1–B2. Leader phụ trách vòng ôn tập và tích hợp. B3 chỉ duyệt thiết kế trong tuần đầu. Ưu tiên một lượt demo hoàn chỉnh từ mở bài đến sửa được bài sai.

## Quyết định theo rủi ro

| Mức | Nhận xét khi đối chiếu code | Điều kiện nghiệm thu |
| --- | --- | --- |
| Cao · B3 | [Worker](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionWorker.java) chạy riêng. [Lịch sử chấm](../backend/src/main/java/vn/edu/codelearn/platform/submission/SubmissionRepository.java) tính các lượt DONE cho Hint Ladder. Dùng lại luồng nộp chính thức sẽ làm sai lịch sử và kết quả ôn tập. | Tách lượt chạy thử khỏi submission, giới hạn riêng theo tài khoản, worker chỉ nhận tối đa 3 test công khai. Kiểm tra không có test công khai, mất worker, hết hạn kết quả, truy cập chéo tài khoản và không đổi quota nộp, lịch sử, gợi ý, thống kê. Nếu thiếu một ca, hoãn nút chạy thử. |
| Cao · A1 × B1 | [Markdown](../frontend/src/components/markdown.tsx) render code tĩnh và chuyển ví dụ web sang [Playground](../frontend/src/features/playground/web-playground.tsx). Hai người có thể đặt trùng nút hoặc làm mất mã đang sửa. | Người 1 giữ Copy trên code block, người 2 giữ Reset trong editor. Thử copy nhiều dòng bằng bàn phím, quyền clipboard bị từ chối, hủy Reset giữ nguyên mã, xác nhận Reset khôi phục HTML/CSS/JS. Kiểm tra cả bài học, đề bài, preview tác giả và duyệt bài. |
| Vừa · A2–A3 | [Lesson reader](../frontend/src/features/courses/lesson-reader.tsx) đã có slug trước/sau và tiến độ theo khóa. | Dùng dữ liệu khóa đã tải, giữ nhãn dự phòng, kiểm tra đầu/cuối khóa và tiêu đề dài ở 360 px. Ba trạng thái có nhãn đọc được, khách hoặc API lỗi không bị gán nhầm là chưa học. Không buộc Accepted để hoàn thành bài học. |
| Vừa · B2 | [Nhãn chấm](../frontend/src/features/sandbox/submission-status.ts) dùng chung ở kết quả, lịch sử và mục ôn tập. | Giữ hàm `submissionLabel` trả nhãn ngắn. Đặt hướng dẫn riêng cho 6 verdict, tách FAILED khỏi lỗi người học. Không hiển thị dữ liệu test ẩn. Ngắt SSE rồi nối lại không nộp thêm bài. |
| Vừa · B4 | [RedisWindowRateLimiter](../backend/src/main/java/vn/edu/codelearn/platform/common/RedisWindowRateLimiter.java) hiện trả boolean khi dùng lượt. | Chỉ làm nếu có API đọc không trừ lượt, phân biệt số lượt còn lại trong cửa sổ và số bài đang chờ. Không ước lượng tại client. |

## Lịch tích hợp

**[GIẢ ĐỊNH]** Còn 7 ngày. Tính từ lúc nhóm nhận kế hoạch, giữ nguyên 2 ngày cuối cho sửa lỗi và tổng duyệt nếu lịch nộp thay đổi.

| Mốc | Người 1 | Người 2 | Leader |
| --- | --- | --- | --- |
| Ngày 1–2 | A1, A2 | B1, B2 | API và dashboard ôn tập, chuẩn bị tài khoản thử đã xác minh |
| Ngày 3–4 | A3, kiểm tra đăng nhập quay về đúng bài | Kiểm tra 6 verdict, SSE, nháp, viết thiết kế B3 | Ghép thay đổi, kiểm tra học viên khác tài khoản, chạy test tích hợp |
| Ngày 5 | Sửa lỗi đọc bài và mobile | Sửa lỗi editor và lịch sử | Chốt bản demo, rà lại email, worker và dịch vụ staging nếu có |
| Ngày 6–7 | Kiểm thử chéo phần B | Kiểm thử chéo phần A | Chỉ nhận sửa lỗi chặn demo, diễn tập trên máy trình chiếu và lưu bản đã kiểm tra |

**Nếu có tuần thứ hai**, mỗi người chọn tối đa một việc bổ sung trước khi đóng tính năng. Người 1 ưu tiên A7 dựa trên thứ tự khóa, hoặc A4 danh sách nhóm theo cấp nếu sơ đồ khó dùng trên điện thoại. Người 2 ưu tiên B6 làm rõ [nháp trong tab](../frontend/src/features/sandbox/use-draft-code.ts), hoặc B3 khi đáp ứng đủ điều kiện. Leader kiểm tra dữ liệu bài mẫu, kết nối thật và lỗi phiên đăng nhập. Giữ nguyên AI Provider.

- A5 có thể thêm bộ đếm câu. Nếu lưu nháp, dùng `sessionStorage` theo user, path và [version](../frontend/src/features/roadmaps/placement-form.tsx), xóa khi nộp thành công, đổi phiên bản hoặc đăng xuất. A6 chỉ tiếp tục vị trí đọc khi người học chọn.
- Tạm hoãn A8–A14 và B5, B7–B14 nếu chưa có người kiểm thử hoặc nội dung mẫu. B4 chờ API đọc hạn mức. **[CẦN XÁC NHẬN]** Ngày nộp chính thức và hạng mục bắt buộc theo rubric, nhất là bookmark/ghi chú A10 và cộng đồng B13. Nếu bắt buộc, thay việc tùy chọn tuần hai tương ứng.

## Phần leader triển khai trên nhánh ôn tập

[Dashboard](../frontend/src/features/learning/dashboard.tsx) gắn [Bài cần ôn](../frontend/src/features/revision/practice-review.tsx). [API](api/openapi.yaml) `GET /api/v1/me/learning/practice-review?page=0&size=3` dùng phiên đăng nhập. [Truy vấn](../backend/src/main/java/vn/edu/codelearn/platform/submission/PracticeReviewRepository.java) đọc bài còn công khai. Một bài có ít nhất một Accepted luôn được tính đã đạt. Lượt đang chờ và sự cố chấm không làm tăng số lần sai. Không thay đổi tiến độ đọc bài.

```java
// ✅ Lấy chủ tài khoản từ phiên trong service.
long userId = currentUser.id();
// ❌ Không lấy userId do trình duyệt gửi cho endpoint /me.
long userIdFromClient = Long.parseLong(request.getParameter("userId"));
```

Người 1 review điểm gắn dashboard. Người 2 review các file mới `submission/PracticeReview*`. Khi có thay đổi hợp đồng song song, gộp OpenAPI trước rồi chạy `npm run api:generate` trong frontend. Không cần migration cho mục ôn tập. [Workflow Azure](../.github/workflows/build-acr.yml) được kích hoạt khi push lên main hoặc master, nên kiểm tra bản ghép trước khi đưa lên nhánh chính.

## Kịch bản demo 3 phút

Áp dụng cho dữ liệu [Python mẫu](../backend/src/main/resources/db/demo/R__seed_demo_exercises_python_pilot.sql) với tài khoản học viên mới đã xác minh email. Kiểm tra worker đang chạy và có dịch vụ chấm trước khi bắt đầu.

1. Vào `/courses/python-co-ban/lessons/dieu-kien`, mở **Qua ngưỡng điểm**. Nộp `print("RETRY")` với bộ chấm Python thật để có ít nhất một test sai. Đợi trạng thái kết thúc.
2. Mở `/dashboard`, kiểm tra **Bài cần ôn** hiển thị sai kết quả, 1 lượt đã chấm và 0/1 bài đã đạt. Mở liên kết ôn lại để đối chiếu bài học, quay lại dashboard và chọn **Làm lại**.
3. Sửa điều kiện theo đề, nộp lại và chờ Accepted. Vào lại dashboard, kiểm tra 1/1 và không còn bài cần ôn. Tải lại trang để kiểm tra dữ liệu vẫn đúng.

[Judge0 giả lập](../infra/e2e/judge0-stub.mjs) chỉ nhận các chuỗi mẫu. Nếu đang dùng bộ E2E, chạy [kịch bản tự động](../frontend/e2e/practice-review.spec.ts) với dữ liệu fixture của bộ test.

## Kết quả kiểm tra phần ôn tập ngày 20/12

Trên nhánh local `feat/learner-practice-review`, backend `verify` qua 104 test với PostgreSQL 16 và Redis 7. Frontend `npm run check` qua lint, typecheck, 27 test và build. Lần chạy `npm run e2e` cuối qua 35 test Chromium. Cả ba nhóm không có test bị bỏ qua. Hai lần E2E trước lần lượt gặp lỗi lấy URL quá sớm trong test mới (đã sửa) và gián đoạn tiến trình Playwright trên Windows.

Đã kiểm tra thêm việc đổi tài khoản trong cùng tab, giao diện 360 và 1280 px, 30 lượt nộp đồng thời, 6 verdict, ẩn dữ liệu test và khôi phục hàng đợi sau khi restart Redis/worker. Môi trường E2E dùng Judge0 giả lập. Cần tổng duyệt lại sau khi ghép phần người 1 và người 2.

## Checklist bàn giao

- [ ] Khách đọc bài, đăng nhập quay lại đúng trang. Học viên A mở bài, thử code và nộp sai. Dashboard hiện đúng một mục, mở được bài lý thuyết và bài tập.
- [ ] Nộp đúng rồi quay lại dashboard, mục cần ôn biến mất. Học viên B trên cùng máy không thấy dữ liệu A. Thử lại sau khi gỡ bài.
- [ ] Đổi độ rộng xuống 360 px, dùng bàn phím, thử lỗi mạng. Lỗi ôn tập vẫn cho xem tiến độ theo khóa.
- [ ] Chạy [kiểm thử backend](TESTING_STRATEGY.md) với PostgreSQL và Redis riêng, `npm run check` và `npm run e2e`. Xem [test HTTP](../backend/src/test/java/vn/edu/codelearn/platform/submission/PracticeReviewIntegrationTest.java) và [test trình duyệt](../frontend/e2e/practice-review.spec.ts).
- [ ] Ghi lại commit, kết quả và số ca bị bỏ qua. Kiểm tra riêng Judge0, email và AI thật trên môi trường được phép. E2E dùng dịch vụ mô phỏng không chứng minh các tích hợp thật đã sẵn sàng.
