# B10 – Thử thách tuần

- **Mục đích** Mỗi tuần có một bộ bài tập chọn sẵn theo cấp độ để người học có lý do quay lại thực hành, không tạo áp lực cạnh tranh.
- **Đối tượng đọc** Người 2, reviewer backend, PO, admin nội dung.
- **Cập nhật lần cuối** 2026-12-20
- **Owner** Người 2 · **Ưu tiên** P1 · **Cỡ** vừa · **Chờ** Q5

## 1. Bối cảnh và hiện trạng

- Bài tập đã xuất bản: `GET /api/v1/exercises/{id}` (`ExerciseController`), danh sách theo bài học `GET /api/v1/courses/{course}/lessons/{lesson}/exercises`. Trang `/practice` (`features/courses/practice-catalog.tsx`) liệt kê theo khóa/bài.
- Kết quả nộp nằm ở bảng `submission` (`verdict`, `created_at`), lịch sử theo bài: `GET /api/v1/exercises/{id}/submissions`.
- Đã có lời giải tham khảo (`features/sandbox/reference-solution.tsx`) và tutor (`TutorPanel`).
- Chưa có khái niệm “thử thách”.

## 2. Mục tiêu / Ngoài phạm vi

- **Mục tiêu:** admin xếp lịch thử thách theo tuần (3 cấp độ, mỗi cấp 1 bài đã xuất bản); người học xem thử thách tuần này, trạng thái của mình, làm bài bằng không gian làm bài hiện có.
- **Ngoài phạm vi:** bảng xếp hạng (B14), điểm thưởng, huy hiệu (Người 1 – A-series), mini-project nhiều file, khóa nội dung.

## 3. Yêu cầu chức năng

- **FR-1** Tuần tính theo ISO, bắt đầu thứ Hai 00:00 `Asia/Ho_Chi_Minh`.
- **FR-2** Mỗi tuần có tối đa 3 mục: `EASY`, `MEDIUM`, `HARD`, mỗi mục trỏ tới **một bài tập đã xuất bản**. Bài bị gỡ xuất bản → mục đó ẩn với người học.
- **FR-3** Trang `/practice/challenge` (và thẻ “Thử thách tuần này” đầu trang `/practice`) hiển thị: khoảng ngày của tuần, 3 mục với cấp độ, tiêu đề, trạng thái cá nhân, nút “Làm bài”.
- **FR-4** Trạng thái cá nhân theo Q5 (đề xuất mặc định):
  - “Chưa thử” – chưa có bài nộp nào cho bài đó trong tuần;
  - “Đã tham gia” – có ≥ 1 bài nộp trong tuần;
  - “Hoàn thành” – có ≥ 1 bài nộp `ACCEPTED` trong tuần.
  Không hiện điểm số, số lần nộp hay thời gian làm.
- **FR-5** Khách xem được danh sách thử thách; trạng thái chỉ hiện khi đăng nhập.
- **FR-6** Thử thách không chặn hay khóa nội dung nào khác; bài tập vẫn truy cập bình thường từ bài học.
- **FR-7** Sau khi người học có ≥ 1 lượt nộp, hiện liên kết “Xem gợi ý/lời giải” (tái dùng `ReferenceSolution` theo quy tắc hiện có).
- **FR-8** Tuần chưa được xếp lịch → hiện “Thử thách tuần này đang được chuẩn bị” và liên kết `/practice`.
- **FR-9** Lượt chạy thử (B3) không tính vào trạng thái.
- **FR-10** Admin (`/admin/challenges`): xem 8 tuần tới/qua, chọn bài cho từng cấp từ danh sách bài đã xuất bản (tìm theo tiêu đề), lưu, xóa mục. Chỉ vai trò admin.

## 4. Thiết kế

### 4.1. Phương án lưu lịch

| Phương án | Đánh giá |
| --- | --- |
| **A. Bảng DB + màn admin – chọn** | Admin đổi lịch không cần deploy; backend tính trạng thái bằng một truy vấn. |
| B. File cấu hình tĩnh ở frontend | Mỗi tuần phải mở PR + deploy; trạng thái phải gọi lịch sử từng bài. Chỉ hợp cho thử nghiệm 2–3 tuần. |

### 4.2. Dữ liệu – migration `V<next>__add_weekly_challenges.sql`

```sql
CREATE TABLE weekly_challenge (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    week_start date NOT NULL CHECK (EXTRACT(ISODOW FROM week_start) = 1),
    level text NOT NULL CHECK (level IN ('EASY', 'MEDIUM', 'HARD')),
    exercise_id bigint NOT NULL REFERENCES exercise (id) ON DELETE RESTRICT,
    created_by bigint REFERENCES account (id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (week_start, level)
);
```

Module: đặt trong `submission` (cần đọc `submission`) hoặc package mới `challenge` `[CẦN XÁC NHẬN]` với reviewer; không đặt trong `learning` (Người 1).

### 4.3. API

| Method | Path | Mô tả |
| --- | --- | --- |
| `GET` | `/api/v1/challenges/current` | Công khai. `{ weekStart, weekEnd, items: [{ level, exercise: { id, title, difficulty }, myStatus? }] }`; `myStatus` chỉ có khi đăng nhập. |
| `GET` | `/api/v1/admin/challenges?from=&to=` | Admin. |
| `PUT` | `/api/v1/admin/challenges/{weekStart}/{level}` | Admin. Body `{ exerciseId }`. `400` nếu bài chưa xuất bản hoặc `weekStart` không phải thứ Hai. |
| `DELETE` | `/api/v1/admin/challenges/{weekStart}/{level}` | Admin. |

`myStatus` tính bằng một truy vấn gộp trên `submission` theo `user_id`, `exercise_id IN (...)`, `created_at` trong tuần (dùng index `idx_submission_user_exercise_created`).

### 4.4. Frontend

- `features/sandbox/` hoặc `features/challenges/` (mới, Người 2 giữ): `weekly-challenge.tsx`, `challenge-admin.tsx`.
- Nút “Làm bài” dẫn tới `/exercises/{id}` (không gắn ngữ cảnh bài học).

## 5. Trường hợp biên

- Bài tập bị xóa: `ON DELETE RESTRICT` chặn; admin phải gỡ khỏi lịch trước.
- Người học nộp lúc 23:59 Chủ nhật, chấm xong 00:01 thứ Hai: tính theo `created_at` của bài nộp (thời điểm nộp), không theo thời điểm chấm.
- Cùng một bài xuất hiện ở hai tuần: trạng thái mỗi tuần độc lập.

## 6. Tiêu chí nghiệm thu

- **AC-1** Admin xếp 3 bài cho tuần hiện tại → người học thấy đủ 3 mục trên `/practice/challenge`.
- **AC-2** Người học nộp sai một lần → “Đã tham gia”; nộp đúng → “Hoàn thành”; không thấy số lần nộp ở bất kỳ đâu trên trang.
- **AC-3** Gỡ xuất bản một bài → mục đó biến mất với người học, vẫn hiện (kèm cảnh báo) trong màn admin.
- **AC-4** Người không phải admin gọi API admin nhận `403`.
- **AC-5** Không có nội dung nào bị khóa vì chưa làm thử thách.

## 7. Kiểm thử

- Backend: integration cho tính tuần theo múi giờ VN, `myStatus`, phân quyền admin; `spotless:apply`, `verify` với DB kiểm thử.
- Frontend: unit cho hàm định dạng khoảng ngày tuần; e2e AC-1/AC-2.
- Cập nhật `openapi.yaml`, `npm run api:generate`.

## 8. Phụ thuộc và `[CẦN XÁC NHẬN]`

- **Q5** Tiêu chí thử thách để không khuyến khích chạy theo điểm — FR-4 là đề xuất mặc định, cần PO chốt.
- `[CẦN XÁC NHẬN]` Package backend (`submission` hay `challenge` mới).
- B14 phụ thuộc spec này.
