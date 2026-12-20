package vn.edu.codelearn.platform.sandbox;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.common.ConfigAuditRepository;
import vn.edu.codelearn.platform.identity.CurrentUser;
import vn.edu.codelearn.platform.sandbox.SandboxSettingsViews.Category;

@Service
class SandboxSettingsService {

    private static final List<Spec> SPECS =
            List.of(
                    spec(
                            "time_limit_ms",
                            "Giới hạn CPU mỗi test",
                            "Thời gian CPU tối đa Judge0 cấp cho một lần chạy test.",
                            Category.EXECUTION,
                            100,
                            15_000,
                            0),
                    spec(
                            "wall_time_limit_ms",
                            "Giới hạn tổng thời gian (Wall Time)",
                            "Thời gian thực tế tối đa (phải lớn hơn hoặc bằng time_limit_ms).",
                            Category.EXECUTION,
                            200,
                            30_000,
                            1),
                    spec(
                            "cpu_extra_time_ms",
                            "Thời gian CPU dự phòng",
                            "Khoảng đệm thêm trước khi Judge0 ngắt tiến trình.",
                            Category.EXECUTION,
                            0,
                            5_000,
                            2),
                    spec(
                            "memory_limit_kb",
                            "Giới hạn RAM (KB)",
                            "Bộ nhớ tối đa cho tiến trình chấm bài (vd 65536 KB = 64 MB).",
                            Category.EXECUTION,
                            16_384,
                            524_288,
                            3),
                    spec(
                            "max_processes",
                            "Số tiến trình / luồng tối đa",
                            "Ngăn fork bomb khi mã người học chạy trong sandbox.",
                            Category.EXECUTION,
                            1,
                            64,
                            4),
                    spec(
                            "max_file_size_kb",
                            "Kích thước file tạo mới (KB)",
                            "Giới hạn dung lượng file ghi trong sandbox.",
                            Category.EXECUTION,
                            64,
                            16_384,
                            5),
                    spec(
                            "max_output_bytes",
                            "Kích thước stdout/stderr tối đa",
                            "Giới hạn đầu ra văn bản lưu và đối chiếu từ mỗi test case.",
                            Category.EXECUTION,
                            1_024,
                            1_048_576,
                            6),
                    spec(
                            "submit_rate_max",
                            "Số lượt nộp tối đa mỗi cửa sổ",
                            "Ngưỡng chống spam nút Chạy / Nộp bài theo từng tài khoản.",
                            Category.RATE_QUOTA,
                            1,
                            120,
                            7),
                    spec(
                            "submit_rate_window_seconds",
                            "Độ dài cửa sổ giới hạn tần suất",
                            "Chu kỳ tính giới hạn lượt nộp (giây).",
                            Category.RATE_QUOTA,
                            10,
                            3_600,
                            8),
                    spec(
                            "code_size_max_bytes",
                            "Kích thước mã nguồn tối đa",
                            "Dung lượng bài nộp tối đa (bytes).",
                            Category.RATE_QUOTA,
                            1_024,
                            262_144,
                            9),
                    spec(
                            "max_pending_per_user",
                            "Số bài đang chờ chấm tối đa / học viên",
                            "Chặn người học đẩy quá nhiều bài cùng lúc vào hàng đợi.",
                            Category.RATE_QUOTA,
                            1,
                            20,
                            10),
                    spec(
                            "poll_timeout_seconds",
                            "Timeout chờ kết quả Judge0",
                            "Thời gian worker đợi Judge0 hoàn thành một test.",
                            Category.WORKER,
                            5,
                            120,
                            11),
                    spec(
                            "max_attempts",
                            "Số lần thử lại tối đa của Worker",
                            "Số lượt retry nếu Judge0 gặp lỗi hạ tầng tạm thời.",
                            Category.WORKER,
                            1,
                            10,
                            12),
                    spec(
                            "retry_backoff_seconds",
                            "Độ trễ giữa các lần thử lại",
                            "Thời gian chờ cơ bản trước khi xếp lại hàng đợi.",
                            Category.WORKER,
                            1,
                            60,
                            13),
                    spec(
                            "stuck_timeout_seconds",
                            "Ngưỡng phát hiện job bị treo",
                            "Thời gian tối đa job ở trạng thái RUNNING trước khi thu hồi.",
                            Category.WORKER,
                            10,
                            600,
                            14),
                    spec(
                            "recovery_batch_size",
                            "Số lượng job khôi phục mỗi chu kỳ",
                            "Kích thước lô quét các job bị treo để đẩy lại vào hàng đợi.",
                            Category.WORKER,
                            10,
                            500,
                            15),
                    spec(
                            "trial_rate_max",
                            "Số lượt chạy thử tối đa mỗi cửa sổ",
                            "Ngưỡng tần suất chạy thử nhanh trên ví dụ công khai theo từng tài khoản.",
                            Category.RATE_QUOTA,
                            1,
                            120,
                            16),
                    spec(
                            "trial_rate_window_seconds",
                            "Độ dài cửa sổ chạy thử",
                            "Chu kỳ tính giới hạn lượt chạy thử (giây).",
                            Category.RATE_QUOTA,
                            10,
                            3_600,
                            17),
                    spec(
                            "trial_max_tests",
                            "Số ví dụ công khai tối đa mỗi lượt chạy thử",
                            "Giới hạn số test công khai đầu tiên theo thứ tự position được chạy thử.",
                            Category.RATE_QUOTA,
                            1,
                            10,
                            18),
                    spec(
                            "trial_max_pending_per_user",
                            "Số lượt chạy thử đang chờ tối đa / học viên",
                            "Chặn gửi chồng nhiều lượt chạy thử cùng lúc trên mỗi tài khoản.",
                            Category.RATE_QUOTA,
                            1,
                            10,
                            19),
                    spec(
                            "trial_retention_hours",
                            "Thời gian lưu kết quả chạy thử (giờ)",
                            "Worker tự động xóa bản ghi chạy thử cũ hơn ngưỡng này.",
                            Category.WORKER,
                            1,
                            168,
                            20));

    private static final Map<String, Spec> SPEC_BY_KEY = indexSpecs();

    private final SandboxLimitRepository limits;
    private final ConfigAuditRepository audits;
    private final CurrentUser currentUser;

    SandboxSettingsService(
            SandboxLimitRepository limits, ConfigAuditRepository audits, CurrentUser currentUser) {
        this.limits = limits;
        this.audits = audits;
        this.currentUser = currentUser;
    }

    @Transactional(readOnly = true)
    SandboxSettingsViews.Settings read() {
        var rows = new LinkedHashMap<String, SandboxLimitRepository.LimitRow>();
        for (var row : limits.findAll()) {
            rows.put(row.key(), row);
        }
        var items = new ArrayList<SandboxSettingsViews.LimitItem>(SPECS.size());
        for (var spec : SPECS) {
            var row = rows.get(spec.key());
            if (row == null) {
                continue;
            }
            items.add(
                    new SandboxSettingsViews.LimitItem(
                            row.key(),
                            row.value(),
                            row.unit(),
                            spec.label(),
                            spec.description(),
                            spec.category(),
                            spec.min(),
                            spec.max(),
                            row.updatedAt()));
        }
        return new SandboxSettingsViews.Settings(items, audits.recent("SANDBOX", 5));
    }

    @Transactional
    SandboxSettingsViews.Settings update(SandboxSettingsViews.UpdateSettings input) {
        var current = currentMap();
        var merged = new LinkedHashMap<String, Long>(current);
        var updates = new LinkedHashMap<String, Long>();
        for (var item : input.limits()) {
            String key = item.key().strip();
            var spec = SPEC_BY_KEY.get(key);
            if (spec == null) {
                throw invalid("UNKNOWN_SANDBOX_LIMIT", key);
            }
            long value = item.value();
            if (value < spec.min() || value > spec.max()) {
                throw invalid("OUT_OF_RANGE", key);
            }
            merged.put(key, value);
            if (!Long.valueOf(value).equals(current.get(key))) {
                updates.put(key, value);
            }
        }
        validateCrossLimits(merged);
        if (!updates.isEmpty()) {
            limits.updateAll(updates);
            long actorId = currentUser.id();
            audits.record("SANDBOX", actorId, summarize(updates));
        }
        return read();
    }

    private Map<String, Long> currentMap() {
        var values = new LinkedHashMap<String, Long>();
        for (var row : limits.findAll()) {
            values.put(row.key(), row.value());
        }
        return values;
    }

    private void validateCrossLimits(Map<String, Long> values) {
        long timeLimit = values.getOrDefault("time_limit_ms", 2000L);
        long wallTime = values.getOrDefault("wall_time_limit_ms", 5000L);
        if (wallTime < timeLimit) {
            throw invalid("WALL_TIME_BELOW_CPU_TIME", "wall_time_limit_ms");
        }
    }

    private String summarize(Map<String, Long> updates) {
        var parts = new ArrayList<String>(updates.size());
        updates.forEach((key, value) -> parts.add(key + "=" + value));
        return "Cập nhật giới hạn Sandbox: " + String.join(", ", parts);
    }

    private ApiException invalid(String reason, String key) {
        return new ApiException(
                HttpStatus.BAD_REQUEST,
                "SANDBOX_LIMIT_INVALID",
                Map.of("reason", reason, "key", key));
    }

    private static Spec spec(
            String key,
            String label,
            String description,
            Category category,
            long min,
            long max,
            int order) {
        return new Spec(key, label, description, category, min, max, order);
    }

    private static Map<String, Spec> indexSpecs() {
        var map = new LinkedHashMap<String, Spec>(SPECS.size());
        for (var spec : SPECS) {
            map.put(spec.key(), spec);
        }
        return map;
    }

    private record Spec(
            String key,
            String label,
            String description,
            Category category,
            long min,
            long max,
            int order) {}
}
