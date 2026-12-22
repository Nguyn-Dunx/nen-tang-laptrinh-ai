# B11 – Email nhắc học và tổng kết tuần

- **Mục đích** Người học tự chọn nhận email nhắc học và bản tổng kết tiến độ tuần, với mặc định tắt, tần suất thấp và hủy dễ dàng.
- **Đối tượng đọc** Người 2, Người 1 (review module `identity`), vận hành, PO.
- **Cập nhật lần cuối** 2026-12-20
- **Owner** Người 2 · **Ưu tiên** P1 · **Cỡ** vừa/lớn · **Chờ** Q3, SMTP thật; phần mục tiêu tuần chờ A8

## 1. Bối cảnh và hiện trạng

- Gửi mail hiện chỉ có `identity/AccountActionMail.java` (xác minh email, đặt lại mật khẩu) dùng `JavaMailSender`; bật bằng `AUTH_MAIL_ENABLED` (mặc định `false`), người gửi `AUTH_MAIL_FROM` (`application.yml`).
- Trang tài khoản: `app/account/page.tsx` (component trong `features/auth/` – Người 1).
- Dữ liệu tiến độ bài học ở module `learning` (Người 1); bài nộp ở `submission` (Người 2).
- Chưa có bảng tùy chọn thông báo, chưa có cơ chế hủy đăng ký.

## 2. Mục tiêu / Ngoài phạm vi

- **Mục tiêu:** hai loại email tùy chọn: (1) nhắc học, (2) tổng kết tuần; trang cài đặt; liên kết hủy một chạm; gửi an toàn, không trùng.
- **Ngoài phạm vi:** email marketing, thông báo đẩy/in-app, SMS, mẫu HTML phức tạp, mục tiêu tuần (thuộc A8 – Người 1; chỉ thêm khối hiển thị khi A8 có API).

## 3. Yêu cầu chức năng

- **FR-1** Cả hai loại **tắt mặc định** cho mọi tài khoản, kể cả tài khoản mới.
- **FR-2** Mục “Thông báo qua email” trong trang tài khoản:
  - Nhắc học: bật/tắt; chọn tối đa 3 ngày trong tuần; chọn giờ (theo giờ, 06:00–21:00).
  - Tổng kết tuần: bật/tắt; gửi sáng thứ Hai 08:00.
  - Giờ yên lặng cố định 21:00–06:00 `Asia/Ho_Chi_Minh` (không gửi trong khung này) — có thể đổi theo Q3.
- **FR-3** Chỉ tài khoản đã xác minh email mới bật được; chưa xác minh → điều khiển bị vô hiệu với liên kết “Xác minh email”.
- **FR-4** Khi `AUTH_MAIL_ENABLED=false` (hoặc cờ riêng của tính năng tắt), điều khiển bị vô hiệu với “Tính năng email đang tạm ngưng.”
- **FR-5** Nhắc học **không gửi** nếu trong 24 giờ trước người học đã có hoạt động học (mở/hoàn thành bài, nộp bài).
- **FR-6** Tổng kết tuần gồm: số bài học hoàn thành, số bài tập đạt, bài nên học tiếp (dùng “Tiếp tục học” hiện có), trạng thái thử thách tuần (nếu B10 đã có). Tuần không có hoạt động → gửi câu ngắn khích lệ, không liệt kê số 0, hoặc bỏ qua theo Q3.
- **FR-7** Mỗi email có liên kết “Hủy nhận loại email này” (không cần đăng nhập, token riêng) và header `List-Unsubscribe` + `List-Unsubscribe-Post: List-Unsubscribe=One-Click`.
- **FR-8** Hủy qua liên kết tắt đúng loại email đó ngay lập tức và hiện trang xác nhận có nút “Bật lại” (cần đăng nhập).
- **FR-9** Tần suất tối đa: nhắc học ≤ 3 email/tuần, tổng kết ≤ 1 email/tuần cho mỗi người (giá trị cuối theo Q3).
- **FR-10** Không gửi trùng: mỗi (tài khoản, loại, chu kỳ) gửi tối đa một lần dù nhiều instance chạy job.

## 4. Thiết kế

### 4.1. Dữ liệu – migration `V<next>__add_email_notifications.sql`

```sql
CREATE TABLE notification_preference (
    account_id bigint PRIMARY KEY REFERENCES account (id) ON DELETE CASCADE,
    reminder_enabled boolean NOT NULL DEFAULT false,
    reminder_days smallint[] NOT NULL DEFAULT '{}',   -- ISO 1..7
    reminder_hour smallint CHECK (reminder_hour BETWEEN 6 AND 20),
    digest_enabled boolean NOT NULL DEFAULT false,
    unsubscribe_token text NOT NULL UNIQUE,
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE notification_delivery (
    account_id bigint NOT NULL REFERENCES account (id) ON DELETE CASCADE,
    kind text NOT NULL CHECK (kind IN ('REMINDER', 'DIGEST')),
    period_key text NOT NULL,          -- ví dụ 2026-12-21 hoặc 2026-W52
    status text NOT NULL CHECK (status IN ('SENT', 'SKIPPED', 'FAILED')),
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (account_id, kind, period_key)
);
```

`unsubscribe_token`: chuỗi ngẫu nhiên 32 byte (base64url), chỉ lưu dạng băm nếu theo quy ước của `identity` cho token khác `[CẦN XÁC NHẬN]`.

### 4.2. Gửi

- Job `@Scheduled` mỗi 15 phút, chạy ở **một** profile (đề xuất `worker`), chọn người cần gửi trong khung giờ hiện tại, `INSERT … ON CONFLICT DO NOTHING` vào `notification_delivery` trước khi gửi để chặn trùng (FR-10).
- Gửi qua lớp mới trong `identity` (cạnh `AccountActionMail`, tái dùng cấu hình `JavaMailSender`, `AUTH_MAIL_FROM`) → **Người 1 review**.
- Dữ liệu tổng kết: gọi service đọc của `learning` (Người 1 cung cấp hàm/endpoint nội bộ) và truy vấn `submission`.
- Mẫu email: văn bản thuần + HTML tối giản, tiếng Việt có dấu, không ảnh theo dõi, không pixel mở thư.

### 4.3. API

| Method | Path | Mô tả |
| --- | --- | --- |
| `GET` | `/api/v1/me/notification-preferences` | Trả tùy chọn + `mailAvailable`. |
| `PUT` | `/api/v1/me/notification-preferences` | Cập nhật; kiểm tra FR-3, giá trị ngày/giờ. |
| `POST` | `/api/v1/notifications/unsubscribe` | Body `{ token, kind }`; công khai; rate limit theo IP; trả `204` kể cả token sai (không lộ thông tin). |

Trang `app/unsubscribe/page.tsx` đọc `token`, `kind` từ query, gọi API bằng **POST** (không hủy bằng GET để tránh trình quét link tự hủy).

## 5. Trường hợp biên

- SMTP lỗi: ghi `FAILED`, không retry quá 1 lần trong cùng chu kỳ; log có request id, không log địa chỉ email đầy đủ.
- Người dùng đổi email/khóa tài khoản: job bỏ qua tài khoản bị khóa hoặc chưa xác minh.
- Đổi giờ giữa chu kỳ đã gửi: không gửi lại trong cùng `period_key`.
- Tài khoản bị xóa: `ON DELETE CASCADE`.

## 6. Tiêu chí nghiệm thu

- **AC-1** Tài khoản mới có `reminder_enabled = false`, `digest_enabled = false`.
- **AC-2** Bật nhắc học thứ Hai/Tư 19:00; với 3 instance job chạy song song, mỗi ngày đó gửi đúng 1 email (kiểm bằng `notification_delivery` + SMTP giả, ví dụ GreenMail/Mailpit).
- **AC-3** Không có email nào được gửi trong 21:00–06:00.
- **AC-4** Bấm liên kết hủy → loại email đó tắt; chu kỳ kế tiếp không gửi.
- **AC-5** Email có header `List-Unsubscribe` và `List-Unsubscribe-Post`.
- **AC-6** Người dùng có hoạt động trong 24 giờ không nhận nhắc học.

## 7. Kiểm thử

- Backend: integration với SMTP giả và DB kiểm thử; test múi giờ (đặt đồng hồ `Clock` cố định); `spotless:apply`, `verify`.
- Frontend: form cài đặt (bàn phím, trạng thái vô hiệu FR-3/FR-4); trang hủy.
- Staging: gửi thật tới hộp thư nhóm, kiểm SPF/DKIM không bị đánh spam.

## 8. Phụ thuộc và `[CẦN XÁC NHẬN]`

- **Q3** Email gửi từ địa chỉ/nhà cung cấp nào, tần suất tối đa, cách hủy (FR-7/FR-9 là đề xuất).
- SMTP thật trên staging/production (hiện mặc định tắt).
- A8 (mục tiêu tuần, Người 1) cho khối mục tiêu trong tổng kết.
- Người 1 review mọi thay đổi trong `identity`, `learning` và trang tài khoản.
