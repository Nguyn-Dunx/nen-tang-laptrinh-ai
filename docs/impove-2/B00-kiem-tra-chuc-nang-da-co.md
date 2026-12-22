# B0 – Kiểm tra chức năng đã có (không làm lại)

- **Mục đích** Xác minh các luồng hiện có trong phạm vi Người 2 hoạt động đúng, ghi lỗi tìm thấy thành việc sửa nhỏ.
- **Đối tượng đọc** Người 2, QA.
- **Cập nhật lần cuối** 2026-12-20
- **Owner** Người 2

## 1. Bối cảnh

Kế hoạch mục 2 liệt kê các chức năng *đã có* nhưng cần kiểm chứng. Đây không phải tính năng mới: kết quả là biên bản kiểm tra và, nếu cần, PR sửa lỗi nhỏ (mỗi lỗi một PR, tiền tố `fix/`).

## 2. Mục tiêu / Ngoài phạm vi

- **Mục tiêu:** có bằng chứng (ảnh, video hoặc log) cho từng hạng mục dưới đây; lỗi tìm thấy có issue và mức ưu tiên.
- **Ngoài phạm vi:** thiết kế lại luồng; thêm tính năng. Mục “tiến độ cá nhân ở danh mục khóa học” chỉ làm khi PO yêu cầu (xem mục 6).

## 3. Hạng mục kiểm tra

### C1. SSE ngắt và kết nối lại (`features/sandbox/use-submission.ts`)

| Bước | Kỳ vọng |
| --- | --- |
| Nộp bài, khi trạng thái “Đang chờ chấm” thì tắt mạng 10 giây rồi bật lại | Trạng thái tiếp tục cập nhật qua SSE hoặc polling; không xuất hiện bài nộp mới trong lịch sử. |
| Chặn endpoint `/events` (DevTools → block request URL) | Polling dự phòng hoạt động; nhãn không nhảy qua lại giữa các trạng thái. |
| Để worker tắt > 90 giây | Hiện thông báo “Theo dõi tự động đã tạm dừng sau 90 giây” với nút “Tiếp tục theo dõi”; bấm nút không tạo bài nộp mới. |
| Bấm “Nộp bài” hai lần liên tiếp thật nhanh | Chỉ một bài nộp được tạo (nút bị vô hiệu khi đang gửi). |

### C2. Chiều cao và cuộn của đề, editor, kết quả

Kiểm tra ở 1366×768, 1440×900, 390×844 (điện thoại), 768×1024 (máy tính bảng):

- Đề bài dài (≥ 3 màn hình) cuộn độc lập, không đẩy editor ra khỏi màn hình trên laptop.
- Editor không bị co dưới 360 px; không có hai thanh cuộn lồng nhau cùng hướng.
- Kết quả 20 test vẫn đọc được; tab Kết quả/Lịch sử không bị che bởi bàn phím ảo trên điện thoại.

### C3. Lỗi và thử lại ở lịch sử nộp (`submission-history.tsx`)

So sánh với `exercise-workspace.tsx` và `submitted-source.tsx`: cùng dùng `getErrorMessage`, `ErrorReference`, nút thử lại có icon `RefreshCw` và chữ “Thử lại”. Ghi bảng khác biệt; sửa để thống nhất.

### C4. Preview Markdown của tác giả (`features/author/server-lesson-desk.tsx`)

- Dùng cùng một bài có heading, bảng GFM, code block `html/css/js` (Try it), ảnh, liên kết: preview phải giống trang học về cấu trúc (cùng component `components/markdown.tsx`).
- Lỗi lưu (tắt backend rồi bấm Lưu) hiển thị rõ, có `role="alert"`, nội dung không mất.
- Thời điểm lưu cuối hiển thị và cập nhật sau mỗi lần lưu thành công.

### C5. Trạng thái tải/rỗng/lỗi và bàn phím

Áp dụng cho các màn Người 2 giữ: `/exercises/[id]`, `/practice`, `/playground`, `/author/*`, `/admin/*`, trang chủ.

- Không có màn trắng, spinner vô hạn hoặc lỗi không có hành động tiếp theo (dùng `LoadingState`, `EmptyState`, `ErrorState` từ `components/feedback.tsx`).
- Đi hết luồng chính chỉ bằng Tab/Shift+Tab/Enter/Space/phím mũi tên; focus luôn nhìn thấy.

### C6. Thử với người dùng

Tác vụ 3 và 4 ở mục 5 của [hướng dẫn gốc](../UX_IMPROVEMENT_GUIDE.md#5-kế-hoạch-kiểm-chứng-ux), 3–5 người học mới. Ghi tỷ lệ hoàn tất, thời gian, điểm do dự, lỗi thao tác. Làm *trước* khi merge B2/B3/B6 để có số liệu trước/sau.

## 4. Tiêu chí nghiệm thu

- **AC-1** Có file biên bản `docs/impove-2/qa/B00-<ngày>.md` ghi kết quả từng hạng mục C1–C6 (đạt/lỗi + bằng chứng).
- **AC-2** Mỗi lỗi có issue hoặc PR `fix/` riêng, gắn nhãn mức độ.
- **AC-3** C6 có số liệu đo của ít nhất 3 người cho tác vụ 3 và 4.

## 5. Kiểm thử tự động bổ sung

- Nếu C1 phát hiện lỗi, thêm kịch bản vào `infra/e2e` (Playwright) mô phỏng mất kết nối SSE.
- Chạy `npm run e2e` sau mỗi PR sửa lỗi luồng làm bài.

## 6. Tùy chọn: tiến độ cá nhân ở danh mục khóa học

Chỉ làm khi PO yêu cầu. Bắt buộc lấy theo batch (một request cho mọi khóa trên trang), không gọi API tiến độ cho từng thẻ. API tiến độ thuộc module `learning` (Người 1) nên cần Người 1 thêm endpoint batch trước. `[CẦN XÁC NHẬN]` có làm hay không.
