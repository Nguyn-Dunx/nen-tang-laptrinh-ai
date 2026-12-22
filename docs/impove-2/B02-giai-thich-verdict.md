# B2 – Giải thích verdict và gợi ý sửa tiếp

- **Mục đích** Mỗi kết quả chấm cho người học biết chuyện gì đã xảy ra và nên thử gì tiếp theo.
- **Đối tượng đọc** Người 2, reviewer, QA, người biên soạn nội dung.
- **Cập nhật lần cuối** 2026-12-20
- **Owner** Người 2 · **Ưu tiên** P0 · **Cỡ** nhỏ/vừa

## 1. Bối cảnh và hiện trạng

- `frontend/src/features/sandbox/submission-status.ts`: `submissionLabel(status, verdict)` chỉ trả nhãn ngắn (“Sai kết quả”, “Vượt thời gian”…).
- `frontend/src/features/sandbox/submission-results.tsx`: khối tóm tắt hiện nhãn + điểm; từng test là `<details>`, test công khai có đầu vào/mong đợi/thực tế, test ẩn chỉ có ghi chú bảo vệ dữ liệu.
- Tập verdict cố định theo `V4__create_submission.sql`: `ACCEPTED`, `WRONG_ANSWER`, `TIME_LIMIT`, `MEMORY_LIMIT`, `RUNTIME_ERROR`, `COMPILE_ERROR`; trạng thái `QUEUED`, `RUNNING`, `DONE`, `FAILED`.
- Bộ chấm dừng ở test đầu tiên bị `COMPILE_ERROR` (`GradingService.grade`).

## 2. Mục tiêu / Ngoài phạm vi

- **Mục tiêu:** giải thích ngắn + 2–3 gợi ý cho mỗi verdict và cho `FAILED`; gợi ý theo ngữ cảnh khi test lỗi đầu tiên là công khai.
- **Ngoài phạm vi:** phân tích mã tự động, gợi ý bằng AI (đã có `TutorPanel`), đổi logic chấm ở backend.

## 3. Yêu cầu chức năng

- **FR-1** Khối tóm tắt kết quả (khi `status = DONE` hoặc `FAILED`) hiện thêm một đoạn giải thích và danh sách “Nên thử” theo bảng mục 4.1.
- **FR-2** Với kết quả không đạt, verdict dùng để giải thích là verdict của **test không đạt đầu tiên** theo `position`; nếu không có test chi tiết thì dùng `submission.verdict`.
- **FR-3** Nếu test không đạt đầu tiên là công khai, thêm dòng: “Xem Test {n} bên dưới để so sánh kết quả mong đợi và thực tế.” kèm liên kết cuộn tới và mở `<details>` của test đó.
- **FR-4** Nếu test không đạt đầu tiên là ẩn, thêm dòng: “Lỗi xảy ra ở một test ẩn. Hãy thử các trường hợp biên: dữ liệu rỗng, số lớn, số âm, khoảng trắng thừa.” Tuyệt đối không hiển thị input, expected hoặc actual của test ẩn.
- **FR-5** Với `ACCEPTED`: lời chúc mừng ngắn và gợi ý hành động tiếp theo (xem lời giải tham khảo nếu có, quay lại bài học).
- **FR-6** Mỗi `<details>` test không đạt có một câu giải thích một dòng (cột “Một dòng” ở bảng 4.1) ngay dưới `summary`.
- **FR-7** Nội dung giải thích là văn bản thuần, không chứa dữ liệu do người dùng nhập.

## 4. Thiết kế

### 4.1. Bảng nội dung (nguồn duy nhất, đặt trong `submission-status.ts`)

| Mã | Giải thích | Một dòng (theo test) | Nên thử |
| --- | --- | --- | --- |
| `ACCEPTED` | Bài làm cho kết quả đúng ở mọi test đã chấm. | — | Xem lời giải tham khảo để so sánh cách làm; tiếp tục bài học. |
| `WRONG_ANSWER` | Chương trình chạy xong nhưng in ra kết quả khác mong đợi. | Kết quả in ra khác kết quả mong đợi. | So từng dòng kết quả với mong đợi, chú ý khoảng trắng và xuống dòng; kiểm tra đọc đúng định dạng đầu vào; thử lại các ví dụ công khai. |
| `TIME_LIMIT` | Chương trình chạy lâu hơn giới hạn thời gian. | Chạy quá thời gian cho phép. | Kiểm tra vòng lặp có điều kiện dừng; tránh lồng nhiều vòng lặp trên dữ liệu lớn; đảm bảo không chờ `input()` nhiều hơn số dòng đầu vào. |
| `MEMORY_LIMIT` | Chương trình dùng nhiều bộ nhớ hơn giới hạn. | Dùng quá bộ nhớ cho phép. | Tránh tạo danh sách quá lớn không cần thiết; kiểm tra đệ quy không kết thúc. |
| `RUNTIME_ERROR` | Chương trình dừng giữa chừng vì lỗi khi chạy. | Chương trình gặp lỗi khi chạy. | Đọc dòng cuối của thông báo lỗi (ví dụ `IndexError`, `ValueError`); kiểm tra chia cho 0, chỉ số ngoài phạm vi, chuyển kiểu từ chuỗi rỗng. |
| `COMPILE_ERROR` | Python không đọc được mã, thường do lỗi cú pháp hoặc thụt lề. | Lỗi cú pháp, chưa chạy được. | Xem số dòng trong thông báo lỗi; kiểm tra dấu `:` sau `if/for/def`, ngoặc đóng mở, thụt lề nhất quán. |
| `FAILED` (status) | Hệ thống chấm gặp sự cố, không phải lỗi trong bài của bạn. | — | Bấm “Kiểm tra lại trạng thái”; nếu vẫn lỗi, thử nộp lại sau ít phút. |

Người biên soạn có thể chỉnh câu chữ qua PR; giữ mỗi gợi ý ≤ 120 ký tự.

### 4.2. API frontend

```ts
export type VerdictGuidance = { explanation: string; oneLine?: string; tips: string[] };
export function verdictGuidance(status: string, verdict?: string | null): VerdictGuidance | null;
export function firstFailedTest<T extends { position: number; passed: boolean }>(tests: T[]): T | undefined;
```

- Trả `null` cho `QUEUED`/`RUNNING`.
- Verdict lạ (backend thêm mới) → giải thích chung “Bài làm chưa đạt.” và gợi ý “Đối chiếu với đề bài và ví dụ công khai.”

### 4.3. UI

- Trong `submission-results.tsx`, sau khối `submission-summary`: phần `<div className="verdict-guidance">` với `<p>` giải thích và `<ul>` “Nên thử”. Đặt ngoài vùng `aria-live` để screen reader không đọc lại toàn bộ khi trạng thái cập nhật; chỉ nhãn ngắn nằm trong `aria-live`.
- Liên kết ở FR-3 dùng `id="test-result-{position}"` trên `<details>` và đặt `open` khi được chọn.
- Style trong `sandbox.css`; trạng thái thể hiện bằng icon + chữ, không chỉ màu.

## 5. Trường hợp biên

- `COMPILE_ERROR` chỉ có 1 test trong `tests` vì bộ chấm dừng sớm: vẫn hiện giải thích, không nói “Đạt 0/1 test” gây hiểu nhầm — giữ dòng điểm hiện có, thêm câu “Các test còn lại chưa được chạy.”
- `DONE` nhưng `tests` rỗng: dùng `submission.verdict`.
- Kết quả cũ từ lịch sử (`grading.select`) cũng hiện giải thích.
- `sourceChanged = true`: giữ thông báo hiện có; giải thích vẫn thuộc bản đã nộp.

## 6. Tiêu chí nghiệm thu

- **AC-1** Với mỗi verdict trong bảng 4.1 và `FAILED`, kết quả chấm hiển thị giải thích và ít nhất 2 gợi ý (trừ `ACCEPTED` ≥ 1).
- **AC-2** Khi test ẩn không đạt đầu tiên, DOM không chứa stdin/expected/actual của test ẩn (kiểm bằng e2e tìm chuỗi test ẩn của bài seed).
- **AC-3** Khi test công khai không đạt đầu tiên, bấm liên kết sẽ cuộn tới và mở đúng test.
- **AC-4** Verdict không có trong bảng vẫn hiện giải thích chung, không lỗi runtime.

## 7. Kiểm thử

- Unit: `features/sandbox/submission-status.test.mjs` — đủ 6 verdict + `FAILED` + verdict lạ + `QUEUED` trả `null`; `firstFailedTest` theo `position` không theo thứ tự mảng.
- E2E: thêm kịch bản nộp mã sai cho bài seed có test ẩn, kiểm AC-2.
- `npm run check`, `npm run e2e`.

## 8. Phụ thuộc

Không chặn. Nên đo trước/sau bằng tác vụ 4 trong B0 (C6).
