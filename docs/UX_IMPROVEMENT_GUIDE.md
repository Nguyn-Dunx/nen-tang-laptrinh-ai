# Hướng dẫn bổ sung và cải thiện trải nghiệm EduSky

**Mục đích** Đề xuất backlog cải thiện UX dựa trên giao diện và mã nguồn hiện tại, tránh làm lại chức năng đã có.

**Đối tượng đọc** Product owner, thiết kế, frontend, backend và QA.

**Cập nhật lần cuối** 2026-12-13

**Phạm vi** Đánh giá giao diện trong `frontend/src`; các đề xuất là định hướng, chưa phải cam kết triển khai.

## 1. Kết luận nhanh

Nền tảng đã có các luồng chính: mục lục khóa học, lưu tiến độ, Tiếp tục học, nháp code trong phiên, trạng thái chấm bằng SSE/polling, kết quả test, xác minh tài khoản, xem trước Markdown và các trạng thái tải/rỗng/lỗi ở nhiều màn hình.

Vì vậy, nên ưu tiên hoàn thiện **độ rõ ràng, khả năng khôi phục và hướng dẫn hành động tiếp theo**, thay vì xây lại các luồng này. Các cơ hội đáng làm trước:

1. Tăng tiện ích khi đọc bài và xử lý code mẫu.
2. Giúp người học không mất bản nháp hoặc câu trả lời đang làm dở.
3. Làm rõ ý nghĩa verdict, giới hạn nộp và các trạng thái tiến độ.
4. Thêm cách xem lộ trình thay thế cho sơ đồ, nhất là trên điện thoại.
5. Đánh giá khả năng tiếp cận và giao diện tối bằng kiểm thử có tiêu chí.

## 2. Đối chiếu đề xuất với chức năng hiện tại

### 2.1. Đọc bài học

| Đề xuất | Hiện trạng | Hướng xử lý |
| --- | --- | --- |
| Mục lục bài học cạnh nội dung | Đã có sidebar mục lục, có thể thu gọn/mở trên màn hình nhỏ. | Giữ nguyên; kiểm tra trải nghiệm cuộn và khả năng truy cập bằng bàn phím trên thiết bị thật. |
| Trạng thái từng bài | Mục lục hiện đánh dấu rõ bài đã hoàn thành; các bài khác hiện số thứ tự. Bài đang mở được đánh dấu riêng. | Bổ sung biểu thị dễ phân biệt cho `NOT_STARTED` và `IN_PROGRESS`, không dựa riêng vào màu. |
| Tự đánh dấu đang học khi mở bài | Đã ghi `IN_PROGRESS` khi người dùng đã đăng nhập mở bài. | Giữ nguyên và kiểm tra không ghi lặp ngoài ý muốn khi query hoặc component tải lại. |
| Nút hoàn thành bài | Đã có nút “Hoàn thành bài học”; khách được hướng dẫn đăng nhập và quay lại đúng bài. | Giữ nguyên. Cần thống nhất chính sách riêng nếu muốn bắt buộc đạt bài tập trước khi hoàn thành bài học; hiện tại hai hành động tách biệt. |
| Copy và tô màu code block trong bài | Chưa thấy nút Copy hay syntax highlighting cho code block Markdown. Trình soạn thảo Python của bài tập đã có tô màu. | Thêm nút Copy có trạng thái “Đã sao chép”; xem xét highlight theo ngôn ngữ, giữ bản text dễ đọc và hỗ trợ bàn phím. |
| Ghi nhớ vị trí đọc, thời lượng ước tính | Chưa thấy trong giao diện bài học. | Có thể lưu vị trí đọc cục bộ theo tài khoản/khóa/bài; thêm thời lượng chỉ khi có quy tắc ước tính minh bạch. Không thay thế trạng thái hoàn thành bằng vị trí cuộn. |
| Tên bài trước/bài kế tiếp | Nút hiện ghi “Bài trước” và “Bài tiếp theo”, không hiển thị tiêu đề đích. | Hiển thị tiêu đề bài đích; giữ bố cục gọn trên mobile và văn bản thay thế cho screen reader. |
| Breadcrumb | Đã có breadcrumb ở trang đọc bài. | Giữ nguyên; kiểm tra breadcrumb có phân biệt tên khóa/bài và không tràn trên màn nhỏ. |

### 2.2. Tiến độ và đăng nhập

| Đề xuất | Hiện trạng | Hướng xử lý |
| --- | --- | --- |
| Nút Tiếp tục học nổi bật | Đã có ở trang chủ, trang khóa học và dashboard; dashboard hiển thị tiến độ theo khóa. | Giữ nguyên, kiểm tra thứ tự ưu tiên khi có nhiều khóa đang học và nội dung của thẻ trên mobile. |
| Thanh tiến độ trên thẻ khóa | Đã có tiến độ khóa ở dashboard và trang chi tiết khóa. Danh mục khóa học công khai không có tiến độ cá nhân. | Nếu cần, bổ sung trạng thái cá nhân vào danh mục cho người đăng nhập; tránh thêm request riêng cho từng thẻ nếu có thể lấy dữ liệu theo batch. |
| Khách lưu tiến độ và quay lại sau đăng nhập | Khách được nhắc đăng nhập tại khu vực tiến độ; URL bài học được truyền làm `returnTo`. | Đã đáp ứng luồng cơ bản. Kiểm tra thêm trường hợp URL không hợp lệ và phiên hết hạn. |
| Báo lỗi tài khoản cụ thể | Đã có kiểm tra độ dài mật khẩu, nút hiện/ẩn mật khẩu và lỗi đăng nhập tiếng Việt. | Không tiết lộ email có tồn tại hay không trong luồng đăng nhập/yêu cầu reset; đó là bảo vệ quyền riêng tư. Có thể cải thiện hướng dẫn định dạng ở trường nhập. |
| Xác minh email và đặt lại mật khẩu | Đã có thông báo email chưa xác minh, trang gửi/yêu cầu xác minh, trạng thái thành công sau reset và giải thích liên kết không hợp lệ/hết hạn. | Giữ nguyên; kiểm tra gửi lại email, trạng thái đang gửi, lỗi SMTP và thao tác thử lại trên staging. |

### 2.3. Lộ trình và bài kiểm tra đầu vào

| Đề xuất | Hiện trạng | Hướng xử lý |
| --- | --- | --- |
| Đồ thị dễ dùng trên điện thoại | Đã có bố cục responsive và bảng thông tin node được chọn. | Kiểm tra khả năng đọc trên màn nhỏ; bổ sung chế độ danh sách/timeline để điều hướng mà không phải thao tác trong sơ đồ. |
| Chú giải trạng thái node | Đồ thị hiển thị cấp độ, tiến độ phần trăm và tài nguyên chưa khả dụng; chưa thấy chú giải trạng thái tổng thể. | Thêm legend bằng chữ và icon; không mã hóa trạng thái chỉ bằng màu sắc. |
| Gợi ý điểm bắt đầu | Node gốc được mô tả “Có thể bắt đầu tại đây”; bài kiểm tra trả cấp độ đề xuất và nút chọn node bắt đầu. | Giữ hai tín hiệu hiện tại; làm nổi bật điểm bắt đầu trong đồ thị và giải thích ngắn lý do gợi ý nếu backend cung cấp. |
| Tiến độ câu hỏi và lưu giữa chừng | Form hiển thị các câu hỏi và giữ đáp án trong state khi form còn mở; chưa thấy chỉ báo “Câu n/N” hoặc khôi phục sau tải lại. | Thêm chỉ báo tiến độ. Chỉ làm lưu/khôi phục sau khi chốt thời hạn lưu, nơi lưu và cách xử lý khi phiên bản lộ trình thay đổi. |
| Màn kết quả | Đã hiển thị phần trăm, cấp độ đề xuất và nút chọn điểm bắt đầu khả dụng. | Giữ nguyên; bổ sung giải thích kết quả và đường dẫn hành động tiếp theo, không chỉ điểm số. |

### 2.4. Làm bài và nộp bài

| Đề xuất | Hiện trạng | Hướng xử lý |
| --- | --- | --- |
| Bố cục đề, editor, kết quả | Đã có đề và editor chia khu vực; kết quả/lịch sử nằm ở các tab bên dưới. | Giữ cấu trúc; kiểm tra chiều cao, cuộn và khả năng điều chỉnh pane trên laptop và điện thoại. |
| Tự lưu nháp code | Đã có nháp theo bài/tài khoản trong `sessionStorage` và bộ nhớ phiên; có dòng “Bản nháp trong tab này”. | Làm rõ phạm vi lưu là trong tab/phiên; cân nhắc cảnh báo khi rời trang và khôi phục an toàn. Không tuyên bố lưu bền vững qua thiết bị hoặc phiên trình duyệt nếu chưa có backend. |
| Cảnh báo khi rời trang | Chưa thấy cảnh báo rời trang cho nháp bài tập. | Thêm cảnh báo chỉ khi có thay đổi chưa được lưu vào nơi lưu bền vững; tránh cảnh báo gây hiểu nhầm khi nháp đã được tự lưu trong session. |
| Chạy thử nhanh Python | Hiện có luồng nộp bài để chấm; chưa thấy chế độ chạy thử riêng chỉ dùng một nhóm nhỏ test công khai. | Thêm nút “Chạy thử” chạy tối đa khoảng 3 test công khai để nhận phản hồi nhanh. Nếu bài có ít hơn 3 test công khai thì chạy số test sẵn có; không dùng test ẩn. Tách rõ với “Nộp bài” chính thức. |
| Trạng thái chấm và fallback | Đã có trạng thái “Đang chờ chấm”, “Đang chấm bài”, SSE và polling dự phòng; có thông báo khi tạm dừng theo dõi. | Giữ nguyên. Kiểm thử SSE ngắt/kết nối lại và bảo đảm polling không tạo cảm giác bài bị gửi lại. |
| Verdict và dữ liệu test | Đã dịch các verdict chính sang tiếng Việt; test công khai hiển thị đầu vào, kết quả mong đợi và thực tế. Test ẩn không lộ dữ liệu. | Bổ sung giải thích “nên thử gì tiếp theo” cho từng verdict. Không hiển thị expected/actual của test ẩn. |
| Số lượt nộp còn lại | Hệ thống có cấu hình giới hạn, nhưng giao diện chưa thấy số lượt còn lại. | Ưu tiên nếu backend có thể trả hạn mức và số còn lại đáng tin cậy. Không tự tính ở frontend từ lịch sử nếu lịch sử không phản ánh đúng cửa sổ quota. |
| Try it Web | Đã có editor và iframe kết quả song song, cùng các tab HTML/CSS/JavaScript. | Thêm nút “Đặt lại ví dụ” để khôi phục chính xác mã ban đầu; xác nhận trước khi ghi đè nội dung người học đang sửa. |
| Trạng thái lịch sử | Đã có trạng thái tải, lỗi, rỗng, phân trang và xem lại mã đã nộp. | Giữ nguyên; chuẩn hóa cách báo lỗi/thử lại với các màn hình sandbox khác. |

### 2.5. Công cụ tác giả và trải nghiệm toàn hệ thống

| Đề xuất | Hiện trạng | Hướng xử lý |
| --- | --- | --- |
| Xem trước Markdown | Đã có chế độ soạn/xem trước Markdown trong bàn tác giả. | Giữ nguyên; kiểm tra xem preview có phản ánh đúng cách render ở trang học. |
| Nháp và cảnh báo thay đổi | Bàn tác giả có trạng thái dirty, lưu lên máy chủ và cảnh báo rời trang khi còn thay đổi chưa lưu. | Giữ nguyên; có thể bổ sung thời điểm lưu cuối và lỗi lưu dễ nhận biết. |
| So sánh bản nháp và bản công khai | Admin có thể mở bản đang công khai và bản gửi duyệt để đối chiếu. Chưa thấy diff theo dòng. | Cải thiện bằng so sánh hai cột hoặc diff có đánh dấu thêm/xóa; giữ nguyên nội dung gốc và hỗ trợ đọc bằng screen reader. |
| Tải, rỗng, lỗi | Đã có component dùng chung `LoadingState`, `EmptyState`, `ErrorState`; nhiều màn có nút thử lại. | Làm checklist QA theo từng luồng để bảo đảm không còn màn hình chỉ trắng, spinner vô hạn hoặc lỗi không có hành động tiếp theo. |
| Responsive và bàn phím | Có menu mobile, breakpoint CSS, focus-visible, reduced-motion và một số tab hỗ trợ phím mũi tên. | Kiểm thử các luồng chính chỉ bằng bàn phím và ở viewport điện thoại; ưu tiên sửa lỗi điều hướng/đọc nội dung trước khi thêm hiệu ứng. |
| Chế độ tối | CSS hiện đặt `color-scheme: light`; chưa thấy chế độ tối sản phẩm. | Có thể bổ sung sau các vấn đề sử dụng cốt lõi. Cần thiết kế token màu cho nội dung, editor, biểu đồ và thông báo, không chỉ đảo màu nền. |
| Tìm kiếm | Đã có tìm khóa học trong trang danh mục và tìm kiếm ở một số màn quản trị. Chưa thấy tìm kiếm toàn hệ thống. | Tìm kiếm toàn site là tính năng mới; cần xác định phạm vi (khóa, bài, bài tập), quyền truy cập và API tìm kiếm trước khi làm UI. |

## 3. Backlog đề xuất theo mức ưu tiên

| Ưu tiên | Hạng mục | Lý do | Tiêu chí nghiệm thu gợi ý |
| --- | --- | --- | --- |
| P0 — nhỏ | Nút Copy cho code block bài học | Giảm lỗi sao chép khi người học làm theo ví dụ. | Copy đúng phần code, có phản hồi thành công/thất bại, không copy nút hoặc số dòng, thao tác được bằng bàn phím. |
| P0 — nhỏ | Hiện tên ở nút bài trước/bài tiếp theo | Giúp người học biết mình sẽ chuyển tới đâu. | Tiêu đề lấy từ nội dung khóa hiện có; trạng thái đầu/cuối khóa vẫn đúng; không tràn trên mobile. |
| P0 — nhỏ/vừa | Trạng thái tiến độ phân biệt rõ | Hiện tại trạng thái chưa học và đang học chưa được phân biệt đầy đủ trong mục lục. | Có nhãn/icon và text thay thế cho chưa học/đang học/đã hoàn thành; trạng thái khớp API. |
| P0 — nhỏ | Khôi phục ví dụ Try it | Cho phép thử lại sau khi thay đổi code. | Nút khôi phục đủ HTML/CSS/JS ban đầu; xác nhận khi mã đã bị sửa. |
| P0 — vừa | Chạy thử nhanh Python với tối đa 3 test công khai | Cho người mới kiểm tra nhanh logic cơ bản trước khi gửi bài chính thức. | Có nút riêng; chạy tối đa 3 test công khai (hoặc ít hơn nếu bài không có đủ); hiển thị pass/fail từng test; không chạy/lộ test ẩn, không ghi vào lịch sử nộp chính thức và có rate limit riêng. |
| P0 — vừa | Giải thích verdict và hành động sửa tiếp | Các nhãn đã được Việt hóa nhưng chưa hướng dẫn đủ cách xử lý. | Mỗi verdict có giải thích ngắn và gợi ý kiểm tra; test ẩn vẫn không lộ input/output. |
| P1 — vừa | Chế độ danh sách cho roadmap | Thay thế tương tác sơ đồ khi màn hình nhỏ hoặc người dùng cần điều hướng tuyến tính. | Có thể chuyển qua lại sơ đồ/danh sách; thể hiện cấp, trạng thái, tiên quyết và điểm bắt đầu; thao tác hoàn toàn bằng bàn phím. |
| P1 — vừa | Tiến độ và khôi phục placement | Tránh mất đáp án khi đóng/mở hoặc tải lại. | Hiện câu hiện tại/tổng số; hành vi lưu/tiếp tục được nêu rõ; xử lý xung đột phiên bản và xóa dữ liệu theo chính sách đã chốt. |
| P1 — vừa | Hạn mức nộp bài minh bạch | Giảm bất ngờ khi chạm giới hạn. | Backend cung cấp số còn lại/cửa sổ reset; UI cập nhật sau mỗi lần nộp và giải thích khi hết lượt. |
| P1 — vừa | Vị trí đọc và thời lượng bài học | Hỗ trợ quay lại nội dung dài. | Vị trí khôi phục không làm nhảy trang bất ngờ; người dùng có thể tắt/xóa; thời lượng được ghi là ước tính. |
| P1 — vừa | Diff nội dung khi duyệt | Giảm bỏ sót thay đổi giữa bản công khai và bản gửi duyệt. | Thể hiện thêm/xóa rõ, giữ nguyên hai bản, hoạt động với Markdown dài và có cách đọc không phụ thuộc màu. |
| P2 — vừa/lớn | Chế độ tối | Tăng lựa chọn cá nhân và hỗ trợ môi trường ánh sáng thấp. | Tôn trọng thiết lập hệ điều hành, có lựa chọn sáng/tối, tương phản đạt kiểm tra và giữ nhất quán ở editor/iframe. |
| P2 — vừa/lớn | Tìm kiếm toàn hệ thống | Tìm nhanh bài học, bài tập và khóa trên quy mô nội dung lớn. | Chỉ trả nội dung người dùng có quyền xem; có empty/error/loading; kết quả mở đúng trang và có hỗ trợ bàn phím. |

## 4. Chức năng phụ để thu hút và giữ chân người học

Các chức năng dưới đây **chưa có trong giao diện hiện tại**, theo đối chiếu mã nguồn và [hiện trạng dự án](PROJECT_STATUS.md). Nên thử nghiệm theo từng giai đoạn, ưu tiên giúp người học duy trì thói quen và nhìn thấy tiến bộ; tránh tạo áp lực hoặc khuyến khích thao tác chỉ để tích điểm.

| Ưu tiên | Chức năng đề xuất | Cách hoạt động | Điều kiện/tiêu chí cần chốt |
| --- | --- | --- | --- |
| P1 — nhỏ/vừa | Mục tiêu học tập tuần | Người học chọn số ngày hoặc số phút muốn học mỗi tuần; dashboard thể hiện tiến độ mục tiêu và gợi ý bài tiếp theo. | Cho phép đổi/tắt mục tiêu; không coi ngày nghỉ là thất bại; định nghĩa “một ngày học” bằng hành động có ý nghĩa như hoàn thành bài hoặc làm bài tập. |
| P1 — nhỏ | Huy hiệu thành tựu | Trao huy hiệu cho mốc có ý nghĩa: hoàn thành bài đầu tiên, đạt bài tập đầu tiên, hoàn thành một khóa hoặc duy trì mục tiêu tuần. | Không thưởng cho đăng nhập lặp lại hay gửi nhiều bài; giải thích rõ điều kiện nhận; cập nhật một lần và không mất khi tải lại. |
| P1 — vừa | Thử thách tuần | Một bài tập/mini-project được chọn theo cấp độ, có thời hạn linh hoạt, gợi ý và lời giải sau khi thử. Có thể bắt đầu từ nội dung bài tập hiện có. | Không khóa nội dung học chính; hỗ trợ nhiều cấp độ; ghi nhận tham gia/hoàn thành nhưng không bắt buộc cạnh tranh. |
| P1 — vừa | Đánh dấu lưu lại và ghi chú cá nhân | Người học lưu bài học/bài tập để xem lại, thêm ghi chú riêng gắn với nội dung. | Dữ liệu riêng tư theo tài khoản; hỗ trợ xóa; chưa có thì cần bổ sung API và mô hình dữ liệu chứ không chỉ giữ trong UI. |
| P1 — vừa | Nhắc học tự chọn và tổng kết tuần | Người học bật/tắt email nhắc học hoặc bản tổng kết tiến độ theo lịch mình chọn. | Mặc định không gửi marketing; có tần suất thấp, giờ yên lặng, hủy đăng ký dễ dàng và không gửi khi đã tắt. Cần xác minh SMTP thật. |
| P2 — vừa/lớn | Nhóm học nhỏ / Q&A | Người học đặt câu hỏi theo bài, trả lời và đánh dấu câu trả lời hữu ích; có thể mở nhóm học theo khóa. | Cần phân quyền, báo cáo nội dung, kiểm duyệt, chống spam và chính sách dữ liệu trước khi mở cộng đồng. |
| P2 — vừa | Bảng xếp hạng tùy chọn | Bảng thành tích theo thử thách hoặc mục tiêu học, dùng biệt danh; người dùng chủ động tham gia. | Tắt mặc định; không công khai email/tiến độ chi tiết; không xếp hạng theo số lần nộp để tránh khuyến khích spam. Cần có tùy chọn ẩn tên/rời bảng. |
| P2 — nhỏ/vừa | Chia sẻ mốc hoàn thành | Tạo thẻ chia sẻ một huy hiệu hoặc khóa đã hoàn thành, không chứa thông tin riêng tư mặc định. | Người học xem trước trước khi chia sẻ; không tạo trang hồ sơ công khai nếu chưa có sự đồng ý rõ ràng. |

### Ý tưởng nhẹ, có thể thử nghiệm nhanh

| Chức năng | Giá trị | Phiên bản tối giản |
| --- | --- | --- |
| Học thử không cần tài khoản | Giúp khách trải nghiệm sản phẩm trước khi đăng ký. | Tạo CTA “Học thử 2 phút” trỏ tới một bài mẫu đã công khai và Web Try it; các luồng đọc/try it hiện có, phần cần làm chủ yếu là gói thành hành trình demo rõ ràng. |
| Câu hỏi nhanh cuối bài | Tạo cảm giác tương tác và giúp người học tự kiểm tra vừa học xong. | Thêm 1–3 câu hỏi trắc nghiệm tùy chọn ở một số bài; hiển thị giải thích sau khi trả lời. Có thể bắt đầu bằng nội dung tĩnh, chưa cần hệ thống quiz tổng quát. |
| Mẹo code trong ngày | Tạo nội dung ngắn, dễ chia sẻ và khuyến khích quay lại. | Một thẻ mẹo được nhóm biên tập luân phiên theo ngày/tuần, có ví dụ ngắn và liên kết tới bài liên quan; không cần thông báo đẩy. |
| Góc project mẫu | Cho người mới thấy kết quả cụ thể mình có thể làm được. | Trưng bày vài project do nhóm biên soạn, ảnh/GIF hoặc demo chạy trong iframe giới hạn; gắn mỗi project với khóa/bài giúp bắt đầu. Chưa mở upload công khai ở giai đoạn đầu. |
| Phản hồi nhanh về bài học | Giúp nhóm biết nội dung nào hữu ích hoặc khó hiểu. | Cuối bài hỏi “Bài này có giúp bạn không?” với lựa chọn nhanh và ô góp ý tùy chọn; phản hồi cơ bản không bắt đăng nhập, có rate limit và không yêu cầu thông tin cá nhân. |
| Gợi ý nội dung tiếp theo | Giảm việc người học phải tự tìm đường sau khi hoàn thành một bài. | Đề xuất một bài liên quan hoặc bài tập tiếp theo dựa trên thứ tự khóa/lộ trình hiện có; dùng quy tắc đơn giản, chưa cần AI. |

### Thứ tự triển khai gợi ý

1. **Mục tiêu tuần + huy hiệu cơ bản**: tận dụng tiến độ học hiện tại, tạo động lực nhẹ và dễ kiểm thử.
2. **Thử thách tuần**: dùng bộ bài tập đã xuất bản; đo xem người học có quay lại làm bài và hoàn tất hay không.
3. **Bookmark/ghi chú và tổng kết tuần**: triển khai sau khi chốt quyền riêng tư, API lưu trữ và cấu hình thông báo.
4. **Q&A, nhóm học và bảng xếp hạng**: chỉ làm khi có người phụ trách kiểm duyệt và quy trình xử lý nội dung.

Với phạm vi nhỏ, có thể thử trước **học thử không cần tài khoản**, **mẹo code trong ngày** và **phản hồi nhanh cuối bài**. Mini-quiz và project mẫu phù hợp khi nhóm đã chuẩn bị nội dung ngắn, được rà soát và gắn với lộ trình học.

Với khu vực thực hành Python, có thể ưu tiên làm **Chạy thử nhanh (tối đa 3 test công khai)** trước các tính năng cộng đồng. Chức năng này cần dùng cùng môi trường thực thi cô lập và giới hạn tài nguyên của luồng chấm; không được chuyển sang chạy mã Python tùy ý trực tiếp trong trình duyệt. Chạy thử chỉ là phản hồi sơ bộ, không thay thế kết quả nộp chính thức trên toàn bộ test.

### Nguyên tắc thiết kế và đo lường

- Đo tỷ lệ người học quay lại sau 7/30 ngày, hoàn thành bài hoặc thử thách, và tiếp tục từ điểm đã lưu; không tối ưu chỉ theo thời gian ở lại trang hay số lần bấm.
- Thử nghiệm với một nhóm nhỏ và cho phép tắt các yếu tố gamification/nhắc nhở.
- Không dùng chuỗi ngày liên tục để phạt người học nghỉ; ưu tiên mục tiêu linh hoạt theo tuần.
- Tách dữ liệu hiển thị công khai khỏi tiến độ riêng tư; mọi tính năng chia sẻ cần opt-in.

## 5. Kế hoạch kiểm chứng UX

Trước khi triển khai nhiều hạng mục, thử 5 tác vụ với 3–5 người học mới:

1. Tìm và mở một bài học, sau đó quay lại đúng vị trí đã đọc.
2. Sao chép ví dụ code, thực hành và chuyển sang bài kế tiếp.
3. Tìm bài tập, sửa code, tải lại trang và khôi phục bản nháp.
4. Nộp bài, giải thích trạng thái/verdict và xem lại một lần nộp trước.
5. Mở lộ trình trên điện thoại, xác định điểm bắt đầu và hoàn tất kiểm tra đầu vào.

Ghi lại tỷ lệ hoàn tất, thời gian, bước người dùng do dự, lỗi thao tác và phản hồi sau tác vụ. Đo cùng điều kiện trước/sau cải thiện. Dùng Lighthouse và kiểm tra accessibility như bằng chứng bổ sung, không thay thế thử nghiệm với người dùng.

## 6. Các quyết định cần chốt trước khi phát triển

- Bài tập có bắt buộc đạt mới cho phép đánh dấu bài học hoàn thành hay không?
- Nháp và vị trí đọc được lưu trong tab, trình duyệt hay đồng bộ tài khoản trên server? Thời hạn lưu là bao lâu?
- Câu trả lời placement có được khôi phục sau tải lại không, và xử lý thế nào khi roadmap đổi phiên bản?
- Hạn mức nộp hiển thị theo ngày, phút hay số bài đang chờ? Backend có cung cấp con số authoritative không?
- Chế độ danh sách roadmap là danh sách phân cấp hay timeline theo thứ tự học?
- Tìm kiếm toàn site gồm những loại tài nguyên nào và có lọc theo trình độ/ngôn ngữ không?
- Mục tiêu tuần, huy hiệu và thử thách dùng tiêu chí nào để không khuyến khích chạy theo điểm?
- Nhắc học có bật mặc định không, gửi qua email nào, tần suất tối đa và cách hủy đăng ký ra sao?
- Ai kiểm duyệt Q&A/nhóm học và xử lý báo cáo nội dung như thế nào?

## 7. Các vị trí mã nguồn đã đối chiếu

- [Trang đọc bài](../frontend/src/features/courses/lesson-reader.tsx)
- [Lưu tiến độ bài học](../frontend/src/features/learning/lesson-progress.tsx)
- [Dashboard và Tiếp tục học](../frontend/src/features/learning/dashboard.tsx)
- [Không gian làm bài](../frontend/src/features/sandbox/exercise-workspace.tsx)
- [Lưu nháp code](../frontend/src/features/sandbox/use-draft-code.ts)
- [Theo dõi bài chấm](../frontend/src/features/sandbox/use-submission.ts)
- [Kết quả chấm](../frontend/src/features/sandbox/submission-results.tsx)
- [Web Try it](../frontend/src/features/playground/web-playground.tsx)
- [Lộ trình đã phát hành](../frontend/src/features/roadmaps/published-roadmap.tsx)
- [Bài kiểm tra đầu vào](../frontend/src/features/roadmaps/placement-form.tsx)
- [Bàn biên soạn bài học](../frontend/src/features/author/server-lesson-desk.tsx)
- [Thông báo dùng chung](../frontend/src/components/feedback.tsx)
