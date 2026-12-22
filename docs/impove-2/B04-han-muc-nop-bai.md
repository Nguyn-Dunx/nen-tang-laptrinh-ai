# B4 – Hiện hạn mức nộp bài

- **Mục đích** Người học biết còn bao nhiêu lượt nộp và khi nào được nộp tiếp, trước khi chạm giới hạn.
- **Đối tượng đọc** Người 2, reviewer backend, QA.
- **Cập nhật lần cuối** 2026-12-20
- **Owner** Người 2 · **Ưu tiên** P1 · **Cỡ** vừa · **Chờ** Q2

## 1. Bối cảnh và hiện trạng

- `SubmissionService.submit` áp hai giới hạn:
  1. **Theo cửa sổ thời gian:** `SubmissionRateLimiter.allow(userId, submit_rate_max, submit_rate_window_seconds)` → `RedisWindowRateLimiter.allow` (mặc định 5 lượt / 60 giây). Đây là **cửa sổ cố định**: khóa `sandbox:rate:{userId}:{floor(epoch / window)}`, `INCR` + `EXPIRE`. Vượt → `429 RATE_LIMITED`.
  2. **Theo số bài đang chờ:** `countPendingForUser(userId) >= max_pending_per_user` (mặc định 3) → `429 TOO_MANY_PENDING_SUBMISSIONS`.
- `RedisWindowRateLimiter` chỉ có `allow` (tăng bộ đếm rồi so sánh); không có cách đọc mà không trừ lượt.
- Frontend (`exercise-workspace.tsx`) không hiện hạn mức; lỗi 429 chỉ hiện thông điệp chung qua `getErrorMessage`.

## 2. Mục tiêu / Ngoài phạm vi

- **Mục tiêu:** backend trả con số authoritative; UI hiển thị và cập nhật sau mỗi lần nộp; giải thích rõ khi hết lượt.
- **Ngoài phạm vi:** đổi thuật toán sang sliding window; hạn mức theo ngày; tự tính ở frontend từ lịch sử (cấm).

## 3. Yêu cầu chức năng

- **FR-1** Endpoint đọc hạn mức không làm thay đổi bộ đếm.
- **FR-2** Phản hồi gồm cả hai loại giới hạn; UI hiển thị loại nào theo quyết định Q2.
- **FR-3** Dòng hạn mức đặt dưới nút “Nộp bài”, ví dụ: “Còn 3/5 lượt nộp trong phút này” và, khi có bài chờ, “2/3 bài đang chờ chấm”.
- **FR-4** Hết lượt theo cửa sổ: nút “Nộp bài” bị vô hiệu, hiện “Bạn đã dùng hết 5 lượt nộp. Có thể nộp lại sau {n} giây.” với bộ đếm lùi cập nhật mỗi giây; tới 0 thì tự gọi lại endpoint.
- **FR-5** Đủ số bài chờ: nút bị vô hiệu với “Đang có 3 bài chờ chấm. Hãy đợi một bài chấm xong.”; cập nhật khi một bài chuyển `DONE/FAILED`.
- **FR-6** UI gọi lại endpoint sau mỗi lần nộp (thành công hoặc `429`) và khi một bài đang theo dõi kết thúc.
- **FR-7** Khi `submit` trả `429`, phản hồi lỗi kèm header `Retry-After` (giây) để UI dùng nếu chưa kịp đọc endpoint.
- **FR-8** Khách (chưa đăng nhập) không gọi endpoint, không hiện dòng hạn mức.
- **FR-9** Endpoint lỗi (Redis không sẵn sàng): ẩn dòng hạn mức, không chặn nút “Nộp bài” (backend vẫn là nơi quyết định).

## 4. Thiết kế

### 4.1. Backend

- `RedisWindowRateLimiter` thêm:
  ```java
  public WindowUsage peek(String bucket, long maxRequests, long windowSeconds)
  // record WindowUsage(long used, long limit, long remaining, Instant resetAt)
  ```
  Đọc `GET bucket:window` (không `INCR`); `resetAt = (window + 1) * windowSeconds`. Thêm một biến thể `acquire` trả cả `WindowUsage` để `submit` dùng mà không phải gọi Redis hai lần (giữ `allow` cho các nơi khác đang dùng).
- `SubmissionRateLimiter` thêm `peek(userId, max, window)`.
- `SubmissionService.quota()`:
  ```json
  {
    "rate": { "limit": 5, "remaining": 3, "windowSeconds": 60, "resetAt": "2026-12-20T10:01:00Z" },
    "pending": { "limit": 3, "current": 1 }
  }
  ```
- Endpoint: `GET /api/v1/submissions/quota` (đăng nhập bắt buộc). Header `Cache-Control: no-store`.
- `429` từ `submit`: thêm `Retry-After` qua `ApiException` (cần cơ chế header trong `ApiExceptionHandler` — kiểm tra trước, nếu chưa có thì thêm trường tùy chọn).
- Cập nhật `openapi.yaml`, chạy `npm run api:generate`.

### 4.2. Frontend

- `features/sandbox/use-submission-quota.ts`: `useQuery(["submission-quota", userId])`, `enabled: !!userId`, invalidate ở FR-6.
- Component `SubmissionQuota` trong `exercise-workspace.tsx` (cạnh `sandbox-submit-row`), `aria-live="polite"` chỉ cho câu thay đổi trạng thái (hết lượt/được nộp lại), không đọc lại mỗi giây đếm lùi.
- Bộ đếm lùi dựa trên `resetAt` và đồng hồ client; lệch giờ được bù bằng cách gọi lại endpoint khi về 0.

## 5. Trường hợp biên

- Cửa sổ cố định: người dùng có thể nộp 5 lượt cuối phút này và 5 lượt đầu phút sau — UI vẫn đúng vì đọc từ backend.
- Admin đổi `submit_rate_max` giữa chừng: lần đọc sau phản ánh giá trị mới.
- Bộ đếm Redis vượt `limit` (do các lượt bị từ chối vẫn `INCR`): `remaining = max(0, limit - used)`.
- Mở nhiều tab: mỗi tab cập nhật khi focus lại (`refetchOnWindowFocus`).

## 6. Tiêu chí nghiệm thu

- **AC-1** Gọi `GET /submissions/quota` 20 lần liên tiếp không làm giảm `remaining`.
- **AC-2** Sau 2 lần nộp trong cùng cửa sổ, `remaining` giảm đúng 2; UI hiển thị “Còn 3/5”.
- **AC-3** Ở lần nộp thứ 6, nút bị vô hiệu trước khi bấm và hiện thời gian chờ; khi hết giờ, nút bật lại mà không cần tải trang.
- **AC-4** Phản hồi `429 RATE_LIMITED` có header `Retry-After` hợp lệ.
- **AC-5** Không có mã frontend nào suy ra số lượt từ lịch sử nộp.

## 7. Kiểm thử

- Backend: unit cho `peek` (key không tồn tại → `used = 0`); integration với Redis kiểm thử cho AC-1, AC-2, AC-4. `spotless:apply`, `verify`.
- Frontend: unit cho hàm định dạng câu hạn mức; e2e nộp liên tiếp tới giới hạn.

## 8. Phụ thuộc và `[CẦN XÁC NHẬN]`

- **Q2** Hiển thị theo cửa sổ thời gian, số bài đang chờ hay cả hai? API trả cả hai để quyết định chỉ còn ở UI.
- `RedisWindowRateLimiter` nằm ở `common`, được dùng ở nơi khác (đăng nhập, tutor…): chỉ **thêm** phương thức, không đổi hành vi `allow`.
- Nếu B3 đã merge, cân nhắc trả thêm `trial` trong cùng endpoint. `[CẦN XÁC NHẬN]`
