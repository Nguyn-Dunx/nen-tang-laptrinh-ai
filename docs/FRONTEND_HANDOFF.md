- **Mục đích** Bàn giao hợp đồng backend và kịch bản nghiệm thu cho frontend EduSky.
- **Đối tượng đọc** Frontend, backend, QA và người vận hành pilot.
- **Cập nhật lần cuối** 2026-12-03
- **Owner** Backend · Frontend

# Bàn giao frontend EduSky

Các API phân công, biên tập có duyệt, Roadmap tổng thể và lời giải theo điều kiện được mô tả trong phần bàn giao mới. [Bàn giao backend cốt lõi](CORE_BACKEND_DELIVERY.md)

Backend bàn giao trên nhánh `feat/pilot-backend-handoff`, phát triển từ `master` tại `b663e60`. Hợp đồng REST ở OpenAPI và kiểu đã sinh trong frontend. Chạy đồng thời cả hai thư mục từ cùng một checkout để khớp hợp đồng. [OpenAPI](api/openapi.yaml) · [Kiểu TypeScript](../frontend/src/lib/api/types.ts) · [Hiện trạng](PROJECT_STATUS.md)

## 1. Chạy và kiểm tra trong 5 phút

Mở Docker Desktop ở chế độ Linux containers. Chạy từ thư mục gốc repo trên PowerShell. Node.js theo workflow là bản 24.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
docker compose --env-file .env -f infra/docker-compose.dev.yml --profile app up -d --build --wait backend
Invoke-RestMethod http://127.0.0.1:8080/actuator/health/readiness

Set-Location frontend
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm ci
npm run dev
```

Mở `http://127.0.0.1:3000/courses/python-co-ban/lessons/dieu-kien` sau khi readiness báo `UP`. Dùng cùng tên host frontend và backend theo file môi trường. Next.js proxy `/api/v1` sang `BACKEND_URL`. Cài mới với profile `dev` có 6 bài, 18 câu quiz và 6 bài tập Python. [Luồng tác giả và quiz](AUTHOR_ASSESSMENTS.md) Compose này chạy API, PostgreSQL và Redis. Muốn chạy luồng chấm có kết quả tại máy dev, dùng bộ E2E có Judge0 HTTP stub hoặc cấu hình worker với runner QA riêng. [Chạy local](ENVIRONMENT_SETUP.md) · [Chạy frontend](../frontend/README.md)

```powershell
# Từ frontend/, bộ thử tự tạo và dọn Compose project/DB riêng.
npx playwright install chromium
npm run e2e
```

Bộ E2E dùng các cổng host `13000`, `18089`, `15449`, `16399`. Runner test trả kết quả theo fixture cố định. Việc thực thi mã và cô lập Judge0 được nghiệm thu riêng trên môi trường runner. [Harness E2E](../infra/e2e/run-e2e.mjs)

## 2. Quy ước chung cho tích hợp

- Gọi client `api.get/post/put` ở `frontend/src/lib/api/client.ts` bằng path như `/auth/me`. Client thêm prefix `/api/v1`, gửi cookie, lấy CSRF mới trước thao tác ghi và đọc `202` hoặc `204` không có body.
- Cookie `CODELEARN_SESSION` là HttpOnly, SameSite=Lax và Secure ngoài `dev`. Giữ ứng dụng cùng origin khi deploy qua HTTPS. Khi đăng nhập, đăng ký, đăng xuất hoặc đổi mật khẩu, dùng flow xóa cache phiên hiện có và lấy lại CSRF trước lần ghi tiếp theo.
- Đặt query key riêng tư theo `account.id`. Hủy query và xóa dữ liệu riêng tư khi đổi phiên. Khi gặp `401`, đưa người dùng về đăng nhập và giữ URL quay lại hợp lệ. Khi gặp lỗi, hiển thị thông báo dựa trên `ApiError.code` và cho copy `traceId` để hỗ trợ.
- Chạy `npm run api:generate` sau khi OpenAPI đổi. Commit đúng output bộ sinh. `schema.d.ts` đã được loại khỏi Prettier để CI so file sinh byte-for-byte. [Client HTTP](../frontend/src/lib/api/client.ts) · [Frontend CI](../.github/workflows/frontend-ci.yml)

## 3. Khóa học và Sandbox

| Nhu cầu | API dưới `/api/v1` | Cách dùng |
| --- | --- | --- |
| Danh mục, mở bài | `GET /courses`, `GET /courses/{courseSlug}`, `GET /courses/{courseSlug}/lessons/{lessonSlug}` | Dùng slug và trường `previousLessonSlug`, `nextLessonSlug`. Render Markdown với HTML nhúng bị tắt. |
| Tìm bài tập | `GET /courses/{courseSlug}/lessons/{lessonSlug}/exercises`, `GET /exercises/{id}` | Mảng rỗng là bài học không có bài tập. Chi tiết chỉ kèm test công khai. |
| Biên tập | `/admin/courses/**` | Dùng phiên `ADMIN`. Thêm bài nháp, xuất bản bài rồi khóa. Gửi danh sách slug đầy đủ để đổi thứ tự. |
| Chấm và kết quả | `POST /exercises/{id}/submissions`, `GET /submissions/{id}` | Gửi `{language:"python",source_code:"…"}`. Lưu `submission_id` ngay khi nhận `202`, sau đó polling khi `QUEUED` hoặc `RUNNING`. |
| Lịch sử và dùng lại mã | `GET /exercises/{id}/submissions`, `GET /submissions/{id}/detail` | Đọc theo phiên chủ sở hữu. Lịch sử của chính người học còn truy cập được khi bài học bị thu hồi. |

- `DONE` có verdict, điểm và kết quả từng test. `FAILED` là lỗi hạ tầng. Tách hai trạng thái UI để người dùng hiểu khi cần sửa mã hoặc thử lại.
- Tắt tự động gửi lại thao tác nộp bài khi mất kết nối. Hướng người dùng xem lịch sử để tìm lượt đã được tiếp nhận. Mỗi nút nộp chỉ gửi một mutation đang chờ.
- `429 RATE_LIMITED` và `TOO_MANY_PENDING_SUBMISSIONS` dùng thông báo khác nhau. `503 GRADER_UNAVAILABLE` cần trạng thái tạm thời không nhận bài. `403 EMAIL_VERIFICATION_REQUIRED` mở luồng xác minh.
- Hiển thị test ẩn bằng kết quả đạt/sai và các trường metadata có trong hợp đồng. Input/output của test ẩn để `null`. [Quản trị khóa học](COURSE_MODULE.md) · [API Sandbox](api/openapi.yaml)

## 4. Tài khoản và các màn cần FE bổ sung

Các đường dẫn dưới đây dùng `api` từ client, gồm CSRF đối với POST. Luồng đăng ký hiện tại vẫn khởi tạo phiên học viên. Backend trả thêm `emailVerified` trong hồ sơ và phản hồi đăng ký.

| Tác vụ | Gọi API | Kết quả |
| --- | --- | --- |
| Gửi email xác minh | `POST /auth/email-verification/request`, phiên hiện tại, body rỗng | `202`. Hiển thị đã tiếp nhận và cho gửi lại sau khi hết giới hạn. |
| Xác minh | `POST /auth/email-verification/confirm`, `{token}` | `204`. Nếu còn đăng nhập, invalidate query `/auth/me`. Trang cũng hoạt động cho khách có CSRF. |
| Yêu cầu đặt lại | `POST /auth/password-reset/request`, `{email}` | `202` với thông báo giống nhau cho mọi địa chỉ hợp lệ. |
| Đặt mật khẩu mới | `POST /auth/password-reset/confirm`, `{token,password}` | `204`. Các phiên cũ của tài khoản đổi mật khẩu bị thu hồi. Xóa cache phiên rồi chuyển tới trang đăng nhập. |

- Làm trang `/verify-email` và `/reset-password`. Token nằm trong fragment `#token=...` của liên kết mail. Đọc ở client bằng `URLSearchParams`, sau đó xóa fragment khỏi thanh địa chỉ với `history.replaceState`. Giữ token trong bộ nhớ của trang và gửi qua JSON body khi người dùng xác nhận.
- Độ dài mật khẩu mới 15–128 Unicode code point. Token xác minh hết hạn sau 24 giờ, token reset sau 30 phút. Mỗi token dùng một lần. Yêu cầu mới thay token cũ cùng tác vụ.
- `400 ACCOUNT_TOKEN_INVALID` hiển thị liên kết hết hạn hoặc đã dùng. `429 AUTH_RATE_LIMITED` yêu cầu chờ rồi thử lại. `503 EMAIL_DELIVERY_UNAVAILABLE` hiển thị chức năng mail tạm thời chưa khả dụng.
- Hiển thị trạng thái xác minh từ server. Tài khoản chưa xác minh vẫn đọc bài và lưu tiến độ. Khi vận hành bật `AUTH_REQUIRE_VERIFIED_EMAIL`, backend yêu cầu xác minh để nộp bài và hỏi Tutor. [Chi tiết bảo mật](AUTH_SECURITY.md)

## 5. Tiến độ, Tiếp tục học và Roadmap

| Màn | API | Hành vi |
| --- | --- | --- |
| Chỉ báo tiến độ khóa | `GET /me/learning/courses/{courseSlug}` | Trả từng bài công khai, `completedLessons`, `totalLessons` và `percent` lấy phần nguyên. |
| Mở và hoàn thành bài | `PUT /me/learning/courses/{courseSlug}/lessons/{lessonSlug}` | Gửi `{status:"IN_PROGRESS"}` khi học viên mở bài, `{status:"COMPLETED"}` khi bấm hoàn thành. |
| Tiếp tục học | `GET /me/learning/continue` | Trả `{item:{courseSlug,lessonSlug,title}}` hoặc `{item:null}`. Điều hướng bằng slug server trả. |
| Đồ thị công khai | `GET /roadmaps/{courseSlug}` | Roadmap tuyến tính, `nodes` và `edges` theo thứ tự bài đã xuất bản. Ghép tiến độ theo `lessonSlug` nếu đã đăng nhập. |

Tiến độ có ba trạng thái đọc `NOT_STARTED`, `IN_PROGRESS`, `COMPLETED`. Sau khi đã hoàn thành, mở lại bài giữ `completedAt` ban đầu. Bài nháp hoặc thu hồi trả `404` khi ghi và biến mất khỏi mẫu số, dữ liệu đã lưu xuất hiện lại nếu xuất bản lại cùng bài. Trong khóa vừa học còn bài dang dở, server ưu tiên bài chưa hoàn thành mở gần nhất, rồi đến bài đầu tiên chưa học theo thứ tự.

```typescript
import { api } from "@/lib/api/client";
import type { LessonProgress, UpdateProgress } from "@/lib/api/types";

export function recordProgress(
  courseSlug: string,
  lessonSlug: string,
  status: UpdateProgress["status"],
): Promise<LessonProgress> {
  const course = encodeURIComponent(courseSlug);
  const lesson = encodeURIComponent(lessonSlug);
  return api.put(`/me/learning/courses/${course}/lessons/${lesson}`, { status });
}
```

- Sau mutation, invalidate query tiến độ khóa và Tiếp tục học cho đúng tài khoản. Tránh gọi từ prefetch hoặc render phía server. Trigger sau khi bài đã tải và phiên đã xác định.
- Dùng `id` làm khóa node trong phạm vi **một khóa**. Cạnh thể hiện điều hướng giữa các bài, học viên có thể mở trực tiếp bất kỳ bài nào đã xuất bản.
- Các trường thời gian là ISO-8601. Máy chủ quyết định phần trăm và mốc hoàn thành, FE dùng giá trị trả về.

## 6. Trợ lý AI theo bài

Gọi `POST /tutor/hints` với `{courseSlug, lessonSlug, exerciseId?, question}`. Phiên và CSRF bắt buộc. `question` tối đa 1.000 Unicode code point. Chỉ gửi `exerciseId` khi bài tập thuộc đúng bài học mở. Kết quả `{answer, hintLevel}` là JSON đồng bộ.

```typescript
import { api } from "@/lib/api/client";
import type { TutorHint, TutorHintRequest } from "@/lib/api/types";

export function askTutor(input: TutorHintRequest): Promise<TutorHint> {
  return api.post<TutorHint>("/tutor/hints", input, { timeoutMs: 25_000 });
}
```

- Bậc 1 cho phần giải thích. Mở bậc 2 sau 2 lượt chấm chưa đạt và bậc 3 sau 4 lượt. Backend chỉ đếm verdict hoàn tất của đúng tài khoản và bài tập. Lỗi hạ tầng không được tính.
- Render `answer` như văn bản, có trạng thái đang chờ. Hiển thị bậc từ response. Giữ input khi lỗi và cho người dùng chủ động gửi lại. UI nhắc người học chỉ gửi câu hỏi và tránh thông tin cá nhân.
- Backend gửi tiêu đề, trích đoạn bài học và đề công khai, verdict tổng hợp và câu hỏi tới provider đã cấu hình. Email được che theo mẫu. Dữ liệu tài khoản, mã bài nộp, input/output test ẩn và lời giải tham khảo ở lại backend.
- `429 TUTOR_RATE_LIMITED` là giới hạn theo phút, `TUTOR_QUOTA_EXCEEDED` là hạn mức ngày UTC. Lỗi provider trả `502 TUTOR_PROVIDER_UNAVAILABLE` và backend hoàn lượt ngày khi Redis còn khả dụng. `503 TUTOR_UNAVAILABLE` cần trạng thái trợ lý tạm thời tắt.
- Mốc này dùng một lượt hỏi độc lập. Giao diện có thể giữ lịch sử hiển thị theo phiên trình duyệt. Luồng streaming và hội thoại lưu trên server thuộc một vòng thiết kế khác. [Spring AI OpenAI Chat](https://docs.spring.io/spring-ai/reference/2.0/api/chat/openai-chat.html)

## 7. Môi trường và nghiệm thu

- `infra/docker-compose.staging.yml` chạy API, PostgreSQL và Redis bằng cấu hình riêng, có opt-in `pilot` nạp khóa mẫu. Worker dùng cùng image qua profile Compose `grading`. Bật nhận bài sau khi runner riêng và hạn mức đã nghiệm thu. [Triển khai staging](DEPLOYMENT.md)
- Giữ API tại loopback phía máy chủ. Proxy HTTPS phục vụ frontend và `/api/v1` cùng origin. Prometheus scrape `/actuator/prometheus` từ mạng vận hành với bearer token. Màn báo lỗi chỉ cần truyền `traceId`, loại token và nội dung bài nộp khỏi log phía FE. [Observability](OBSERVABILITY.md)
- Để mở pilot cần môi trường staging do nhóm cấp, Judge0 thật trong vùng cô lập, SMTP gửi nhận thật, chính sách và key provider nếu bật Tutor, người nhận cảnh báo và người duyệt nội dung. Kịch bản CI dùng PostgreSQL, Redis và các test double. Ghi kết quả nghiệm thu runner và provider thật riêng. [Triển khai Azure](AZURE_DEPLOYMENT.md)

### Kết quả kiểm tra bản bàn giao

| Kiểm tra | Kết quả đã đối chiếu |
| --- | --- |
| Backend | `mvnw verify` đạt 65 test, 0 lỗi, 0 skip với PostgreSQL 16 và Redis 7. Spotless và Checkstyle đạt. Migration từ schema cũ giữ tài khoản, dữ liệu khóa và liên kết bài tập. |
| Frontend | Sinh lại OpenAPI ổn định. `npm run check` đạt ESLint, TypeScript, 5 test client HTTP và production build. |
| Browser và Sandbox | Chromium đạt 2 luồng học viên và quản trị. 30 bài nộp đồng thời có ID riêng và khớp sáu verdict qua Judge0 HTTP stub. Đã thử quyền sở hữu, che test ẩn và chấm bù bài sau khi mất tín hiệu Redis rồi khởi động lại worker. |
| Staging cục bộ | Compose lên readiness, opt-in dữ liệu pilot, cookie Secure, gửi xác minh/reset qua SMTP Mailpit, thu hồi phiên và ghi tiến độ. Đã scrape metrics có token, kiểm tra 5 rule với promtool và phục hồi dump PostgreSQL vào database tạm. |
| Nghiệm thu liên môi trường | Cần chạy CI sau khi đưa nhánh lên GitHub. Judge0 thật, SMTP thật, OpenAI thật và staging dùng chung cần môi trường của nhóm. |

## 8. Checklist nhận bàn giao

- [ ] FE cùng checkout sinh lại kiểu, chạy `npm run check` và `npm run e2e`.
- [ ] Thực hiện luồng learner đọc bài → tìm bài tập → nộp → thấy điểm → tải lại → mở lịch sử.
- [ ] Tạo khóa nháp, xuất bản bài rồi khóa, đổi thứ tự và thu hồi. Kiểm tra bằng một phiên khách riêng.
- [ ] Kiểm tra `401`, CSRF `403`, 404 do nội dung thu hồi, quota và grader/provider tắt.
- [ ] Đổi qua hai tài khoản, kiểm tra tiến độ và bài nộp riêng tư, đồng thời xóa cache và bản nháp khi đổi phiên.
- [ ] Kiểm tra xác minh, hết hạn và dùng lại token, reset mật khẩu rồi đăng nhập lại.
- [ ] Sau khi có môi trường staging, ký nghiệm thu riêng cho gửi mail thật, Judge0 thật, cảnh báo qua kênh của nhóm và quy trình restore.

[Kiến trúc](ARCHITECTURE.md) · [Trạng thái triển khai](PROJECT_STATUS.md) · [Kiểm thử](TESTING_STRATEGY.md) · [Lộ trình](ROADMAP.md)
