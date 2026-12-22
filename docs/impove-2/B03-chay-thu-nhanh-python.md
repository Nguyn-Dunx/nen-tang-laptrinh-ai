# B3 – Chạy thử nhanh Python (tối đa 3 test công khai)

- **Mục đích** Cho người học kiểm tra nhanh logic trên ví dụ công khai trước khi nộp chính thức, không ảnh hưởng lịch sử, điểm hay hạn mức nộp.
- **Đối tượng đọc** Người 2, reviewer backend, QA, vận hành.
- **Cập nhật lần cuối** 2026-12-20
- **Owner** Người 2 · **Ưu tiên** P0 · **Cỡ** vừa (backend + frontend)

## 1. Bối cảnh và hiện trạng

- Luồng nộp: `POST /api/v1/exercises/{id}/submissions` → `SubmissionService.submit` kiểm tra quyền, ngôn ngữ (`python`), kích thước mã (`code_size_max_bytes`), rate limit (`submit_rate_max`/`submit_rate_window_seconds` qua `RedisWindowRateLimiter`, bucket `sandbox:rate:{userId}`), số bài chờ (`max_pending_per_user`), ghi bảng `submission` rồi đẩy id vào Redis list `sandbox:submissions` sau commit.
- Chấm: `SubmissionWorker` + `GradingService` chỉ chạy ở profile `worker`; lấy id từ Redis, fallback PostgreSQL (`nextQueuedSubmissionId`), có lease, retry, recovery. `SandboxClient` (Judge0) chỉ được tạo trong `SandboxWorkerConfiguration` (`@Profile("worker")`). **API không gọi sandbox trực tiếp.**
- Test công khai: cột `test_case.is_public`, view `test_case_public`; frontend đã nhận `exercise.publicTests` (`ExerciseView`).
- Lịch sử, thống kê (`SubmissionAnalyticsReader`), tiến độ đều đọc bảng `submission`.

## 2. Mục tiêu / Ngoài phạm vi

- **Mục tiêu:** nút “Chạy thử” chạy mã trên ≤ 3 test công khai đầu tiên qua cùng sandbox/giới hạn tài nguyên của bộ chấm; hiển thị pass/fail từng test.
- **Ngoài phạm vi:** chạy Python trong trình duyệt (cấm); nhập stdin tùy ý; chạy test ẩn; tính điểm; SSE cho lượt chạy thử (MVP dùng polling).

## 3. Yêu cầu chức năng

- **FR-1** Nút “Chạy thử” (icon `Play`, kiểu `button-secondary`) đặt cạnh “Nộp bài”, tách biệt rõ về màu và chữ. Dòng mô tả: “Chạy thử trên tối đa 3 ví dụ công khai. Không tính điểm, không lưu vào lịch sử.”
- **FR-2** Chỉ người đã đăng nhập và đã xác minh email (cùng điều kiện với nộp bài, `currentUser.idForRestrictedAction()`) được chạy thử. Khách thấy nút bị vô hiệu kèm lời nhắc đăng nhập hiện có.
- **FR-3** Backend chọn test: `is_public = true`, sắp theo `position`, `LIMIT trial_max_tests` (mặc định 3). Bài không có test công khai → nút bị vô hiệu với chú thích “Bài này chưa có ví dụ công khai để chạy thử.”
- **FR-4** Kết quả hiện từng test: số thứ tự, đạt/không đạt (icon + chữ), verdict (dùng `submissionLabel`), đầu vào, kết quả mong đợi, kết quả thực tế, thời gian. Tiêu đề khối: “Kết quả chạy thử · không tính điểm”. Dùng giải thích verdict của B2 nếu B2 đã merge.
- **FR-5** Lượt chạy thử **không** tạo bản ghi `submission`, không xuất hiện ở “Lịch sử nộp”, không vào thống kê admin, không cập nhật tiến độ học, không trừ lượt của `submit_rate_*` và không tính vào `max_pending_per_user`.
- **FR-6** Rate limit riêng: bucket `sandbox:trial-rate:{userId}` với `trial_rate_max` (mặc định 10) / `trial_rate_window_seconds` (mặc định 60); tối đa `trial_max_pending_per_user` (mặc định 1) lượt chạy thử đang chờ. Vượt → `429` mã `TRIAL_RATE_LIMITED` hoặc `TOO_MANY_PENDING_TRIALS`; UI hiện “Bạn chạy thử quá nhanh, thử lại sau ít giây.”
- **FR-7** Giới hạn tài nguyên (CPU, wall time, bộ nhớ, output, kích thước mã) lấy từ `sandbox_limit_config` như bộ chấm chính.
- **FR-8** Khi người học sửa mã sau lượt chạy thử, hiện ghi chú “Kết quả này thuộc phiên bản mã đã chạy thử.” (giống `sourceChanged`).
- **FR-9** Khi một lượt chạy thử đang chờ, nút đổi thành “Đang chạy thử…” và bị vô hiệu; nút “Nộp bài” vẫn dùng được.
- **FR-10** Kết quả chạy thử được xóa khỏi DB sau `trial_retention_hours` (mặc định 24 giờ).

## 4. Thiết kế

### 4.1. Phương án đưa lượt chạy thử qua worker

| Phương án | Mô tả | Đánh giá |
| --- | --- | --- |
| **A. Bảng + hàng đợi riêng (chọn)** | Bảng `trial_run`, Redis list `sandbox:trial-runs`, worker xử lý cả hai hàng đợi. | Cách ly hoàn toàn khỏi lịch sử/thống kê/tiến độ (FR-5) mà không phải sửa mọi truy vấn `submission`; tái dùng `SandboxClient`, `GradingRules.evaluate`. |
| B. Thêm cột `kind` vào `submission` | Dùng chung bảng, lọc `kind = 'SUBMISSION'`. | Mọi truy vấn hiện có (history, analytics, pending count, progress) phải thêm điều kiện; dễ rò rỉ. Loại. |
| C. API gọi sandbox đồng bộ | Endpoint chờ Judge0 trả kết quả. | Vi phạm nguyên tắc chỉ worker gọi sandbox, giữ thread HTTP lâu. Loại. |

### 4.2. Dữ liệu – migration `V<next>__add_trial_runs.sql`

```sql
CREATE TABLE trial_run (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id bigint NOT NULL REFERENCES account (id) ON DELETE CASCADE,
    exercise_id bigint NOT NULL REFERENCES exercise (id) ON DELETE CASCADE,
    language text NOT NULL,
    source_code text NOT NULL,
    status text NOT NULL CHECK (status IN ('QUEUED', 'RUNNING', 'DONE', 'FAILED')),
    attempt_count integer NOT NULL DEFAULT 0,
    lease_expires_at timestamptz,
    error_message text,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    finished_at timestamptz
);
CREATE TABLE trial_run_test_result (
    trial_run_id bigint NOT NULL REFERENCES trial_run (id) ON DELETE CASCADE,
    test_case_id bigint NOT NULL REFERENCES test_case (id) ON DELETE CASCADE,
    position integer NOT NULL,
    passed boolean NOT NULL,
    verdict text NOT NULL,
    time_ms integer,
    memory_kb integer,
    actual_output text,
    PRIMARY KEY (trial_run_id, test_case_id)
);
CREATE INDEX idx_trial_run_pending_user ON trial_run (user_id) WHERE status IN ('QUEUED', 'RUNNING');
CREATE INDEX idx_trial_run_created ON trial_run (created_at);
INSERT INTO sandbox_limit_config (key, value_int, unit) VALUES
    ('trial_rate_max', 10, 'count'),
    ('trial_rate_window_seconds', 60, 'seconds'),
    ('trial_max_tests', 3, 'count'),
    ('trial_max_pending_per_user', 1, 'count'),
    ('trial_retention_hours', 24, 'hours')
ON CONFLICT (key) DO NOTHING;
```

`sandbox_limit_config.key` có ràng buộc `sandbox_limit_config_key_check` (V5, mở rộng ở V6). Migration phải `DROP CONSTRAINT` rồi `ADD CONSTRAINT` với danh sách cũ cộng 5 khóa `trial_*`, theo đúng mẫu V6, **trước** câu `INSERT`. Kiểm tra `SandboxSettingsService`/`SandboxLimitRepository` có danh sách khóa cứng nào cần bổ sung không.

### 4.3. API

| Method | Path | Mô tả |
| --- | --- | --- |
| `POST` | `/api/v1/exercises/{exerciseId}/trial-runs` | Body giống `CreateSubmission` (`language`, `sourceCode`). Trả `202` + `{ trialRunId, status }`, header `Location`. |
| `GET` | `/api/v1/trial-runs/{trialRunId}` | Chỉ chủ sở hữu; `404 TRIAL_RUN_NOT_FOUND` nếu không phải của mình hoặc đã bị dọn. Trả `{ trialRunId, status, tests: [{ position, passed, verdict, stdin, expectedOutput, actualOutput, timeMs }], errorMessage, testCount }`. |

Lỗi: `400 LANGUAGE_NOT_SUPPORTED`, `404 EXERCISE_NOT_FOUND`, `413 SOURCE_CODE_TOO_LARGE`, `409 NO_PUBLIC_TESTS`, `429 TRIAL_RATE_LIMITED`, `429 TOO_MANY_PENDING_TRIALS`, `503 GRADER_UNAVAILABLE`. Cập nhật `openapi.yaml` + `schema.d.ts`.

### 4.4. Backend

- Package `submission`: `TrialRunController`, `TrialRunService`, `TrialRunRepository`, `TrialRunViews`. Tái dùng `SubmissionQueue` bằng một implementation thứ hai với key `sandbox:trial-runs` (hoặc thêm tham số tên hàng đợi).
- `SubmissionWorker.processNext()` đổi thành luân phiên: mỗi vòng ưu tiên một lượt chạy thử nếu có, rồi một bài nộp, để chạy thử (≤ 3 test) không bị kẹt sau hàng nộp dài và ngược lại. `[CẦN XÁC NHẬN]` thứ tự ưu tiên cuối cùng.
- `GradingService` thêm `runTrial(TrialRun)` dùng chung đoạn dựng `SandboxRequest`; dừng sớm khi gặp `COMPILE_ERROR`.
- Lỗi sandbox: retry tối đa 1 lần, sau đó `FAILED` (người học tự chạy lại — rẻ hơn retry nhiều lần).
- Recovery: tái dùng cơ chế lease/`stuck_timeout_seconds`.
- Job dọn: `@Scheduled` trong worker xóa `trial_run` có `created_at < now() - trial_retention_hours`.
- Metric riêng `trial_runs_total{result}` trong `SubmissionMetrics` hoặc lớp mới; không cộng vào metric nộp bài.

### 4.5. Frontend

- Hook mới `features/sandbox/use-trial-run.ts`: `run(code)`, polling `GET /trial-runs/{id}` mỗi 1 giây, dừng khi `DONE/FAILED` hoặc sau 30 giây (hiện “Chạy thử đang lâu hơn bình thường” + nút “Kiểm tra lại”).
- Component `features/sandbox/trial-run-results.tsx`, hiển thị trong tab “Kết quả” phía trên kết quả nộp gần nhất, có tiêu đề riêng. Không đổi `SubmissionHistory`.
- Không gán phím tắt mới ở MVP (giữ `Ctrl/⌘ + Enter` cho nộp bài).

## 5. Trường hợp biên

- Bài có 1–2 test công khai → chạy đúng số có; tiêu đề ghi “Đạt 1/2 ví dụ”.
- Exercise bị gỡ xuất bản khi đang chờ → worker đánh `FAILED` với thông báo chung.
- Người dùng gửi lượt mới khi lượt cũ đang chờ → `429 TOO_MANY_PENDING_TRIALS`.
- Redis không truy cập được → `503 GRADER_UNAVAILABLE` (giống nộp bài); worker vẫn lấy được từ PostgreSQL.
- `app.sandbox.submissions-enabled = false` → chạy thử cũng trả `503`.
- Output quá dài → cắt theo `max_output_bytes` như bộ chấm.

## 6. Tiêu chí nghiệm thu

- **AC-1** Với bài có 5 test công khai và 3 test ẩn, lượt chạy thử thực thi đúng 3 test công khai đầu theo `position` (kiểm bằng integration test đếm lệnh gọi `SandboxClient`).
- **AC-2** Sau 3 lượt chạy thử, `GET /exercises/{id}/submissions` không đổi, số liệu analytics admin không đổi, tiến độ bài học không đổi.
- **AC-3** Sau 5 lượt chạy thử trong 60 giây, người dùng vẫn nộp bài được (không bị `RATE_LIMITED`).
- **AC-4** Lượt thứ 11 trong 60 giây trả `429 TRIAL_RATE_LIMITED`.
- **AC-5** Người dùng B gọi `GET /trial-runs/{id}` của A nhận `404`.
- **AC-6** Không có request nào từ trình duyệt thực thi Python cục bộ (không thêm Pyodide/WASM).
- **AC-7** Bản ghi cũ hơn 24 giờ bị xóa sau khi job dọn chạy.

## 7. Kiểm thử

- Backend: unit cho chọn test và rate limit; integration (`verify` với DB kiểm thử) cho AC-1, AC-2, AC-5, AC-7 với `SandboxClient` giả. Chạy `spotless:apply` trước `verify`, ghi số test bị skip.
- Frontend: unit cho reducer/hàm dựng tiêu đề; e2e: chạy thử → thấy kết quả → tab lịch sử không có mục mới.
- `npm run check`, `npm run e2e`.

## 8. Phụ thuộc và `[CẦN XÁC NHẬN]`

- Phải chốt mục 4.1 (phương án A) và thứ tự ưu tiên worker với reviewer backend **trước khi viết mã**.
- `[CẦN XÁC NHẬN]` Giá trị mặc định `trial_rate_max = 10`/60 giây và thời gian lưu 24 giờ.
- `[CẦN XÁC NHẬN]` Có cần màn quản trị chỉnh các khóa `trial_*` trong trang cài đặt sandbox hiện có không (mặc định: có, vì `SandboxSettingsService` đọc cùng bảng).
