# EduSky · Kiểm tra P1 trên máy cá nhân

- **Mục đích** Chuẩn bị dữ liệu, kiểm tra các vai trò và phân biệt demo local với nghiệm thu có dịch vụ thật.
- **Đối tượng đọc** Nhóm phát triển và người kiểm thử.
- **Cập nhật lần cuối** 27/12/2026.
- **Owner** Nhóm EduSky.

## Khởi động

Làm theo [README](../README.md#chạy-local) với project Compose `edusky-demo`. Để chạy FE từ mã nguồn, cài bằng `npm ci` trong `frontend` trước khi chạy web. Khi dùng backend dưới dạng Java, chạy từ `backend` với profile `dev`, `DB_PORT=15432` và `REDIS_PORT=16379`. Chọn một cách chạy cho từng dịch vụ, tránh chiếm cùng cổng. PostgreSQL local cần hoàn tất migration đến V30. Nếu máy đã có đủ năm hướng nghề ở V26, V27 tự tạo phiên bản đầu tiên và bộ đề đầu vào. Không cần chạy lại seed trên máy này.

Chạy tại repo root khi web `http://127.0.0.1:3000` trỏ thẳng tới API **local**, không dùng tunnel, staging hay production. Dùng Node 24.15 trở lên và Chromium của Playwright.

```powershell
node infra/demo/seed.mjs
node frontend/scripts/publish-local-path.mjs
node frontend/scripts/publish-local-blog.mjs
node frontend/scripts/check-local-pilot.mjs
```

- Seed kết nối container PostgreSQL local, thêm 5 khóa nghề nghiệp và khóa Web, mở rộng Python, tạo bài tập, test và quiz. Nếu đã có nội dung trùng vị trí, đối chiếu slug trong Admin trước khi chạy lại. Không xóa volume.
- Script publish sử dụng tài khoản trong `.local/edusky-demo-accounts.json`. Giữ file này ngoài Git. Lộ trình trùng slug được bỏ qua nếu đã phát hành. Bản nháp trùng slug cần kiểm tra thủ công. Blog trùng slug được giữ nguyên kể cả bản nháp.
- [Đăng nhập](http://127.0.0.1:3000/login) bằng tài khoản learner, author hoặc admin dùng tên miền `edusky.example.test`. Đổi vai trò bằng cửa sổ riêng. Không chia sẻ mật khẩu, file môi trường hoặc dữ liệu phiên.
- Script kiểm tra không ghi bài nộp, không gọi LLM và không thay đổi tiến độ học. Cần dữ liệu pilot nguyên vẹn. Các test case trong source seed chỉ dành cho demo.

## Kịch bản demo

Mở [Java Backend](http://127.0.0.1:3000/roadmaps?career=java), [Frontend Developer](http://127.0.0.1:3000/roadmaps?career=frontend), [Python Backend](http://127.0.0.1:3000/roadmaps?career=python), [DevOps](http://127.0.0.1:3000/roadmaps?career=devops) hoặc [Data Engineer](http://127.0.0.1:3000/roadmaps?career=data). Mỗi hướng có 4 bậc, từ Fresher đến Senior. Khi chuyển hướng, giao diện giữ bậc hiện tại. Số năm chỉ để tham khảo. Trang **Lộ trình** mặc định mở mục tiêu đang học nếu có. Hai sơ đồ thực hành Web và Python mở từ trang chi tiết khóa học. Các URL cũ và tiến độ sơ đồ vẫn được giữ.

| Vai trò | Thao tác | Kết quả cần thấy |
|---|---|---|
| Khách | Chọn bậc, mở bài tập tình huống rồi dùng liên kết cuối bài để trở về. | Quay về đúng hướng và bậc. Tự đánh giá chỉ lưu trong trình duyệt. |
| Học viên | Chọn Python Backend, bậc Fresher, đánh dấu một tiêu chí rồi tải lại. | Lựa chọn lưu theo tài khoản, điểm giữ nguyên. |
| Học viên | Mở bài học đầu, làm đúng quiz, đánh dấu hoàn thành bài và trở về lộ trình. | Với tài khoản mới, hiển thị 1/5 ở Fresher và 1/20 (5%) toàn hướng. |
| Học viên | Khi có worker, mở bài lập trình cuối bậc, nộp bài đạt Accepted rồi trở về. | Tăng thêm một mục. Nhiều lần Accepted cho cùng bài vẫn tính một lần. |
| Khách | [Roadmap Python](http://127.0.0.1:3000/roadmaps?path=python-thuc-hanh) hoặc [Web](http://127.0.0.1:3000/roadmaps?path=web-nhat-ky) | Mỗi lộ trình có 8 node, 5 cấp độ, 5 câu đầu vào. Khách được mời đăng nhập khi làm bài. |
| Học viên | Làm **Kiểm tra đầu vào** của một nghề, chọn bậc gợi ý rồi mở [Góc học tập](http://127.0.0.1:3000/dashboard). | **Học tiếp** dẫn tới yêu cầu bắt buộc đầu tiên còn thiếu từ bậc đã chọn. Điểm đầu vào và việc chọn mục tiêu không tăng tiến độ. |
| Học viên | Chọn một bậc khác rồi bấm **Chọn làm mục tiêu**. | Chỉ một mục tiêu đang hoạt động trên tài khoản. Bài đã học và kết quả chấm ở các nghề khác vẫn còn. |
| Học viên | Mở [dự án Web](http://127.0.0.1:3000/courses/web-co-ban/lessons/du-an-web) | Mở “Thử đoạn”, chạy ví dụ, thêm ghi chú bằng chuột hoặc Enter. Preview xử lý sự kiện submit trong iframe và chặn gửi form ra ngoài. |
| Học viên | Mở [Python](http://127.0.0.1:3000/courses/python-co-ban), thử quiz và mở bài tập | Có 20 bài từ cơ bản đến báo cáo học tập. Muốn chạy thử hoặc chấm thật cần worker và Judge0. |
| Khách | [Blog](http://127.0.0.1:3000/blog) | Tìm theo từ khóa, tác giả hoặc thẻ, lọc chuyên mục, kiểm tra bài liên quan, mở bài học từ cuối bài. |
| Tác giả | [Biên tập Blog](http://127.0.0.1:3000/blog/editor) | Nhập slug duy nhất, bút danh, chuyên mục, thẻ, mô tả và Markdown. Lưu nháp, xem trước, gửi duyệt. |
| Admin khác tác giả | [Rà soát nội dung → Blog](http://127.0.0.1:3000/admin/reviews?tab=blog) | Chọn bài chờ duyệt. Trả kèm lý do hoặc duyệt và xuất bản. Bản đã phát hành vẫn công khai khi đang sửa. |
| Admin là tác giả | Chọn bài của mình trong hàng đợi hoặc Biên tập Blog | Hiện yêu cầu quản trị viên khác duyệt. Cả hai thao tác duyệt và trả bài đều bị chặn. |

Bộ đếm Blog tính cả bài của Admin đang đăng nhập. Nhấn vào số để mở hàng đợi. Số liệu cập nhật khi xử lý bài, khi quay lại cửa sổ hoặc sau 60 giây khi trang đang mở. Bộ lọc **Bị trả lại** gồm các bản nháp còn lý do trả bài. Khi tác giả lưu sửa đổi, bài trở về **Nháp** và góp ý cũ vẫn nằm trong lịch sử.

Khởi động lại backend để Flyway áp dụng V30 trước khi kiểm tra giao diện mới. Lịch sử ghi ID quản trị viên, thời gian và kết quả theo từng phiên bản. Quyết định trước V30 không có giờ gửi duyệt. Chỉ tác giả và Admin đọc được lịch sử.

Từ `frontend/`, chạy `node scripts/check-blog-review.mjs` với frontend local đang chạy. Đặt `BLOG_TEST_PORT` nếu dùng cổng khác 3000. Playwright mô phỏng API trên trình duyệt, không ghi vào dữ liệu demo.

### Kiểm tra biên tập lộ trình nghề nghiệp

1. Đăng nhập Admin và mở [Lộ trình nghề nghiệp](http://127.0.0.1:3000/admin/roadmaps). Chọn **Nhân bản** một nghề đã có để thử nhanh, hoặc **Tạo lộ trình** để bắt đầu với khung trống. Đặt tên, đường dẫn riêng gồm các từ a–z nối bằng dấu gạch ngang, mô tả, thứ tự và ảnh trong bộ có sẵn. Đường dẫn cố định sau lần lưu đầu.
2. Trong **Cấp bậc và kỹ năng**, sửa tên bậc, kinh nghiệm, mục tiêu, dự án và hai tiêu chí tự đánh giá. Kéo thả hoặc dùng mũi tên để đổi thứ tự bậc và kỹ năng trong bậc. Bốn mã Fresher, Junior, Middle và Senior được giữ ổn định để duy trì liên kết.
3. Mỗi bậc cần ít nhất một kỹ năng bắt buộc. Chọn bài học công khai cho từng kỹ năng, tùy chọn yêu cầu đạt quiz hoặc bài lập trình. Có thể thêm bài lập trình chung cho bậc. Một bài học hoặc bài lập trình chỉ được dùng một lần trong cùng lộ trình.
4. Trong **Đầu vào**, tạo 3–30 câu, mỗi câu có 2–5 lựa chọn và một đáp án đúng. Hệ thống chấm trên server và gợi ý bậc theo thứ tự hiển thị. Với 4 câu, đúng 0–1 câu gợi ý bậc đầu, đúng 2, 3, 4 câu tương ứng bậc thứ hai, ba, tư.
5. **Lưu nháp**, xem các mục cần sửa, **Xem trước** rồi **Xuất bản**. Kiểm tra ở cửa sổ khách. Khi sửa ở hai tab, bản lưu cũ nhận HTTP 409. Sao chép nội dung chưa lưu trước khi chọn lại bản mới nhất.
6. Trong **Lịch sử**, thử **Khôi phục**. Thao tác tạo bản nháp mới và giữ nguyên nội dung đang công khai. **Lưu trữ lộ trình** ẩn nghề khỏi danh sách. Xuất bản lại để mở cho học viên. Lượt kiểm tra đầu vào cũ vẫn lưu theo phiên bản, chỉ kết quả của bản đang phát hành được dùng để gợi ý.

Các thao tác ghi trong bộ kiểm thử tự động chạy trên database E2E riêng. Nếu thử bằng tay trên database demo, nên nhân bản trước khi sửa và lưu trữ bản thử sau khi xong để danh sách công khai về đúng năm nghề.

### Chuyển lộ trình giữa hai môi trường

Hai môi trường cần cùng phiên bản hỗ trợ gói v1 và đã chạy [V28](../backend/src/main/resources/db/migration/V28__career_import.sql) cùng [V29](../backend/src/main/resources/db/migration/V29__career_deletion_guard.sql). Gói v1 đã tải từ bản trước vẫn dùng được. Đăng nhập Admin trên cả hai. Không cần chia sẻ mật khẩu database, SSH hay tệp môi trường.

1. **Máy nguồn** · Mở [Lộ trình nghề nghiệp](http://127.0.0.1:3000/admin/roadmaps). Lưu công việc đang sửa trước khi bấm **Nhập / Xuất → Xuất tệp**. Chọn toàn bộ hoặc một đường dẫn và tải JSON. Chỉ bản đang công khai được xuất. Bản nháp mới hơn vẫn ở máy nguồn.
2. **Máy đích** · Sao lưu database trước đợt phát hành. Mở **Nhập / Xuất → Nhập tệp**, chọn tệp và bấm **Kiểm tra tệp**. Mở phần xem nội dung để rà bài học, câu hỏi và đề bài. Xác minh đúng hệ thống đích, phạm vi khóa học và số lượng thêm mới. Với thư viện mẫu chuyển sang DB trống, dự kiến 5 lộ trình, 5 khóa, 80 bài, 80 quiz và 20 bài lập trình.
3. **Xử lý trùng mã** · Nếu lộ trình ở đích đang lưu trữ, chọn **Khôi phục và nhập bản nháp** ngay trong kết quả đối chiếu. Nếu đã có bản nháp khác, chọn **Thay thế bản nháp**. Có thể chọn từng dòng hoặc **Áp dụng cho cả 5 lộ trình** khi cả năm đều cần xử lý. Mọi dòng cần xác nhận phải được chọn trước khi nhập. Muốn tách riêng, xuất từng nghề. Không cần xóa lộ trình, xuất bản bản cũ hoặc sửa file.
4. **Xác nhận** · Tài nguyên thuộc khóa mới sẽ công khai ngay khi nhập thành công. Lộ trình được lưu nháp. Tích ô đồng ý rồi nhấn xác nhận trong 15 phút. Mỗi lượt xem trước chỉ dùng một lần, gắn với tài khoản, nội dung tệp và trạng thái đích. Nếu quá hạn hoặc bị báo xung đột, đối chiếu lại. Khi mất kết nối hãy xem **Lịch sử nhập** trước khi thao tác lại.
5. **Duyệt** · Kiểm tra các liên kết và bài đầu vào. Xuất bản từng bản nháp đã duyệt. Dùng cửa sổ khách để kiểm tra kết quả. Muốn quay lại phiên bản lộ trình trước, chọn **Lịch sử → Khôi phục**, kiểm tra rồi xuất bản. Khôi phục lộ trình không thu hồi tài nguyên đã công khai.

| Tình huống | Cách xử lý |
|---|---|
| Dữ liệu khớp | Dùng lại ID tại đích. Gói trùng hoàn toàn không tạo thêm phiên bản. |
| Cùng slug nghề, khác mô tả hoặc kỹ năng | Tạo nháp cập nhật nếu bản đích đang công khai và không có chỉnh sửa dở. |
| Nghề đã lưu trữ | Sau khi xác nhận, tạo bản nháp mới và giữ phiên bản trước trong lịch sử. Nghề vẫn ẩn cho tới khi xuất bản. |
| Bản nháp khác | Sau khi xác nhận, thay bản nháp và giữ lịch sử. Bản công khai cũ nếu có vẫn hiển thị. |
| Khóa ở đích đã có nhưng nội dung, vị trí, quiz hoặc bộ test không khớp | Chặn cả gói. Đối chiếu theo slug. Không xóa bài cũ để ép đồng bộ. |
| Có lỗi khi ghi | Transaction hoàn tác toàn bộ lượt nhập. Nhật ký hiển thị 20 lần thành công gần nhất. |

- Gói chỉ chứa tài nguyên liên kết, không sao chép mọi bài khác trong cùng khóa. Không chuyển tài khoản, tiến độ, bài nộp, cấu hình dịch vụ hay nhật ký. ID nguồn dùng để nối trong tệp. Đích đối chiếu theo slug khóa, slug bài và tên bài lập trình trong bài học.
- Không thay thế bài học, quiz, bài tập hay kết quả cũ. Sau khi xuất bản bản mới, tỷ lệ hoàn thành có thể thay đổi theo yêu cầu mới. Kết quả đầu vào gắn với phiên bản đã làm.
- Tối đa 5 MiB, 30 lộ trình, 500 bài học và 250 bài lập trình Python chấm OUTPUT_MATCH. Nếu vượt giới hạn, xuất từng nghề. Tệp JSON chứa đáp án, test ẩn và có thể có lời giải. Tệp không mã hóa. SHA-256 giúp kiểm tra toàn vẹn, không xác nhận nguồn gốc. Chỉ nhập tệp tin cậy. Không đưa lên Git, gửi qua kênh công khai hoặc lưu lâu hơn cần thiết.
- Xem [OpenAPI](api/openapi.yaml) tại nhóm `/api/v1/admin/careers/transfer`. Các thao tác ghi cần CSRF. Endpoint export trả `payload` và `sha256`. Gửi lại nguyên gói khi preview và confirm. Không ghi request body vào log.

### Quản lý vòng đời lộ trình

- Lưu công việc trước khi dùng nút **⋯** bên cạnh từng nghề. Bộ lọc có các trạng thái Đã xuất bản, Đang chỉnh sửa, Nháp và Đã lưu trữ.
- **Lưu trữ lộ trình** ẩn nghề và giữ dữ liệu. **Khôi phục thành bản nháp** cho phép sửa lại trước khi xuất bản. Hai thao tác này độc lập với nhập tệp.
- **Xóa vĩnh viễn** chỉ áp dụng với bản đã lưu trữ. Nhập chính xác slug. Thao tác xóa cấu trúc lộ trình và lịch sử phiên bản, không thể hoàn tác. Hệ thống giữ dấu vết xóa và số phiên bản để tab cũ không thể cập nhật nhầm khi tái sử dụng slug.
- Hệ thống chặn xóa nếu có mục tiêu, lượt kiểm tra đầu vào, checklist hoặc hoạt động học tập liên quan đến tài nguyên trong lịch sử, kể cả tài nguyên dùng chung. Giữ lộ trình trong mục Đã lưu trữ nếu bị chặn. Khóa học, quiz, bài tập và dữ liệu học viên không bị xóa.
- API confirm yêu cầu tham số query `resolve` lặp lại cho từng slug có hành động `REOPEN` hoặc `REPLACE`. Thiếu xác nhận, thay đổi phiên bản hoặc xung đột tài nguyên sẽ chặn toàn bộ lượt nhập.

### Dữ liệu nghề nghiệp

- [V26](../backend/src/main/resources/db/migration/V26__career_tracks.sql) tạo bảng cấp bậc, liên kết bài học và checklist cá nhân. [Thư viện mẫu](../backend/src/main/resources/db/careers/R__career_library.sql) được nạp trong transaction của script demo. Chạy lại giữ dữ liệu đã có. Không dùng script demo để đưa dữ liệu lên production. Môi trường chỉ chạy migration mặc định cần nạp riêng nội dung đã được duyệt. Nếu chưa có bản công khai, trang báo chưa có lộ trình. [V27](../backend/src/main/resources/db/migration/V27__career_editor.sql) quản lý bản nháp, lịch sử, mục tiêu và bài đầu vào. API biên tập tại `/api/v1/admin/careers` chỉ dành cho Admin.
- Trong bộ mẫu, mỗi bậc gồm 4 bài học có tình huống và quiz riêng cùng một bài lập trình Python chung. Các bài lập trình áp dụng phép tính của từng lĩnh vực. Kết quả không chứng nhận cấp bậc nghề nghiệp hay năng lực thực hành Java, hạ tầng hoặc công cụ chuyên ngành.
- [API](api/openapi.yaml) công khai GET `/api/v1/careers` và API cá nhân GET `/api/v1/me/learning/careers`. PUT `/api/v1/me/learning/careers/{stage}/checks/{item}` nhận `{"checked":true}` hoặc `false` với phiên đăng nhập và CSRF token. Item bắt đầu từ 0. Checklist của khách và dữ liệu trình duyệt bản Java cũ không tự nhập vào tài khoản.
- [Truy vấn tiến độ](../backend/src/main/java/vn/edu/codelearn/platform/learning/CareerRepository.java) chỉ trả tài nguyên đã xuất bản. Một kỹ năng bắt buộc được tính khi đã hoàn thành bài học và đạt đủ các yêu cầu đã cấu hình, gồm điểm tối đa ở quiz hiện hành hoặc Accepted ở bài tập nếu được yêu cầu. Bài tập chung của bậc được tính riêng. Kỹ năng tự chọn và checklist không làm tăng phần trăm. Dùng kết quả tốt nhất của cùng phiên bản quiz. Đổi quiz sẽ cần làm lại. Bài lập trình dùng kết quả Accepted của chính người học. Tổng hợp trên tài nguyên còn công khai khi mở lại trang hoặc quay về tab.
- Có thể chỉnh bài học và quiz qua quy trình nội dung. Liên kết cấp bậc, mô tả kỹ năng và đề án tự đánh giá được khai báo trong SQL, chưa có trình soạn riêng trong Admin.

### Cách soạn nội dung

Trong Blog, dùng liên kết Markdown với đường dẫn tương đối dạng `[Bài học](/courses/web-co-ban/lessons/thao-tac-form)` để bài viết được gợi ý ngược ở trang học và node trỏ tới bài. Hệ thống lấy tối đa 20 đường dẫn bài học khác nhau trong một bài Blog. Không đưa email hay thông tin cá nhân vào bút danh.

Ở bài học, dùng khối mã `flow` gồm 2–8 dòng nhãn, tối đa 28 ký tự mỗi dòng để vẽ sơ đồ SVG dọc. Nhãn là văn bản thuần. Khối không hợp lệ hiển thị dạng code. Không thực thi HTML hoặc SVG thô từ Markdown.

```flow
Đọc đầu vào
Kiểm tra điều kiện
Hiển thị kết quả
```

## Dịch vụ tùy chọn

- **Tutor**. Truyền `TUTOR_ENABLED=true`, `TUTOR_PROVIDER`, `TUTOR_MODEL`, `TUTOR_API_KEY` và `TUTOR_API_BASE_URL` nếu cần. Ưu tiên cấp key ở môi trường. Nếu cho phép nhập khóa qua Admin, cấp riêng `APP_TUTOR_CONFIG_SECRET` ngẫu nhiên, ổn định giữa các lần khởi động. Giữ khóa bảo vệ ngoài DB và Git. Kiểm tra kế hoạch chuyển đổi trước khi đổi secret. Vẫn cần rà soát giá trị DB cũ, thay đổi này không tự mã hóa lại dữ liệu cũ.
- **Streaming**. `POST /api/v1/tutor/hints` với header `X-Tutor-Stream: 1` trả NDJSON theo từng dòng `delta`, kết thúc bằng `result` hoặc `error`. Không có header vẫn dùng JSON. FE gửi từng câu độc lập, cho xem lại mã và lỗi công khai trước khi đính kèm. Không gửi dữ liệu test ẩn hoặc lời giải tác giả. Khi provider không hỗ trợ streaming cần xác nhận cấu hình trước demo. Đo riêng tốc độ và chất lượng trên model thật.
- **OAuth**. Chỉ bật nhà cung cấp đã cấu hình đủ cặp `OAUTH_GOOGLE_CLIENT_ID` / `OAUTH_GOOGLE_CLIENT_SECRET` hoặc `OAUTH_GITHUB_CLIENT_ID` / `OAUTH_GITHUB_CLIENT_SECRET` và `OAUTH_PUBLIC_ORIGIN`. Origin local là `http://127.0.0.1:3000`, không có dấu gạch cuối. Đăng ký callback tương ứng tại `/api/v1/auth/callback/google` hoặc `/api/v1/auth/callback/github` trên origin đó. Dùng HTTPS ngoài loopback. Email cần được xác minh. Tài khoản mới có quyền LEARNER. Không tự ghép theo email với tài khoản cũ. Nếu trùng, dùng cách đăng nhập ban đầu.
- **Judge0**. Xem [hướng dẫn worker](ENVIRONMENT_SETUP.md). Demo mặc định tắt chấm thật. Bộ E2E tạo hạ tầng tách biệt và dùng dịch vụ giả lập. Không lấy số liệu giả lập thay kết quả đo trên VPS.

## Checklist

- [ ] Chạy script kiểm tra local sau khi khởi động lại.
- [ ] Đối chiếu số liệu của hai pilot riêng với toàn danh mục.
- [ ] Xác nhận quyền tác giả, quản trị, phản hồi trả bài và bản công khai.
- [ ] Chạy Maven verify với PostgreSQL và Redis riêng, npm run check và npm run e2e theo [README](../README.md#kiểm-thử).
- [ ] Khi có cấu hình thật, xác nhận OAuth, Judge0, streaming, các mốc gợi ý và UAT. Không công khai token, khóa hoặc dữ liệu cá nhân.
