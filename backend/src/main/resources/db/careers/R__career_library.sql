-- Optional course library. Run as one transaction after V26. Never replace an existing course.
CREATE TEMP TABLE track_seed(track text, name text, level text, seq int, title text, goal text, project text, first_check text, second_check text) ON COMMIT DROP;
INSERT INTO track_seed VALUES
('java', 'Java Backend', 'fresher', 1, 'Làm được việc với sự hướng dẫn', 'Nắm chắc nền tảng Java, làm quen với quy trình của nhóm và hoàn thành một nhiệm vụ nhỏ từ lúc nhận yêu cầu đến khi được duyệt code.', 'Viết API đăng ký khóa học', 'Tạo endpoint đăng ký và lưu dữ liệu bằng JPA. Trả lỗi rõ ràng nếu khóa học không tồn tại hoặc học viên đăng ký trùng.', 'Viết test cho cả ba tình huống, gửi pull request kèm cách chạy bằng Docker và giải thích được luồng truy vấn SQL.'),
('java', 'Java Backend', 'junior', 2, 'Độc lập triển khai một tính năng', 'Tự thiết kế, kiểm thử và bàn giao trọn vẹn một module nghiệp vụ. Dự đoán lỗi thường gặp trước khi đưa vào sử dụng.', 'Giữ chỗ cho lớp học có giới hạn', 'Chứng minh hai yêu cầu đồng thời không thể chiếm cùng chỗ cuối. Kiểm thử quyền học viên và quản trị viên bằng Testcontainers.', 'Phát sự kiện sau khi đăng ký thành công, làm mới cache số chỗ và so sánh số truy vấn trước và sau khi xử lý N+1.'),
('java', 'Java Backend', 'middle', 3, 'Tối ưu hiệu năng và độ ổn định', 'Chịu trách nhiệm cho các luồng nghiệp vụ quan trọng khi tải tăng hoặc một dịch vụ gặp sự cố. Dùng số liệu để chọn giải pháp.', 'Giữ ổn định hệ thống khi mở đăng ký', 'Đo độ trễ p95 và tỷ lệ lỗi khi tải tăng. Dùng trace, execution plan hoặc JVM dump để chứng minh nguyên nhân và đo lại sau tối ưu.', 'Mô phỏng consumer ngừng hoạt động. Phát lại sự kiện mà không tạo đăng ký trùng và viết hướng dẫn khôi phục cho ca trực.'),
('java', 'Java Backend', 'senior', 4, 'Thiết kế kiến trúc và dẫn dắt kỹ thuật', 'Đưa ra quyết định dài hạn cho hệ thống và đội ngũ. Chuyển yêu cầu sản phẩm còn mơ hồ thành phương án có thể triển khai, đo lường và điều chỉnh.', 'Mở rộng dịch vụ đăng ký sang vùng thứ hai', 'Viết RFC so sánh ít nhất hai kiến trúc, nêu mục tiêu phục hồi, chi phí và cách xử lý khi mất một vùng.', 'Bảo vệ phương án trước nhóm, ghi ADR và mô tả cách chuyển từng phần từ hệ thống cũ mà vẫn tiếp nhận đăng ký.'),
('frontend', 'Frontend Developer', 'fresher', 1, 'Xây trang Web dùng được với chuột và bàn phím', 'Từ bản thiết kế đến một trang đăng ký có ngữ nghĩa, vừa màn hình và báo lỗi rõ ràng.', 'Trang đăng ký lớp học', 'Hoàn thành biểu mẫu bằng bàn phím và sửa lỗi nhập liệu.', 'Kiểm tra 320 px, 1366 px và khi phóng to chữ.'),
('frontend', 'Frontend Developer', 'junior', 2, 'Làm chủ luồng dữ liệu giao diện', 'Xây bộ lọc tìm lớp, đồng bộ URL và xử lý mạng chậm mà không hiển thị kết quả cũ.', 'Danh sách lớp có tìm kiếm', 'Chia sẻ URL chứa bộ lọc và mở lại đúng kết quả.', 'Mô phỏng mất mạng và thử gửi hai truy vấn liên tiếp.'),
('frontend', 'Frontend Developer', 'middle', 3, 'Tối ưu trải nghiệm khi dữ liệu tăng', 'Đo độ phản hồi, chi phí tải JavaScript và độ ổn định bố cục trên thiết bị thật.', 'Bảng theo dõi học tập lớn', 'Đo trước và sau khi tối ưu danh sách 10.000 dòng.', 'Giữ focus và vị trí cuộn khi cập nhật dữ liệu.'),
('frontend', 'Frontend Developer', 'senior', 4, 'Dẫn dắt kiến trúc Frontend', 'Thiết kế hợp đồng giữa các nhóm, bảo vệ trải nghiệm người dùng và chuyển đổi dần hệ thống cũ.', 'Nâng cấp thư viện giao diện dùng chung', 'Lập kế hoạch chuyển hai ứng dụng mà không gián đoạn phát hành.', 'Viết tiêu chí nghiệm thu accessibility và ngân sách hiệu năng.'),
('python', 'Python Backend', 'fresher', 1, 'Viết dịch vụ Python đầu tiên', 'Xử lý dữ liệu nhập, tách hàm và xây API có thể kiểm thử.', 'API ghi nhật ký học tập', 'Ghi một phiên học hợp lệ và trả lỗi có ích cho đầu vào sai.', 'Đảm bảo chạy lại test trên môi trường Python sạch.'),
('python', 'Python Backend', 'junior', 2, 'Xây API có dữ liệu bền vững', 'Quản lý transaction, phân quyền theo tài nguyên và tách việc chạy nền khỏi request.', 'Theo dõi tiến độ khóa học', 'Chứng minh hai tài khoản không thể đọc ghi tiến độ của nhau.', 'Nộp cùng một sự kiện hai lần mà chỉ tăng thời lượng một lần.'),
('python', 'Python Backend', 'middle', 3, 'Điều phối tác vụ bất đồng bộ', 'Đặt giới hạn đồng thời, đo độ trễ và kiểm soát bộ nhớ khi xử lý nhiều phiên học.', 'Nhập lịch sử từ dịch vụ bên ngoài', 'Nhập một tệp lớn mà bộ nhớ không tăng theo toàn bộ số dòng.', 'Giới hạn số yêu cầu đồng thời và xử lý được dịch vụ chậm.'),
('python', 'Python Backend', 'senior', 4, 'Định hình nền tảng dịch vụ', 'Cân bằng tốc độ phát triển, chi phí vận hành và khả năng nâng cấp API.', 'Di chuyển dịch vụ báo cáo', 'Cho client cũ và mới cùng chạy trong giai đoạn chuyển đổi.', 'Viết kế hoạch hạ phiên bản nếu số liệu sai lệch.'),
('devops', 'DevOps', 'fresher', 1, 'Vận hành được một ứng dụng nhỏ', 'Theo dấu yêu cầu từ tên miền đến tiến trình, tự dựng và kiểm tra một dịch vụ.', 'Đưa ứng dụng lên máy thử nghiệm', 'Khởi động ứng dụng từ cấu hình sạch và xác nhận phản hồi HTTP.', 'Tìm nguyên nhân khi dịch vụ không nhận kết nối.'),
('devops', 'DevOps', 'junior', 2, 'Tự động hóa phát hành', 'Xây pipeline lặp lại được, có kiểm tra sức khỏe và đường quay lui.', 'Pipeline cho ứng dụng học tập', 'Đưa cùng một image từ môi trường thử sang phát hành.', 'Quay về phiên bản trước khi kiểm tra sẵn sàng thất bại.'),
('devops', 'DevOps', 'middle', 3, 'Giữ dịch vụ ổn định khi tải tăng', 'Lập ngân sách tài nguyên, đo mức phục vụ và thực hành xử lý sự cố.', 'Triển khai nhiều phiên bản song song', 'Giữ lưu lượng khỏi bản chưa sẵn sàng.', 'Viết hướng dẫn trực xử lý tỷ lệ lỗi tăng.'),
('devops', 'DevOps', 'senior', 4, 'Thiết kế nền tảng vận hành', 'Biến yêu cầu độ tin cậy thành tiêu chuẩn dịch vụ và phương án dự phòng có thể diễn tập.', 'Kế hoạch phục hồi toàn vùng', 'Đo thời gian và lượng dữ liệu mất trong buổi diễn tập.', 'Trình bày chi phí dự phòng cùng giới hạn của kế hoạch.'),
('data', 'Data Engineer', 'fresher', 1, 'Tạo bộ dữ liệu có thể kiểm chứng', 'Biến tệp thô thành bảng báo cáo và giải thích được từng con số.', 'Báo cáo số phút học theo lớp', 'Nạp tệp CSV có ô trống và mã học viên trùng.', 'Đối chiếu tổng phút theo lớp với dữ liệu gốc.'),
('data', 'Data Engineer', 'junior', 2, 'Xây pipeline chạy lại an toàn', 'Tách trích xuất, biến đổi và nạp. Mỗi lần chạy lại cùng đầu vào phải cho cùng kết quả.', 'Đồng bộ phiên học hằng ngày', 'Xử lý dữ liệu đến muộn và lặp lại một ngày bất kỳ.', 'Phát hiện khóa trùng trước khi đưa vào báo cáo.'),
('data', 'Data Engineer', 'middle', 3, 'Xử lý dữ liệu lớn và đến muộn', 'Chọn phân vùng theo kiểu truy vấn và kiểm soát chi phí xử lý lại.', 'Báo cáo gần thời gian thực', 'Tái hiện sự kiện tới muộn và đối chiếu số liệu sau hiệu chỉnh.', 'Đo lượng dữ liệu đọc trước và sau tối ưu.'),
('data', 'Data Engineer', 'senior', 4, 'Quản trị nền tảng dữ liệu', 'Thống nhất định nghĩa chỉ số, chi phí và trách nhiệm giữa các đội sử dụng dữ liệu.', 'Chuyển đổi kho dữ liệu báo cáo', 'So sánh song song hai kho theo ngày và từng lớp.', 'Xác định chủ sở hữu, quyền đọc và lộ trình ngừng bảng cũ.');

CREATE TEMP TABLE skill_seed(track text, level text, pos int, skill text, description text, prompt text, choices jsonb, answer int, explanation text) ON COMMIT DROP;
INSERT INTO skill_seed VALUES
('java', 'fresher', 1, 'Java Core', 'Dùng OOP để mô hình hóa nghiệp vụ. Chọn Collections phù hợp, xử lý dữ liệu bằng Stream API và phân biệt các tình huống cần bắt hoặc chuyển tiếp exception.', 'Một danh sách mã học viên có bản ghi trùng. Chọn cấu trúc nào để giữ lần xuất hiện đầu tiên theo đúng thứ tự?', '["LinkedHashSet", "HashMap không có thứ tự", "ArrayList chỉ dùng add"]', 0, 'LinkedHashSet giữ thứ tự chèn và bỏ phần tử đã có theo equals và hashCode.'),
('java', 'fresher', 2, 'SQL và Spring Boot', 'Viết truy vấn JOIN, GROUP BY và xác định ranh giới transaction. Xây RESTful API với Spring Data JPA, lần theo dữ liệu từ Controller → Service → Repository → DB.', 'Cần đếm cả lớp có 0 học viên. Nên ghép bảng lớp với đăng ký thế nào?', '["INNER JOIN và COUNT(*)", "CROSS JOIN", "LEFT JOIN và COUNT trên khóa đăng ký"]', 2, 'LEFT JOIN giữ dòng của lớp trống. COUNT trên khóa đăng ký bỏ qua NULL.'),
('java', 'fresher', 3, 'Chất lượng và vận hành', 'Làm việc theo Git flow, gửi pull request nhỏ. Viết unit test bằng JUnit và Mockito, đọc log để tìm nguyên nhân lỗi và chạy ứng dụng bằng Docker.', 'Muốn kiểm tra nhánh từ chối lớp đã đầy mà không khởi động cơ sở dữ liệu. Làm gì trước?', '["Chạy toàn bộ ứng dụng", "Chỉ kiểm tra getter của entity", "Giả lập repository và gọi service"]', 2, 'Mock cô lập dữ liệu đầu vào để kiểm tra hành vi của service.'),
('java', 'fresher', 4, 'Cách làm việc', 'Khi bị vướng, mô tả kết quả mong đợi, dữ liệu tái hiện, những cách đã thử và một câu hỏi cụ thể cho người hướng dẫn.', 'Một yêu cầu thỉnh thoảng trả 409. Thông tin nào giúp đồng đội tái hiện nhanh nhất?', '["Chỉ ảnh mã trạng thái", "Toàn bộ log không lọc", "Hai request tối giản cùng thứ tự và kết quả mong đợi"]', 2, 'Một ví dụ tái hiện nhỏ loại bỏ nhiễu và cho thấy thứ tự thao tác.'),
('java', 'junior', 1, 'Xử lý đồng thời và dữ liệu', 'Nhận diện race condition khi dùng nhiều luồng. Chuẩn hóa bảng, chọn index, xử lý N+1 query trong Hibernate/JPA và giải thích khi dùng lazy loading, eager loading hoặc locking.', 'Hai giao dịch cùng đọc thấy còn một ghế. Cách nào ngăn số ghế xuống âm khi cập nhật?', '["Thêm sleep vào service", "Chỉ đọc lại cache trước khi ghi", "UPDATE có điều kiện còn ghế và kiểm tra số dòng"]', 2, 'Điều kiện nằm trong thao tác ghi nguyên tử. Không cập nhật được dòng nào có nghĩa là cần báo hết chỗ.'),
('java', 'junior', 2, 'Tích hợp và phân quyền', 'Dùng Spring Security với OAuth2, JWT và RBAC. Quản lý thời hạn cache Redis và truyền sự kiện qua producer, consumer của RabbitMQ hoặc Kafka.', 'Bảng quyền đã thay đổi nhưng cache vẫn trả vai trò cũ. Cần làm gì sau khi commit?', '["Tăng TTL lên một ngày", "Vô hiệu hóa khóa cache liên quan", "Chỉ ẩn nút trên giao diện"]', 1, 'Xóa giá trị cũ sau commit giúp lần đọc tiếp theo lấy quyền hiện tại.'),
('java', 'junior', 3, 'Chất lượng và vận hành', 'Kiểm thử tích hợp với Testcontainers, đưa test vào CI/CD. Đọc metric và trace để tìm truy vấn chậm hoặc dịch vụ gây nghẽn.', 'Danh sách 100 lớp phát sinh 101 truy vấn. Phép đo nào xác nhận đã sửa N+1?', '["Đếm số entity trong mã nguồn", "Chỉ đếm request HTTP", "So sánh số câu SQL trên cùng bộ dữ liệu"]', 2, 'Giữ dữ liệu cố định và thay đổi số lớp để nhìn ra số truy vấn tăng theo N.'),
('java', 'junior', 4, 'Cách làm việc', 'Liệt kê các trường hợp biên trước khi code. Thống nhất cách trả lỗi, tách logic rõ ràng và ghi lại những quyết định người bảo trì cần biết.', 'Client cần phân biệt trùng đăng ký với lỗi hệ thống. Nên trả gì khi trùng?', '["409 cùng mã lỗi nghiệp vụ ổn định", "500 kèm stack trace", "200 và một chuỗi tùy ý"]', 0, 'Mã trạng thái và mã nghiệp vụ giúp client xử lý xung đột có chủ đích.'),
('java', 'middle', 1, 'JVM và SQL nâng cao', 'Phân tích Java Memory Model, heap dump, thread dump và log Garbage Collection trước khi tinh chỉnh GC. Đọc execution plan, chọn partitioning và isolation level phù hợp.', 'Tải tăng nhưng CPU thấp và nhiều request chờ. Công cụ nào giúp thấy luồng chờ khóa?', '["Bản kê kích thước JAR", "Chỉ xem số lần GC", "Nhiều thread dump lấy cách nhau vài giây"]', 2, 'Đối chiếu các stack và lock owner lặp lại để tìm điểm chờ kéo dài.'),
('java', 'middle', 2, 'Hệ thống phân tán', 'Phối hợp timeout, retry, circuit breaker, rate limiting và idempotency. Thiết kế Kafka partition, consumer group, dead-letter queue và xử lý nhất quán dữ liệu với Outbox hoặc Saga.', 'DB đã ghi đăng ký nhưng tiến trình chết trước khi gửi sự kiện. Giải pháp nào phù hợp?', '["Ghi sự kiện vào biến tạm", "Gửi email trước khi bắt đầu transaction", "Ghi Outbox cùng transaction với đăng ký"]', 2, 'Outbox giữ sự kiện trên đĩa để worker gửi lại. Consumer vẫn cần chống xử lý trùng.'),
('java', 'middle', 3, 'Vận hành production', 'Triển khai trên cloud và Kubernetes. Kết nối log tập trung, Prometheus, Grafana và OpenTelemetry để phát hiện, khoanh vùng và xử lý sự cố khi trực on-call.', 'Chỉ 5% request chậm, cần biết chờ ở đâu. Nên đối chiếu gì?', '["Trace của request chậm với các span truy vấn", "Số dòng code", "Thời gian trung bình cả ngày"]', 0, 'Khoảng thời gian trên từng span giúp tách thời gian chờ DB khỏi gọi dịch vụ khác.'),
('java', 'middle', 4, 'Quyết định kỹ thuật', 'So sánh modular monolith với microservices, SQL với NoSQL theo tải và chi phí vận hành thực tế. Review code và hướng dẫn Fresher, Junior.', 'Một nhóm nhỏ chưa cần triển khai độc lập từng phần. Bước đầu nào dễ đánh giá nhất?', '["Tách ngay mỗi bảng thành một service", "Đổi hết sang NoSQL", "Tách ranh giới module và đo nhu cầu mở rộng"]', 2, 'Ranh giới rõ cho phép đo chi phí giao tiếp và thử tách dần khi có nhu cầu.'),
('java', 'senior', 1, 'Kiến trúc và quy mô', 'Thiết kế hệ thống có độ sẵn sàng và thông lượng cao. Đánh giá multi-region, sharding và replication theo yêu cầu nhất quán, thời gian phục hồi và ngân sách.', 'Hai vùng cùng bán chỗ cuối. Cách nào giữ giới hạn cứng khi mạng gián đoạn?', '["Phân quyền ghi theo lớp và từ chối ghi khi chưa xác định chủ", "Cho phép ghi tự do rồi cộng lại", "Dùng cache cục bộ độc lập"]', 0, 'Một chủ ghi có cơ chế loại trừ tránh hai vùng cùng cấp một chỗ.'),
('java', 'senior', 2, 'Chuyển đổi hệ thống', 'Tách dần chức năng legacy theo Strangler Fig. Lập kế hoạch chuyển dữ liệu, kiểm chứng kết quả, chuyển lưu lượng từng phần và quay lui khi cần.', 'Muốn thay dịch vụ cũ mà có thể quay lui từng bước. Chọn cách chuyển nào?', '["Chuyển từng nhóm yêu cầu qua lớp định tuyến", "Đổi DNS mà không đo lỗi", "Xóa hệ thống cũ ngay khi build xong"]', 0, 'Strangler Fig cho phép chuyển từng phần và theo dõi trước khi tăng lưu lượng.'),
('java', 'senior', 3, 'Chi phí và bảo mật', 'Cân đối chi phí cloud với hiệu năng. Rà soát ranh giới tin cậy, quyền truy cập và các lỗi đồng thời khó tái hiện khi mạng phân vùng hoặc dữ liệu lệch giữa các vùng.', 'Chi phí tăng gấp đôi khi lượt đăng ký tăng ba lần. Cần đo thêm gì?', '["Chi phí mỗi đăng ký thành công và độ trễ", "Tổng số dòng log", "Số commit trong tháng"]', 0, 'Chi phí đơn vị đi cùng chất lượng dịch vụ mới cho phép so sánh công bằng.'),
('java', 'senior', 4, 'Dẫn dắt và sản phẩm', 'Làm rõ mục tiêu với Product và Business, viết RFC để lấy phản hồi và ADR để lưu quyết định. Cùng nhóm xây dựng chuẩn coding, review và vận hành.', 'Hai nhóm chưa thống nhất phương án lưu dữ liệu. Tài liệu nào nên đưa ra trước quyết định?', '["Chỉ ghi ADR đã chốt", "Danh sách tên thư viện", "RFC nêu phương án, tiêu chí và rủi ro"]', 2, 'RFC mở vòng phản biện. ADR ghi lại quyết định sau khi thống nhất.'),
('frontend', 'fresher', 1, 'HTML có ngữ nghĩa', 'Dùng phần tử theo đúng hành vi. Label nối với input bằng for và id để tên trường luôn đọc được.', 'Nút gửi đang dùng div và chỉ xử lý click. Thay bằng gì?', '["button type submit bên trong form", "span có màu nổi"]', 0, 'Dùng phần tử theo đúng hành vi. Label nối với input bằng for và id để tên trường luôn đọc được.'),
('frontend', 'fresher', 2, 'Bố cục CSS', 'Flexbox phân phối theo một trục. Grid phù hợp khi các thẻ cần thẳng hàng cả chiều ngang và dọc.', 'Cần các cột tự co khi thiếu chỗ. Chọn khai báo nào?', '["repeat(auto-fit, minmax(min(100%, 16rem), 1fr))", "Ba cột cố định mỗi cột 480px"]', 0, 'Flexbox phân phối theo một trục. Grid phù hợp khi các thẻ cần thẳng hàng cả chiều ngang và dọc.'),
('frontend', 'fresher', 3, 'Sự kiện JavaScript', 'Lắng nghe submit ở form để dùng chung logic cho phím Enter và nút gửi. Phân biệt target và currentTarget.', 'Gửi bằng Enter bỏ qua kiểm tra vì code chỉ nghe click. Nên chuyển xử lý tới đâu?', '["Sự kiện submit của form", "Sự kiện mouseover của nút"]', 0, 'Lắng nghe submit ở form để dùng chung logic cho phím Enter và nút gửi. Phân biệt target và currentTarget.'),
('frontend', 'fresher', 4, 'Truy cập và phản hồi', 'Đặt thông báo lỗi cạnh trường nhập và liên kết bằng aria-describedby. Giữ nội dung đã điền để người dùng sửa nhanh.', 'Trường email sai định dạng. Điều gì giúp người dùng sửa đúng?', '["Chỉ đổi màu viền", "Đưa focus đến trường lỗi kèm lý do"]', 1, 'Đặt thông báo lỗi cạnh trường nhập và liên kết bằng aria-describedby. Giữ nội dung đã điền để người dùng sửa nhanh.'),
('frontend', 'junior', 1, 'State và React', 'Giữ một nguồn dữ liệu cho mỗi giá trị. Tính danh sách lọc từ dữ liệu gốc và điều kiện tìm kiếm khi render.', 'Danh sách gốc đổi nhưng kết quả lọc không đổi. Nên bỏ gì?', '["Bản sao danh sách lọc trong state", "Dữ liệu đầu vào"]', 0, 'Giữ một nguồn dữ liệu cho mỗi giá trị. Tính danh sách lọc từ dữ liệu gốc và điều kiện tìm kiếm khi render.'),
('frontend', 'junior', 2, 'Gọi API', 'Hủy fetch không còn cần bằng AbortController hoặc bỏ kết quả cũ theo mã yêu cầu. Tách lỗi khỏi danh sách rỗng.', 'Truy vấn cũ về sau và ghi đè truy vấn mới. Phải kiểm tra gì trước khi cập nhật?', '["Mã yêu cầu còn là mã mới nhất", "Response có nhiều phần tử hơn"]', 0, 'Hủy fetch không còn cần bằng AbortController hoặc bỏ kết quả cũ theo mã yêu cầu. Tách lỗi khỏi danh sách rỗng.'),
('frontend', 'junior', 3, 'TypeScript', 'Kiểu phân biệt bằng trường status loại bỏ những tổ hợp vô nghĩa như vừa đang tải vừa thành công.', 'Muốn chỉ đọc data khi tải xong. Nên dùng gì?', '["Union có nhánh success chứa data", "Ép mọi giá trị thành any"]', 0, 'Kiểu phân biệt bằng trường status loại bỏ những tổ hợp vô nghĩa như vừa đang tải vừa thành công.'),
('frontend', 'junior', 4, 'Kiểm thử giao diện', 'Kiểm tra hành vi qua vai trò và tên điều khiển. Chờ kết quả có thể quan sát thay cho thời gian ngủ cố định.', 'Cần xác nhận lọc được lớp Java. Nên chờ gì?', '["Đúng 300 ms", "Dòng lớp Java xuất hiện"]', 1, 'Kiểm tra hành vi qua vai trò và tên điều khiển. Chờ kết quả có thể quan sát thay cho thời gian ngủ cố định.'),
('frontend', 'middle', 1, 'Hiệu năng render', 'Dùng profiler để tìm component render nhiều. Virtualization chỉ giữ phần danh sách gần vùng nhìn thấy.', 'Danh sách dài tạo 50.000 phần tử DOM. Cách nào giảm trực tiếp số phần tử?', '["Render theo cửa sổ cuộn", "Đổi màu nền"]', 0, 'Dùng profiler để tìm component render nhiều. Virtualization chỉ giữ phần danh sách gần vùng nhìn thấy.'),
('frontend', 'middle', 2, 'Tải tài nguyên', 'Tách bundle theo tuyến hoặc tính năng. Ảnh cần có tỷ lệ dự kiến để trình duyệt đặt trước chỗ.', 'Biểu đồ chỉ xuất hiện sau khi mở chi tiết. Nên tải mã khi nào?', '["Trong bundle khởi động mọi trang", "Theo nhu cầu khi mở chi tiết"]', 1, 'Tách bundle theo tuyến hoặc tính năng. Ảnh cần có tỷ lệ dự kiến để trình duyệt đặt trước chỗ.'),
('frontend', 'middle', 3, 'SSR và hydration', 'Nội dung render đầu tiên phía client phải khớp HTML server. Dữ liệu chỉ có trong trình duyệt cần được đồng bộ sau hydration.', 'Render giờ địa phương khiến server và trình duyệt khác nhau. Chọn hướng nào?', '["Dùng cùng múi giờ cho lần render đầu", "Ẩn toàn bộ cảnh báo hydration"]', 0, 'Nội dung render đầu tiên phía client phải khớp HTML server. Dữ liệu chỉ có trong trình duyệt cần được đồng bộ sau hydration.'),
('frontend', 'middle', 4, 'Quan sát lỗi', 'Gắn phiên bản build vào sự kiện lỗi và so sánh cùng phân khúc trình duyệt. Loại dữ liệu cá nhân khỏi báo cáo.', 'Lỗi chỉ tăng sau một lần phát hành. Trục phân nhóm nào hữu ích nhất?', '["Thứ tự họ tên học viên", "Phiên bản build và trình duyệt"]', 1, 'Gắn phiên bản build vào sự kiện lỗi và so sánh cùng phân khúc trình duyệt. Loại dữ liệu cá nhân khỏi báo cáo.'),
('frontend', 'senior', 1, 'Design system', 'Tách token ngữ nghĩa khỏi màu cụ thể. Mô tả đủ trạng thái focus, lỗi và vô hiệu hóa cho từng control.', 'Đổi màu thương hiệu nhưng giữ màu báo lỗi. Nên đổi gì?', '["Mọi mã màu đỏ và xanh", "Token hành động chính"]', 1, 'Tách token ngữ nghĩa khỏi màu cụ thể. Mô tả đủ trạng thái focus, lỗi và vô hiệu hóa cho từng control.'),
('frontend', 'senior', 2, 'Ranh giới ứng dụng', 'Chia module theo nghiệp vụ và hợp đồng dữ liệu. Chỉ tách triển khai khi lợi ích độc lập lớn hơn chi phí tích hợp.', 'Hai nhóm cần dùng chung component nhưng có chu kỳ phát hành khác nhau. Cần gì?', '["API có phiên bản và chính sách tương thích", "Sao chép rồi sửa riêng mọi component"]', 0, 'Chia module theo nghiệp vụ và hợp đồng dữ liệu. Chỉ tách triển khai khi lợi ích độc lập lớn hơn chi phí tích hợp.'),
('frontend', 'senior', 3, 'Chiến lược phát hành', 'Dùng cờ tính năng, mở dần cho nhóm nhỏ và so sánh tỷ lệ hoàn thành trước khi mở rộng.', 'Tỷ lệ hoàn thành giảm rõ ở nhóm thử. Bước đầu là gì?', '["Mở rộng ngay cho tất cả", "Tắt cờ và kiểm tra luồng bị ảnh hưởng"]', 1, 'Dùng cờ tính năng, mở dần cho nhóm nhỏ và so sánh tỷ lệ hoàn thành trước khi mở rộng.'),
('frontend', 'senior', 4, 'Tiêu chuẩn kỹ thuật', 'Đặt ngân sách bundle và kiểm tra thay đổi giao diện trong CI. Ghi ngoại lệ có chủ sở hữu và thời hạn.', 'Nhiều bản phát hành cùng tăng nhẹ dung lượng. Cần kiểm tra gì?', '["Số file CSS", "Tổng dung lượng theo tuyến so với ngân sách"]', 1, 'Đặt ngân sách bundle và kiểm tra thay đổi giao diện trong CI. Ghi ngoại lệ có chủ sở hữu và thời hạn.'),
('python', 'fresher', 1, 'Kiểu dữ liệu', 'Dùng dict để tra cứu theo mã, set để loại trùng và list khi thứ tự là một phần của kết quả.', 'Cần kiểm tra nhanh một mã đã xuất hiện. Dùng gì?', '["set các mã đã thấy", "Nối tất cả mã thành một chuỗi"]', 0, 'Dùng dict để tra cứu theo mã, set để loại trùng và list khi thứ tự là một phần của kết quả.'),
('python', 'fresher', 2, 'Hàm và ngoại lệ', 'Chia việc đọc dữ liệu khỏi tính toán. Bắt ValueError sát nơi chuyển đổi và để lỗi ngoài dự kiến được phát hiện.', 'Nhập chuỗi rỗng thay số phút. Nên bắt lỗi ở đâu?', '["Bao toàn chương trình bằng except trống", "Quanh bước chuyển sang int"]', 1, 'Chia việc đọc dữ liệu khỏi tính toán. Bắt ValueError sát nơi chuyển đổi và để lỗi ngoài dự kiến được phát hiện.'),
('python', 'fresher', 3, 'API với FastAPI', 'Khai báo schema đầu vào và giới hạn số phút ở biên API. Phân biệt lỗi kiểm tra dữ liệu với lỗi lưu trữ.', 'Số phút phải lớn hơn 0. Nên đặt điều kiện ở đâu để từ chối sớm?', '["Chỉ trong phần hiển thị HTML", "Schema request và quy tắc nghiệp vụ"]', 1, 'Khai báo schema đầu vào và giới hạn số phút ở biên API. Phân biệt lỗi kiểm tra dữ liệu với lỗi lưu trữ.'),
('python', 'fresher', 4, 'Môi trường và pytest', 'Tạo môi trường ảo riêng và khóa phiên bản phụ thuộc. Dùng pytest.mark.parametrize để chạy cùng quy tắc với nhiều đầu vào.', 'Cần kiểm tra các mốc 0, 1 và 60. Cách nào dễ bổ sung nhất?', '["Một test chỉ kiểm tra 60", "Một bảng tham số và kết quả mong đợi"]', 1, 'Tạo môi trường ảo riêng và khóa phiên bản phụ thuộc. Dùng pytest.mark.parametrize để chạy cùng quy tắc với nhiều đầu vào.'),
('python', 'junior', 1, 'SQLAlchemy', 'Giữ session trong phạm vi một tác vụ. Dùng transaction cho các thay đổi cần cùng thành công hoặc cùng thất bại.', 'Ghi phiên học thành công nhưng cập nhật tổng thất bại. Làm sao tránh lệch số liệu?', '["Commit sau từng câu SQL", "Đặt hai thao tác trong một transaction"]', 1, 'Giữ session trong phạm vi một tác vụ. Dùng transaction cho các thay đổi cần cùng thành công hoặc cùng thất bại.'),
('python', 'junior', 2, 'Quyền sở hữu', 'Lấy danh tính từ phiên đã xác thực và giới hạn truy vấn theo chủ tài nguyên. Kiểm tra cả thao tác đọc và cập nhật.', 'Client gửi kèm user_id khác khi sửa ghi chú. Dựa vào đâu để xác định chủ?', '["Danh tính phiên hiện tại", "Trường user_id do client gửi"]', 0, 'Lấy danh tính từ phiên đã xác thực và giới hạn truy vấn theo chủ tài nguyên. Kiểm tra cả thao tác đọc và cập nhật.'),
('python', 'junior', 3, 'Tác vụ nền', 'Gán khóa nghiệp vụ ổn định cho mỗi sự kiện. Consumer cần nhận ra sự kiện đã xử lý khi hàng đợi gửi lại.', 'Worker gặp sự cố ngay trước khi xác nhận. Cần cơ chế gì?', '["Ghi nhận mã sự kiện cùng thay đổi dữ liệu", "Tạo mã sự kiện ngẫu nhiên ở mỗi lần nhận"]', 0, 'Gán khóa nghiệp vụ ổn định cho mỗi sự kiện. Consumer cần nhận ra sự kiện đã xử lý khi hàng đợi gửi lại.'),
('python', 'junior', 4, 'Kiểm thử API', 'Dùng client kiểm thử gọi qua lớp HTTP và kiểm tra lại dữ liệu sau request. Tách dữ liệu giữa các test.', 'Muốn kiểm tra hành vi khi không có quyền sửa. Cần khẳng định thêm gì bên cạnh mã lỗi?', '["Số dòng trong file test", "Bản ghi gốc không thay đổi"]', 1, 'Dùng client kiểm thử gọi qua lớp HTTP và kiểm tra lại dữ liệu sau request. Tách dữ liệu giữa các test.'),
('python', 'middle', 1, 'Asyncio', 'Một lời gọi I/O đồng bộ kéo dài sẽ chặn event loop. Dùng thư viện async hoặc chuyển I/O đồng bộ sang thread phù hợp.', 'Endpoint async gọi hàm đọc mạng đồng bộ. Nhiều request cùng đứng. Sửa gì trước?', '["Dùng client bất đồng bộ có timeout", "Thêm nhiều sleep đồng bộ"]', 0, 'Một lời gọi I/O đồng bộ kéo dài sẽ chặn event loop. Dùng thư viện async hoặc chuyển I/O đồng bộ sang thread phù hợp.'),
('python', 'middle', 2, 'Giới hạn tải', 'Semaphore giới hạn số tác vụ cùng đi vào đoạn gọi dịch vụ. Hàng đợi có giới hạn ngăn tích lũy vô hạn.', 'Dịch vụ đối tác chỉ chịu 8 request cùng lúc. Chọn giới hạn nào?', '["Tạo ngay một task cho mỗi dòng không giới hạn", "Semaphore 8 quanh lời gọi"]', 1, 'Semaphore giới hạn số tác vụ cùng đi vào đoạn gọi dịch vụ. Hàng đợi có giới hạn ngăn tích lũy vô hạn.'),
('python', 'middle', 3, 'Xử lý theo lô', 'Generator tạo từng phần tử khi cần. Chia lô ghi DB giúp giới hạn bộ nhớ và phạm vi chạy lại.', 'Đọc tệp 4 GB trên máy có ít RAM. Chọn cách nào?', '["Duyệt từng dòng và ghi theo lô", "Đọc toàn tệp rồi mới chia nhỏ"]', 0, 'Generator tạo từng phần tử khi cần. Chia lô ghi DB giúp giới hạn bộ nhớ và phạm vi chạy lại.'),
('python', 'middle', 4, 'Đo hiệu năng', 'Phân biệt thời gian CPU với thời gian đợi. Dùng profiler tìm hàm tốn CPU và trace để nhận diện chờ I/O.', 'CPU thấp nhưng request lâu, cần xem thời gian ở đâu?', '["Các span gọi HTTP và cơ sở dữ liệu", "Kích thước mã nguồn Python"]', 0, 'Phân biệt thời gian CPU với thời gian đợi. Dùng profiler tìm hàm tốn CPU và trace để nhận diện chờ I/O.'),
('python', 'senior', 1, 'Hợp đồng API', 'Tách schema công khai khỏi model ORM. Thêm trường tùy chọn trước khi buộc client chuyển đổi.', 'Muốn đổi tên trường mà ứng dụng cũ vẫn đọc được. Làm thế nào?', '["Đổi ngay tên và kiểu dữ liệu", "Duy trì hai trường trong khoảng chuyển tiếp"]', 1, 'Tách schema công khai khỏi model ORM. Thêm trường tùy chọn trước khi buộc client chuyển đổi.'),
('python', 'senior', 2, 'Tách tải tính toán', 'Công việc CPU nặng thuần Python nên được đo và cân nhắc process hoặc worker riêng. Tách ngân sách xử lý khỏi request web.', 'Xuất báo cáo lớn làm nghẽn API đọc. Nên thử gì?', '["Chuyển báo cáo sang nhóm worker có giới hạn", "Tăng số coroutine tính toán trên cùng event loop"]', 0, 'Công việc CPU nặng thuần Python nên được đo và cân nhắc process hoặc worker riêng. Tách ngân sách xử lý khỏi request web.'),
('python', 'senior', 3, 'Độ tin cậy dữ liệu', 'Đối chiếu số liệu theo từng nhóm và thời điểm. Chạy song song hai cách tính trước khi chuyển nguồn đọc.', 'Tổng toàn hệ thống khớp nhưng từng lớp sai lệch. Thiếu phép kiểm tra nào?', '["So sánh theo lớp và ngày", "So sánh số bảng"]', 0, 'Đối chiếu số liệu theo từng nhóm và thời điểm. Chạy song song hai cách tính trước khi chuyển nguồn đọc.'),
('python', 'senior', 4, 'Nền tảng chung', 'Chuẩn hóa cấu hình, log và kiểm thử trong bộ khung dịch vụ. Giữ đường nâng cấp và người phụ trách rõ ràng.', 'Thư viện chung đổi cách đọc cấu hình. Làm sao giảm rủi ro?', '["Cung cấp bản tương thích và thử trên một dịch vụ", "Ép cập nhật đồng loạt không đo"]', 0, 'Chuẩn hóa cấu hình, log và kiểm thử trong bộ khung dịch vụ. Giữ đường nâng cấp và người phụ trách rõ ràng.'),
('devops', 'fresher', 1, 'Linux và tiến trình', 'Phân biệt tiến trình đang chạy với cổng đang lắng nghe. Đối chiếu PID và địa chỉ bind trước khi thay cấu hình.', 'Dịch vụ chạy nhưng chỉ nhận yêu cầu nội bộ. Cần kiểm tra gì?', '["Địa chỉ và cổng mà tiến trình lắng nghe", "Màu giao diện terminal"]', 0, 'Phân biệt tiến trình đang chạy với cổng đang lắng nghe. Đối chiếu PID và địa chỉ bind trước khi thay cấu hình.'),
('devops', 'fresher', 2, 'DNS và HTTP', 'Tách bước phân giải tên, kết nối, TLS và phản hồi ứng dụng. Một mã HTTP cho thấy yêu cầu đã tới một máy chủ HTTP.', 'Đã nhận HTTP 502 từ proxy. Nên kiểm tra liên kết nào trước?', '["Bàn phím của người dùng", "Từ proxy đến upstream"]', 1, 'Tách bước phân giải tên, kết nối, TLS và phản hồi ứng dụng. Một mã HTTP cho thấy yêu cầu đã tới một máy chủ HTTP.'),
('devops', 'fresher', 3, 'Docker', 'Image chứa ứng dụng, container là tiến trình chạy từ image. Dữ liệu cần tồn tại sau khi thay container nên đặt trong volume.', 'Thay container DB làm mất dữ liệu thử nghiệm. Đã thiếu bước nào?', '["Gắn volume bền vững cho thư mục dữ liệu", "Đổi tên container"]', 0, 'Image chứa ứng dụng, container là tiến trình chạy từ image. Dữ liệu cần tồn tại sau khi thay container nên đặt trong volume.'),
('devops', 'fresher', 4, 'Log và cấu hình', 'Gắn thời điểm và mã yêu cầu vào log để đối chiếu giữa các dịch vụ. Tránh ghi khóa hoặc thông tin phiên.', 'Cần tra một lần gọi qua hai dịch vụ. Trường nào phù hợp?', '["Toàn bộ cookie phiên", "Mã tương quan request"]', 1, 'Gắn thời điểm và mã yêu cầu vào log để đối chiếu giữa các dịch vụ. Tránh ghi khóa hoặc thông tin phiên.'),
('devops', 'junior', 1, 'CI và artifact', 'Build một lần và tham chiếu image bằng digest bất biến. Kiểm thử đúng bản sẽ được triển khai.', 'Muốn bảo đảm bản phát hành đúng byte đã thử. Chọn gì?', '["Digest đã kiểm tra", "Tag latest thay đổi theo lần build"]', 0, 'Build một lần và tham chiếu image bằng digest bất biến. Kiểm thử đúng bản sẽ được triển khai.'),
('devops', 'junior', 2, 'Cấu hình hạ tầng', 'Mô tả trạng thái mong muốn bằng mã và xem kế hoạch thay đổi trước khi áp dụng. Phân tách môi trường và quyền.', 'Kế hoạch đề xuất tạo lại kho dữ liệu. Nên làm gì?', '["Dừng và đối chiếu nguyên nhân thay thế", "Tự động áp dụng mọi thay đổi"]', 0, 'Mô tả trạng thái mong muốn bằng mã và xem kế hoạch thay đổi trước khi áp dụng. Phân tách môi trường và quyền.'),
('devops', 'junior', 3, 'Reverse proxy', 'Cấu hình upstream theo địa chỉ ứng dụng và kiểm tra đường dẫn sức khỏe riêng. Tách lỗi proxy khỏi lỗi ứng dụng.', 'Ứng dụng trả 200 trực tiếp nhưng qua proxy trả 404. Nên so sánh gì?', '["Đường dẫn trước và sau khi chuyển tiếp", "Dung lượng ổ cứng"]', 0, 'Cấu hình upstream theo địa chỉ ứng dụng và kiểm tra đường dẫn sức khỏe riêng. Tách lỗi proxy khỏi lỗi ứng dụng.'),
('devops', 'junior', 4, 'Phục hồi dữ liệu', 'Một bản sao chỉ có giá trị thực tế khi phục hồi được. Định kỳ khôi phục trên môi trường tách biệt và kiểm tra dữ liệu.', 'Chỉ có thông báo sao lưu thành công. Bằng chứng nào cần thêm?', '["Kết quả khôi phục và truy vấn kiểm chứng", "Tên tệp sao lưu"]', 0, 'Một bản sao chỉ có giá trị thực tế khi phục hồi được. Định kỳ khôi phục trên môi trường tách biệt và kiểm tra dữ liệu.'),
('devops', 'middle', 1, 'Kubernetes', 'Readiness quyết định khả năng nhận lưu lượng. Liveness nhận diện tiến trình cần khởi động lại. Hai tín hiệu giải quyết hai vấn đề khác nhau.', 'Dịch vụ còn nạp cache lúc khởi động. Nên ngăn nhận lưu lượng bằng gì?', '["Tăng số lần restart", "Readiness probe"]', 1, 'Readiness quyết định khả năng nhận lưu lượng. Liveness nhận diện tiến trình cần khởi động lại. Hai tín hiệu giải quyết hai vấn đề khác nhau.'),
('devops', 'middle', 2, 'Quan sát hệ thống', 'Kết hợp tỷ lệ lỗi, lưu lượng và phân vị độ trễ. Đặt cảnh báo có hành động cụ thể theo tác động lên người dùng.', 'Một instance lỗi nhưng phần còn lại vẫn phục vụ. Cần đo thêm gì?', '["Tỷ lệ yêu cầu thật thất bại", "Số màu trên dashboard"]', 0, 'Kết hợp tỷ lệ lỗi, lưu lượng và phân vị độ trễ. Đặt cảnh báo có hành động cụ thể theo tác động lên người dùng.'),
('devops', 'middle', 3, 'Mở rộng worker', 'Theo dõi độ dài hàng đợi, tuổi tác vụ và năng lực hệ thống phía sau. Mở rộng có giới hạn để tránh dồn tải DB.', 'Queue dài nhưng DB đã hết kết nối. Thêm worker có rủi ro gì?', '["Làm mất lịch sử Git", "Làm quá tải DB nặng hơn"]', 1, 'Theo dõi độ dài hàng đợi, tuổi tác vụ và năng lực hệ thống phía sau. Mở rộng có giới hạn để tránh dồn tải DB.'),
('devops', 'middle', 4, 'Ứng phó sự cố', 'Ổn định dịch vụ trước, sau đó truy nguyên và ghi biện pháp phòng ngừa. Dùng mốc triển khai để đối chiếu thay đổi.', 'Lỗi tăng ngay sau đợt phát hành có thể đảo ngược. Làm gì để giảm tác động?', '["Dừng triển khai và quay lại bản ổn định", "Tiếp tục mở rộng đợt phát hành"]', 0, 'Ổn định dịch vụ trước, sau đó truy nguyên và ghi biện pháp phòng ngừa. Dùng mốc triển khai để đối chiếu thay đổi.'),
('devops', 'senior', 1, 'Mục tiêu dịch vụ', 'SLI là phép đo. SLO đặt mục tiêu trong cửa sổ thời gian. Ngân sách lỗi là phần sai lệch được phép.', 'Mục tiêu 99,9% trên một triệu yêu cầu cho phép tối đa bao nhiêu lỗi?', '["1.000", "10.000"]', 0, 'SLI là phép đo. SLO đặt mục tiêu trong cửa sổ thời gian. Ngân sách lỗi là phần sai lệch được phép.'),
('devops', 'senior', 2, 'Khôi phục thảm họa', 'RTO giới hạn thời gian phục hồi, RPO giới hạn lượng dữ liệu có thể mất theo thời gian. Đo cả hai trong diễn tập.', 'Phục hồi sau 15 phút nhưng thiếu dữ liệu 2 giờ. Mục tiêu nào phản ánh phần bị thiếu?', '["RTO", "RPO"]', 1, 'RTO giới hạn thời gian phục hồi, RPO giới hạn lượng dữ liệu có thể mất theo thời gian. Đo cả hai trong diễn tập.'),
('devops', 'senior', 3, 'Chi phí cloud', 'Gắn chi phí với đơn vị công việc và đo mức sử dụng đỉnh trước khi giảm dung lượng. Giữ biên an toàn cho sự cố.', 'Hai cụm có lưu lượng khác nhau. Phép so sánh nào công bằng hơn?', '["Tổng hóa đơn không xét lưu lượng", "Chi phí mỗi nghìn request cùng mức phục vụ"]', 1, 'Gắn chi phí với đơn vị công việc và đo mức sử dụng đỉnh trước khi giảm dung lượng. Giữ biên an toàn cho sự cố.'),
('devops', 'senior', 4, 'Nền tảng tự phục vụ', 'Cung cấp mẫu triển khai có mặc định an toàn, kiểm tra tự động và cơ chế xin ngoại lệ có thời hạn.', 'Một nhóm có nhu cầu đặc thù ngoài mẫu chung. Nên xử lý ra sao?', '["Ghi ngoại lệ có chủ sở hữu và ngày xem lại", "Bỏ mọi kiểm tra cho tất cả nhóm"]', 0, 'Cung cấp mẫu triển khai có mặc định an toàn, kiểm tra tự động và cơ chế xin ngoại lệ có thời hạn.'),
('data', 'fresher', 1, 'Hạt dữ liệu', 'Xác định một dòng biểu diễn đối tượng nào trước khi đếm. Một học viên có thể xuất hiện ở nhiều phiên.', 'Mỗi dòng là một phiên học. Cần đếm học viên duy nhất theo lớp. Dùng gì?', '["COUNT toàn bộ dòng", "COUNT DISTINCT mã học viên theo lớp"]', 1, 'Xác định một dòng biểu diễn đối tượng nào trước khi đếm. Một học viên có thể xuất hiện ở nhiều phiên.'),
('data', 'fresher', 2, 'Kiểu và giá trị thiếu', 'Phân biệt dữ liệu chưa ghi nhận với số 0. Ghi tỷ lệ thiếu và quy tắc xử lý trước khi tổng hợp.', 'Ô thời lượng trống do đồng bộ chậm. Nên lưu thế nào?', '["Giữ NULL và đánh dấu cần bổ sung", "Gán 0 không ghi chú"]', 0, 'Phân biệt dữ liệu chưa ghi nhận với số 0. Ghi tỷ lệ thiếu và quy tắc xử lý trước khi tổng hợp.'),
('data', 'fresher', 3, 'SQL tổng hợp', 'WHERE lọc dòng trước khi nhóm. HAVING lọc kết quả sau khi tính tổng theo nhóm.', 'Chỉ lấy lớp có tổng phút lớn hơn 500. Đặt điều kiện ở đâu?', '["HAVING SUM(minutes) > 500", "WHERE minutes > 500"]', 0, 'WHERE lọc dòng trước khi nhóm. HAVING lọc kết quả sau khi tính tổng theo nhóm.'),
('data', 'fresher', 4, 'Kiểm tra đầu vào', 'So sánh số dòng hợp lệ, số dòng bị loại và số dòng nguồn. Lưu lý do loại để có thể tái xử lý.', 'Tệp có 100 dòng, 93 hợp lệ và 5 bị loại. Cần xử lý gì?', '["Công bố ngay báo cáo", "Truy tìm 2 dòng chưa được giải thích"]', 1, 'So sánh số dòng hợp lệ, số dòng bị loại và số dòng nguồn. Lưu lý do loại để có thể tái xử lý.'),
('data', 'junior', 1, 'Nạp tăng dần', 'Dùng mốc cập nhật kèm khóa phụ để phân trang ổn định. Chỉ lưu mốc mới khi đầu ra đã ghi xong.', 'Nhiều dòng cùng thời điểm cập nhật. Nên bổ sung trường nào vào mốc đọc?', '["ID duy nhất dùng phân xử khi trùng giờ", "Tên lớp có thể trùng"]', 0, 'Dùng mốc cập nhật kèm khóa phụ để phân trang ổn định. Chỉ lưu mốc mới khi đầu ra đã ghi xong.'),
('data', 'junior', 2, 'Tính lặp an toàn', 'Ghi theo khóa tự nhiên của sự kiện và cập nhật bản ghi đã tồn tại. Đối chiếu tổng số dòng sau khi chạy lại.', 'Một lô được gửi lại hai lần. Chọn cách tránh nhân đôi?', '["Upsert theo mã sự kiện", "Append mọi lần"]', 0, 'Ghi theo khóa tự nhiên của sự kiện và cập nhật bản ghi đã tồn tại. Đối chiếu tổng số dòng sau khi chạy lại.'),
('data', 'junior', 3, 'Mô hình sao', 'Bảng fact chứa phép đo tại một mức chi tiết. Bảng dimension chứa thuộc tính mô tả phục vụ lọc và nhóm.', 'Số phút của từng phiên nên nằm ở đâu?', '["Bảng fact phiên học", "Bảng dimension tên môn"]', 0, 'Bảng fact chứa phép đo tại một mức chi tiết. Bảng dimension chứa thuộc tính mô tả phục vụ lọc và nhóm.'),
('data', 'junior', 4, 'Điều phối', 'Khai báo phụ thuộc giữa tác vụ và chỉ xuất bản sau khi kiểm tra chất lượng đạt. Tách riêng tác vụ có thể chạy lại.', 'Dữ liệu lớp chưa nạp xong. Báo cáo phụ thuộc bảng này nên làm gì?', '["Chờ tác vụ lớp thành công", "Chạy theo giờ cố định bất kể đầu vào"]', 0, 'Khai báo phụ thuộc giữa tác vụ và chỉ xuất bản sau khi kiểm tra chất lượng đạt. Tách riêng tác vụ có thể chạy lại.'),
('data', 'middle', 1, 'Phân vùng', 'Phân vùng theo ngày hữu ích khi truy vấn giới hạn thời gian. Kiểm tra kế hoạch để xác nhận chỉ những phần cần thiết được đọc.', 'Phần lớn truy vấn chỉ xem bảy ngày gần nhất. Khóa phân vùng nào phù hợp?', '["Ngày sự kiện", "Mã phiên ngẫu nhiên"]', 0, 'Phân vùng theo ngày hữu ích khi truy vấn giới hạn thời gian. Kiểm tra kế hoạch để xác nhận chỉ những phần cần thiết được đọc.'),
('data', 'middle', 2, 'Độ lệch dữ liệu', 'Một khóa phổ biến có thể dồn phần lớn công việc vào một worker. Xem phân bố kích thước từng partition trước khi tăng máy.', 'Một tác vụ kéo dài gấp 20 lần phần còn lại. Nên đo gì?', '["Số tác giả của pipeline", "Số dòng theo khóa và theo partition"]', 1, 'Một khóa phổ biến có thể dồn phần lớn công việc vào một worker. Xem phân bố kích thước từng partition trước khi tăng máy.'),
('data', 'middle', 3, 'Thời gian sự kiện', 'Phân biệt lúc người học hoạt động với lúc hệ thống nhận dữ liệu. Dùng cửa sổ trễ và cơ chế hiệu chỉnh số liệu.', 'Phiên kết thúc 23 giờ 58 nhưng tới lúc 0 giờ 05. Báo cáo hoạt động theo ngày nào?', '["Ngày diễn ra phiên theo múi giờ báo cáo", "Luôn là ngày nhận dữ liệu"]', 0, 'Phân biệt lúc người học hoạt động với lúc hệ thống nhận dữ liệu. Dùng cửa sổ trễ và cơ chế hiệu chỉnh số liệu.'),
('data', 'middle', 4, 'Backfill', 'Tái tính từng khoảng nhỏ trong bảng tạm, kiểm tra rồi thay thế phạm vi tương ứng. Đặt hạn mức để bảo vệ lịch chạy thường ngày.', 'Một lỗi chỉ ảnh hưởng tháng ba. Cần tính lại phạm vi nào trước?', '["Tháng ba và các đầu ra phụ thuộc", "Xóa toàn bộ lịch sử"]', 0, 'Tái tính từng khoảng nhỏ trong bảng tạm, kiểm tra rồi thay thế phạm vi tương ứng. Đặt hạn mức để bảo vệ lịch chạy thường ngày.'),
('data', 'senior', 1, 'Hợp đồng dữ liệu', 'Mô tả schema, đơn vị, ngữ nghĩa và cam kết thời gian cập nhật. Quản lý thay đổi không tương thích theo phiên bản.', 'Nguồn đổi thời lượng từ giây sang phút nhưng vẫn là số nguyên. Cần kiểm tra gì?', '["Chỉ kiểu dữ liệu", "Đơn vị và ý nghĩa trong hợp đồng"]', 1, 'Mô tả schema, đơn vị, ngữ nghĩa và cam kết thời gian cập nhật. Quản lý thay đổi không tương thích theo phiên bản.'),
('data', 'senior', 2, 'Truy vết nguồn gốc', 'Ghi lại quan hệ nguồn, phép biến đổi và đầu ra. Theo dấu ngược từ chỉ số sai để xác định phạm vi ảnh hưởng.', 'Một cột sắp bị bỏ. Làm sao biết dashboard nào bị tác động?', '["Đếm số ký tự của tên cột", "Duyệt các phụ thuộc downstream"]', 1, 'Ghi lại quan hệ nguồn, phép biến đổi và đầu ra. Theo dấu ngược từ chỉ số sai để xác định phạm vi ảnh hưởng.'),
('data', 'senior', 3, 'Quyền truy cập', 'Tách dữ liệu định danh khỏi dữ liệu tổng hợp và cấp quyền theo nhu cầu công việc. Kiểm tra vòng đời quyền định kỳ.', 'Nhóm phân tích chỉ cần tổng theo lớp. Nên cấp quyền gì?', '["Đọc toàn bộ hồ sơ học viên", "Đọc view tổng hợp theo lớp"]', 1, 'Tách dữ liệu định danh khỏi dữ liệu tổng hợp và cấp quyền theo nhu cầu công việc. Kiểm tra vòng đời quyền định kỳ.'),
('data', 'senior', 4, 'Chi phí và chất lượng', 'Theo dõi chi phí mỗi lần làm mới cùng độ trễ và tỷ lệ dữ liệu đầy đủ. Xác nhận nhu cầu thực tế của người đọc.', 'Dashboard cập nhật mỗi phút nhưng chỉ dùng mỗi sáng. Cần xem xét gì?', '["Nhân đôi worker ngay lập tức", "Giảm tần suất nếu vẫn đạt yêu cầu thời gian"]', 1, 'Theo dõi chi phí mỗi lần làm mới cùng độ trễ và tỷ lệ dữ liệu đầy đủ. Xác nhận nhu cầu thực tế của người đọc.');

CREATE TEMP TABLE lab_seed(track text, level text, title text, task text, starter text, solution text) ON COMMIT DROP;
INSERT INTO lab_seed VALUES
('java', 'fresher', 'Số chỗ còn lại', 'Trên một dòng, nhập ba số nguyên không âm cách nhau bởi khoảng trắng. Mỗi số không quá 1.000.000. Sức chứa, số đăng ký và số đã hủy. Tính chỗ còn trống, tối thiểu 0. Mọi mẫu số đều lớn hơn 0. In một số nguyên duy nhất.', 'a, b, c = map(int, input().split())
# Viết phần xử lý bên dưới', 'a, b, c = map(int, input().split())
print(max(0,a-b+c))'),
('java', 'junior', 'Chặn đăng ký trùng', 'Trên một dòng, nhập từ 1 đến 1000 số nguyên không âm cách nhau bởi khoảng trắng. Mỗi số không quá 1.000.000. Dãy mã yêu cầu. Đếm số lần gửi thừa nếu mỗi mã chỉ được xử lý một lần. Mọi mẫu số đều lớn hơn 0. In một số nguyên duy nhất.', 'v = list(map(int, input().split()))
# Viết phần xử lý bên dưới', 'v = list(map(int, input().split()))
print(len(v)-len(set(v)))'),
('java', 'middle', 'Tính p95 của API', 'Trên một dòng, nhập từ 1 đến 1000 số nguyên không âm cách nhau bởi khoảng trắng. Mỗi số không quá 1.000.000. Các thời gian phản hồi. Sắp tăng và lấy hạng làm tròn lên của 95% số mẫu, tính từ 1. Mọi mẫu số đều lớn hơn 0. In một số nguyên duy nhất.', 'v = list(map(int, input().split()))
# Viết phần xử lý bên dưới', 'v = list(map(int, input().split()))
print(sorted(v)[(95*len(v)+99)//100-1])'),
('java', 'senior', 'Dự phòng mất một vùng', 'Trên một dòng, nhập từ 1 đến 1000 số nguyên không âm cách nhau bởi khoảng trắng. Mỗi số không quá 1.000.000. Công suất từng vùng. Tính tổng công suất còn lại trong tình huống mất một vùng lớn nhất. Mọi mẫu số đều lớn hơn 0. In một số nguyên duy nhất.', 'v = list(map(int, input().split()))
# Viết phần xử lý bên dưới', 'v = list(map(int, input().split()))
print(sum(v)-max(v))'),
('frontend', 'fresher', 'Số cột vừa khung', 'Trên một dòng, nhập ba số nguyên không âm cách nhau bởi khoảng trắng. Mỗi số không quá 1.000.000. Chiều rộng khung, chiều rộng tối thiểu mỗi thẻ và khoảng cách giữa hai thẻ. Không có lề hai bên. Tính số thẻ nguyên tối đa trên một hàng. Mọi mẫu số đều lớn hơn 0. In một số nguyên duy nhất.', 'a, b, c = map(int, input().split())
# Viết phần xử lý bên dưới', 'a, b, c = map(int, input().split())
print((a+c)//(b+c))'),
('frontend', 'junior', 'Phân trang kết quả', 'Trên một dòng, nhập ba số nguyên không âm cách nhau bởi khoảng trắng. Mỗi số không quá 1.000.000. Tổng số kết quả, số dòng mỗi trang và số trang hiện tại tính từ 1. Tính số dòng hiển thị ở trang này. Mọi mẫu số đều lớn hơn 0. In một số nguyên duy nhất.', 'a, b, c = map(int, input().split())
# Viết phần xử lý bên dưới', 'a, b, c = map(int, input().split())
print(max(0,min(b,a-(c-1)*b)))'),
('frontend', 'middle', 'Cửa sổ cuộn', 'Trên một dòng, nhập ba số nguyên không âm cách nhau bởi khoảng trắng. Mỗi số không quá 1.000.000. Chiều cao vùng nhìn, chiều cao cố định mỗi dòng và phần pixel của dòng đầu đã bị cuộn khuất (nhỏ hơn chiều cao dòng). Tính số dòng nhìn thấy kể cả một phần, danh sách đủ dài. Mọi mẫu số đều lớn hơn 0. In một số nguyên duy nhất.', 'a, b, c = map(int, input().split())
# Viết phần xử lý bên dưới', 'a, b, c = map(int, input().split())
print((a+c+b-1)//b)'),
('frontend', 'senior', 'Kiểm tra ngân sách tải', 'Trên một dòng, nhập từ 1 đến 1000 số nguyên không âm cách nhau bởi khoảng trắng. Mỗi số không quá 1.000.000. Số đầu là ngân sách, các số sau là dung lượng từng gói của một tuyến. Tính số đơn vị vượt ngân sách, tối thiểu 0. Mọi mẫu số đều lớn hơn 0. In một số nguyên duy nhất.', 'v = list(map(int, input().split()))
# Viết phần xử lý bên dưới', 'v = list(map(int, input().split()))
print(max(0,sum(v[1:])-v[0]))'),
('python', 'fresher', 'Làm sạch nhật ký', 'Trên một dòng, nhập từ 1 đến 1000 số nguyên không âm cách nhau bởi khoảng trắng. Mỗi số không quá 1.000.000. Dãy số phút, trong đó chỉ các số từ 1 tới 60 hợp lệ. Tính tổng phút hợp lệ. Mọi mẫu số đều lớn hơn 0. In một số nguyên duy nhất.', 'v = list(map(int, input().split()))
# Viết phần xử lý bên dưới', 'v = list(map(int, input().split()))
print(sum(x for x in v if 1<=x<=60))'),
('python', 'junior', 'Ghi sự kiện một lần', 'Trên một dòng, nhập từ 1 đến 1000 số nguyên không âm cách nhau bởi khoảng trắng. Mỗi số không quá 1.000.000. Dãy mã sự kiện. Tính tổng các mã duy nhất sau khi loại trùng. Mọi mẫu số đều lớn hơn 0. In một số nguyên duy nhất.', 'v = list(map(int, input().split()))
# Viết phần xử lý bên dưới', 'v = list(map(int, input().split()))
print(sum(set(v)))'),
('python', 'middle', 'Giới hạn tác vụ đồng thời', 'Trên một dòng, nhập ba số nguyên không âm cách nhau bởi khoảng trắng. Mỗi số không quá 1.000.000. Số yêu cầu, số tác vụ chạy song song và số giây mỗi lượt. Tính thời gian tối thiểu để chạy hết nếu mọi yêu cầu cùng đến. Mọi mẫu số đều lớn hơn 0. In một số nguyên duy nhất.', 'a, b, c = map(int, input().split())
# Viết phần xử lý bên dưới', 'a, b, c = map(int, input().split())
print(((a+b-1)//b)*c)'),
('python', 'senior', 'Chi phí xử lý theo lô', 'Trên một dòng, nhập ba số nguyên không âm cách nhau bởi khoảng trắng. Mỗi số không quá 1.000.000. Số tác vụ, kích thước lô, phí cố định mỗi lô. Mỗi tác vụ còn tốn 2 đơn vị. Tính tổng phí kể cả lô cuối không đầy. Mọi mẫu số đều lớn hơn 0. In một số nguyên duy nhất.', 'a, b, c = map(int, input().split())
# Viết phần xử lý bên dưới', 'a, b, c = map(int, input().split())
print(((a+b-1)//b)*c+2*a)'),
('devops', 'fresher', 'Đếm lỗi máy chủ', 'Trên một dòng, nhập từ 1 đến 1000 số nguyên không âm cách nhau bởi khoảng trắng. Mỗi số không quá 1.000.000. Dãy mã phản hồi HTTP. Đếm mã từ 500 đến 599. Mọi mẫu số đều lớn hơn 0. In một số nguyên duy nhất.', 'v = list(map(int, input().split()))
# Viết phần xử lý bên dưới', 'v = list(map(int, input().split()))
print(sum(500<=x<600 for x in v))'),
('devops', 'junior', 'Kiểm tra trước phát hành', 'Trên một dòng, nhập từ 1 đến 1000 số nguyên không âm cách nhau bởi khoảng trắng. Mỗi số không quá 1.000.000. Dãy mã kiểm tra. In 1 nếu cả ba lần cuối đều là 200, in 0 nếu không đủ ba lần hoặc có mã khác. Mọi mẫu số đều lớn hơn 0. In một số nguyên duy nhất.', 'v = list(map(int, input().split()))
# Viết phần xử lý bên dưới', 'v = list(map(int, input().split()))
print(int(v[-3:]==[200]*3))'),
('devops', 'middle', 'Số worker tối thiểu', 'Trên một dòng, nhập ba số nguyên không âm cách nhau bởi khoảng trắng. Mỗi số không quá 1.000.000. Số việc chờ, số việc mỗi worker xử lý trong một phút và số phút cho phép. Tính số worker tối thiểu. Mọi mẫu số đều lớn hơn 0. In một số nguyên duy nhất.', 'a, b, c = map(int, input().split())
# Viết phần xử lý bên dưới', 'a, b, c = map(int, input().split())
print((a+b*c-1)//(b*c))'),
('devops', 'senior', 'Ngân sách lỗi còn lại', 'Trên một dòng, nhập ba số nguyên không âm cách nhau bởi khoảng trắng. Mỗi số không quá 1.000.000. Số yêu cầu, số lỗi đã xảy ra và số lỗi tối đa cho phép trên mỗi nghìn request. Làm tròn xuống hạn mức rồi in số lỗi còn được phép, tối thiểu 0. Mọi mẫu số đều lớn hơn 0. In một số nguyên duy nhất.', 'a, b, c = map(int, input().split())
# Viết phần xử lý bên dưới', 'a, b, c = map(int, input().split())
print(max(0,a*c//1000-b))'),
('data', 'fresher', 'Đếm học viên', 'Trên một dòng, nhập từ 1 đến 1000 số nguyên không âm cách nhau bởi khoảng trắng. Mỗi số không quá 1.000.000. Dãy mã người học trong các phiên. Đếm số học viên khác nhau. Mọi mẫu số đều lớn hơn 0. In một số nguyên duy nhất.', 'v = list(map(int, input().split()))
# Viết phần xử lý bên dưới', 'v = list(map(int, input().split()))
print(len(set(v)))'),
('data', 'junior', 'Tìm mốc đồng bộ', 'Trên một dòng, nhập từ 1 đến 1000 số nguyên không âm cách nhau bởi khoảng trắng. Mỗi số không quá 1.000.000. Dãy mốc thời gian tăng không nghiêm ngặt. Đếm số bản ghi có mốc bằng mốc cuối. Mọi mẫu số đều lớn hơn 0. In một số nguyên duy nhất.', 'v = list(map(int, input().split()))
# Viết phần xử lý bên dưới', 'v = list(map(int, input().split()))
print(v.count(v[-1]))'),
('data', 'middle', 'Độ lệch phân vùng', 'Trên một dòng, nhập từ 1 đến 1000 số nguyên không âm cách nhau bởi khoảng trắng. Mỗi số không quá 1.000.000. Số dòng của từng partition. Tính chênh lệch giữa số dòng lớn nhất và trung bình làm tròn xuống. Mọi mẫu số đều lớn hơn 0. In một số nguyên duy nhất.', 'v = list(map(int, input().split()))
# Viết phần xử lý bên dưới', 'v = list(map(int, input().split()))
print(max(v)-sum(v)//len(v))'),
('data', 'senior', 'Đối chiếu hai kho', 'Trên một dòng, nhập từ 1 đến 1000 số nguyên không âm cách nhau bởi khoảng trắng. Mỗi số không quá 1.000.000. Dãy chẵn phần tử gồm các cặp tổng cũ và tổng mới của từng lớp. Tính tổng trị tuyệt đối độ lệch từng cặp. Mọi mẫu số đều lớn hơn 0. In một số nguyên duy nhất.', 'v = list(map(int, input().split()))
# Viết phần xử lý bên dưới', 'v = list(map(int, input().split()))
print(sum(abs(x-y) for x,y in zip(v[::2],v[1::2])))');

CREATE TEMP TABLE case_seed(track text, level text, pos int, input text, output text) ON COMMIT DROP;
INSERT INTO case_seed VALUES
('java', 'fresher', 1, '10 7 2', '5'),
('java', 'fresher', 2, '5 5 0', '0'),
('java', 'fresher', 3, '3 6 1', '0'),
('java', 'fresher', 4, '1 0 0', '1'),
('java', 'junior', 1, '1 1 2', '1'),
('java', 'junior', 2, '1 2', '0'),
('java', 'junior', 3, '3 3 3 3', '3'),
('java', 'junior', 4, '42', '0'),
('java', 'middle', 1, '1 4 2', '4'),
('java', 'middle', 2, '2 2', '2'),
('java', 'middle', 3, '1 20 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 2', '19'),
('java', 'middle', 4, '4', '4'),
('java', 'senior', 1, '1 4 2', '3'),
('java', 'senior', 2, '9', '0'),
('java', 'senior', 3, '4 4 4', '8'),
('java', 'senior', 4, '0 2', '0'),
('frontend', 'fresher', 1, '420 200 20', '2'),
('frontend', 'fresher', 2, '199 200 10', '0'),
('frontend', 'fresher', 3, '600 200 1', '2'),
('frontend', 'fresher', 4, '640 200 20', '3'),
('frontend', 'junior', 1, '24 10 3', '4'),
('frontend', 'junior', 2, '10 10 1', '10'),
('frontend', 'junior', 3, '20 10 3', '0'),
('frontend', 'junior', 4, '0 1 1', '0'),
('frontend', 'middle', 1, '100 20 0', '5'),
('frontend', 'middle', 2, '100 20 1', '6'),
('frontend', 'middle', 3, '101 20 19', '6'),
('frontend', 'middle', 4, '1 3 1', '1'),
('frontend', 'senior', 1, '100 60 55', '15'),
('frontend', 'senior', 2, '10 10', '0'),
('frontend', 'senior', 3, '30 8 9', '0'),
('frontend', 'senior', 4, '0 2 4', '6'),
('python', 'fresher', 1, '1 30 61', '31'),
('python', 'fresher', 2, '0 60 1', '61'),
('python', 'fresher', 3, '90 0', '0'),
('python', 'fresher', 4, '20 20 20', '60'),
('python', 'junior', 1, '2 3 2', '5'),
('python', 'junior', 2, '1', '1'),
('python', 'junior', 3, '3 3 3', '3'),
('python', 'junior', 4, '9 0 8 7', '24'),
('python', 'middle', 1, '10 3 5', '20'),
('python', 'middle', 2, '6 2 1', '3'),
('python', 'middle', 3, '0 3 8', '0'),
('python', 'middle', 4, '1 10 1', '1'),
('python', 'senior', 1, '10 3 4', '36'),
('python', 'senior', 2, '6 2 1', '15'),
('python', 'senior', 3, '0 1 5', '0'),
('python', 'senior', 4, '1 10 8', '10'),
('devops', 'fresher', 1, '200 500 502', '2'),
('devops', 'fresher', 2, '404 200', '0'),
('devops', 'fresher', 3, '499 500 599 600', '2'),
('devops', 'fresher', 4, '503', '1'),
('devops', 'junior', 1, '500 200 200 200', '1'),
('devops', 'junior', 2, '200 200', '0'),
('devops', 'junior', 3, '200 503 200 200', '0'),
('devops', 'junior', 4, '200 200 200', '1'),
('devops', 'middle', 1, '100 3 10', '4'),
('devops', 'middle', 2, '60 3 10', '2'),
('devops', 'middle', 3, '0 5 1', '0'),
('devops', 'middle', 4, '1 2 1', '1'),
('devops', 'senior', 1, '3000 1 1', '2'),
('devops', 'senior', 2, '2000 3 1', '0'),
('devops', 'senior', 3, '999 0 1', '0'),
('devops', 'senior', 4, '1900 1 5', '8'),
('data', 'fresher', 1, '1 2 1', '2'),
('data', 'fresher', 2, '3', '1'),
('data', 'fresher', 3, '1 1 1 1', '1'),
('data', 'fresher', 4, '0 2 3 5', '4'),
('data', 'junior', 1, '1 2 2', '2'),
('data', 'junior', 2, '1', '1'),
('data', 'junior', 3, '2 2 2', '3'),
('data', 'junior', 4, '1 1 2 3', '1'),
('data', 'middle', 1, '3 6 8', '3'),
('data', 'middle', 2, '1 1', '0'),
('data', 'middle', 3, '0 0 9', '6'),
('data', 'middle', 4, '4', '0'),
('data', 'senior', 1, '3 2 4 6', '3'),
('data', 'senior', 2, '5 5', '0'),
('data', 'senior', 3, '5 1 1 5', '8'),
('data', 'senior', 4, '0 4 1 2 9 9', '5');

-- Only claim tracks for newly inserted courses. A conflicting unrelated slug must abort.
CREATE TEMP TABLE new_tracks(course_id bigint, track text PRIMARY KEY) ON COMMIT DROP;
WITH added AS (
 INSERT INTO course(slug,title,summary,published_at)
 SELECT DISTINCT 'nghe-'||t.track,'Thực hành '||t.name,
    'Từ Fresher đến Senior qua 16 tình huống nghề nghiệp và 4 bài lập trình Python ứng dụng.',CURRENT_TIMESTAMP
 FROM track_seed t WHERE NOT EXISTS (SELECT FROM career_stage s WHERE s.track=t.track)
 RETURNING id,slug
)
INSERT INTO new_tracks SELECT id,substring(slug FROM 6) FROM added;

INSERT INTO career_stage(track,name,level,title,goal,project,first_check,second_check)
SELECT t.track,t.name,t.level,t.title,t.goal,t.project,t.first_check,t.second_check
FROM track_seed t JOIN new_tracks n USING(track)
ORDER BY CASE t.track WHEN 'java' THEN 1 WHEN 'frontend' THEN 2 WHEN 'python' THEN 3 WHEN 'devops' THEN 4 ELSE 5 END,t.seq;

INSERT INTO lesson(course_id,slug,title,position,body_markdown,published_at)
SELECT n.course_id,k.level||'-'||k.pos,k.skill,(t.seq-1)*4+k.pos,
 concat_ws(E'

','## '||k.skill,'### Mục tiêu',t.goal,
 '### Nguyên tắc',k.description,'### Tình huống',k.prompt,
 '### Bài thực hành', 'Trong dự án **'||t.project||'**, hãy so sánh các phương án sau.',
 '1. '||(k.choices->>0)||E'
2. '||(k.choices->>1)||coalesce(E'\n3. '||(k.choices->>2),''),
 'Chọn một phương án. Ghi lại lý do, một trường hợp có thể làm phương án đó thất bại và cách kiểm chứng bằng dữ liệu hoặc một phép thử cụ thể.',
 '### Tự kiểm tra',CASE WHEN k.pos<=2 THEN t.first_check ELSE t.second_check END,
 '[Trở về lộ trình '||t.name||'](/roadmaps?career='||t.track||'&level='||t.level||')'),CURRENT_TIMESTAMP
FROM skill_seed k JOIN track_seed t USING(track,level) JOIN new_tracks n USING(track);

INSERT INTO career_skill(stage_id,position,lesson_id,description)
SELECT s.id,k.pos,l.id,k.description FROM skill_seed k JOIN career_stage s USING(track,level)
JOIN new_tracks n USING(track) JOIN lesson l ON l.course_id=n.course_id AND l.slug=k.level||'-'||k.pos;

INSERT INTO lesson_quiz(lesson_id,questions)
SELECT l.id,jsonb_build_array(jsonb_build_object('prompt',k.prompt,'choices',k.choices,
 'correctIndex',k.answer,'explanation',k.explanation))
FROM skill_seed k JOIN new_tracks n USING(track) JOIN lesson l ON l.course_id=n.course_id AND l.slug=k.level||'-'||k.pos;

INSERT INTO exercise(lesson_id,title,language,difficulty,statement_md,starter_code,grading_type,max_score)
SELECT l.id,b.title,'python', CASE WHEN b.level IN ('fresher','junior') THEN 'beginner' ELSE 'intermediate' END,
 b.task,b.starter,'OUTPUT_MATCH',100
FROM lab_seed b JOIN new_tracks n USING(track) JOIN lesson l ON l.course_id=n.course_id AND l.slug=b.level||'-4';

UPDATE career_stage s SET lab_id=e.id FROM new_tracks n JOIN lesson l ON l.course_id=n.course_id
JOIN exercise e ON e.lesson_id=l.id WHERE s.track=n.track AND l.slug=s.level||'-4';

INSERT INTO exercise_reference_solution(exercise_id,language,source_code)
SELECT s.lab_id,'python',b.solution FROM lab_seed b JOIN new_tracks n USING(track)
JOIN career_stage s USING(track,level);

INSERT INTO test_case(exercise_id,position,stdin,expected_output,is_public,weight)
SELECT s.lab_id,c.pos,c.input,c.output,c.pos<=2,1 FROM case_seed c JOIN new_tracks n USING(track)
JOIN career_stage s USING(track,level);

SELECT register_career_library();
