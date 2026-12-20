- **Mục đích** Bàn giao UC13, quy trình duyệt và quiz cuối bài CR-07.
- **Đối tượng đọc** Tác giả, Admin, dev và QA.
- **Cập nhật lần cuối** 2026-12-20
- **Owner** Nhóm EduSky

# Từ bản soạn đến bài thực hành

## Thử trên desktop

1. [Chạy local](../README.md#chạy-local) với profile `dev`. Đợi API áp [V19](../backend/src/main/resources/db/migration/V19__author_proposals_and_lesson_quizzes.sql). Để kiểm tra lời giải, chạy thêm [worker và Judge0](ENVIRONMENT_SETUP.md#sandbox-nộp-bài-và-worker). Quiz chỉ cần API và database.
2. Admin phân công khóa **Python cơ bản** cho tài khoản `AUTHOR` trong màn hình quản lý khóa. Mở hai phiên trình duyệt riêng cho Admin và Tác giả.
3. Tác giả vào [/author/assessments](http://127.0.0.1:3000/author/assessments), chọn **Tạo bài tập** và bài học đã xuất bản. Điền đề Markdown, độ khó, điểm, mã khởi đầu nếu cần, lời giải riêng và tối đa 20 test có trọng số. Để kiểm tra, phải có ít nhất một test công khai và một test ẩn.
4. Chọn **Lưu bản nháp → Kiểm tra lời giải**. Khi toàn bộ test đạt, chọn **Gửi duyệt**. Sửa và lưu lại sẽ hủy kết quả kiểm tra cũ. Với **Tạo quiz**, chọn 1–10 câu, mỗi câu 2–5 lựa chọn khác nhau, một đáp án đúng và giải thích. Lưu rồi gửi thẳng đến bước duyệt.
5. Admin vào [/admin/reviews/assessments](http://127.0.0.1:3000/admin/reviews/assessments), đọc đề, lời giải, test hoặc đáp án. Chọn **Yêu cầu sửa** kèm nhận xét hoặc **Phê duyệt**. Chỉ **Xuất bản** mới làm nội dung hiển thị cho người học. Khi đổi phiên trình duyệt, bấm **Làm mới danh sách** để nhận trạng thái mới.
6. Học viên đăng nhập, mở [bài Rẽ nhánh](http://127.0.0.1:3000/courses/python-co-ban/lessons/dieu-kien). Chọn đủ đáp án, chấm, xem giải thích, tải lại và làm lại. Điểm quiz độc lập với tiến độ, placement, lượt nộp sai và Hint Ladder.

## Quy tắc phát hành

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> CHECKING : Bài Python
    CHECKING --> CHECK_FAILED : Sai hoặc dịch vụ lỗi
    CHECK_FAILED --> CHECKING : Thử lại
    CHECKING --> VERIFIED : Đạt mọi test
    VERIFIED --> DRAFT : Lưu thay đổi
    VERIFIED --> IN_REVIEW : Gửi bài
    DRAFT --> IN_REVIEW : Gửi quiz
    IN_REVIEW --> CHANGES_REQUESTED : Có lý do
    APPROVED --> CHANGES_REQUESTED : Có lý do
    CHANGES_REQUESTED --> DRAFT : Lưu bản sửa
    CHANGES_REQUESTED --> CHECKING : Kiểm tra lại bài
    CHANGES_REQUESTED --> IN_REVIEW : Gửi lại quiz
    IN_REVIEW --> APPROVED : Admin duyệt
    APPROVED --> PUBLISHED : Admin xuất bản
```

- [ProposalService](../backend/src/main/java/vn/edu/codelearn/platform/sandbox/ProposalService.java) kiểm tra chủ sở hữu, phân công, revision và trạng thái. Không cho tự duyệt. Snapshot tại mỗi lần gửi giữ nguyên nội dung đã trình. API CMS yêu cầu session và CSRF cho thao tác ghi. Màn hình Admin tự soạn bài tập hiện hữu vẫn hoạt động độc lập.
- [Worker](../backend/src/main/java/vn/edu/codelearn/platform/submission/ProposalCheckWorker.java) lấy từng test từ PostgreSQL, kiểm tra lại phân công khi nhận việc và gọi cùng sandbox với bài nộp. Không tạo submission của học viên. Tối đa 5 lần bắt đầu kiểm tra/phút/tác giả, một bản đang kiểm tra mỗi tác giả. Worker khác có thể nhận lại khi lease hết hạn. Token cũ không thể ghi đè kết quả.
- Bài Python dùng `OUTPUT_MATCH`, mỗi lần xuất bản tạo bài mới và giữ nguyên bộ test của bài cũ. Chưa có chấm DOM hay sửa trực tiếp bài đã phát hành. Người học chỉ thấy test công khai. Lời giải riêng tiếp tục theo quy tắc mở khóa hiện hành.
- [Quiz](../backend/src/main/java/vn/edu/codelearn/platform/learning/LessonQuizService.java) dùng phiên bản mới nhất. Trước lần chấm đầu tiên của tài khoản, API học tập chỉ gửi câu hỏi và lựa chọn. Mỗi phiên bản lưu đáp án gần nhất, điểm gần nhất, điểm cao nhất và tổng lượt làm của từng tài khoản. Bản mới bắt đầu lại riêng. Dữ liệu cũ còn trong DB, chưa có màn hình tra cứu từng phiên bản cũ.

## Hợp đồng tích hợp

Xem [OpenAPI](api/openapi.yaml) và [schema TypeScript](../frontend/src/lib/api/schema.d.ts). Các đường dẫn dưới đây dùng prefix `/api/v1`.

| Phạm vi | Thao tác |
| --- | --- |
| `/author/proposals` | GET danh sách và `/targets`, POST tạo. GET hoặc PUT `/{id}`. POST `/{id}/checks` trả 202, đọc chi tiết định kỳ đến khi hết `CHECKING`. POST `/{id}/submissions` gửi duyệt. |
| `/admin/reviews/proposals` | GET danh sách và `/{id}`, POST `/{id}/decisions` với `revision`, `decision` và `comment`. |
| `/me/learning/courses/{courseSlug}/lessons/{lessonSlug}/quiz` | GET quiz hoặc `quizId=null` khi bài chưa có quiz. POST `quizId` và `answers` theo thứ tự câu hỏi, chỉ số bắt đầu từ 0. |

```ts
// ✅ Gửi lựa chọn từ đúng phiên bản đang hiển thị.
await api.post(endpoint, { quizId: quiz.quizId, answers: [1, 0, 2] });
// ❌ Thiếu lựa chọn. Server từ chối, số lượt làm giữ nguyên.
await api.post(endpoint, { quizId: quiz.quizId, answers: [1] });
```

- `409` khi revision cũ hoặc trạng thái không hợp lệ. Sao chép phần cần giữ rồi tải lại. Nếu một quiz khác đã được phát hành sau khi tạo nháp, tạo bản mới trên phiên bản hiện hành để tránh ghi đè.
- `CHECK_FAILED` cho biết test dừng đầu tiên. Với `GRADER_UNAVAILABLE`, kiểm tra worker và Judge0 trước khi chạy lại. Nếu kẹt `CHECKING`, xác nhận profile `worker` đang chạy và dùng chung DB với API.
- [Seed Python](../backend/src/main/resources/db/demo/R__seed_demo_python_foundations.sql) cho `dev` và `pilot` cung cấp 6 bài, 18 câu và 6 bài tập với 21 test khi cài mới. Nâng cấp chỉ thay phần Markdown còn trùng bản gốc và chưa có lesson draft. Với bài đã chỉnh sửa, soát thủ công và dùng quy trình trên để bổ sung quiz, bài tập còn thiếu. Không xóa dữ liệu để chạy seed lại.

## Checklist nghiệm thu

- [ ] [Test backend](../backend/src/test/java/vn/edu/codelearn/platform/sandbox/ProposalIntegrationTest.java) chạy với PostgreSQL. Kiểm tra sai chủ, thiếu CSRF, mất phân công, lease cũ, giới hạn, phiên bản quiz và xuất bản lặp.
- [ ] [Test trình duyệt](../frontend/e2e/assessments.spec.ts) qua `npm run e2e` từ `frontend`. Kiểm tra hai phiên làm việc, phản hồi, duyệt và đối chiếu dữ liệu công khai.
- [ ] Staging chạy cùng phiên bản API và worker. Nghiệm thu ít nhất một lời giải đúng và một lời giải sai với Judge0 cô lập thật. E2E dùng HTTP stub.
