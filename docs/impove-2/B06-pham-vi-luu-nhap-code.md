# B6 – Làm rõ phạm vi lưu nháp code

- **Mục đích** Người học hiểu nháp code được giữ ở đâu, bao lâu, và chỉ bị cảnh báo khi rời trang nếu thật sự có thể mất mã.
- **Đối tượng đọc** Người 2, reviewer, QA.
- **Cập nhật lần cuối** 2026-12-20
- **Owner** Người 2 · **Ưu tiên** P1 · **Cỡ** nhỏ/vừa · **Chờ** Q1

## 1. Bối cảnh và hiện trạng

- `frontend/src/features/sandbox/use-draft-code.ts`:
  - Khóa `edusky:exercise:{exerciseId}:user:{userId}` hoặc `…:guest`.
  - Ghi vào `sessionStorage` **và** `memoryDrafts` (Map trong bộ nhớ module); nếu `sessionStorage` lỗi (chế độ riêng tư, bị chặn, đầy) thì chỉ còn bộ nhớ.
  - Đọc theo thứ tự: user session → user memory → guest session → guest memory → `starterCode`.
  - Sự kiện `edusky-session-reset` (đăng xuất) xóa nháp trong bộ nhớ (giữ nháp khách nếu `preserveGuest`).
- `exercise-workspace.tsx`: footer “Bản nháp trong tab này”; khách thấy “Bản nháp được giữ trong tab này khi bạn đăng nhập.”
- Không có cảnh báo `beforeunload` ở màn bài tập (bàn tác giả đã có: `server-lesson-desk.tsx`, `author-workspace.tsx`).

Hệ quả thực tế:

| Tình huống | `sessionStorage` hoạt động | `sessionStorage` lỗi |
| --- | --- | --- |
| Tải lại trang (F5) | Giữ nháp | **Mất** (Map bị xóa khi tải lại) |
| Chuyển trang trong app (client nav) | Giữ | Giữ |
| Đóng tab / mở bài ở tab mới | **Mất** / không thấy | **Mất** |
| Đăng xuất | Nháp user trong `sessionStorage` còn nhưng không đọc được bằng khóa khách | Mất |

## 2. Mục tiêu / Ngoài phạm vi

- **Mục tiêu:** câu chữ đúng với hành vi; cảnh báo rời trang chỉ trong các ô “Mất” mà trình duyệt có thể chặn được.
- **Ngoài phạm vi:** đồng bộ nháp lên server (chỉ làm nếu Q1 chọn “server” — khi đó tách thành spec mới có API và migration).

## 3. Yêu cầu chức năng (áp dụng cho phương án mặc định “tab”)

- **FR-1** Hook trả thêm trạng thái lưu: `persistence: "session" | "memory"` — `"memory"` khi lần ghi `sessionStorage` gần nhất thất bại.
- **FR-2** Footer editor:
  - `session`: “Nháp tự lưu trong tab này. Đóng tab sẽ mất nháp.” kèm nút thông tin (`?`) mở giải thích ngắn: tải lại trang vẫn giữ; mở tab khác, đóng tab hoặc đăng xuất thì không giữ.
  - `memory`: “Trình duyệt chặn lưu nháp. Tải lại hoặc đóng trang sẽ mất mã.” với icon cảnh báo, `role="status"`.
- **FR-3** Cảnh báo `beforeunload` chỉ bật khi **cả hai** điều kiện đúng:
  1. `persistence === "memory"`, và
  2. `code !== starterCode` và `code` khác mã của bài nộp gần nhất (nếu có).
- **FR-4** Không cảnh báo khi `persistence === "session"` (vì F5 vẫn giữ; trình duyệt không phân biệt được đóng tab với tải lại, cảnh báo sẽ gây hiểu nhầm).
- **FR-5** Câu nhắc cho khách: “Nháp được giữ trong tab này khi bạn đăng nhập. Đóng tab sẽ mất nháp.”
- **FR-6** Khi có nháp khác mã khởi đầu lúc mở bài, hiện dòng nhỏ “Đã khôi phục nháp trong tab này.” với nút “Dùng mã khởi đầu” (tái dùng hộp xác nhận “Đặt lại” hiện có).

## 4. Thiết kế theo kết quả Q1

| Q1 chọn | Thay đổi |
| --- | --- |
| **Tab (mặc định, giữ như hiện tại)** | FR-1…FR-6 như trên. |
| Trình duyệt (`localStorage`) | Đổi nơi lưu sang `localStorage` với trường `savedAt`, xóa nháp quá `N` ngày khi mở bài; khóa vẫn theo user/khách; đăng xuất phải xóa nháp user trong `localStorage` (bảo mật máy dùng chung). Câu chữ: “Nháp lưu trên trình duyệt này trong {N} ngày.” FR-3 chỉ còn trường hợp `localStorage` lỗi. |
| Server | Ngoài phạm vi spec này; viết spec riêng (API `PUT /exercises/{id}/draft`, migration, giới hạn kích thước theo `code_size_max_bytes`). |

## 5. Trường hợp biên

- `sessionStorage` đầy (`QuotaExceededError`) giữa chừng → chuyển sang `memory`, footer cập nhật ngay.
- Nhiều tab cùng bài: mỗi tab có `sessionStorage` riêng; không đồng bộ (đúng với câu chữ “trong tab này”).
- Bấm “Nộp bài” rồi rời trang: mã đã nằm trong bài nộp → không cảnh báo (điều kiện 2 của FR-3).

## 6. Tiêu chí nghiệm thu

- **AC-1** Trình duyệt thường: sửa mã → F5 → mã còn; không có hộp thoại rời trang.
- **AC-2** Giả lập `sessionStorage.setItem` ném lỗi: footer hiện câu cảnh báo; sửa mã → F5 → trình duyệt hiện hộp thoại rời trang.
- **AC-3** Ở AC-2, nếu mã bằng mã khởi đầu hoặc bằng mã vừa nộp → không có hộp thoại.
- **AC-4** Không có câu chữ nào trên màn bài tập ngụ ý lưu qua thiết bị hoặc phiên trình duyệt khác.

## 7. Kiểm thử

- Unit: tách hàm thuần `shouldWarnOnLeave({ persistence, code, starterCode, lastSubmitted })` + test.
- E2E: AC-1; AC-2 bằng `page.addInitScript` ghi đè `Storage.prototype.setItem`.
- `npm run check`, `npm run e2e`.

## 8. Phụ thuộc và `[CẦN XÁC NHẬN]`

- **Q1** Nháp lưu trong tab, trình duyệt hay server? Bao lâu? Spec viết sẵn cho phương án “tab”; nếu Q1 khác, cập nhật mục 3–4 trước khi code.
