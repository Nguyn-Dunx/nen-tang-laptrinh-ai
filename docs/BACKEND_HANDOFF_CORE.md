- **Mục đích** Lưu đề xuất ban đầu làm mốc đối chiếu cho EduSky.
- **Đối tượng đọc** Leader, Backend, FE và QA.
- **Cập nhật lần cuối** 2026-12-07
- **Owner** Nhóm EduSky

> Bản đề xuất ngày 06/12/2026, trước đợt tích hợp pilot. Xem [bàn giao hiện hành](CORE_BACKEND_DELIVERY.md), [hiện trạng module](PROJECT_STATUS.md) và [OpenAPI](api/openapi.yaml) để dùng hợp đồng mới nhất.

# Bàn giao Backend cho các luồng cốt lõi EduSky

Cập nhật 06/12/2026. Tài liệu dành cho leader, Backend và QA. Phạm vi được đối chiếu với báo cáo `Nhom1_ĐATHHT.docx` và API ở commit `95f7a3b`. [OpenAPI hiện tại](api/openapi.yaml) · [Bàn giao Backend trước đó](FRONTEND_HANDOFF.md)

## Phân vai và trạng thái hiện tại

| Vai trò | Không gian làm việc | Hành vi hiện có |
| --- | --- | --- |
| Khách | Danh mục, bài học, lộ trình công khai | Đọc nội dung đã xuất bản và thử mã Web trong trình duyệt. Đăng nhập để lưu tiến độ, nộp Python hoặc hỏi Tutor. |
| Học viên `LEARNER` | `/dashboard` | Tiếp tục bài đang học, theo dõi tiến độ, luyện và nộp Python, xem lịch sử riêng, hỏi Tutor. |
| Tác giả `AUTHOR` | `/author` | Kế thừa khu học. Soạn khóa, bài học, blog, bài tập và test case theo mẫu Markdown. Lưu nháp trong tab, tải gói gửi duyệt và mở tệp phản hồi. |
| Quản trị `ADMIN` | `/admin/courses`, `/admin/reviews`, `/admin/roadmaps` | Kế thừa Bàn biên soạn. Mở gói nội dung và trả nhận xét bằng tệp. Dựng sơ đồ, kéo-thả và nhập/xuất nháp Roadmap. CMS khóa và bài học tiếp tục dùng API thật để lưu, xuất bản và thu hồi. |

Khách là phiên chưa đăng nhập. Vai trò tài khoản lấy từ `/auth/me` và đăng ký công khai tạo `LEARNER`. Các API `/admin/courses/**` hiện yêu cầu `ADMIN`. Theo UC12–UC15, `AUTHOR` sẽ soạn nội dung mình tạo hoặc được giao, gửi duyệt và sửa theo phản hồi. Quyết định duyệt, xuất bản và khôi phục phiên bản thuộc `ADMIN`. Trao đổi tệp trên FE tạo bản sao nội dung kèm phản hồi, trong khi trạng thái duyệt chung cần lưu ở Backend. [Ma trận quyền hiện tại](AUTH_SECURITY.md)

## Chốt hợp đồng Roadmap tổng thể

Một lộ trình là đồ thị năng lực bao trùm nhiều khóa, bài, quiz hoặc bài tập. Mỗi node thuộc một trong năm cấp và có thể có nhiều cạnh đến hoặc đi. Các cạnh có hướng từ năng lực tiên quyết đến năng lực tiếp theo. FE tạm dùng các nhãn Beginner, Foundation, Intermediate, Advanced và Senior. `GET /roadmaps/{courseSlug}` tiếp tục phục vụ mục lục từng khóa với dữ liệu bài học thật.

| Nghiệp vụ | API đề xuất | Dữ liệu và hành vi |
| --- | --- | --- |
| Khám phá | `GET /learning-paths`, `GET /learning-paths/{slug}` | Bản đã công khai, năm cấp có thứ tự, node ID ổn định, tiêu đề, mô tả, tài nguyên theo loại và ID, tọa độ hoặc thứ tự trong cấp, cạnh `fromNodeId → toNodeId` và phiên bản. |
| Dựng Roadmap | `POST /admin/learning-paths`, `GET/PUT /admin/learning-paths/{id}/draft`, `POST /admin/learning-paths/{id}/publication` | Chỉ Admin tạo, sửa hoặc xuất bản. Lưu đồ thị nguyên tử với `revision`. Kiểm tra ID trùng, cạnh mồ côi, vòng lặp, tham chiếu tài nguyên và điều kiện xuất bản. Trả lỗi theo node hoặc cạnh để FE làm nổi bật đúng vị trí. |
| Kiểm tra đầu vào | `GET /learning-paths/{slug}/placement`, `POST /me/learning-paths/{id}/placement-attempts` | Câu hỏi, chế độ làm bài, ID phiên bản. Chấm trên server và trả cấp đề xuất, node bắt đầu, lịch sử kết quả. Payload trước khi nộp chỉ có đề và phương án. |
| Tiến độ | `GET /me/learning-paths/{id}/progress` | Trả `nodeId`, phần trăm, trạng thái và tiến độ tổng. Chốt quy tắc tính theo bài học, quiz và bài nộp. Thay đổi vị trí giữ nguyên tiến độ theo ID. |

Nghiệm thu bằng đồ thị có nhánh rẽ và hội tụ. Admin lưu, mở lại, xuất bản và chỉnh bản nháp mới trong khi người học vẫn xem bản đang công khai. Học viên làm đầu vào, nhận cấp đề xuất và thấy ít nhất một node cập nhật tiến độ sau khi hoàn thành tài nguyên. FE hiện có sơ đồ minh họa công khai, tiến độ thật cho node liên kết Python và trình dựng nháp trong tab.

## Giao trước luồng soạn bài, duyệt và xuất bản

Mục tiêu nghiệm thu cho CR-04, AD-02 và UC12–UC15 là đi được từ bản nháp của một tác giả đến phiên bản bài học công khai, qua quyết định của quản trị viên. Các path dưới đây là đề xuất để hai bên thống nhất trước khi sinh kiểu từ OpenAPI.

| Bước | API đề xuất | Dữ liệu FE cần |
| --- | --- | --- |
| Tác giả tìm khóa được giao | `GET /author/courses?page&size` | `courseId`, `slug`, `title`, quyền tạo bài trong khóa, `page`, `size`, `totalElements`. |
| Tác giả mở và lưu bản nháp bài học | `GET, POST /author/courses/{courseId}/lesson-drafts` và `GET, PUT /author/lesson-drafts/{draftId}` | ID ổn định, tiêu đề, Markdown, slug dự kiến, thứ tự, `authorId`, trạng thái, `revision`, `updatedAt` và liên kết tới bài công khai nếu có. |
| Tác giả gửi duyệt bản đã lưu | `POST /author/lesson-drafts/{draftId}/review-submissions` | `revision` được gửi, mã yêu cầu duyệt, trạng thái và mốc thời gian. Tác giả đọc được nhận xét trên bản mình phụ trách. |
| Quản trị mở hàng đợi | `GET /admin/review-queue` và `GET /admin/reviews/{reviewId}` | Phân trang theo trạng thái, khóa học, tác giả. Chi tiết trả đúng nội dung phiên bản đã gửi, phiên bản công khai hiện hành và lịch sử quyết định. |
| Quản trị quyết định | `POST /admin/reviews/{reviewId}/decisions` | `APPROVE` hoặc `REQUEST_CHANGES`, nhận xét khi yêu cầu sửa, ID phiên bản và trạng thái kết quả. |
| Quản trị xuất bản phiên bản đã duyệt | `POST /admin/reviews/{reviewId}/publication` | Phiên bản công khai, thời gian xuất bản và URL học viên. Giữ lịch sử các phiên bản để đối chiếu. |

Trạng thái đề xuất `DRAFT → IN_REVIEW → APPROVED → PUBLISHED`. Nhánh `CHANGES_REQUESTED` mở lại chỉnh sửa và cho gửi duyệt lần nữa. Dùng cùng vòng đời cho các loại khóa học, bài học, blog, bài tập và bộ test case. API lịch sử cần bản chụp đã gửi, người ra quyết định, mốc thời gian, nhận xét và hành động khôi phục cho Admin. Bản đang công khai giữ nguyên trong lúc phiên bản mới được soạn hoặc duyệt. Backend kiểm tra quyền theo từng nội dung, phiên bản trong thao tác ghi và phạm vi xem test ẩn. Trả Problem Detail có `code` và `traceId` cho tình huống hết phiên, thiếu quyền, trùng gửi và xung đột phiên bản. [Quy ước API](API_GUIDELINES.md)

### Ca nghiệm thu

- Tác giả A tạo bài trong khóa được giao. Tác giả B chỉ đọc hoặc ghi được nội dung thuộc phạm vi của mình.
- Sau khi lưu bản nháp, tải lại và mở ở phiên khác vẫn thấy đúng phiên bản. Hai lượt lưu cạnh tranh nhận kết quả rõ ràng khi `revision` đã thay đổi.
- Tác giả gửi duyệt, thấy nhận xét khi bị yêu cầu sửa và có thể gửi lại. Quản trị mở đúng bản đã gửi và xuất bản đúng bản đã duyệt.
- Khách chỉ nhận phiên bản công khai. Sửa nháp hoặc gửi duyệt lại vẫn giữ nội dung công khai đang phục vụ học viên.

## Các hợp đồng tiếp theo theo thứ tự phụ thuộc

| Ưu tiên bàn giao | Yêu cầu báo cáo | Backend cung cấp | Điều kiện FE nghiệm thu |
| --- | --- | --- | --- |
| 2. Bài tập và test case | SB-02–06, AD-02 | CMS tạo/sửa/xuất bản bài tập, gắn bài tập với bài học và cấu hình test công khai hoặc ẩn. Dữ liệu đề, starter code, ngôn ngữ, giới hạn, điểm và thứ tự. | Tác giả soạn trong phạm vi được giao, quản trị duyệt. Sau xuất bản, học viên mở đúng bài và nhận verdict. API học viên giữ kín input/output của test ẩn. |
| 3. Lộ trình và danh mục | RM-01–04, CR-01, AC-02 | Đồ thị năm cấp, bài đánh giá, tiến độ theo hợp đồng ở trên. Danh mục thêm metadata ngôn ngữ và cấp độ. | Lọc trên toàn bộ danh mục, mở tài nguyên của node và giữ tiến độ khi sắp xếp lại. |
| 4. Tutor trong pilot | AI-01–07 | Ngữ cảnh bài học, đề bài, bản code đang soạn và lỗi gần nhất sau khi chốt giới hạn dữ liệu. API cung cấp lỗi đã lọc từ bài nộp thuộc tài khoản. Streaming cần trạng thái kết thúc/lỗi và ID lượt hỏi. Mức gợi ý, hạn mức và điều kiện mở lời giải xử lý trên server. | Gợi ý theo bậc phù hợp bài đang mở, giữ câu hỏi khi lỗi và phục hồi kết nối. |
| 5. Khóa học và Blog | CR | Quiz, bookmark và ghi chú riêng theo tài khoản. Blog có danh mục, tag, tác giả, nội dung và dùng chung vòng đời biên tập. Chốt hỗ trợ MDX theo tập thành phần được phép và xử lý nội dung theo phiên bản. | Lưu quiz, ghi chú và bookmark sau tải lại. Đọc bài theo cấu trúc mục tiêu, khái niệm, ví dụ, lỗi thường gặp, tóm tắt, quiz và bài tập. |
| 6. Quản trị tài khoản | AC/AD | OAuth Google/GitHub, người dùng, phân quyền, nhật ký, cấu hình model/prompt/hạn mức AI, giới hạn Sandbox và thống kê. | Đi tới màn hợp lệ sau xác thực, lưu quyền và cấu hình đúng phạm vi Admin, tra nhật ký theo API. |
| 7. Cộng đồng MVP | CM | API hỏi, trả lời và kiểm duyệt Q&A, danh mục bài tập, bảng xếp hạng với quy tắc tính điểm và dữ liệu đề phỏng vấn thử. | Đăng câu hỏi và phản hồi bằng tài khoản, mở bài luyện, xem thứ hạng và làm một phiên phỏng vấn cơ bản. |

SB-01 đã có công cụ thử HTML, CSS và JavaScript trên FE tại `/playground` và trong các khối mã Web của bài học. Chạy thử Web sử dụng iframe có sandbox và CSP cho tài nguyên. Try it Python nhẹ với Pyodide là phần FE tiếp theo, cần tải runtime theo yêu cầu và có thể dừng/làm mới phiên chạy. Nộp bài lấy điểm tiếp tục qua Backend, Judge0 và test case công khai/ẩn.

CR-02 hiện có trình đọc Markdown và các khối mã có thể chạy thử. Tô cú pháp trong bài đọc và hỗ trợ sơ đồ thuộc phần việc FE tiếp theo. Hai việc này có thể chuẩn bị song song trong lúc Backend bàn giao luồng duyệt.

## Những quyết định leader cần chốt

- [CẦN XÁC NHẬN] Ai giao khóa hoặc bài cho tác giả, tác giả được tạo bài mới trong khóa nào và admin có thể duyệt nội dung do chính mình soạn hay cần người duyệt khác.
- [CẦN XÁC NHẬN] Tên ba cấp ở giữa, công thức tiến độ node và bài kiểm tra đầu vào đưa ra gợi ý hay điều kiện bắt buộc.
- [CẦN XÁC NHẬN] Các trạng thái, mốc phiên bản và mã lỗi của nhóm API bàn giao trước. Cấp môi trường staging và ba tài khoản kiểm thử theo vai trò sau khi hợp đồng được chốt.
- [CẦN XÁC NHẬN] Chọn các tích hợp mở trong pilot và nghiệm thu SMTP, Judge0 cùng nhà cung cấp Tutor trên staging. Chốt dữ liệu được phép chuyển sang Tutor, hạn mức và thời hạn lưu trước khi mở thêm ngữ cảnh hoặc lưu hội thoại.
