# Tổng quan chức năng hệ thống EduSky

**Mục đích** Tổng hợp các chức năng hiện có của hệ thống theo góc nhìn người dùng, quản trị và vận hành.  
**Đối tượng đọc** Người dùng, nhóm phát triển, QA và người phụ trách triển khai.  
**Cập nhật lần cuối** 2026-12-13  
**Phạm vi** Đối chiếu mã nguồn và tài liệu hiện có; không xem các mục trong kế hoạch là chức năng đã hoàn thành.

## 1. Giới thiệu

EduSky là nền tảng học lập trình dành cho sinh viên và người mới bắt đầu. Hệ thống cung cấp nội dung khóa học, lộ trình học, theo dõi tiến độ, môi trường thực hành web, chấm bài Python và gia sư AI theo ngữ cảnh bài học. Tác giả và quản trị viên có các công cụ biên tập, duyệt và phát hành nội dung.

## 2. Chức năng dành cho người học

### 2.1. Khám phá khóa học và học bài

- Xem danh mục khóa học và thông tin từng khóa.
- Xem mục lục bài học theo thứ tự; mở bài đã xuất bản bằng đường dẫn riêng.
- Đọc nội dung bài học Markdown, điều hướng tới bài trước hoặc bài kế tiếp.
- Xem bài tập được liên kết với bài học.
- Khách chưa đăng nhập có thể đọc nội dung đã công khai.

### 2.2. Lộ trình học và kiểm tra đầu vào

- Xem lộ trình học công khai dưới dạng đồ thị gồm các cấp: `BEGINNER`, `FOUNDATION`, `INTERMEDIATE`, `ADVANCED`, `SENIOR`.
- Theo dõi các node và mối liên kết giữa khóa học, bài học hoặc bài tập trong lộ trình.
- Làm bài kiểm tra đầu vào, xem kết quả và lịch sử các lần làm.
- Người dùng đã đăng nhập có thể xem tiến độ tổng thể và trạng thái theo từng node.
- Với lộ trình của một khóa, hệ thống cũng cung cấp dạng roadmap tuyến tính theo thứ tự bài học đã xuất bản.

### 2.3. Tiến độ và tiếp tục học

- Ghi nhận trạng thái bài học: chưa bắt đầu, đang học hoặc hoàn thành.
- Xem tiến độ khóa học, số bài đã hoàn thành và phần trăm hoàn thành.
- Dùng chức năng **Tiếp tục học** để quay lại bài đang học hoặc bài tiếp theo cần học.
- Tiến độ gắn với tài khoản; khách không có dữ liệu tiến độ cá nhân.

### 2.4. Thực hành và chấm bài

- Dùng khu vực Try it để thử HTML, CSS và JavaScript trong iframe.
- Mở bài tập Python, đọc đề và mã khởi đầu; nội dung công khai không tiết lộ test ẩn hay lời giải.
- Gửi bài Python để chấm bất đồng bộ, nhận trạng thái và kết quả qua SSE hoặc polling dự phòng.
- Xem verdict, điểm và kết quả từng test theo dữ liệu được phép công khai.
- Xem lịch sử bài nộp của mình, mở chi tiết và dùng lại mã đã nộp.
- Hệ thống áp dụng giới hạn nộp bài và số bài đang chờ theo cấu hình.

### 2.5. Gia sư AI và lời giải

- Gửi câu hỏi cho Tutor trong ngữ cảnh khóa học, bài học và bài tập.
- Tutor trả lời theo các bậc gợi ý; backend xác định bậc dựa trên lịch sử chấm chưa đạt của chính người học.
- Xem lời giải tham khảo khi đáp ứng điều kiện do backend kiểm tra, chẳng hạn đã đạt bài hoặc đã có đủ số lần nộp chưa đạt.
- Gửi phản hồi hữu ích/chưa hữu ích cho tương tác Tutor.
- Hạn mức và nhà cung cấp AI được cấu hình phía máy chủ. Các provider tương thích gồm OpenAI, Azure OpenAI v1 và API tương thích OpenAI.

## 3. Tài khoản và quyền truy cập

- Đăng ký và đăng nhập bằng email, xem hồ sơ tài khoản và đăng xuất.
- Xác minh email và đặt lại mật khẩu bằng liên kết có token.
- Phiên đăng nhập được quản lý phía máy chủ; các thao tác thay đổi dữ liệu được bảo vệ bằng CSRF.
- Hệ thống có ba vai trò chính:
  - **LEARNER**: học nội dung, lưu tiến độ, nộp bài, xem dữ liệu của mình và dùng Tutor theo hạn mức.
  - **AUTHOR**: sử dụng các chức năng học tập và biên tập nội dung trong phạm vi khóa được phân công.
  - **ADMIN**: quản lý nội dung, phân công tác giả, duyệt và phát hành.
- Các trang/API riêng tư kiểm tra vai trò và quyền sở hữu ở backend. Người dùng không thể xem tiến độ hoặc bài nộp của tài khoản khác chỉ bằng cách thay ID.

## 4. Chức năng dành cho tác giả và quản trị viên

### 4.1. Biên tập và duyệt bài học

- Admin phân công hoặc gỡ tác giả khỏi khóa học.
- Tác giả xem các khóa được giao, tạo và lưu bản nháp bài học trên máy chủ.
- Tác giả gửi bản nháp để duyệt và xem lịch sử review.
- Admin xem hàng đợi, đối chiếu bản nháp với nội dung đang công khai, duyệt hoặc yêu cầu chỉnh sửa.
- Admin phát hành nội dung đã duyệt hoặc khôi phục một phiên bản đã phát hành trước đó.
- Nội dung nháp và bản review được tách khỏi nội dung công khai; thay đổi nháp không làm thay đổi bài đang được người học truy cập.

### 4.2. Quản lý khóa học và bài tập

- Admin tạo, sửa, sắp xếp, xuất bản hoặc thu hồi khóa học và bài học.
- Admin tạo và sửa bản nháp bài tập Python, quản lý mã khởi đầu, lời giải, test công khai và test ẩn, sau đó phát hành bài tập.
- Tác giả có thể biên tập bài học theo phân công; luồng tác giả gửi duyệt bài tập và quản lý phiên bản bài tập chưa được triển khai đầy đủ.

### 4.3. Quản lý lộ trình

- Admin tạo và lưu bản nháp lộ trình, sắp xếp node bằng thao tác kéo-thả, cấu hình cấp độ và liên kết tài nguyên.
- Admin quản lý câu hỏi và lựa chọn cho bài kiểm tra đầu vào.
- Backend kiểm tra tính hợp lệ của đồ thị, tài nguyên và dữ liệu trước khi phát hành.
- Bản nháp được lưu riêng; người học chỉ xem snapshot đã phát hành.

### 4.4. Quản trị người dùng, cấu hình và thống kê

- Admin xem danh sách tài khoản và cập nhật vai trò qua API quản trị.
- Admin có các màn hình/quy trình cho hàng đợi duyệt, khóa học, bài học, bài tập, lộ trình và phân tích.
- Có API cấu hình giới hạn sandbox và cấu hình Tutor; việc dùng provider thật phụ thuộc cấu hình môi trường và thông tin xác thực được cấp khi triển khai.
- Có báo cáo phân tích tổng hợp liên quan đến hoạt động nội dung, tài khoản, bài nộp và Tutor.

## 5. Chức năng nền tảng và vận hành

- Backend là modular monolith Spring Boot, cung cấp REST API và tiến trình worker chấm bài.
- PostgreSQL lưu dữ liệu nghiệp vụ; Flyway quản lý thay đổi schema. Redis hỗ trợ hàng đợi chấm, sự kiện và giới hạn tần suất.
- Worker nhận bài chấm, gọi Judge0 qua adapter, tổng hợp kết quả và cập nhật trạng thái. PostgreSQL là nguồn dữ liệu chuẩn của bài nộp; worker có cơ chế lease/khôi phục để xử lý công việc bị gián đoạn.
- API có health/readiness, request ID, định dạng lỗi thống nhất và metrics cho vận hành.
- Frontend Next.js/React/TypeScript sử dụng API cùng origin và hợp đồng OpenAPI.
- Repo có cấu hình Docker Compose cho phát triển và staging, quy trình kiểm thử frontend/backend/E2E, cùng tài liệu triển khai và khôi phục dữ liệu.

## 6. Phạm vi hiện có và điểm cần lưu ý

Các chức năng ở trên được đối chiếu với ứng dụng và tài liệu dự án. Một số tích hợp cần được phân biệt giữa **đã có mã/chạy với dịch vụ giả lập** và **đã nghiệm thu trên hạ tầng thật**:

- Judge0 có adapter và worker; kết quả kiểm thử nội bộ dùng stub. Judge0 thật, mức độ cô lập và tải trên môi trường triển khai cần được nghiệm thu riêng.
- Tutor có tích hợp provider qua cấu hình; chất lượng, chính sách dữ liệu và hạn mức chi phí với provider thật cần được đánh giá trước pilot.
- Xác minh email/đặt lại mật khẩu đã có luồng ứng dụng; SMTP thật phụ thuộc cấu hình môi trường.
- Dashboard cộng đồng hiện có khu luyện tập tổng hợp bài tập. Q&A, bảng xếp hạng và phỏng vấn thử chưa có.
- Blog, quiz trong khóa học, bookmark, ghi chú, OAuth và một số màn quản lý/cấu hình nâng cao nằm ngoài chức năng hiện có hoặc còn trong kế hoạch.
- Số liệu kiểm thử trong tài liệu bàn giao là kết quả tại thời điểm ghi nhận; cần chạy lại CI và nghiệm thu staging cho bản triển khai thực tế.

## 7. Tài liệu tham khảo

- [README tổng quan và hướng dẫn chạy](../README.md)
- [Hiện trạng và điều kiện mở pilot](PROJECT_STATUS.md)
- [Kiến trúc hệ thống](ARCHITECTURE.md)
- [Bàn giao chức năng backend cốt lõi](CORE_BACKEND_DELIVERY.md)
- [Bàn giao frontend và luồng tích hợp](FRONTEND_HANDOFF.md)
- [Hợp đồng API](api/openapi.yaml)
- [Xác thực và bảo mật](AUTH_SECURITY.md)
