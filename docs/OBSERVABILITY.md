- **Mục đích** Tra được lỗi API và phát hiện sự cố chấm bài, AI hoặc DB.
- **Đối tượng đọc** Dev và vận hành.
- **Cập nhật lần cuối** 2026-12-03
- **Owner** Sandbox, AI và DevOps

# Log metrics và cảnh báo

- Dùng `X-Request-Id` dò `traceId` trong lỗi API và MDC. Liveness và readiness có tại `/actuator/health/liveness` và `/actuator/health/readiness`. Cấu hình staging kiểm tra PostgreSQL và Redis.
- Log lỗi bất ngờ ở biên xử lý một lần, với operation, kết quả và mã tương quan. Loại token, mật khẩu, mã người học, prompt và dữ liệu test ẩn khỏi log để giảm rủi ro lộ dữ liệu.
- Staging mở `/actuator/prometheus` cho bearer token `OPS_METRICS_TOKEN`. Đặt tên scrape job `codelearn-api`, cấp token qua file secret và giữ scrape ở mạng vận hành. Nạp [rule staging](../infra/observability/staging-alerts.yml) vào Prometheus.
- Metric có histogram HTTP, tuổi bài chờ có thể chấm, số bài theo trạng thái, lỗi hạ tầng chấm trong 5 phút, thời gian/loại kết quả của Tutor và token provider. Dữ liệu queue lấy từ PostgreSQL, vì worker không mở HTTP. Dùng label hữu hạn từ route template và outcome. Đưa request ID và submission ID vào log thay vì nhãn metric.
- Trước pilot, xác nhận ngưỡng theo số đo, kênh nhận alert, người trực và chính sách lưu log. So sánh tuổi hàng đợi, verdict và log worker khi hiện cảnh báo. [Tài liệu Prometheus](https://prometheus.io/docs/prometheus/latest/configuration/recording_rules/)

```java
// ✅ Log trạng thái chấm bằng tham số. MDC gắn traceId nếu có.
log.info("Grading finished submissionId={} verdict={}", submissionId, verdict);
// ❌ log.info("Grading payload={}", judgeRequest);
```

[API](API_GUIDELINES.md) · [Bảo mật](AUTH_SECURITY.md) · [Deploy](DEPLOYMENT.md)

## Checklist

- [ ] Dò được request lỗi bằng `X-Request-Id`.
- [ ] Log đã lọc dữ liệu nhạy cảm và cảnh báo có người nhận.
