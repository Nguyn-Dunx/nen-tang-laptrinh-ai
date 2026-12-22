# B9 – Góc project mẫu

- **Mục đích** Cho người mới thấy sản phẩm cụ thể có thể làm được sau một khóa học, kèm đường bắt đầu.
- **Đối tượng đọc** Người 2, reviewer, nhóm biên tập.
- **Cập nhật lần cuối** 2026-12-20
- **Owner** Người 2 · **Ưu tiên** Thử nhanh · **Cỡ** nhỏ/vừa

## 1. Bối cảnh và hiện trạng

- Chưa có trang hoặc khu vực trưng bày project.
- Có sẵn `WebPlayground` chạy HTML/CSS/JS trong iframe `sandbox="allow-scripts"`, `referrerPolicy="no-referrer"` (`features/playground/web-playground.tsx`, `preview-document.ts`) — dùng được để demo project Web.
- Kế hoạch: nội dung do nhóm biên soạn, **chưa mở upload**.

## 2. Mục tiêu / Ngoài phạm vi

- **Mục tiêu:** trang `/projects` và một dải xem trước 3 project trên trang chủ; mỗi project gắn với khóa/bài giúp bắt đầu.
- **Ngoài phạm vi:** người học tải project lên, bình chọn, bình luận, backend lưu project, project Python chạy được trên trang.

## 3. Yêu cầu chức năng

- **FR-1** Mỗi project có: `slug`, tiêu đề, mô tả (≤ 200 ký tự), cấp độ (Cơ bản/Trung bình/Nâng cao — dùng cùng nhãn với bài tập), kỹ năng (tối đa 4 thẻ), ảnh minh họa có `alt`, liên kết “Bắt đầu từ bài…” (khóa + bài), và tùy chọn `demo: WebSource` (HTML/CSS/JS).
- **FR-2** `/projects` hiển thị lưới thẻ, lọc theo cấp độ (nhóm nút `aria-pressed`, không cần backend).
- **FR-3** Trang chi tiết `/projects/[slug]`: mô tả, các bước gợi ý (3–6 bước), demo (nếu có) qua `WebPlayground` khởi tạo bằng `demo`, nút “Bắt đầu học” tới bài liên kết.
- **FR-4** Trang chủ có dải “Project bạn có thể làm” với 3 project được đánh dấu `featured`, liên kết “Xem tất cả”.
- **FR-5** Demo chỉ chạy khi người dùng bấm “Chạy thử” (không tự chạy script lúc tải trang).
- **FR-6** Slug không tồn tại → trang 404 hiện có (`app/not-found.tsx`).

## 4. Thiết kế

- Dữ liệu tĩnh `features/projects/sample-projects.ts`; ảnh trong `frontend/public/projects/` (WebP, ≤ 150 KB mỗi ảnh, rộng 1200 px) — thư mục `public/` chưa tồn tại, tạo mới.
- Route: `app/projects/page.tsx`, `app/projects/[slug]/page.tsx`, `generateStaticParams` từ danh sách tĩnh.
- Component: `features/projects/project-card.tsx`, `project-detail.tsx`; CSS module riêng.
- Thêm mục “Project mẫu” vào điều hướng chính (`site-header.tsx` là file chung → báo Người 1) `[CẦN XÁC NHẬN]` có cần mục menu không, hay chỉ vào từ trang chủ.

## 5. Trường hợp biên

- Ảnh lỗi tải → hiện khung nền với tiêu đề project (không icon ảnh vỡ).
- Bài liên kết bị gỡ xuất bản → test tĩnh phát hiện; lúc chạy, nút dẫn tới trang khóa học thay vì bài.
- Demo nặng (vòng lặp vô hạn trong JS) → chỉ ảnh hưởng iframe; nội dung demo được review trong PR.

## 6. Tiêu chí nghiệm thu

- **AC-1** Lúc ra mắt có ≥ 4 project, ≥ 2 có demo chạy được.
- **AC-2** Mỗi thẻ và trang chi tiết có liên kết tới khóa/bài đang công khai.
- **AC-3** Lọc theo cấp độ dùng được bằng bàn phím; số kết quả được thông báo (`aria-live`).
- **AC-4** Lighthouse trang `/projects`: Accessibility ≥ 95; mọi ảnh có `alt` mô tả.
- **AC-5** Không có chức năng upload hay form gửi project.

## 7. Kiểm thử

- Unit: `sample-projects.test.mjs` kiểm slug duy nhất, trường bắt buộc, ảnh tồn tại trong `public/projects/`, cấp độ hợp lệ.
- Tay: 390 px, bàn phím. `npm run check`.

## 8. Phụ thuộc

`[CẦN XÁC NHẬN]` Nhóm biên tập cung cấp nội dung và ảnh 4 project đầu.
