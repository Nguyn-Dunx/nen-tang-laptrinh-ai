# EduSky frontend

Frontend EduSky dùng Next.js, React và TypeScript. Giao diện kế thừa hệ màu và kiểu chữ EduSky v2 trên các màn học, thực hành, lộ trình và tài khoản.

## Chạy local

Cần Node.js 22 trở lên, khuyến nghị Node.js 24 LTS. Chạy backend theo README ở thư mục gốc trước, với profile `dev` để có khóa Python mẫu. Để bài nộp nhận kết quả cuối cùng, cần Redis, worker và Judge0 được cấu hình theo tài liệu backend.

Từ thư mục `frontend` chạy các lệnh sau.

```powershell
npm ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm run dev
```

Mở [EduSky local](http://127.0.0.1:3000). Biến `BACKEND_URL` mặc định là `http://127.0.0.1:8080`. Khởi động lại Next.js sau khi thay biến này. Trên macOS/Linux thay `Copy-Item` bằng `cp`.

Trình duyệt gọi `/api/v1` cùng origin với FE. Next.js chuyển yêu cầu sang backend và giữ cookie phiên. Backend phát triển đã cho phép origin `http://127.0.0.1:3000`. Khi đổi host hoặc cổng FE, cập nhật `FRONTEND_ORIGINS` của backend cho khớp.

## Các luồng đã nối

| Route | Chức năng |
| --- | --- |
| `/`, `/courses` | Khóa đã xuất bản, phân trang, lọc trong trang và mở bài học tiếp theo |
| `/courses/[courseSlug]` | Chi tiết khóa, mục lục và tiến độ |
| `/courses/[courseSlug]/lessons/[lessonSlug]` | Đọc Markdown, lưu tiến độ, đánh dấu hoàn thành và hỏi Tutor theo bài |
| `/dashboard` | Tiếp tục học theo gợi ý của backend, xem tiến độ từng khóa và trạng thái xác minh |
| `/roadmaps` | Sơ đồ năng lực minh họa năm cấp, các cạnh tiên quyết, chi tiết theo nút và đường dẫn sang tài nguyên |
| `/roadmaps/[courseSlug]` | Mục lục bài học và tiến độ theo khóa lấy từ Backend |
| `/practice` | Chọn khóa và mở các bài tập đã xuất bản |
| `/playground` | Chạy thử HTML, CSS và JavaScript trong iframe riêng, có thể mở trực tiếp từ ví dụ Web trong bài học |
| `/exercises/[exerciseId]` | Soạn và nộp Python, xem kết quả và dùng lại mã. Tutor xuất hiện khi API xác nhận bài tập thuộc bài học đang mở |
| `/login`, `/register` | Phiên cookie, CSRF và quay về tác vụ đang làm |
| `/account`, `/verify-email`, `/reset-password` | Hồ sơ và trạng thái email, gửi và xác nhận liên kết, đặt lại mật khẩu và đăng nhập lại |
| `/author` | Bàn biên soạn cho tác giả và quản trị viên. Soạn theo mẫu, xem trước, lưu nháp trong tab, xuất gói gửi duyệt và mở phản hồi |
| `/admin/courses` | Danh mục quản trị và tạo khóa nháp |
| `/admin/roadmaps` | Dựng lộ trình với năm cấp, kéo-thả, nối cạnh, kiểm tra vòng lặp, lưu nháp trong tab và nhập/xuất JSON |
| `/admin/reviews` | Mở gói gửi duyệt, xem trước nội dung và tải tệp phản hồi |
| `/admin/courses/[courseSlug]` | Biên tập, xuất bản/thu hồi, thêm và đổi thứ tự bài |
| `/admin/courses/[courseSlug]/lessons/[lessonSlug]` | Biên tập Markdown và xuất bản/thu hồi bài |

Đăng ký tạo học viên. Trang đến mặc định theo `/auth/me` là Góc học tập cho `LEARNER`, Bàn biên soạn cho `AUTHOR` và Quản trị khóa học cho `ADMIN`. Các liên kết quay lại màn hợp lệ vẫn hoạt động. Backend cấp vai trò tác giả và quản trị, đồng thời kiểm tra quyền và chủ sở hữu theo yêu cầu.

Tác giả tải gói JSON từ Bàn biên soạn và chuyển cho Admin. Admin mở gói trong Rà soát nội dung, tải tệp quyết định kèm nhận xét và chuyển lại cho Tác giả. Với bài học, Admin có thể tải Markdown để nhập vào CMS hiện tại. FE dọn bản thảo trong tab khi đổi phiên. Hợp đồng Roadmap tổng thể, bài kiểm tra đầu vào, tiến độ theo nút và luồng duyệt trên máy chủ nằm trong [bàn giao API cốt lõi](../docs/BACKEND_HANDOFF_CORE.md).

Sandbox dùng luồng nộp bài bất đồng bộ của backend. FE theo dõi `QUEUED` và `RUNNING`, hiển thị `DONE` cùng verdict, hoặc lỗi hạ tầng `FAILED`. Sau 90 giây, người học có thể chủ động tiếp tục kiểm tra. Bản nháp mã được giữ trong `sessionStorage`, theo từng bài và tài khoản. Khi trình duyệt chặn storage, bản nháp được giữ trong bộ nhớ của tab.

## Nền tảng kỹ thuật

- Next.js App Router và React, TypeScript strict. Route và layout tách khỏi module nghiệp vụ.
- TanStack Query quản lý tải dữ liệu, cache, mutation và polling. Khóa cache tiến độ và bài nộp chứa ID tài khoản. Khi đổi phiên, FE hủy yêu cầu đang chờ, xóa cache và mã nháp riêng tư.
- `lib/api/client.ts` xử lý cookie, timeout, CSRF mới cho mỗi lần ghi và Problem Detail. Với lỗi từ API, người dùng có thể sao chép mã hỗ trợ. Token trong liên kết email được xóa khỏi URL khi mở và giữ trong bộ nhớ của trang.
- Tiến độ lấy trạng thái và tỷ lệ từ backend. Tutor dùng timeout 25 giây, giới hạn 1.000 ký tự Unicode, trả gợi ý theo bậc và giữ câu hỏi khi lỗi. Các lượt hỏi hiển thị trong trang hiện tại.
- CodeMirror tải phía client, hỗ trợ Python và thao tác bàn phím. Font và editor được đóng gói cùng ứng dụng.
- React Markdown và remark-gfm render bài học. HTML nhúng bị bỏ qua, URL dùng bộ lọc của React Markdown.
- CSS semantic token ở `app/globals.css`, CSS sandbox trong module. Kích thước và tương phản thích ứng cho desktop, tablet và điện thoại, có chế độ giảm chuyển động.

```text
src/
  app/                  Route, layout và metadata
  components/           Header, footer, Markdown, feedback, provider
  features/
    auth/               Tài khoản, xác minh, đặt lại mật khẩu và vòng đời phiên
    author/             Bàn biên soạn và bản thảo theo tab
    content/            Nhập, xuất và kiểm tra Markdown của bài học
    courses/            Danh mục, đọc bài và khám phá bài tập
    learning/           Tiến độ, góc học tập và mục lục theo khóa
    roadmaps/           Sơ đồ năng lực và trình dựng Roadmap
    tutor/              Gợi ý theo ngữ cảnh bài học và bài tập
    playground/         Chạy thử các đoạn mã Web trong iframe
    sandbox/            Editor, bài nộp, polling và lịch sử
    admin/              Quản trị khóa học và bài học
  lib/
    api/                Client và kiểu sinh từ OpenAPI
    catalog.ts          Query và đường dẫn học tập dùng chung
```

## Kiểu API và kiểm tra

`src/lib/api/schema.d.ts` được sinh từ `../docs/api/openapi.yaml`. Khi backend đổi hợp đồng, cập nhật OpenAPI rồi sinh lại kiểu trong cùng PR.

```powershell
npm run api:generate
npm run check
```

`check` chạy ESLint, TypeScript, test client HTTP, test tài khoản và production build. Bộ test kiểm tra CSRF, phản hồi rỗng, lỗi proxy, hủy yêu cầu khi đổi phiên, xử lý liên kết email và xóa mã nháp. CI đối chiếu kiểu TypeScript sinh từ OpenAPI.

Để kiểm tra thủ công, đi qua khóa Python → bài Nhập dữ liệu → bài tập → đăng ký/đăng nhập → nộp Python → kết quả → lịch sử → dùng lại mã. Với tài khoản quản trị, tạo khóa nháp, thêm bài, xuất bản bài rồi khóa, kiểm tra ở giao diện học viên và thử đổi thứ tự bài. Dùng bộ dữ liệu riêng cho thử nghiệm.

## Kiểm thử tích hợp và nghiệm thu

Mở Docker Desktop rồi chạy hai lệnh sau trong `frontend/`.

```powershell
npx playwright install chromium
npm run e2e
```

Bộ E2E chạy production build trên Chromium với API Spring Boot, PostgreSQL, Redis và worker trong Compose riêng. Các ca kiểm thử đi qua email Mailpit, phiên và dữ liệu theo tài khoản, lộ trình, Tutor, Sandbox và quản trị. Xem cổng, trace và cách chạy lại tại [hướng dẫn E2E](../infra/e2e/README.md).

Mailpit nhận thư và các fixture cung cấp kết quả Tutor và Judge0 cho bộ test local. Trước pilot, nhóm cần nghiệm thu SMTP, Judge0 và OpenAI nếu bật Tutor trên staging dùng chung. Các biến môi trường và phạm vi pilot nằm trong [bàn giao backend](../docs/FRONTEND_HANDOFF.md).
