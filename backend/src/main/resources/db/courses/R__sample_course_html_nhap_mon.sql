-- Lessons are added only when this file creates the course, so later edits stay in place.
WITH new_course AS (
    INSERT INTO course (slug, title, summary, published_at)
    VALUES ('html-nhap-mon', 'HTML nhập môn', 'Dựng một trang giới thiệu câu lạc bộ, từ tiêu đề đầu tiên đến biểu mẫu đăng ký.', CURRENT_TIMESTAMP)
    ON CONFLICT (slug) DO NOTHING
    RETURNING id
),
sample (position, slug, title, body, questions) AS (
    VALUES
    (1, 'cau-truc', 'Đặt tiêu đề và viết đoạn văn', $md$Một trang câu lạc bộ cần một tên chính và các mục dễ quét mắt. Dùng `h1` cho tên trang, `h2` cho từng mục và `p` cho đoạn mô tả. Trình đọc màn hình cũng dựa vào thứ bậc này để điều hướng.

### Thử trong trình duyệt

```html
<main>
  <h1>Câu lạc bộ Sách</h1>
  <h2>Buổi đọc tháng Tư</h2>
  <p>Chủ nhật, 9 giờ ở thư viện.</p>
</main>
```

### Bài thực hành

Thêm mục “Mang theo gì?” cùng một đoạn văn bên dưới. Kiểm tra hai tiêu đề phụ có cùng cấp.

### Lỗi thường gặp

Dùng chữ in đậm thay tiêu đề làm mất cấu trúc khi điều hướng bằng bàn phím.
$md$, $quiz$[
  {
    "prompt": "Tiêu đề nào đứng ngay dưới h1?",
    "choices": [
      "p",
      "h2",
      "strong"
    ],
    "correctIndex": 1,
    "explanation": "h2 mở một mục con của h1."
  },
  {
    "prompt": "Đoạn giới thiệu nên dùng thẻ nào?",
    "choices": [
      "p",
      "h1",
      "br"
    ],
    "correctIndex": 0,
    "explanation": "p biểu diễn một đoạn văn, br chỉ ngắt dòng."
  }
]$quiz$::jsonb),
    (2, 'danh-sach', 'Sắp xếp lịch hoạt động', $md$Khi đổi thứ tự làm thay đổi ý nghĩa, dùng `ol`. Danh sách vật dụng không có thứ tự bắt buộc nên dùng `ul`. Mỗi phần tử trong danh sách dùng `li`.

### Thử trong trình duyệt

```html
<h2>Lịch buổi đọc</h2>
<ol>
  <li>Giới thiệu sách</li>
  <li>Đọc theo nhóm</li>
</ol>
<h2>Chuẩn bị</h2>
<ul><li>Sổ tay</li><li>Bút</li></ul>
```

### Bài thực hành

Chèn bước “Chọn nhóm” trước bước đọc. Quan sát số thứ tự thay đổi tự động.

### Lỗi thường gặp

Gõ số trực tiếp vào nội dung của li làm xuất hiện hai số khi trình duyệt đánh số.
$md$, $quiz$[
  {
    "prompt": "Dùng gì cho một quy trình có thứ tự?",
    "choices": [
      "ul",
      "ol",
      "p"
    ],
    "correctIndex": 1,
    "explanation": "ol giữ thứ tự các bước."
  },
  {
    "prompt": "Mỗi mục dùng thẻ nào?",
    "choices": [
      "li",
      "ol",
      "ul"
    ],
    "correctIndex": 0,
    "explanation": "li là mục con của danh sách."
  }
]$quiz$::jsonb),
    (3, 'lien-ket', 'Tạo mục lục nội trang', $md$Liên kết bắt đầu bằng `#` trỏ tới một phần tử có `id` tương ứng trong trang. Tên liên kết nên cho biết người đọc sẽ đến đâu.

### Thử trong trình duyệt

```html
<nav><a href="#sach">Xem sách tháng này</a></nav>
<section id="sach">
  <h2>Sách tháng này</h2>
  <p>Dế Mèn phiêu lưu ký</p>
</section>
```

### Bài thực hành

Thêm mục có id là lich và một liên kết tới mục đó. Đối chiếu từng cặp href và id.

### Lỗi thường gặp

Không đặt dấu # trong giá trị id. Mỗi id chỉ nên xuất hiện một lần trong tài liệu.
$md$, $quiz$[
  {
    "prompt": "href nào trỏ đến id lich?",
    "choices": [
      "lich",
      "#lich",
      ".lich"
    ],
    "correctIndex": 1,
    "explanation": "# mở đầu phần fragment của URL."
  },
  {
    "prompt": "Tên liên kết nào mô tả rõ đích đến?",
    "choices": [
      "Bấm",
      "Ở đây",
      "Xem lịch đọc"
    ],
    "correctIndex": 2,
    "explanation": "Tên mô tả đích đến giúp người đọc biết điều gì sẽ xảy ra."
  }
]$quiz$::jsonb),
    (4, 'bieu-mau', 'Gắn nhãn cho biểu mẫu', $md$Người dùng có thể bấm nhãn để đưa con trỏ vào ô nhập. Đặt `for` của label trùng `id` của input. Thuộc tính `required` thể hiện ô bắt buộc.

### Thử trong trình duyệt

```html
<label for="ten">Tên thành viên</label>
<input id="ten" name="member" required>
<label for="thu"><input id="thu" type="checkbox"> Nhận lịch</label>
```

### Bài thực hành

Thêm ô nhập email có nhãn và type=email. Bấm vào nhãn để kiểm tra con trỏ.

### Lỗi thường gặp

Placeholder biến mất khi bắt đầu gõ. Luôn giữ nhãn hiển thị cho trường nhập.
$md$, $quiz$[
  {
    "prompt": "for của label trùng thuộc tính nào?",
    "choices": [
      "name",
      "type",
      "id"
    ],
    "correctIndex": 2,
    "explanation": "id xác định trường được label mô tả."
  },
  {
    "prompt": "Thuộc tính nào đánh dấu ô bắt buộc?",
    "choices": [
      "required",
      "hidden",
      "checked"
    ],
    "correctIndex": 0,
    "explanation": "required yêu cầu có dữ liệu trước khi gửi form thông thường."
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
