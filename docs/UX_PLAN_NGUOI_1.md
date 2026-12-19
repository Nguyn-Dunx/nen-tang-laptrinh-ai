# Kế hoạch UX – Người 1: Đọc bài, tiến độ và lộ trình

- **Mục đích** Phần việc của Người 1, tách từ [hướng dẫn cải thiện UX](UX_IMPROVEMENT_GUIDE.md).
- **Đối tượng đọc** Người 1 và reviewer. Phần còn lại: [Người 2](UX_PLAN_NGUOI_2.md).
- **Cập nhật lần cuối** 2026-12-19

**Phạm vi:** mọi thứ người học gặp khi *đọc và đi theo lộ trình*. Làm bài tập, Try it, trang chủ và công cụ tác giả thuộc Người 2.

## 1. Việc cần làm, theo thứ tự

### Đợt 1 – P0 (chỉ frontend, làm được ngay)

| Mã | Việc | Nơi sửa | Xong khi |
| --- | --- | --- | --- |
| A1 | Nút Copy cho code block | `components/markdown.tsx` | Copy đúng phần code; báo thành công và thất bại; dùng được bằng bàn phím. Kiểm tra cả các màn khác dùng chung `Markdown` (đề bài, tác giả, duyệt bài). |
| A2 | Tên bài ở nút bài trước/bài tiếp theo | `features/courses/lesson-reader.tsx` | Tiêu đề lấy từ `course.data.lessons`; chưa tải xong thì vẫn hiện nhãn cũ; đầu/cuối khóa vẫn đúng; không tràn trên mobile. |
| A3 | Phân biệt chưa học / đang học / đã hoàn thành trong mục lục | `features/courses/lesson-reader.tsx` | Có icon và text thay thế, không chỉ dùng màu; khớp `NOT_STARTED`, `IN_PROGRESS`, `COMPLETED` của API. |

### Đợt 2 – P1 trên luồng hiện có

| Mã | Việc | Nơi sửa | Xong khi |
| --- | --- | --- | --- |
| A4 | Chế độ danh sách cho roadmap, kèm chú giải và điểm bắt đầu nổi bật | `features/roadmaps/published-roadmap.tsx`, `roadmap-graph.tsx` | Chuyển qua lại sơ đồ/danh sách; danh sách có cấp, trạng thái, tiên quyết, điểm bắt đầu; dùng hoàn toàn bằng bàn phím. Trình soạn roadmap của admin dùng chung `RoadmapGraph` và vẫn chạy đúng. |
| A5 | Placement: “Câu n/N”, khôi phục đáp án, giải thích kết quả | `features/roadmaps/placement-form.tsx` | Nêu rõ đáp án được lưu ở đâu; xử lý khi roadmap đổi phiên bản; kết quả có hành động tiếp theo. Phần khôi phục chờ quyết định Q2. |
| A6 | Vị trí đọc và thời lượng ước tính | `lesson-reader.tsx` | Không tự nhảy trang bất ngờ; tắt/xóa được; thời lượng ghi là ước tính. Chờ Q1. |
| A7 | Gợi ý nội dung tiếp theo sau khi hoàn thành bài | `features/learning/lesson-progress.tsx` | Dựa trên thứ tự khóa/lộ trình sẵn có, không dùng AI. |

### Đợt 3 – Tính năng mới (phần lớn cần API và migration)

| Mã | Ưu tiên | Việc | Lưu ý |
| --- | --- | --- | --- |
| A8 | P1 | Mục tiêu học tập tuần trên dashboard | Đổi/tắt được; không phạt ngày nghỉ. Chờ Q3. |
| A9 | P1 | Huy hiệu thành tựu | Trao một lần, không mất khi tải lại; không thưởng đăng nhập hay nộp nhiều. Huy hiệu “duy trì mục tiêu tuần” làm sau A8. |
| A10 | P1 | Lưu bài và ghi chú cá nhân | Riêng tư theo tài khoản, xóa được. Nút ở trang bài tập do Người 2 gắn. |
| A11 | Thử nhanh | Phản hồi “Bài này có giúp bạn không?” | Không cần đăng nhập; có rate limit; không thu thông tin cá nhân. |
| A12 | Thử nhanh | Câu hỏi nhanh cuối bài (1–3 câu) | Bắt đầu bằng nội dung tĩnh; cần nhóm nội dung soạn trước. |
| A13 | P2 | Tìm kiếm toàn hệ thống | Chỉ trả nội dung được quyền xem. Chốt Q4 và API trước khi làm UI. |
| A14 | P2 | Chia sẻ mốc hoàn thành | Sau A9; xem trước khi chia sẻ; không tạo hồ sơ công khai. |

## 2. Kiểm tra chức năng đã có (không làm lại)

- Mục lục và breadcrumb trên màn nhỏ; mục lục bằng bàn phím.
- Mở bài không ghi `IN_PROGRESS` lặp ngoài ý muốn.
- Thứ tự “Tiếp tục học” khi có nhiều khóa đang học.
- Đăng nhập: `returnTo` không hợp lệ, phiên hết hạn; gửi lại email, lỗi SMTP và thử lại trên staging.
- Thử với người dùng các tác vụ 1, 2 và 5 ở mục 5 của hướng dẫn gốc.

## 3. Quyết định cần chốt `[CẦN XÁC NHẬN]`

| Mã | Câu hỏi | Chặn |
| --- | --- | --- |
| Q1 | Vị trí đọc lưu trong tab, trình duyệt hay server? Bao lâu? | A6 |
| Q2 | Có khôi phục placement sau khi tải lại không? Roadmap đổi phiên bản thì sao? | A5 (phần khôi phục) |
| Q3 | Tiêu chí “một ngày học” và điều kiện huy hiệu? | A8, A9 |
| Q4 | Tìm kiếm gồm loại nội dung nào, lọc theo gì? | A13 |
| Q5 | Danh sách roadmap phân cấp hay timeline? | A4 |
| Q6 | Có bắt buộc đạt bài tập mới được hoàn thành bài học không? | Không chặn; mặc định giữ như hiện tại |

## 4. Ranh giới với Người 2

| | Người 1 giữ | Người 2 giữ |
| --- | --- | --- |
| Frontend | `features/courses/lesson-reader.tsx`, `course-detail.tsx`, `features/learning/`, `features/roadmaps/`, `features/auth/`, `components/markdown.tsx` | `features/sandbox/`, `features/playground/`, `features/author/`, `features/admin/`, `features/courses/course-catalog.tsx` (cũng là trang chủ), `practice-catalog.tsx` |
| Backend | `learning`, `identity`, `content` | `submission`, `sandbox` |
| CSS | `learning.css`, `roadmap.module.css` | `sandbox.css`, CSS module của các phần trên |

- **File chung** (`globals.css`, `site-header.tsx`, `docs/api/openapi.yaml`, `schema.d.ts`): báo nhau trước khi sửa, giữ PR nhỏ. Khi `schema.d.ts` xung đột, gộp `openapi.yaml` rồi chạy lại `npm run api:generate`.
- **Migration:** bản mới nhất là `V17`. Ai merge trước lấy số kế tiếp; người sau đổi số trước khi merge.
- **Cần sửa file của người kia:** nhờ họ sửa hoặc review PR đó.

## 5. Checklist mỗi PR

- [ ] Một mã việc mỗi PR, nhánh `feat/<slug>` từ `master` mới nhất, người còn lại review.
- [ ] Frontend: `npm run check`; chạy `npm run e2e` khi đổi luồng học.
- [ ] Backend: `spotless:apply` rồi `verify` với DB kiểm thử; ghi số test bị skip.
- [ ] Đổi API thì cập nhật OpenAPI trong cùng PR.
- [ ] Đã thử bằng bàn phím và ở viewport điện thoại.
