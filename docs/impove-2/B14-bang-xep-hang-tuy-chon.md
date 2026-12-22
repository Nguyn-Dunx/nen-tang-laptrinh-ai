# B14 – Bảng xếp hạng tùy chọn

- **Mục đích** Người học *chủ động* tham gia bảng thành tích của thử thách tuần bằng biệt danh, không khuyến khích nộp bài dồn dập.
- **Đối tượng đọc** Người 2, PO, reviewer backend.
- **Cập nhật lần cuối** 2026-12-20
- **Owner** Người 2 · **Ưu tiên** P2 · **Cỡ** vừa · **Chờ** B10, Q5

## 1. Bối cảnh và hiện trạng

- B10 cung cấp `weekly_challenge` và trạng thái “Đã tham gia/Hoàn thành” theo tuần.
- Chưa có hồ sơ công khai hay biệt danh; tài khoản hiện chỉ có email/tên (module `identity`, Người 1).

## 2. Mục tiêu / Ngoài phạm vi

- **Mục tiêu:** bảng theo tuần cho thử thách; opt-in; biệt danh; rời bảng bất kỳ lúc nào.
- **Ngoài phạm vi:** bảng toàn thời gian, xếp theo số bài nộp/điểm tích lũy/tốc độ, hồ sơ công khai, huy hiệu, phần thưởng.

## 3. Yêu cầu chức năng

- **FR-1** Mặc định **không tham gia**. Trang thử thách có nút “Tham gia bảng thành tích” mở hộp giải thích: sẽ hiển thị gì (biệt danh, số cấp độ hoàn thành trong tuần), không hiển thị gì (email, tên thật, số lần nộp, mã nguồn).
- **FR-2** Tham gia cần biệt danh 3–20 ký tự (chữ, số, `_`, `-`, có dấu tiếng Việt), duy nhất không phân biệt hoa thường, qua bộ lọc từ cấm; đổi tối đa 1 lần/30 ngày.
- **FR-3** Tiêu chí xếp hạng (đề xuất, chờ Q5): số cấp độ **Hoàn thành** trong tuần (0–3), ưu tiên cấp cao hơn khi bằng nhau (HARD > MEDIUM > EASY). **Không** dùng số lần nộp, điểm số chi tiết, hay thời điểm hoàn thành để xếp.
- **FR-4** Người bằng hạng hiển thị cùng thứ hạng (xếp hạng kiểu `1, 1, 3`), sắp phụ theo biệt danh A→Z chỉ để hiển thị ổn định.
- **FR-5** Bảng hiện tối đa 50 người đầu và luôn hiện dòng của chính người xem (nếu đã tham gia), được đánh dấu bằng chữ “Bạn”.
- **FR-6** “Rời bảng thành tích”: biến mất khỏi mọi bảng (kể cả tuần cũ) ngay lập tức; biệt danh được giải phóng sau 30 ngày.
- **FR-7** Admin ẩn được một biệt danh vi phạm (người đó bị buộc đổi biệt danh trước khi xuất hiện lại); ghi nhật ký.
- **FR-8** Bảng chỉ tính bài nộp chính thức, không tính chạy thử (B3).
- **FR-9** Tuần chưa có người tham gia → “Chưa có ai trên bảng tuần này.” kèm lời mời làm thử thách (không phải lời mời tham gia bảng).

## 4. Thiết kế

### 4.1. Dữ liệu – migration `V<next>__add_leaderboard_profiles.sql`

```sql
CREATE TABLE leaderboard_profile (
    account_id bigint PRIMARY KEY REFERENCES account (id) ON DELETE CASCADE,
    nickname text NOT NULL,
    nickname_changed_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    opted_in boolean NOT NULL DEFAULT true,
    hidden_by_admin boolean NOT NULL DEFAULT false,
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX uq_leaderboard_nickname ON leaderboard_profile (lower(nickname));
```

Nếu B13 đã có hồ sơ biệt danh, dùng chung một bảng `[CẦN XÁC NHẬN]`.

### 4.2. API

| Method | Path | Mô tả |
| --- | --- | --- |
| `GET` | `/api/v1/challenges/{weekStart}/leaderboard` | Công khai. `{ entries: [{ rank, nickname, completedLevels: ["EASY", …] }], me? }`. |
| `PUT` | `/api/v1/me/leaderboard-profile` | Tham gia/đổi biệt danh. Lỗi `409 NICKNAME_TAKEN`, `400 NICKNAME_INVALID`, `429 NICKNAME_CHANGE_TOO_SOON`. |
| `DELETE` | `/api/v1/me/leaderboard-profile` | Rời bảng. |
| `POST` | `/api/v1/admin/leaderboard/{accountId}/hide` | Admin. |

Tính bảng bằng truy vấn trên `weekly_challenge` × `submission` (verdict `ACCEPTED`, trong tuần) × `leaderboard_profile` (opted_in, không hidden); cache Redis 60 giây theo tuần.

### 4.3. UI

`features/challenges/leaderboard.tsx` dưới danh sách thử thách (B10); bảng HTML thật (`<table>`, `<caption>`, `scope="col"`), không chỉ dùng màu cho dòng “Bạn”.

## 5. Trường hợp biên

- Người dùng rời bảng rồi tham gia lại trong tuần: xuất hiện lại với kết quả tuần đó.
- Bài trong thử thách bị gỡ xuất bản giữa tuần: cấp độ đó không tính cho ai.
- Tài khoản bị khóa/xóa: không hiện.

## 6. Tiêu chí nghiệm thu

- **AC-1** Tài khoản mới không xuất hiện trên bảng dù đã hoàn thành thử thách.
- **AC-2** Phản hồi API bảng không chứa email, tên thật, id tài khoản, số lần nộp.
- **AC-3** Hai người cùng hoàn thành EASY + MEDIUM, một người nộp 1 lần, người kia 20 lần → cùng thứ hạng.
- **AC-4** Rời bảng → gọi lại API (sau khi xóa cache) không còn biệt danh ở tuần hiện tại và các tuần trước.
- **AC-5** Biệt danh trùng khác hoa thường bị từ chối `409`.

## 7. Kiểm thử

- Backend: integration cho AC-1…AC-5, bộ lọc biệt danh; `spotless:apply`, `verify`.
- Frontend: bảng đọc được bằng screen reader; e2e tham gia → xuất hiện → rời bảng.

## 8. Phụ thuộc và `[CẦN XÁC NHẬN]`

- B10 phải merge trước.
- **Q5** Tiêu chí xếp hạng (FR-3 là đề xuất).
- `[CẦN XÁC NHẬN]` Danh sách từ cấm và người xử lý biệt danh vi phạm (có thể trùng người kiểm duyệt Q4).
