# B5 – Diff nội dung khi duyệt bài học

- **Mục đích** Người duyệt thấy chính xác dòng nào được thêm/xóa giữa bản đang công khai và bản gửi duyệt, không bỏ sót thay đổi.
- **Đối tượng đọc** Người 2, reviewer, admin/người duyệt nội dung.
- **Cập nhật lần cuối** 2026-12-20
- **Owner** Người 2 · **Ưu tiên** P1 · **Cỡ** vừa

## 1. Bối cảnh và hiện trạng

- `frontend/src/features/admin/server-review-queue.tsx`, component `Review`:
  - `viewMode: "submitted" | "compare"`; nhóm nút `aria-pressed` “Bản gửi duyệt” / “So sánh với bản công khai” (chỉ hiện khi có `detail.publicLesson`).
  - Chế độ so sánh render **hai cột Markdown đã render** (`compareGrid`), không đánh dấu khác biệt.
  - Dữ liệu sẵn có: `detail.publicLesson.{title, bodyMarkdown, publishedAt}`, `review.{title, revision}`, `detail.bodyMarkdown`.
- Frontend chưa có thư viện diff (`package.json`).

## 2. Mục tiêu / Ngoài phạm vi

- **Mục tiêu:** chế độ thứ ba “Khác biệt” hiển thị diff theo dòng trên **mã nguồn Markdown**, có ký hiệu và chữ cho thêm/xóa, chạy tốt với bài dài.
- **Ngoài phạm vi:** diff trên HTML đã render; sửa nội dung ngay trong màn duyệt; diff giữa hai revision gửi duyệt; thay đổi API.

## 3. Yêu cầu chức năng

- **FR-1** Thêm nút thứ ba “Khác biệt” vào nhóm chế độ xem (chỉ khi có bản công khai). Hai chế độ hiện có giữ nguyên hành vi và nội dung.
- **FR-2** Dòng tóm tắt ở đầu: “+{a} dòng thêm, −{d} dòng xóa” và, nếu tiêu đề đổi, “Tiêu đề: «cũ» → «mới»”.
- **FR-3** Mỗi dòng diff có cột ký hiệu `+` / `−` / khoảng trắng, nền màu nhẹ **và** văn bản ẩn cho screen reader “Thêm:” / “Xóa:”. Dòng xóa có gạch ngang chữ; không dựa riêng vào màu.
- **FR-4** Đánh số dòng của cả bản cũ và bản mới (hai cột số nhỏ, `aria-hidden`).
- **FR-5** Đoạn không đổi dài hơn 6 dòng được thu gọn, chỉ giữ 3 dòng ngữ cảnh mỗi phía, với nút “Hiện {n} dòng không đổi”.
- **FR-6** Nút “Tới thay đổi tiếp theo” / “Thay đổi trước” (phím tắt `n` / `p` khi vùng diff có focus) cuộn và đặt focus vào khối thay đổi.
- **FR-7** Hai bản giống hệt (sau chuẩn hóa xuống dòng) → “Không có khác biệt nội dung.”
- **FR-8** Không sửa, trim hay chuẩn hóa nội dung gốc được hiển thị ở hai chế độ còn lại; chuẩn hóa chỉ dùng cho tính diff.
- **FR-9** Diff tính trong ≤ 200 ms cho bài 5.000 dòng trên laptop tầm trung; tính bằng `useMemo` theo cặp nội dung.

## 4. Thiết kế

### 4.1. Thuật toán

| Phương án | Ghi chú |
| --- | --- |
| **A. Thư viện `diff` (jsdiff) – chọn** | `diffLines` dùng thuật toán Myers O((N+M)·D), phổ biến, không phụ thuộc, ~10 KB gzip; chỉ nạp ở màn admin qua `dynamic import`. |
| B. Tự viết LCS | Bảng N×M (5.000² = 25 triệu ô) quá tốn bộ nhớ; tự viết Myers thì tăng chi phí bảo trì. |

Thêm dependency cần reviewer đồng ý `[CẦN XÁC NHẬN]`. Nếu không được thêm, dùng phương án tự viết Myers trong `features/admin/line-diff.ts` kèm test đầy đủ.

### 4.2. Module

- `features/admin/line-diff.ts` (hàm thuần, bọc thư viện):
  ```ts
  type DiffLine = { kind: "add" | "del" | "same"; text: string; oldNo?: number; newNo?: number };
  type DiffHunk = { lines: DiffLine[]; collapsed?: number };
  export function diffMarkdown(oldText: string, newText: string): { hunks: DiffHunk[]; added: number; removed: number };
  ```
  Chuẩn hóa `\r\n` → `\n` trước khi diff.
- `features/admin/content-diff.tsx`: render `<ol>` các dòng trong `<pre>`-style, font mono, cuộn ngang khi dòng dài (không wrap cắt chữ), style trong `admin-content-review.module.css` (CSS module hiện có của review queue).
- `viewMode` mở rộng thành `"submitted" | "compare" | "diff"`.

## 5. Trường hợp biên

- Bài mới (không có bản công khai) → không có nút “Khác biệt”.
- Chỉ đổi khoảng trắng cuối dòng → vẫn là thay đổi (người duyệt cần thấy); hiển thị ký tự `·` mờ cho khoảng trắng cuối dòng ở dòng thay đổi.
- Dòng rất dài (bảng Markdown, URL) → cuộn ngang trong vùng diff, không làm vỡ layout trang.
- Nội dung chứa HTML/script trong Markdown → hiển thị như văn bản (React escape), không render.

## 6. Tiêu chí nghiệm thu

- **AC-1** Với cặp bài có 3 dòng thêm, 2 dòng xóa, tóm tắt hiện “+3 dòng thêm, −2 dòng xóa” và đúng 5 dòng có ký hiệu.
- **AC-2** Bật chế độ đọc màn hình (NVDA hoặc VoiceOver), mỗi dòng thay đổi được đọc kèm “Thêm:” hoặc “Xóa:”.
- **AC-3** Ở chế độ thang xám (DevTools → Emulate vision deficiency: achromatopsia) vẫn phân biệt được thêm/xóa.
- **AC-4** Bài 5.000 dòng với 50 khối thay đổi: tính diff ≤ 200 ms (đo bằng `performance.now()` trong test Node).
- **AC-5** Chế độ “Bản gửi duyệt” và “So sánh với bản công khai” hiển thị y như trước (so ảnh chụp trước/sau).

## 7. Kiểm thử

- Unit `features/admin/line-diff.test.mjs`: giống hệt, chỉ thêm, chỉ xóa, CRLF vs LF, thu gọn ngữ cảnh, đếm số dòng, hiệu năng AC-4.
- Tay: bàn phím (Tab tới nhóm chế độ, `n`/`p`), viewport 1366 px và 768 px.
- `npm run check`.

## 8. Phụ thuộc

Không chặn bởi quyết định nào; chỉ cần đồng ý thêm dependency (mục 4.1).
