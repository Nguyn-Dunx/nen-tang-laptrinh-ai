# B8 – Mẹo code trong ngày

- **Mục đích** Một thẻ nội dung ngắn thay đổi theo ngày, tạo lý do quay lại và dẫn tới bài học liên quan.
- **Đối tượng đọc** Người 2, reviewer, nhóm biên tập.
- **Cập nhật lần cuối** 2026-12-20
- **Owner** Người 2 · **Ưu tiên** Thử nhanh · **Cỡ** nhỏ

## 1. Bối cảnh và hiện trạng

- Trang chủ (`features/courses/course-catalog.tsx`, client component) có hero, danh sách khóa, khối “Đọc để hiểu. Viết để nhớ.”. Chưa có nội dung luân phiên.
- Không có thông báo đẩy và không cần thêm (kế hoạch ghi rõ).

## 2. Mục tiêu / Ngoài phạm vi

- **Mục tiêu:** thẻ “Mẹo hôm nay” trên trang chủ; nội dung do nhóm biên tập soạn trong repo; luân phiên tự động theo ngày.
- **Ngoài phạm vi:** CMS/admin UI để sửa mẹo, thông báo đẩy, email, cá nhân hóa, lưu trữ mẹo đã xem.

## 3. Yêu cầu chức năng

- **FR-1** Thẻ đặt giữa danh sách khóa học và khối “Đọc để hiểu. Viết để nhớ.”, tiêu đề “Mẹo hôm nay” + ngày (định dạng `vi-VN`).
- **FR-2** Mỗi mẹo gồm: tiêu đề (≤ 60 ký tự), giải thích (≤ 280 ký tự), đoạn code (≤ 12 dòng), ngôn ngữ (`python | html | css | javascript`), liên kết bài liên quan (tùy chọn).
- **FR-3** Chọn mẹo theo ngày lịch ở múi giờ `Asia/Ho_Chi_Minh`: `index = soNgayTuMoc % tips.length`. Cùng ngày thì mọi người thấy cùng mẹo.
- **FR-4** Nút “Sao chép code” có phản hồi “Đã sao chép” / “Không sao chép được” trong `role="status"`.
- **FR-5** Nếu mẹo có `html|css|javascript`, có thêm “Thử ngay” mở `WebCodeExample` tại chỗ.
- **FR-6** Liên kết bài liên quan dẫn tới bài đã công khai; nếu không có liên kết thì ẩn.
- **FR-7** Danh sách mẹo rỗng → không render thẻ (không hiện khung trống).

## 4. Thiết kế

- Dữ liệu: `features/courses/daily-tips.ts` export `dailyTips: DailyTip[]` (tối thiểu 14 mẹo lúc ra mắt).
- Hàm thuần `pickDailyTip(tips, date, timeZone = "Asia/Ho_Chi_Minh")` (dùng `Intl.DateTimeFormat` lấy năm/tháng/ngày rồi tính số ngày từ mốc 2026-01-01).
- Component `features/courses/daily-tip-card.tsx`. Tính ngày sau khi mount (hoặc dùng `useSyncExternalStore` với snapshot server = ô trống có kích thước cố định) để tránh lệch hydration khi máy chủ và trình duyệt khác ngày.
- Code hiển thị trong `<pre><code>` font mono; không thêm thư viện highlight (B-copy/highlight của bài học thuộc Người 1; khi họ có component chung thì dùng lại).
- Quy trình biên tập: thêm mẹo bằng PR, người review kiểm tra chính tả và code chạy được.

## 5. Trường hợp biên

- Người dùng mở trang lúc 23:59 và để qua ngày: giữ mẹo đã hiện cho tới khi tải lại (không tự nhảy).
- Clipboard API không khả dụng (HTTP, quyền bị chặn) → hiện “Không sao chép được, hãy chọn và sao chép thủ công.”
- Liên kết tới bài bị gỡ xuất bản → test tĩnh phát hiện (mục 7) chứ không kiểm lúc chạy.

## 6. Tiêu chí nghiệm thu

- **AC-1** `pickDailyTip` trả cùng mẹo cho `2026-12-20T00:10+07:00` và `2026-12-20T23:50+07:00`, và mẹo khác cho ngày kế tiếp (khi có ≥ 2 mẹo).
- **AC-2** Không có cảnh báo hydration trong console khi tải trang chủ.
- **AC-3** Sao chép code bằng bàn phím (Tab → Enter) cho kết quả đúng nội dung đoạn code, không kèm số dòng.
- **AC-4** Thẻ không làm trang chủ cuộn ngang ở 390 px (code dài cuộn ngang bên trong thẻ).

## 7. Kiểm thử

- Unit `features/courses/daily-tips.test.mjs`: AC-1; kiểm mỗi mẹo đủ trường, đúng giới hạn độ dài, `language` hợp lệ, slug liên kết đúng định dạng.
- `npm run check`.

## 8. Phụ thuộc

Không chặn. `[CẦN XÁC NHẬN]` Nhóm biên tập cung cấp 14 mẹo đầu tiên.
