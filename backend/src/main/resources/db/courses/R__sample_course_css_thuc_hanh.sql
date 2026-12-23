-- Lessons are added only when this file creates the course, so later edits stay in place.
WITH new_course AS (
    INSERT INTO course (slug, title, summary, published_at)
    VALUES ('css-thuc-hanh', 'CSS thực hành', 'Làm chủ màu sắc, khoảng cách, Flexbox và bố cục thích ứng bằng các ví dụ trực quan.', CURRENT_TIMESTAMP)
    ON CONFLICT (slug) DO NOTHING
    RETURNING id
),
sample (position, slug, title, body, questions) AS (
    VALUES
    (1, 'bo-chon', 'Chọn phần tử và đặt màu', $md$Quy tắc CSS gồm bộ chọn và tập khai báo. Ví dụ dưới đây tác động lên tiêu đề và nút có sẵn trong khung thử. Màu chữ và nền cần đủ tương phản để đọc được.

### Thử trong trình duyệt

```css
h1 { color: #16376f; }
#greet {
  color: white;
  background: #155548;
  border: none;
}
```

### Bài thực hành

Đổi nền nút sang xanh đậm. So sánh tác dụng của bộ chọn button với #greet.

### Lỗi thường gặp

Dấu chấm chọn class. Dấu thăng chọn id. Chọn nhầm khiến quy tắc không áp dụng.
$md$, $quiz$[
  {
    "prompt": "Bộ chọn nào khớp id greet?",
    "choices": [
      ".greet",
      "#greet",
      "greet"
    ],
    "correctIndex": 1,
    "explanation": "Dấu # dùng cho id."
  },
  {
    "prompt": "Thuộc tính nào đặt màu chữ?",
    "choices": [
      "color",
      "margin",
      "border"
    ],
    "correctIndex": 0,
    "explanation": "color là màu chữ được kế thừa."
  }
]$quiz$::jsonb),
    (2, 'hop', 'Đo kích thước hộp', $md$Từ trong ra ngoài, mỗi hộp gồm nội dung, padding, border và margin. Với `border-box`, chiều rộng khai báo bao gồm cả padding và border.

### Thử trong trình duyệt

```css
p {
  box-sizing: border-box;
  width: 220px;
  padding: 18px;
  border: 2px solid #184c80;
  margin: 24px 0;
}
```

### Bài thực hành

Đổi padding thành 32px. Sau đó chuyển sang content-box và so sánh chiều rộng ngoài của khung.

### Lỗi thường gặp

Margin nằm ngoài đường viền và không được tính vào width của border-box.
$md$, $quiz$[
  {
    "prompt": "Khoảng trống bên trong viền là gì?",
    "choices": [
      "margin",
      "padding",
      "gap"
    ],
    "correctIndex": 1,
    "explanation": "padding nằm giữa nội dung và đường viền."
  },
  {
    "prompt": "Khung mẫu rộng bao nhiêu, tính cả viền?",
    "choices": [
      "220px",
      "260px",
      "224px"
    ],
    "correctIndex": 0,
    "explanation": "border-box đã bao gồm hai viền và padding trong 220px."
  }
]$quiz$::jsonb),
    (3, 'flexbox', 'Căn hàng với Flexbox', $md$Phần tử có `display: flex` sắp xếp các con trực tiếp theo trục chính. Với hướng mặc định là hàng ngang, align-items điều chỉnh vị trí theo chiều dọc.

### Thử trong trình duyệt

```css
#preview {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}
button { padding: 10px 16px; }
```

### Bài thực hành

Đổi hướng thành column. Quan sát trục nào thay đổi khi đặt align-items thành flex-start.

### Lỗi thường gặp

Đặt display:flex trên một nút chỉ tác động tới con của nút. Hãy chọn phần tử cha của các mục cần sắp xếp.
$md$, $quiz$[
  {
    "prompt": "Thuộc tính nào đặt khoảng cách giữa các mục?",
    "choices": [
      "gap",
      "color",
      "width"
    ],
    "correctIndex": 0,
    "explanation": "gap tạo khoảng trống giữa hàng hoặc cột."
  },
  {
    "prompt": "Đổi hướng sang dọc bằng gì?",
    "choices": [
      "align-items: center",
      "flex-direction: column",
      "text-align: left"
    ],
    "correctIndex": 1,
    "explanation": "flex-direction đổi trục chính."
  }
]$quiz$::jsonb),
    (4, 'grid', 'Chia cột bằng CSS Grid', $md$Grid chia vùng hiển thị thành các track. Đơn vị `fr` chia phần còn lại sau khi tính khoảng cách. Hàng tiêu đề có thể kéo dài qua tất cả cột.

### Thử trong trình duyệt

```css
#preview {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 12px;
}
h1 { grid-column: 1 / -1; }
@media (max-width: 420px) {
  #preview { grid-template-columns: 1fr; }
}
```

### Bài thực hành

Chuyển hai cột về cùng độ rộng. Nâng ngưỡng 420px lên 1200px để thử bố cục một cột.

### Lỗi thường gặp

Hai cột 50% cộng thêm gap có thể làm tràn khung. Đơn vị fr chia không gian còn lại.
$md$, $quiz$[
  {
    "prompt": "Hai cột đều nhau dùng gì?",
    "choices": [
      "2fr 1fr",
      "1fr 1fr",
      "1fr"
    ],
    "correctIndex": 1,
    "explanation": "Hai phần bằng nhau tạo hai cột cùng độ rộng khi đủ chỗ."
  },
  {
    "prompt": "Ở 400px, ví dụ chia mấy cột?",
    "choices": [
      "Một",
      "Hai",
      "Ba"
    ],
    "correctIndex": 0,
    "explanation": "Điều kiện max-width:420px được thỏa mãn."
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
