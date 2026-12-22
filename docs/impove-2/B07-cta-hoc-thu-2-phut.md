# B7 – CTA “Học thử 2 phút” ở trang chủ

- **Mục đích** Khách trải nghiệm được cảm giác học + thực hành trong ~2 phút mà không cần tài khoản, rồi được dẫn tới đăng ký hoặc khóa học.
- **Đối tượng đọc** Người 2, reviewer, PO, người biên soạn nội dung.
- **Cập nhật lần cuối** 2026-12-20
- **Owner** Người 2 · **Ưu tiên** Thử nhanh · **Cỡ** nhỏ

## 1. Bối cảnh và hiện trạng

- Trang chủ `app/page.tsx` render `CourseCatalog` (`features/courses/course-catalog.tsx`, client component). Hero có một nút “Khám phá khóa học” (`href="#courses"`) và khối code Python minh họa tĩnh.
- Đọc bài học và Web Try it (`WebPlayground`, `WebCodeExample`) đã dùng được cho khách. Bài tập Python cần đăng nhập để nộp.
- `features/courses/lesson-reader.tsx` thuộc Người 1 → spec này **không** sửa trang đọc bài.

## 2. Mục tiêu / Ngoài phạm vi

- **Mục tiêu:** một CTA phụ ở hero dẫn tới trang demo ngắn `/try` gồm 3 bước: đọc một đoạn giải thích ngắn → sửa và chạy một ví dụ Web → lời mời đi tiếp.
- **Ngoài phạm vi:** tài khoản khách, lưu tiến độ khách, chạy Python cho khách, analytics bên thứ ba.

## 3. Yêu cầu chức năng

- **FR-1** Hero trang chủ có nút thứ hai “Học thử 2 phút” (kiểu `button-secondary button-large`, icon `Play`), cạnh “Khám phá khóa học”. Trên điện thoại hai nút xếp dọc, rộng 100%.
- **FR-2** Trang `/try` (route mới `app/try/page.tsx`, component `features/courses/try-it-tour.tsx`) có:
  1. **Bước 1 – Đọc (≈30 giây):** tiêu đề + 3–5 câu giải thích một khái niệm (nội dung tĩnh do nhóm biên tập viết, ví dụ “HTML là khung của trang web”).
  2. **Bước 2 – Thử (≈60 giây):** một `WebPlayground` với ví dụ dựng sẵn và một nhiệm vụ cụ thể: “Đổi chữ trong thẻ `<h1>` thành tên bạn rồi bấm Chạy thử.”
  3. **Bước 3 – Đi tiếp:** hai liên kết: “Đọc bài đầy đủ” (tới bài mẫu đã công khai) và “Tạo tài khoản để lưu tiến độ” (`/register?returnTo=<bài mẫu>`).
- **FR-3** Chỉ báo bước dạng chữ “Bước 1/3” (không chỉ chấm màu); cả ba bước hiện trên một trang, cuộn tự nhiên — không bắt buộc bấm “Tiếp”.
- **FR-4** Đường dẫn bài mẫu cấu hình ở một hằng số `DEMO_LESSON = { courseSlug, lessonSlug }` trong `features/courses/demo-config.ts`. Nếu bài không tải được (404 hoặc chưa xuất bản) → ẩn liên kết “Đọc bài đầy đủ”, thay bằng “Xem danh mục khóa học”.
- **FR-5** Trang `/try` không yêu cầu đăng nhập, không gọi API cần xác thực. Người đã đăng nhập thấy bước 3 là “Tiếp tục học” thay cho “Tạo tài khoản”.
- **FR-6** Có `<title>` và mô tả trang riêng (“Học thử 2 phút – EduSky”).

## 4. Thiết kế

- Không thêm backend. Nội dung bước 1 và ví dụ bước 2 đặt trong `demo-config.ts` để nhóm biên tập sửa qua PR.
- Tái dùng `WebPlayground` với `initial` tùy chỉnh; nếu B1 đã merge thì có sẵn “Đặt lại ví dụ”.
- CSS: CSS module mới `try-it-tour.module.css`; chỉ thêm class cho nút thứ hai trong hero nếu cần ở `globals.css` (file chung → báo Người 1).
- Kiểm tra tồn tại bài mẫu bằng `catalogQueries` hiện có (`lib/catalog.ts`).

## 5. Trường hợp biên

- JavaScript tắt: trang vẫn hiển thị bước 1 và liên kết bước 3 (render server), bước 2 hiện thông báo cần bật JavaScript.
- Ví dụ bị người học sửa hỏng: hướng dẫn ở bước 2 nhắc nút “Đặt lại ví dụ” (sau B1).

## 6. Tiêu chí nghiệm thu

- **AC-1** Khách từ trang chủ bấm “Học thử 2 phút” tới `/try`, hoàn thành nhiệm vụ bước 2 và tới được bài mẫu trong ≤ 4 lần bấm.
- **AC-2** Gỡ xuất bản bài mẫu (môi trường test) → `/try` không có liên kết hỏng.
- **AC-3** Không có request nào tới endpoint cần xác thực khi khách mở `/try` (kiểm tab Network).
- **AC-4** Viewport 390 px: không cuộn ngang; editor và iframe xếp dọc.

## 7. Kiểm thử

- E2E: kịch bản AC-1 cho khách.
- Tay: bàn phím, screen reader đọc đúng thứ tự bước.
- `npm run check`.

## 8. Phụ thuộc và `[CẦN XÁC NHẬN]`

- `[CẦN XÁC NHẬN]` Bài mẫu nào làm `DEMO_LESSON` và nội dung bước 1 (nhóm biên tập).
- Nên làm sau B1 để có nút đặt lại; không bắt buộc.
