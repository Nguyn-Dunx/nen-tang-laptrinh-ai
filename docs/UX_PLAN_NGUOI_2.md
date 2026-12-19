# Kế hoạch UX – Người 2: Thực hành, chấm bài và công cụ tác giả

- **Mục đích** Phần việc của Người 2, tách từ [hướng dẫn cải thiện UX](UX_IMPROVEMENT_GUIDE.md).
- **Đối tượng đọc** Người 2 và reviewer. Phần còn lại: [Người 1](UX_PLAN_NGUOI_1.md).
- **Cập nhật lần cuối** 2026-12-19

**Phạm vi:** mọi thứ người học gặp khi *viết và nộp code*, cộng trang chủ, công cụ tác giả/duyệt bài và giao diện tối. Đọc bài, tiến độ và lộ trình thuộc Người 1.

Số mã việc hai bên bằng nhau (14), nhưng phần này nặng backend sớm hơn, chủ yếu ở B3 và B4.

## 1. Việc cần làm, theo thứ tự

### Đợt 1 – P0

| Mã | Việc | Nơi sửa | Xong khi |
| --- | --- | --- | --- |
| B1 | Nút “Đặt lại ví dụ” ở Try it | `features/playground/web-playground.tsx` | Khôi phục đủ HTML/CSS/JS ban đầu; hỏi xác nhận khi mã đã bị sửa; đúng cả ở trang Playground và ví dụ trong bài học. |
| B2 | Giải thích verdict và gợi ý sửa tiếp | `features/sandbox/submission-status.ts`, `submission-results.tsx` | Mỗi verdict có giải thích ngắn và việc nên thử; test ẩn không lộ input/output. |
| B3 | Chạy thử nhanh Python, tối đa 3 test công khai | Backend `submission`, `sandbox`; `features/sandbox/exercise-workspace.tsx` | Nút riêng với “Nộp bài”; pass/fail từng test; không chạy test ẩn; không vào lịch sử nộp; có rate limit riêng. |

**Lưu ý B3:** bộ chấm chỉ chạy ở profile `worker`, API không gọi sandbox trực tiếp. Cần chốt cách đưa lượt chạy thử qua worker và trả kết quả trước khi viết mã. Lượt chạy thử cũng không được tính vào tiến độ, thống kê hay hạn mức nộp. Không chạy Python trong trình duyệt.

### Đợt 2 – P1 trên luồng hiện có

| Mã | Việc | Nơi sửa | Xong khi |
| --- | --- | --- | --- |
| B4 | Hiện hạn mức nộp bài | Backend `submission`, `common/RedisWindowRateLimiter`; `exercise-workspace.tsx` | Backend trả số còn lại và lúc reset; UI cập nhật sau mỗi lần nộp. Limiter hiện chỉ trả đạt/không đạt nên cần thêm cách đọc mà không trừ lượt. Không tự tính ở frontend. Chờ Q2. |
| B5 | Diff nội dung khi duyệt | `features/admin/server-review-queue.tsx` | Thêm/xóa rõ, không chỉ dùng màu; chạy được với Markdown dài; giữ nguyên hai bản gốc. |
| B6 | Làm rõ phạm vi lưu nháp code | `features/sandbox/use-draft-code.ts`, `exercise-workspace.tsx` | Nói rõ nháp chỉ ở tab này; chỉ cảnh báo rời trang khi thật sự có thể mất mã. Chờ Q1. |

### Đợt 3 – Tính năng mới

| Mã | Ưu tiên | Việc | Lưu ý |
| --- | --- | --- | --- |
| B7 | Thử nhanh | CTA “Học thử 2 phút” ở trang chủ | Dẫn tới bài mẫu và Try it đã có. |
| B8 | Thử nhanh | Mẹo code trong ngày | Một thẻ do nhóm biên tập luân phiên; không có thông báo đẩy. |
| B9 | Thử nhanh | Góc project mẫu | Do nhóm biên soạn; chưa mở upload. |
| B10 | P1 | Thử thách tuần | Dùng bài tập đã xuất bản; nhiều cấp độ; không khóa nội dung chính. |
| B11 | P1 | Email nhắc học và tổng kết tuần | Tắt mặc định, hủy dễ dàng, có giờ yên lặng. Cần SMTP thật; phần mục tiêu tuần chờ A8. Chờ Q3. |
| B12 | P2 | Giao diện tối | Làm sau khi các PR giao diện lớn đã merge; gồm editor, biểu đồ, iframe; theo hệ điều hành và cho chọn tay. |
| B13 | P2 | Q&A / nhóm học | Chỉ bắt đầu khi có người kiểm duyệt. Chờ Q4. |
| B14 | P2 | Bảng xếp hạng tùy chọn | Sau B10; tắt mặc định, dùng biệt danh, không xếp theo số lần nộp. |

## 2. Kiểm tra chức năng đã có (không làm lại)

- SSE ngắt/kết nối lại; polling không tạo cảm giác bài bị gửi lại.
- Chiều cao và cuộn của đề, editor, kết quả trên laptop và điện thoại.
- Lỗi/thử lại ở lịch sử nộp thống nhất với các màn sandbox khác.
- Preview Markdown của tác giả giống trang học; lỗi lưu và thời điểm lưu cuối dễ thấy.
- Rà trạng thái tải/rỗng/lỗi và thao tác bàn phím ở các màn mình giữ.
- Thử với người dùng các tác vụ 3 và 4 ở mục 5 của hướng dẫn gốc.

Tùy chọn, chỉ làm nếu cần: hiện tiến độ cá nhân ở danh mục khóa học, lấy dữ liệu theo batch.

## 3. Quyết định cần chốt `[CẦN XÁC NHẬN]`

| Mã | Câu hỏi | Chặn |
| --- | --- | --- |
| Q1 | Nháp code lưu trong tab, trình duyệt hay server? Bao lâu? | B6 |
| Q2 | Hạn mức hiển thị theo cửa sổ thời gian, số bài đang chờ hay cả hai? | B4 |
| Q3 | Email gửi từ đâu, tần suất tối đa, cách hủy? | B11 |
| Q4 | Ai kiểm duyệt và xử lý báo cáo? | B13 |
| Q5 | Tiêu chí thử thách để không khuyến khích chạy theo điểm? | B10, B14 |

## 4. Ranh giới với Người 1

| | Người 2 giữ | Người 1 giữ |
| --- | --- | --- |
| Frontend | `features/sandbox/`, `features/playground/`, `features/author/`, `features/admin/`, `features/courses/course-catalog.tsx` (cũng là trang chủ), `practice-catalog.tsx` | `features/courses/lesson-reader.tsx`, `course-detail.tsx`, `features/learning/`, `features/roadmaps/`, `features/auth/`, `components/markdown.tsx` |
| Backend | `submission`, `sandbox` | `learning`, `identity`, `content` |
| CSS | `sandbox.css`, CSS module của các phần trên | `learning.css`, `roadmap.module.css` |

- **File chung** (`globals.css`, `site-header.tsx`, `docs/api/openapi.yaml`, `schema.d.ts`): báo nhau trước khi sửa, giữ PR nhỏ. Khi `schema.d.ts` xung đột, gộp `openapi.yaml` rồi chạy lại `npm run api:generate`.
- **Migration:** bản mới nhất là `V17`. Ai merge trước lấy số kế tiếp; người sau đổi số trước khi merge.
- **Cần sửa file của người kia:** nhờ họ sửa hoặc review PR đó. B11 (mail ở `identity`) và B12 (CSS toàn site) chắc chắn cần Người 1 review.

## 5. Checklist mỗi PR

- [ ] Một mã việc mỗi PR, nhánh `feat/<slug>` từ `master` mới nhất, người còn lại review.
- [ ] Frontend: `npm run check`; chạy `npm run e2e` khi đổi luồng làm bài.
- [ ] Backend: `spotless:apply` rồi `verify` với DB kiểm thử; ghi số test bị skip.
- [ ] Đổi API thì cập nhật OpenAPI trong cùng PR.
- [ ] Đã thử bằng bàn phím và ở viewport điện thoại.
