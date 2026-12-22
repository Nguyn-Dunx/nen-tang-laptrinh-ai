# B1 – Nút “Đặt lại ví dụ” ở Try it

- **Mục đích** Cho người học khôi phục chính xác mã ví dụ ban đầu sau khi sửa trong Web Try it.
- **Đối tượng đọc** Người 2, reviewer, QA.
- **Cập nhật lần cuối** 2026-12-20
- **Owner** Người 2 · **Ưu tiên** P0 · **Cỡ** nhỏ

## 1. Bối cảnh và hiện trạng

- `frontend/src/features/playground/web-playground.tsx`
  - `WebPlayground({ initial = webExample, language })` giữ mã trong `useState(initial)`; có tab HTML/CSS/JavaScript, nút “Chạy thử”, iframe `sandbox="allow-scripts"`.
  - `WebCodeExample` dựng `WebPlayground` bên trong `<details>` cho code block `html|css|js` trong bài học (gọi từ `components/markdown.tsx`). Object `initial` được tạo mới ở mỗi render.
- Dùng ở hai nơi: trang `/playground` (`app/playground/page.tsx`) và ví dụ trong bài học.
- Chưa có cách quay về mã gốc ngoài tải lại trang (ở bài học: đóng/mở `<details>` cũng mất mã vì component bị unmount — hành vi hiện tại, giữ nguyên).
- Mẫu xác nhận inline đã có ở `features/sandbox/exercise-workspace.tsx` (`sandbox-confirm editor-confirm`) cho nút “Đặt lại” mã Python.

## 2. Mục tiêu / Ngoài phạm vi

- **Mục tiêu:** một nút khôi phục cả ba vùng HTML/CSS/JS về đúng giá trị ban đầu, có xác nhận khi đã sửa.
- **Ngoài phạm vi:** lưu nháp Try it; undo/redo từng bước; giữ mã khi đóng `<details>`.

## 3. Yêu cầu chức năng

- **FR-1** Thanh công cụ có nút “Đặt lại ví dụ” (icon `RotateCcw`), đặt trước nút “Chạy thử”.
- **FR-2** Nút bị vô hiệu (`disabled`) khi cả ba vùng mã bằng giá trị ban đầu (so sánh theo chuỗi, không trim).
- **FR-3** Khi có thay đổi, bấm nút mở hộp xác nhận inline: “Khôi phục mã ví dụ ban đầu? Mã bạn đang sửa ở cả HTML, CSS và JavaScript sẽ bị thay thế.” với hai nút “Khôi phục” và “Hủy”.
- **FR-4** “Khôi phục” đặt lại cả ba vùng về giá trị ban đầu, xóa kết quả iframe về trạng thái rỗng (“Bấm Chạy thử để xem trang Web.”), giữ nguyên tab ngôn ngữ đang chọn.
- **FR-5** Sau khi khôi phục, thông báo “Đã khôi phục mã ví dụ.” qua vùng `role="status"`; focus quay về nút “Đặt lại ví dụ” (hoặc textarea nếu nút đã disabled).
- **FR-6** “Hủy” hoặc phím `Escape` đóng hộp xác nhận, không đổi mã, focus về nút “Đặt lại ví dụ”.
- **FR-7** Giá trị ban đầu được chụp một lần khi component mount; render lại của cha không làm thay đổi mốc so sánh.

## 4. Thiết kế

- Thêm hàm thuần trong `features/playground/preview-document.ts`:
  ```ts
  export function isWebSourceChanged(current: WebSource, initial: WebSource): boolean
  ```
  so sánh `webLanguages.some(l => current[l] !== initial[l])`.
- Trong `WebPlayground`: `const [original] = useState(initial);` dùng `original` cho FR-2/FR-4/FR-7.
- Hộp xác nhận: tái dùng class `sandbox-confirm` hoặc thêm class tương đương trong `web-playground.module.css`; không dùng `window.confirm` (khó style, chặn luồng, không nhất quán).
- Văn bản cho screen reader: nút có `aria-describedby` trỏ tới câu “Khôi phục HTML, CSS và JavaScript về ví dụ ban đầu.” (ẩn bằng `sr-only`).

## 5. Trường hợp biên

- Người học xóa hết mã (`hasSource = false`): nút “Đặt lại ví dụ” vẫn bật nếu khác ban đầu.
- Mã vượt 20.000 ký tự (`tooLong`): đặt lại vẫn hoạt động và xóa cảnh báo.
- Ví dụ trong bài học chỉ có một ngôn ngữ (CSS, JS rỗng): khôi phục đúng vùng rỗng.
- Nhiều `WebCodeExample` trên cùng trang: mỗi cái đặt lại độc lập.

## 6. Tiêu chí nghiệm thu

- **AC-1** Cho ví dụ chưa sửa, thì nút “Đặt lại ví dụ” bị vô hiệu.
- **AC-2** Cho đã sửa HTML và CSS, khi bấm “Đặt lại ví dụ” → “Khôi phục”, thì cả ba vùng bằng đúng giá trị ban đầu và iframe về trạng thái rỗng.
- **AC-3** Khi bấm “Hủy” hoặc `Escape`, mã giữ nguyên.
- **AC-4** Đúng ở cả `/playground` và một code block `html` trong bài học.
- **AC-5** Thao tác được hoàn toàn bằng bàn phím; thông báo khôi phục được screen reader đọc.

## 7. Kiểm thử

- Unit (`node --test`): `features/playground/preview-document.test.mjs` cho `isWebSourceChanged` (giống hệt, khác một vùng, khác khoảng trắng cuối).
- `npm run check`.
- Tay: hai nơi sử dụng ở AC-4, viewport 390 px (nút không tràn thanh công cụ).

## 8. Phụ thuộc

Không có. `components/markdown.tsx` thuộc Người 1 nhưng spec này không cần sửa file đó.
