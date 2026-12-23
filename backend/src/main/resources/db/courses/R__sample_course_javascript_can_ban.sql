-- Lessons are added only when this file creates the course, so later edits stay in place.
WITH new_course AS (
    INSERT INTO course (slug, title, summary, published_at)
    VALUES ('javascript-can-ban', 'JavaScript căn bản', 'Viết chương trình tương tác với biến, hàm, danh sách và sự kiện trên trang web.', CURRENT_TIMESTAMP)
    ON CONFLICT (slug) DO NOTHING
    RETURNING id
),
sample (position, slug, title, body, questions) AS (
    VALUES
    (1, 'bien', 'Hiển thị dữ liệu từ biến', $md$Dùng `const` khi tên biến không cần gán lại, `let` khi giá trị sẽ thay đổi. Thuộc tính `textContent` hiển thị kết quả dưới dạng văn bản.

### Thử trong trình duyệt

```javascript
const name = "An";
let lesson = 2;
lesson += 1;
document.querySelector("h1").textContent =
  name + " • Bài " + lesson;
```

### Bài thực hành

Thay tên, đổi số bài ban đầu và dự đoán dòng tiêu đề trước khi chạy.

### Lỗi thường gặp

Gán lại một biến đã khai báo bằng const sẽ phát sinh lỗi.
$md$, $quiz$[
  {
    "prompt": "Giá trị cuối của lesson là gì?",
    "choices": [
      "1",
      "2",
      "3"
    ],
    "correctIndex": 2,
    "explanation": "Biến bắt đầu tại 2 rồi tăng thêm 1."
  },
  {
    "prompt": "Khai báo biến cần gán lại bằng gì?",
    "choices": [
      "let",
      "const",
      "return"
    ],
    "correctIndex": 0,
    "explanation": "let cho phép gán lại."
  }
]$quiz$::jsonb),
    (2, 'ham', 'Viết hàm tính tiến độ', $md$Hàm nhận đầu vào qua tham số và trả kết quả qua `return`. Xử lý tổng bài bằng 0 trước phép chia giúp giao diện luôn hiển thị một số hợp lệ.

### Thử trong trình duyệt

```javascript
function percent(done, total) {
  if (total === 0) return 0;
  return Math.round(done / total * 100);
}
document.querySelector("p").textContent =
  percent(2, 3) + "%";
```

### Bài thực hành

Thử các cặp (0, 0), (1, 4) và (4, 4). So sánh Math.round với Math.floor.

### Lỗi thường gặp

Quên return khiến hàm trả undefined ngay cả khi đã tính ra số.
$md$, $quiz$[
  {
    "prompt": "Kết quả percent(2, 3) là gì?",
    "choices": [
      "66",
      "67",
      "0"
    ],
    "correctIndex": 1,
    "explanation": "Math.round làm tròn 66,66… lên 67."
  },
  {
    "prompt": "Vì sao kiểm tra total trước?",
    "choices": [
      "Để tránh chia cho 0",
      "Để tạo chuỗi",
      "Để đổi màu"
    ],
    "correctIndex": 0,
    "explanation": "Nhánh đầu trả luôn 0 khi chưa có bài."
  }
]$quiz$::jsonb),
    (3, 'mang', 'Lọc danh sách bài học', $md$Mảng lưu các phần tử có thứ tự. `filter` tạo mảng mới từ các phần tử đạt điều kiện. `join` ghép các phần tử thành một chuỗi để hiển thị.

### Thử trong trình duyệt

```javascript
const scores = [4, 8, 5, 9];
const passed = scores.filter(score => score >= 5);
document.querySelector("p").textContent =
  passed.join(" • ");
```

### Bài thực hành

Đổi ngưỡng đạt thành 8, sau đó hiển thị số lượng bằng passed.length.

### Lỗi thường gặp

Điều kiện > 5 bỏ sót điểm 5. Luôn thử một giá trị đúng tại ngưỡng.
$md$, $quiz$[
  {
    "prompt": "Mảng passed có bao nhiêu phần tử?",
    "choices": [
      "2",
      "3",
      "4"
    ],
    "correctIndex": 1,
    "explanation": "8, 5 và 9 đều đạt ngưỡng."
  },
  {
    "prompt": "Hàm nào tạo chuỗi từ mảng?",
    "choices": [
      "filter",
      "push",
      "join"
    ],
    "correctIndex": 2,
    "explanation": "join ghép các phần tử bằng dấu phân cách."
  }
]$quiz$::jsonb),
    (4, 'su-kien', 'Xử lý thao tác bấm nút', $md$Một trình lắng nghe sự kiện chạy mỗi khi người dùng tương tác. Đặt biến đếm bên ngoài hàm xử lý để giữ giá trị giữa các lần bấm.

### Thử trong trình duyệt

```javascript
const button = document.querySelector("#greet");
let count = 0;
button.textContent = "Thêm lượt";
button.addEventListener("click", () => {
  count += 1;
  button.textContent = "Đã bấm " + count + " lần";
});
```

### Bài thực hành

Bấm ba lần. Sửa mã để nút bị vô hiệu hóa khi count đạt 5 bằng button.disabled = true.

### Lỗi thường gặp

Khai báo count bên trong hàm xử lý sẽ đặt lại số đếm ở mỗi lần bấm.
$md$, $quiz$[
  {
    "prompt": "Sự kiện nào được lắng nghe?",
    "choices": [
      "click",
      "load",
      "input"
    ],
    "correctIndex": 0,
    "explanation": "click được kích hoạt khi nút được bấm."
  },
  {
    "prompt": "Sau ba lần bấm, count là bao nhiêu?",
    "choices": [
      "1",
      "2",
      "3"
    ],
    "correctIndex": 2,
    "explanation": "Biến ở ngoài callback được tăng ba lần."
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
