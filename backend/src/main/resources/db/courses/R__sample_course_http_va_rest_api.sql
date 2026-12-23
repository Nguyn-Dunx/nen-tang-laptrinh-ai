-- Lessons are added only when this file creates the course, so later edits stay in place.
WITH new_course AS (
    INSERT INTO course (slug, title, summary, published_at)
    VALUES ('http-va-rest-api', 'HTTP và REST API', 'Hiểu điều gì xảy ra giữa trình duyệt và máy chủ, từ một yêu cầu đơn giản tới một API rõ ràng và an toàn.', CURRENT_TIMESTAMP)
    ON CONFLICT (slug) DO NOTHING
    RETURNING id
),
sample (position, slug, title, body, questions) AS (
    VALUES
    (1, 'yeu-cau-va-phan-hoi', 'Yêu cầu và phản hồi', $md$**Mục tiêu** · Đọc được một yêu cầu HTTP, phản hồi của nó và các phần của URL.

### Khái niệm

Trình duyệt gửi **yêu cầu**, máy chủ trả **phản hồi**. Yêu cầu gồm phương thức, đường dẫn, các header và có thể có phần thân. Phản hồi gồm mã trạng thái, header và thường có phần thân.

Trong `https://example.com/sach?trang=2`, `https` là giao thức, `example.com` là máy chủ, `/sach` là đường dẫn và `trang=2` là tham số truy vấn.

### Ví dụ

Yêu cầu:

```http
GET /sach?trang=2 HTTP/1.1
Host: example.com
Accept: application/json
```

Phản hồi:

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"trang": 2, "sach": ["Số đỏ"]}
```

Dòng trống ngăn cách header với phần thân.

### Bài thực hành

Mở công cụ nhà phát triển của trình duyệt bằng F12, chọn tab Network rồi tải lại trang này. Tìm yêu cầu đầu tiên và xác định phương thức, mã trạng thái cùng `Content-Type`.

### Lỗi thường gặp

Tham số truy vấn nằm trong URL nên có thể bị lưu ở lịch sử trình duyệt và nhật ký máy chủ. Không đặt mật khẩu ở đó.

### Tóm tắt

Một yêu cầu, một phản hồi. `Content-Type` cho bên nhận biết cách đọc phần thân.
$md$, $quiz$[
  {
    "prompt": "Trong https://example.com/sach?trang=2, tham số truy vấn là gì?",
    "choices": [
      "/sach",
      "example.com",
      "trang=2"
    ],
    "correctIndex": 2,
    "explanation": "Tham số truy vấn nằm sau dấu hỏi."
  },
  {
    "prompt": "Header nào cho biết định dạng của phần thân?",
    "choices": [
      "Content-Type",
      "Host",
      "Accept"
    ],
    "correctIndex": 0,
    "explanation": "Accept nêu định dạng mong muốn, Content-Type mô tả nội dung thực tế."
  },
  {
    "prompt": "Phần nào ngăn cách header và phần thân?",
    "choices": [
      "Dấu chấm phẩy",
      "Một dòng trống",
      "Mã trạng thái"
    ],
    "correctIndex": 1,
    "explanation": "Trong HTTP/1.1, dòng trống báo hiệu hết phần header."
  }
]$quiz$::jsonb),
    (2, 'phuong-thuc-va-ma', 'Phương thức và mã trạng thái', $md$**Mục tiêu** · Chọn phương thức đúng ý nghĩa và hiểu mã trạng thái.

### Khái niệm

| Phương thức | Dùng để | Gửi lặp lại có an toàn không |
| --- | --- | --- |
| GET | Đọc dữ liệu | Có |
| POST | Tạo mới hoặc thực hiện hành động | Không chắc, có thể tạo trùng |
| PUT | Thay toàn bộ tài nguyên | Có |
| PATCH | Sửa một phần | Không chắc |
| DELETE | Xóa | Có |

Phương thức có thể gửi lặp mà trạng thái cuối trên máy chủ không đổi thêm được gọi là **lũy đẳng** (idempotent).

Mã trạng thái chia theo chữ số đầu: `2xx` thành công, `3xx` chuyển hướng, `4xx` yêu cầu có vấn đề, `5xx` máy chủ gặp lỗi.

### Ví dụ

```http
POST /sach HTTP/1.1
Host: example.com
Content-Type: application/json

{"ten": "Số đỏ"}
```

```http
HTTP/1.1 201 Created
Location: /sach/42
```

`201` báo đã tạo, `Location` chỉ địa chỉ của tài nguyên mới.

### Bài thực hành

Chọn mã phù hợp cho ba tình huống: chưa đăng nhập, đã đăng nhập nhưng không đủ quyền, và không tìm thấy sách. Đối chiếu với `401`, `403` và `404`.

### Lỗi thường gặp

Trả `200` kèm nội dung `{"loi": "..."}` khiến chương trình gọi API tưởng là thành công. Hãy dùng đúng nhóm mã.

### Tóm tắt

`GET` không được làm thay đổi dữ liệu. Mã trạng thái là câu trả lời ngắn nhất cho người gọi.
$md$, $quiz$[
  {
    "prompt": "Đã đăng nhập nhưng không đủ quyền thì trả mã nào?",
    "choices": [
      "401",
      "403",
      "500"
    ],
    "correctIndex": 1,
    "explanation": "401 là chưa xác thực, 403 là biết bạn là ai nhưng từ chối."
  },
  {
    "prompt": "Mã 5xx cho biết điều gì?",
    "choices": [
      "Yêu cầu sai cú pháp",
      "Tài nguyên đã chuyển",
      "Máy chủ gặp lỗi khi xử lý"
    ],
    "correctIndex": 2,
    "explanation": "Lỗi do phía gọi thuộc nhóm 4xx."
  },
  {
    "prompt": "Phương thức nào gửi lặp dễ tạo dữ liệu trùng?",
    "choices": [
      "POST",
      "PUT",
      "GET"
    ],
    "correctIndex": 0,
    "explanation": "POST không được định nghĩa là lũy đẳng."
  }
]$quiz$::jsonb),
    (3, 'thiet-ke-rest', 'Thiết kế API theo tài nguyên', $md$**Mục tiêu** · Đặt đường dẫn nhất quán và trả lỗi dễ dùng.

### Khái niệm

REST tổ chức API quanh **tài nguyên**. Đường dẫn là danh từ, phương thức là hành động:

- `GET /sach` lấy danh sách.
- `GET /sach/42` lấy một quyển.
- `POST /sach` thêm quyển mới.
- `DELETE /sach/42` xóa một quyển.
- `GET /sach/42/danh-gia` lấy đánh giá thuộc quyển 42.

Danh sách dài cần **phân trang**, ví dụ `GET /sach?trang=0&so-luong=20`, để phản hồi luôn có kích thước giới hạn.

### Ví dụ

Một phản hồi lỗi cho biết chính xác cần sửa gì:

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "ma": "DU_LIEU_KHONG_HOP_LE",
  "thong_bao": "Dữ liệu gửi lên chưa hợp lệ",
  "chi_tiet": [{"truong": "gia", "ly_do": "phải lớn hơn 0"}]
}
```

Chương trình dựa vào `ma`, người dùng đọc `thong_bao`, giao diện tô đỏ đúng ô nhờ `chi_tiet`.

### Bài thực hành

Thiết kế đường dẫn cho một thư viện có độc giả và phiếu mượn. Viết yêu cầu để xem các phiếu mượn của độc giả số 7 và để trả một quyển sách.

### Lỗi thường gặp

`POST /xoa-sach?id=42` và `GET /laySach` đặt động từ vào đường dẫn. API lớn dần sẽ khó đoán, mỗi người đặt một kiểu.

### Tóm tắt

Danh từ cho đường dẫn, phương thức cho hành động, một định dạng lỗi chung cho toàn bộ API.
$md$, $quiz$[
  {
    "prompt": "Cách nào đúng tinh thần REST để xóa sách 42?",
    "choices": [
      "GET /xoa-sach/42",
      "POST /sach/42/xoa-ngay",
      "DELETE /sach/42"
    ],
    "correctIndex": 2,
    "explanation": "Hành động nằm ở phương thức, đường dẫn chỉ tài nguyên."
  },
  {
    "prompt": "Vì sao danh sách nên phân trang?",
    "choices": [
      "Để giới hạn kích thước mỗi phản hồi",
      "Để giấu dữ liệu",
      "Để không cần cơ sở dữ liệu"
    ],
    "correctIndex": 0,
    "explanation": "Trả toàn bộ bảng sẽ chậm dần khi dữ liệu tăng."
  },
  {
    "prompt": "GET /sach/42/danh-gia nghĩa là gì?",
    "choices": [
      "Tạo đánh giá cho sách 42",
      "Lấy các đánh giá thuộc sách 42",
      "Lấy đánh giá số 42"
    ],
    "correctIndex": 1,
    "explanation": "Đường dẫn đi từ tài nguyên cha tới tài nguyên con."
  }
]$quiz$::jsonb),
    (4, 'phien-va-an-toan', 'Phiên đăng nhập và an toàn', $md$**Mục tiêu** · Hiểu cookie phiên và ba lớp bảo vệ cơ bản cho API.

### Khái niệm

HTTP không tự nhớ yêu cầu trước. Sau khi đăng nhập, máy chủ gửi một cookie chứa mã phiên và trình duyệt tự gửi lại ở các yêu cầu sau.

```http
Set-Cookie: SESSION=ma-ngau-nhien; HttpOnly; Secure; SameSite=Lax
```

- `HttpOnly` ngăn JavaScript đọc cookie.
- `Secure` chỉ gửi cookie qua HTTPS.
- `SameSite=Lax` hạn chế trang khác gửi kèm cookie của bạn.

**Xác thực** trả lời "bạn là ai". **Phân quyền** trả lời "bạn được làm gì". Máy chủ phải kiểm tra cả hai ở mọi yêu cầu.

### Ví dụ

Học viên An có bài nộp số 15 và thử đổi số trên URL:

```http
GET /bai-nop/16 HTTP/1.1
Host: example.com
Cookie: SESSION=phien-cua-an
```

An đã đăng nhập, nhưng bài 16 của người khác. API phải so chủ sở hữu bài với người đang đăng nhập rồi trả `404` hoặc `403`.

### Bài thực hành

Liệt kê ba đường dẫn trong ứng dụng của bạn có chứa mã số. Với mỗi đường dẫn, ghi rõ ai được xem và máy chủ kiểm tra điều đó ở đâu.

### Lỗi thường gặp

Ẩn nút trên giao diện không phải là phân quyền. Ai cũng có thể gửi yêu cầu trực tiếp tới API mà không cần nút đó.

### Tóm tắt

Dùng HTTPS, đặt cờ bảo vệ cho cookie, và kiểm tra quyền trên máy chủ với từng tài nguyên.
$md$, $quiz$[
  {
    "prompt": "Cờ nào ngăn JavaScript đọc cookie?",
    "choices": [
      "Secure",
      "HttpOnly",
      "SameSite"
    ],
    "correctIndex": 1,
    "explanation": "HttpOnly giảm thiệt hại khi trang bị chèn mã độc."
  },
  {
    "prompt": "Phân quyền trả lời câu hỏi nào?",
    "choices": [
      "Bạn được làm gì?",
      "Bạn là ai?",
      "Bạn dùng trình duyệt nào?"
    ],
    "correctIndex": 0,
    "explanation": "Câu hỏi \"bạn là ai\" thuộc về xác thực."
  },
  {
    "prompt": "Ẩn nút Xóa với học viên đã đủ an toàn chưa?",
    "choices": [
      "Đủ, vì không bấm được",
      "Đủ nếu dùng HTTPS",
      "Chưa, máy chủ vẫn phải kiểm tra quyền"
    ],
    "correctIndex": 2,
    "explanation": "Yêu cầu có thể được gửi thẳng tới API mà không qua giao diện."
  }
]$quiz$::jsonb)
),
added AS (
    INSERT INTO lesson (course_id, slug, title, position, body_markdown, published_at)
    SELECT new_course.id, sample.slug, sample.title, sample.position, sample.body, CURRENT_TIMESTAMP
    FROM new_course CROSS JOIN sample
    RETURNING id, slug
)
INSERT INTO lesson_quiz (lesson_id, questions)
SELECT added.id, sample.questions
FROM added JOIN sample ON sample.slug = added.slug;
