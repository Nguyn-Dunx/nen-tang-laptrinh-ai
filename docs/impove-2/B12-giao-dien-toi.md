# B12 – Giao diện tối

- **Mục đích** Hỗ trợ chế độ sáng/tối theo hệ điều hành và lựa chọn tay, nhất quán ở nội dung, editor, biểu đồ và iframe.
- **Đối tượng đọc** Người 2, Người 1 (review CSS toàn site), thiết kế, QA.
- **Cập nhật lần cuối** 2026-12-20
- **Owner** Người 2 · **Ưu tiên** P2 · **Cỡ** vừa/lớn · **Chờ** các PR giao diện lớn đã merge

## 1. Bối cảnh và hiện trạng

- `frontend/src/app/globals.css` khai báo `:root { color-scheme: light; --canvas, --surface, --surface-muted, --ink, --muted, --subtle, --line, --navy, --navy-deep, --accent*, --teal*, --success*, --danger*, --warning, … }`.
- Còn khoảng **157 mã màu hex viết cứng** trong các file `.css` của `frontend/src` (đếm bằng grep ngày 2026-12-20) → phải chuyển về token trước khi đảo màu.
- Editor Python (`features/sandbox/code-editor.tsx`) luôn dùng theme `oneDark`.
- Iframe Web Try it render nội dung người học (`srcDoc`), nền do mã người học quyết định.
- Biểu đồ admin: `features/admin/admin-analytics.tsx`.

## 2. Mục tiêu / Ngoài phạm vi

- **Mục tiêu:** 3 lựa chọn “Theo hệ thống / Sáng / Tối”; đạt tương phản WCAG 2.2 AA ở cả hai chế độ; không nháy sáng khi tải trang tối.
- **Ngoài phạm vi:** chủ đề màu tùy chỉnh, chế độ tương phản cao riêng, đổi màu nội dung bên trong iframe của người học.

## 3. Yêu cầu chức năng

- **FR-1** Mặc định “Theo hệ thống” (`prefers-color-scheme`); đổi thiết lập hệ điều hành khi trang đang mở → giao diện đổi theo không cần tải lại.
- **FR-2** Bộ chọn chủ đề trong `site-header.tsx` (menu tài khoản hoặc nút icon `Sun/Moon/Monitor`), dạng nhóm radio có nhãn chữ; dùng được bằng bàn phím.
- **FR-3** Lựa chọn lưu ở `localStorage` khóa `edusky:theme` (`system | light | dark`); không cần đăng nhập, không lưu server.
- **FR-4** Không nháy giao diện sáng khi tải trang ở chế độ tối (FOUC): script inline nhỏ trong `<head>` (`app/layout.tsx`) đặt `data-theme` trên `<html>` trước khi render.
- **FR-5** Mọi màu trong CSS đi qua token; chế độ tối chỉ ghi đè token trong `:root[data-theme="dark"]`, kèm `color-scheme: dark`.
- **FR-6** Editor: chế độ sáng dùng theme sáng của CodeMirror (`@uiw/react-codemirror` mặc định hoặc gói theme sáng), chế độ tối giữ `oneDark`. `[CẦN XÁC NHẬN]` hoặc giữ editor luôn tối ở cả hai chế độ.
- **FR-7** Iframe Try it: **không** chèn CSS vào tài liệu người học; khung bao iframe có viền token và nền trắng cố định để nội dung hiển thị đúng như người học viết. Ghi chú nhỏ “Kết quả hiển thị đúng như mã của bạn” khi ở chế độ tối.
- **FR-8** Biểu đồ: màu series, trục, lưới, tooltip lấy từ token (đọc `getComputedStyle` hoặc CSS biến trong SVG), vẽ lại khi đổi chủ đề.
- **FR-9** Ảnh minh họa và logo có nền trong suốt được kiểm tra ở nền tối; cần thì thêm biến thể hoặc nền nhẹ.
- **FR-10** Tôn trọng `prefers-reduced-motion`: chuyển chủ đề không có hiệu ứng chuyển màu dài (≤ 150 ms, tắt khi reduced-motion).

## 4. Thiết kế

### 4.1. Lộ trình PR (mỗi PR nhỏ, review chéo)

1. **Token hóa:** thay 157 mã hex bằng token hiện có hoặc token mới (không đổi giao diện sáng — so ảnh chụp trước/sau). Chia theo file: `globals.css` (báo Người 1), `sandbox.css`, các CSS module của Người 2; Người 1 làm `learning.css`, `roadmap.module.css`.
2. **Cơ chế chủ đề:** script `<head>`, `ThemeProvider` nhỏ (`components/theme.tsx`), bộ chọn trong header.
3. **Bảng màu tối:** giá trị token tối + kiểm tương phản.
4. **Editor, biểu đồ, iframe, ảnh.**

### 4.2. Token tối đề xuất (chốt với thiết kế)

| Token | Sáng | Tối (đề xuất) |
| --- | --- | --- |
| `--canvas` | `#f8fafc` | `#0b1220` |
| `--surface` | `#ffffff` | `#111a2b` |
| `--surface-muted` | `#eef2f6` | `#18233a` |
| `--ink` | `#132339` | `#e6edf6` |
| `--muted` | `#526279` | `#a8b6c8` |
| `--line` | `#dce4ed` | `#2a3850` |
| `--accent` | `#ff7919` | `#ff8a3d` |
| `--success` / `--danger` / `--warning` | giữ | tăng sáng để đạt 4.5:1 trên `--surface` tối |

Mọi cặp chữ/nền phải đạt ≥ 4.5:1 (chữ thường), ≥ 3:1 (chữ lớn, viền điều khiển, icon mang nghĩa).

### 4.3. Lint chống tái phát

Thêm bước trong `npm run check` (script Node nhỏ) báo lỗi khi file `.css` ngoài khối khai báo token chứa mã hex/`rgb()` mới. Cho phép danh sách ngoại lệ có chú thích.

## 5. Trường hợp biên

- `localStorage` bị chặn → dùng “Theo hệ thống”, bộ chọn vẫn đổi được trong phiên.
- Markdown bài học có bảng/blockquote/code block: kiểm ở chế độ tối.
- In trang (`@media print`) luôn dùng bảng màu sáng.
- Trang lỗi `error.tsx`, `not-found.tsx` cũng theo chủ đề.

## 6. Tiêu chí nghiệm thu

- **AC-1** Sau PR token hóa, ảnh chụp các trang chính ở chế độ sáng không khác trước (so pixel với ngưỡng nhỏ).
- **AC-2** Script lint (4.3) báo 0 mã màu cứng ngoài danh sách ngoại lệ.
- **AC-3** Tải lại trang ở chế độ tối, quay video chậm: không thấy khung sáng.
- **AC-4** Công cụ kiểm tương phản (axe DevTools) không báo lỗi contrast ở: trang chủ, đọc bài, làm bài, kết quả chấm, admin analytics — cả hai chế độ.
- **AC-5** Đổi thiết lập hệ điều hành khi đang ở “Theo hệ thống” → trang đổi ngay.
- **AC-6** Nội dung iframe Try it hiển thị giống hệt ở hai chế độ.

## 7. Kiểm thử

- E2E: Playwright `colorScheme: "dark"` và `"light"` cho 5 trang ở AC-4, chụp ảnh và chạy axe.
- `npm run check` (gồm lint màu).

## 8. Phụ thuộc và `[CẦN XÁC NHẬN]`

- Bắt đầu sau khi các PR giao diện lớn của cả hai người đã merge, để tránh xung đột CSS.
- Người 1 review bắt buộc (CSS toàn site, `site-header.tsx`, `layout.tsx`).
- `[CẦN XÁC NHẬN]` Bảng màu tối cuối cùng (thiết kế) và hành vi editor ở chế độ sáng (FR-6).
