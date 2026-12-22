# Kế hoạch giao diện – Người 2

- **Mục đích** Gom phần giao diện của B1–B14 thành một kế hoạch: bố cục từng màn, component dùng chung, responsive, trạng thái và thứ tự làm.
- **Đối tượng đọc** Người 2, Người 1 (review file chung), thiết kế, QA.
- **Cập nhật lần cuối** 2026-12-20
- **Owner** Người 2

Wireframe: [canvas “Wireframe UX Người 2 – EduSky”](https://claude.ai/artifact/Y3hSvC98WhZgmnoC2Zk3hJ) (đang ở chế độ riêng tư, cần chia sẻ trước khi gửi cho người khác). Nhãn xanh lục `B1…B14` trên wireframe trỏ về spec cùng mã trong thư mục này. Câu chữ trong wireframe là đề xuất theo spec, số liệu là ví dụ.

## 1. Nguyên tắc

- **Không làm lại giao diện đang có.** Mỗi việc chỉ thêm vào màn hiện tại; bố cục, header và màu giữ như `globals.css` (`--navy`, `--accent`, `--surface`, `--line`…).
- **Một hành động chính mỗi vùng.** Ví dụ ở màn làm bài, “Nộp bài” (nền cam) là hành động chính, còn “Chạy thử” chỉ có viền.
- **Trạng thái luôn có chữ và icon**, không chỉ dùng màu. Ví dụ “✓ Đạt”, “✕ Không đạt”, dấu `+`/`−` trong diff.
- **Nút cao tối thiểu 44 px** trên điện thoại. Focus phải nhìn thấy được. Mọi thao tác dùng được bằng bàn phím.
- **Văn bản động** (kết quả, đã sao chép, đã khôi phục) đặt trong `role="status"`. Bộ đếm lùi không được đọc lại mỗi giây.

## 2. Component dùng chung (làm trước, tái dùng nhiều nơi)

| Component | Vị trí đề xuất | Dùng ở | Ghi chú |
| --- | --- | --- | --- |
| `InlineConfirm` | `components/inline-confirm.tsx` | B1, “Đặt lại” mã Python hiện có, B6 (“Dùng mã khởi đầu”) | Thay khối `sandbox-confirm` đang viết tay. Đóng bằng `Escape`, trả focus về nút mở. File chung → báo Người 1. |
| `CopyButton` | `components/copy-button.tsx` | B8 | Người 1 cũng cần cho code block bài học → thống nhất **một** component, ai làm trước thì người kia dùng lại. |
| `StatusLine` | `components/feedback.tsx` (bổ sung) | B1, B4, B8 | Dòng `role="status"` nhỏ có sẵn style thành công/cảnh báo. |
| `SegmentedToggle` | `components/segmented-toggle.tsx` | B5 (3 chế độ xem), B9 (lọc cấp độ), B12 (chủ đề) | Nhóm nút `aria-pressed` hoặc `radiogroup`. Hỗ trợ phím mũi tên. |
| `ResultRow` | `features/sandbox/result-row.tsx` | B2, B3 | Một dòng test: icon + chữ đạt/không đạt, verdict, thời gian, phần chi tiết mở ra được. Dùng chung cho kết quả chấm và kết quả chạy thử. |
| `VerdictGuidance` | `features/sandbox/verdict-guidance.tsx` | B2, B3 | Đọc dữ liệu từ `verdictGuidance()`. |
| `Tag` cấp độ | dùng lại `status-badge` | B9, B10 | Cùng nhãn Cơ bản / Trung bình / Nâng cao như bài tập. |

## 3. Bố cục từng màn

### 3.1. Màn làm bài `/exercises/[id]` – B2, B3, B4, B6 (wireframe: *Màn làm bài – desktop* và *điện thoại*)

Thứ tự trong cột phải, từ trên xuống:

1. **Editor** (giữ nguyên). Footer đổi câu thành “Nháp tự lưu trong tab này. Đóng tab sẽ mất nháp.” kèm nút `?` mở giải thích (B6).
2. **Khối nộp bài** (mới, gom lại):
   - Hàng 1: mô tả ngắn về chạy thử, nút `Chạy thử` (viền), nút `Nộp bài` (cam, giữ `⌘/Ctrl ↵`).
   - Hàng 2, ngăn bằng đường đứt: dòng hạn mức “Còn 3/5 lượt nộp trong phút này · 1/3 bài đang chờ chấm” (B4).
   - Khi hết lượt: thay hàng 2 bằng hộp cảnh báo có bộ đếm lùi, và vô hiệu `Nộp bài`.
3. **Thông báo lỗi nộp, Tutor, Lời giải tham khảo** (giữ nguyên vị trí).
4. **Tab Kết quả / Lịch sử nộp** (giữ nguyên). Trong tab Kết quả:
   - **Kết quả chạy thử** đặt trên cùng, tiêu đề “Kết quả chạy thử · không tính điểm” (B3).
   - **Kết quả chấm** đặt dưới: hộp tóm tắt, rồi khối “Chuyện gì đã xảy ra? / Nên thử” (B2), rồi danh sách test. Test lỗi đầu tiên có viền đậm và được liên kết tới.

Trên điện thoại: đề bài thu vào `<details>` “Đề bài và ví dụ” (mở sẵn). Hai nút `Chạy thử` / `Nộp bài` chia đôi hàng, cao 48 px. Bỏ hiển thị phím tắt.

### 3.2. Try it – B1 (wireframe: *Try it – Đặt lại ví dụ*)

- Thanh công cụ: `[HTML][CSS][JS]` … `↺ Đặt lại ví dụ` · `▶ Chạy thử`. Hàng tự xuống dòng khi hẹp.
- Tab nào đã sửa thì có dấu `•` (tùy chọn, rẻ, giúp hiểu vì sao nút đặt lại sáng lên).
- `InlineConfirm` hiện ngay dưới thanh công cụ, không dùng modal.

### 3.3. Trang chủ – B7, B8, B9 (wireframe: *Trang chủ*)

Thứ tự: Hero (thêm nút `▶ Học thử 2 phút` có viền trắng, cạnh “Khám phá khóa học”) → Danh sách khóa học (giữ) → **Thẻ Mẹo hôm nay** (2 cột: chữ | code + Sao chép; trên điện thoại xếp dọc) → **Dải “Project bạn có thể làm”** (3 thẻ + “Xem tất cả”) → khối “Đọc để hiểu…” (giữ).

### 3.4. `/try` – B7 (wireframe: */try*)

Một trang cuộn có 3 khối đánh số bằng chữ: “Bước 1/3 · Đọc”, “Bước 2/3 · Thử” (WebPlayground + nhiệm vụ cụ thể), “Bước 3/3 · Đi tiếp” (nền navy, 2 nút). Không có stepper bắt bấm “Tiếp”. Header tối giản: logo và Đăng nhập.

### 3.5. `/projects` và `/projects/[slug]` – B9 (wireframe: */projects*, có thể bấm bộ lọc)

Tiêu đề → `SegmentedToggle` lọc cấp độ + số kết quả (`role="status"`) → lưới thẻ `auto-fill minmax(260px, 1fr)`. Trang chi tiết dùng lại bố cục `/try`: mô tả, các bước gợi ý, demo, nút “Bắt đầu học”. Trang chi tiết chưa vẽ wireframe vì giống `/try`.

### 3.6. `/practice/challenge` – B10, B14 (wireframe: */practice/challenge*)

Khoảng ngày của tuần → 3 thẻ cấp độ (trạng thái dạng chữ + icon: Chưa thử ○ / Đã tham gia ◐ / Hoàn thành ✓; nút “Làm bài”) → ghi chú “không hiển thị điểm” → **Bảng thành tích** (`<table>` có `caption`; dòng “Bạn” nền cam nhạt **và** chữ “(Bạn)”) → hộp giải thích cho người chưa tham gia. Thẻ rút gọn “Thử thách tuần này” đặt đầu trang `/practice`.

### 3.7. Admin duyệt – B5 (wireframe: *Admin duyệt – Khác biệt*)

Nhóm chế độ có thêm nút thứ ba “Khác biệt” → dòng tóm tắt (+/−, đổi tiêu đề, nút thay đổi trước/sau `p`/`n`) → danh sách dòng font mono, 2 cột số dòng, cột dấu, dòng xóa gạch ngang. Đoạn không đổi thu thành một hàng “··· Hiện N dòng không đổi”. Cột “Quyết định duyệt” giữ nguyên.

### 3.8. Trang tài khoản – B11, B12 (wireframe: *Tài khoản*, có thể bấm chọn chủ đề)

- **Thông báo qua email:** hai `fieldset` (Nhắc học: checkbox, chọn ngày dạng nút bật/tắt tối đa 3, chọn giờ; Tổng kết tuần: checkbox), hộp trạng thái vô hiệu, nút Lưu.
- **Giao diện:** `radiogroup` Theo hệ thống / Sáng / Tối kèm khung xem trước. Lối tắt đổi chủ đề trong menu tài khoản ở `site-header.tsx` (file chung).
- `app/account` và `features/auth/` thuộc Người 1 → Người 2 viết section thành component riêng (`features/notifications/email-preferences.tsx`, `components/theme-picker.tsx`), Người 1 gắn vào trang.

### 3.9. Chưa vẽ wireframe

- **B13 Q&A:** chờ Q4. Khi mở sẽ vẽ khối cuối trang đọc bài và `/admin/community`.
- **B6 phương án `localStorage`/server:** chỉ đổi câu chữ footer, không đổi bố cục.
- **B11 trang `/unsubscribe`:** một thẻ xác nhận giữa trang, có nút “Bật lại”.

## 4. Responsive

| Breakpoint | Màn làm bài | Trang chủ / danh sách | Admin diff |
| --- | --- | --- | --- |
| ≥ 1200 px | 2 cột: đề bài (≈ 1/3) và editor (≈ 2/3) | Lưới 3–4 thẻ | Nội dung + cột quyết định |
| 768–1199 px | 2 cột co lại; khối nộp bài tự xuống dòng | Lưới 2–3 thẻ | Cột quyết định xuống dưới |
| < 768 px | 1 cột; đề bài trong `<details>`; nút chia đôi hàng | 1 cột; hero 2 nút xếp dọc, rộng 100% | Diff cuộn ngang trong khung, không cuộn cả trang |

Kiểm ở 390×844, 768×1024, 1366×768, 1440×900 (giống B0 – C2).

## 5. Trạng thái của từng màn mới

| Màn / khối | Đang tải | Rỗng | Lỗi | Bị vô hiệu |
| --- | --- | --- | --- | --- |
| Kết quả chạy thử (B3) | “Đang chạy thử…” trên nút + dòng trạng thái | Không hiện khối | Hộp lỗi + “Kiểm tra lại”; quá 30 giây: “Chạy thử đang lâu hơn bình thường” | Khách; bài không có ví dụ công khai (có câu giải thích) |
| Dòng hạn mức (B4) | Ẩn | — | Ẩn, không chặn nộp | Hết lượt / đủ bài chờ: câu giải thích + đếm lùi |
| Diff (B5) | Skeleton 6 dòng | “Không có khác biệt nội dung.” | Dùng `ErrorState` có sẵn | Không có bản công khai: ẩn nút “Khác biệt” |
| Mẹo hôm nay (B8) | Khung giữ chỗ cố định (tránh lệch hydration) | Không render thẻ | — | — |
| `/projects` (B9) | — (dữ liệu tĩnh) | “Chưa có project ở cấp độ này.” | Ảnh lỗi: nền + tiêu đề | — |
| Thử thách (B10) | `LoadingState` | “Thử thách tuần này đang được chuẩn bị” | `ErrorState` + Thử lại | — |
| Bảng thành tích (B14) | Skeleton bảng | “Chưa có ai trên bảng tuần này.” | `ErrorState` | — |
| Email (B11) | Skeleton form | — | Lỗi lưu: `role="alert"`, giữ lựa chọn | Email chưa xác minh; máy chủ tắt gửi mail |

## 6. Thứ tự làm giao diện

1. **Đợt 1:** `InlineConfirm` → B1 → `ResultRow` + `VerdictGuidance` → B2 → khối nộp bài mới + kết quả chạy thử (B3, sau khi backend B3 xong).
2. **Đợt 2:** dòng hạn mức (B4) → `SegmentedToggle` → diff (B5) → câu chữ và cảnh báo nháp (B6).
3. **Đợt 3:** `CopyButton` (thống nhất với Người 1) → B8 → B7 (`/try`, nút hero) → B9 → B10 → B11 (component, Người 1 gắn) → B14 → B12 cuối cùng (sau khi các PR giao diện lớn đã merge).

Mỗi bước là một PR riêng như checklist kế hoạch. PR có đổi giao diện phải kèm ảnh chụp desktop và điện thoại.

## 7. Cần xác nhận `[CẦN XÁC NHẬN]`

- Ai làm `CopyButton` và `InlineConfirm` (component chung trong `components/`)?
- Có thêm mục “Project mẫu” vào menu chính không, hay chỉ vào từ trang chủ (B9)?
- Editor ở chế độ sáng có đổi sang theme sáng không (B12 – FR-6)?
- Thiết kế duyệt lại bảng màu tối và màu nền dòng diff.
