# B13 – Hỏi đáp (Q&A) theo bài và nhóm học

- **Mục đích** Người học đặt câu hỏi gắn với bài học/bài tập, nhận trả lời từ người khác, trong môi trường có kiểm duyệt.
- **Đối tượng đọc** Người 2, Người 1, PO, người kiểm duyệt, reviewer bảo mật.
- **Cập nhật lần cuối** 2026-12-20
- **Owner** Người 2 · **Ưu tiên** P2 · **Cỡ** lớn · **Chờ** Q4 (bắt buộc trước khi viết mã)

## 1. Bối cảnh và hiện trạng

- Chưa có nội dung do người học tạo công khai. Tutor AI (`features/tutor/`) là hỏi đáp riêng tư, không thay thế.
- Đã có: phân quyền vai trò (admin/tác giả), `components/markdown.tsx` (render Markdown an toàn, có `allowImages`), rate limit Redis (`RedisWindowRateLimiter`), hàng đợi duyệt nội dung admin (`features/admin/server-review-queue.tsx`) làm mẫu UI.
- Trang đọc bài `lesson-reader.tsx` thuộc Người 1.

## 2. Mục tiêu / Ngoài phạm vi

- **Mục tiêu (MVP):** Q&A theo **bài học**; đặt câu hỏi, trả lời, đánh dấu “hữu ích”, người hỏi chọn câu trả lời được chấp nhận; báo cáo nội dung; hàng đợi kiểm duyệt; tắt toàn bộ bằng cờ cấu hình.
- **Ngoài phạm vi MVP:** nhóm học theo khóa (giai đoạn 2), tin nhắn riêng, thông báo, đính kèm ảnh/tệp, bình chọn xuống, điểm uy tín.

## 3. Yêu cầu chức năng

- **FR-1** Cờ `app.community.qa-enabled` (mặc định `false`). Tắt → không hiện UI, API trả `404`.
- **FR-2** Khách đọc được câu hỏi đã hiển thị; chỉ tài khoản đã xác minh email mới được đặt câu hỏi, trả lời, đánh dấu hữu ích, báo cáo.
- **FR-3** Câu hỏi: tiêu đề 10–150 ký tự, nội dung Markdown 20–5.000 ký tự, **không ảnh** (`allowImages={false}`), không HTML thô. Trả lời: 10–5.000 ký tự.
- **FR-4** Rate limit: ≤ 3 câu hỏi/giờ, ≤ 10 trả lời/giờ mỗi tài khoản; tài khoản tạo < 24 giờ: ≤ 1 câu hỏi/giờ.
- **FR-5** Hiển thị tên công khai (biệt danh) — không bao giờ hiện email. Dùng chung hồ sơ biệt danh với B14 nếu đã có.
- **FR-6** Người viết sửa được bài của mình trong 15 phút; sau đó chỉ xóa (xóa mềm, hiện “Nội dung đã bị tác giả xóa”).
- **FR-7** Báo cáo: lý do (spam, xúc phạm, sai chủ đề, lộ lời giải, khác + ghi chú). Nội dung có ≥ 3 báo cáo từ tài khoản khác nhau tự ẩn chờ kiểm duyệt.
- **FR-8** Màn kiểm duyệt `/admin/community`: danh sách báo cáo, xem ngữ cảnh, hành động *Giữ*, *Ẩn*, *Xóa*, *Khóa quyền đăng của người dùng N ngày*; mọi hành động ghi nhật ký (ai, khi nào, lý do).
- **FR-9** Câu hỏi gắn với bài tập có cảnh báo khi người trả lời dán lời giải hoàn chỉnh (chính sách theo Q4; MVP: dòng nhắc “Hãy gợi ý thay vì đưa lời giải đầy đủ”).
- **FR-10** Sắp xếp: mới nhất / nhiều “hữu ích” nhất; câu trả lời được chấp nhận ghim đầu.

## 4. Thiết kế (phác thảo, chốt sau Q4)

### 4.1. Dữ liệu – migration `V<next>__add_lesson_qa.sql`

- `qa_question(id, lesson_id, author_id, title, body_markdown, status[VISIBLE|HIDDEN|DELETED], accepted_answer_id, created_at, edited_at)`
- `qa_answer(id, question_id, author_id, body_markdown, status, created_at, edited_at)`
- `qa_vote(target_type, target_id, account_id, PRIMARY KEY(...))` — chỉ “hữu ích”.
- `qa_report(id, target_type, target_id, reporter_id, reason, note, created_at, resolved_by, resolved_at, resolution)` + `UNIQUE(target_type, target_id, reporter_id)`.
- `community_restriction(account_id, until, reason, created_by)`.
- `moderation_log(id, actor_id, action, target_type, target_id, reason, created_at)`.

### 4.2. API (tiền tố `/api/v1`)

- `GET /courses/{c}/lessons/{l}/questions?sort=&page=`; `POST` cùng đường dẫn.
- `GET /questions/{id}`; `PATCH`/`DELETE /questions/{id}`; `POST /questions/{id}/answers`; `PATCH`/`DELETE /answers/{id}`.
- `PUT`/`DELETE /questions/{id}/accepted-answer`; `PUT`/`DELETE /{questions|answers}/{id}/helpful`.
- `POST /{questions|answers}/{id}/reports`.
- Admin: `GET /admin/community/reports`, `POST /admin/community/actions`.

### 4.3. UI

- Component `features/community/lesson-questions.tsx` do Người 2 viết; **Người 1 gắn vào cuối `lesson-reader.tsx`** (hoặc review PR gắn).
- Danh sách câu hỏi tải lười (chỉ khi người học cuộn tới hoặc bấm “Hỏi đáp”).

## 5. Trường hợp biên

- Bài học bị gỡ xuất bản → câu hỏi ẩn theo.
- Người dùng bị khóa quyền đăng → nút đặt câu hỏi/trả lời vô hiệu với lý do và thời hạn.
- Tự báo cáo/tự “hữu ích” bài mình → từ chối.
- Nội dung chứa liên kết: thêm `rel="nofollow ugc noopener"`.

## 6. Tiêu chí nghiệm thu

- **AC-1** Cờ tắt → không có request Q&A nào và API trả `404`.
- **AC-2** Không có trường email hoặc id tài khoản nội bộ nào trong phản hồi API công khai.
- **AC-3** 3 tài khoản khác nhau báo cáo một câu trả lời → câu trả lời ẩn với người xem thường, hiện trong hàng đợi kiểm duyệt.
- **AC-4** Mọi hành động kiểm duyệt có bản ghi trong `moderation_log`.
- **AC-5** Markdown chứa `<script>` hoặc `![](...)` không thực thi/không hiện ảnh.
- **AC-6** Rate limit FR-4 trả `429` đúng ngưỡng.

## 7. Kiểm thử

- Backend: integration phân quyền, rate limit, ẩn tự động, xóa mềm; `spotless:apply`, `verify`.
- Frontend: unit form và trạng thái; e2e luồng hỏi → trả lời → báo cáo → kiểm duyệt.
- Review bảo mật (XSS, IDOR, spam) trước khi bật cờ ở production.

## 8. Phụ thuộc và `[CẦN XÁC NHẬN]`

- **Q4** Ai kiểm duyệt, SLA xử lý báo cáo, chính sách lời giải, quy định cộng đồng. **Không bắt đầu code khi Q4 chưa chốt.**
- `[CẦN XÁC NHẬN]` Chính sách lưu và xóa dữ liệu người dùng (khi xóa tài khoản: ẩn danh hóa hay xóa bài viết).
- Người 1: điểm gắn vào trang đọc bài.
