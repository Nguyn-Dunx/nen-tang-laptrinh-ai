-- Lessons are added only when this file creates the course, so later edits stay in place.
WITH new_course AS (
    INSERT INTO course (slug, title, summary, published_at)
    VALUES ('python-xu-ly-du-lieu', 'Python xử lý dữ liệu', 'Dùng danh sách, từ điển, tệp và ngoại lệ để biến dữ liệu thô thành báo cáo gọn gàng.', CURRENT_TIMESTAMP)
    ON CONFLICT (slug) DO NOTHING
    RETURNING id
),
sample (position, slug, title, body, questions) AS (
    VALUES
    (1, 'danh-sach', 'Danh sách và cắt lát', $md$**Mục tiêu** · Lấy một phần danh sách và tạo danh sách mới từ danh sách cũ.

### Khái niệm

Chỉ số bắt đầu từ 0, chỉ số âm đếm từ cuối. Cắt lát `a[đầu:cuối]` lấy từ vị trí đầu tới **trước** vị trí cuối.

Biểu thức tạo danh sách `[việc for x in nguồn if điều_kiện]` lọc và biến đổi trong một dòng.

### Ví dụ

```python
scores = [6, 9, 4, 8, 7]
print(scores[0], scores[-1])
print(scores[1:3])
print([s + 1 for s in scores if s < 8])
print(sorted(scores, reverse=True)[:3])
```

**Kết quả của ví dụ**

```text
6 7
[9, 4]
[7, 5, 8]
[9, 8, 7]
```

### Bài thực hành

Tạo danh sách chỉ gồm điểm từ 7 trở lên, rồi tính trung bình bằng `sum` và `len`. Chương trình làm gì khi không có điểm nào đạt?

### Lỗi thường gặp

`b = a` không sao chép danh sách. Hai tên cùng trỏ tới một danh sách nên sửa `b` cũng làm đổi `a`. Dùng `a.copy()` khi cần bản riêng.

### Tóm tắt

`sorted(a)` trả danh sách mới, còn `a.sort()` sửa trực tiếp `a` và trả về `None`.
$md$, $quiz$[
  {
    "prompt": "Với a = [10, 20, 30, 40], a[1:3] là gì?",
    "choices": [
      "[10, 20, 30]",
      "[20, 30]",
      "[20, 30, 40]"
    ],
    "correctIndex": 1,
    "explanation": "Cắt lát dừng trước vị trí 3."
  },
  {
    "prompt": "Sau a = [1]; b = a; b.append(2), a bằng gì?",
    "choices": [
      "[1, 2]",
      "[1]",
      "[2]"
    ],
    "correctIndex": 0,
    "explanation": "Hai tên trỏ cùng một danh sách."
  },
  {
    "prompt": "a.sort() trả về giá trị nào?",
    "choices": [
      "Danh sách mới đã sắp xếp",
      "Số phần tử",
      "None"
    ],
    "correctIndex": 2,
    "explanation": "sort sửa trực tiếp danh sách và trả None."
  }
]$quiz$::jsonb),
    (2, 'tu-dien', 'Từ điển và đếm tần suất', $md$**Mục tiêu** · Tra giá trị theo khóa và đếm số lần xuất hiện.

### Khái niệm

Từ điển lưu cặp khóa và giá trị. `d[khóa]` báo `KeyError` nếu khóa không tồn tại, còn `d.get(khóa, mặc_định)` trả về giá trị mặc định. `d.items()` cho phép duyệt cả khóa lẫn giá trị.

### Ví dụ

```python
words = "học đi đôi với hành học để làm".split()
counts = {}
for word in words:
    counts[word] = counts.get(word, 0) + 1

print(counts["học"], counts.get("chơi", 0))
for word, count in counts.items():
    if count > 1:
        print(word, "xuất hiện", count, "lần")
```

**Kết quả của ví dụ**

```text
2 0
học xuất hiện 2 lần
```

### Bài thực hành

Đếm số lần xuất hiện của từng **chữ cái** trong tên bạn, bỏ qua khoảng trắng. So sánh kết quả với `collections.Counter`.

### Lỗi thường gặp

Thêm hoặc xóa khóa trong lúc duyệt chính từ điển đó gây `RuntimeError`. Hãy duyệt trên `list(d)` hoặc tạo từ điển mới.

### Tóm tắt

Dùng `get` khi khóa có thể vắng mặt, dùng `[]` khi thiếu khóa là một lỗi cần biết ngay.
$md$, $quiz$[
  {
    "prompt": "d = {\"a\": 1}; d.get(\"b\", 0) trả về gì?",
    "choices": [
      "KeyError",
      "None",
      "0"
    ],
    "correctIndex": 2,
    "explanation": "get trả giá trị mặc định khi không có khóa."
  },
  {
    "prompt": "Duyệt cả khóa và giá trị dùng gì?",
    "choices": [
      "d.items()",
      "d.keys()",
      "d.values()"
    ],
    "correctIndex": 0,
    "explanation": "items trả từng cặp khóa và giá trị."
  },
  {
    "prompt": "Gán d[\"a\"] = 5 khi khóa a đã có thì sao?",
    "choices": [
      "Tạo thêm khóa a thứ hai",
      "Thay giá trị cũ",
      "Báo lỗi trùng khóa"
    ],
    "correctIndex": 1,
    "explanation": "Mỗi khóa chỉ xuất hiện một lần trong từ điển."
  }
]$quiz$::jsonb),
    (3, 'doc-ghi-tep', 'Đọc và ghi tệp', $md$**Mục tiêu** · Đọc tệp CSV, tính toán rồi ghi kết quả.

### Khái niệm

`with open(...)` tự đóng tệp khi khối lệnh kết thúc, kể cả khi có lỗi. Chế độ `"r"` để đọc, `"w"` ghi đè, `"a"` ghi nối. Luôn chỉ rõ `encoding="utf-8"` khi có tiếng Việt.

Module `csv` xử lý đúng dấu phẩy và dấu nháy bên trong ô, điều mà `split(",")` không làm được.

### Ví dụ

```python
import csv

with open("diem.csv", "w", encoding="utf-8", newline="") as file:
    file.write('ten,diem\n"Lê, An",8\nBình,6\n')

with open("diem.csv", encoding="utf-8", newline="") as file:
    rows = list(csv.DictReader(file))

for row in rows:
    print(row["ten"], "->", int(row["diem"]) + 1)
print(len(rows), "học viên")
```

**Kết quả của ví dụ**

```text
Lê, An -> 9
Bình -> 7
2 học viên
```

### Bài thực hành

Ghi những người có điểm từ 7 trở lên vào `dat.csv` bằng `csv.writer`. Mở tệp để kiểm tra tên có dấu phẩy vẫn nằm trong một ô.

### Lỗi thường gặp

Dữ liệu đọc từ CSV luôn là chuỗi. `row["diem"] + 1` gây `TypeError`, cần đổi bằng `int()` trước.

### Tóm tắt

Mở tệp bằng `with`, chỉ rõ mã hóa, và dùng thư viện cho định dạng có sẵn.
$md$, $quiz$[
  {
    "prompt": "Chế độ mở tệp nào xóa nội dung cũ?",
    "choices": [
      "\"w\"",
      "\"a\"",
      "\"r\""
    ],
    "correctIndex": 0,
    "explanation": "w ghi đè, a nối vào cuối, r chỉ đọc."
  },
  {
    "prompt": "row[\"diem\"] đọc bằng csv.DictReader có kiểu gì?",
    "choices": [
      "int",
      "str",
      "float"
    ],
    "correctIndex": 1,
    "explanation": "csv không đoán kiểu, mọi ô đều là chuỗi."
  },
  {
    "prompt": "Lợi ích chính của with open(...) là gì?",
    "choices": [
      "Đọc nhanh gấp đôi",
      "Tự đổi kiểu dữ liệu",
      "Tự đóng tệp kể cả khi có lỗi"
    ],
    "correctIndex": 2,
    "explanation": "with bảo đảm tệp được đóng khi rời khối lệnh."
  }
]$quiz$::jsonb),
    (4, 'xu-ly-ngoai-le', 'Xử lý dữ liệu lỗi', $md$**Mục tiêu** · Bắt đúng ngoại lệ để một dòng hỏng không làm dừng cả chương trình.

### Khái niệm

Đặt lệnh có thể lỗi trong `try`, xử lý trong `except`. Nên bắt **đúng loại** ngoại lệ dự kiến, ví dụ `ValueError` khi chuyển kiểu thất bại. Khối `else` chạy khi không có lỗi.

### Ví dụ

```python
raw = ["8", "bảy", "10", ""]
total = 0
errors = []

for line_no, text in enumerate(raw, start=1):
    try:
        value = int(text)
    except ValueError:
        errors.append(line_no)
    else:
        total += value

print("Tổng:", total)
print("Dòng lỗi:", errors)
```

**Kết quả của ví dụ**

```text
Tổng: 18
Dòng lỗi: [2, 4]
```

### Bài thực hành

Thêm kiểm tra điểm phải từ 0 đến 10. Nếu nằm ngoài khoảng, dùng `raise ValueError(...)` bên trong `try` để đưa dòng đó vào danh sách lỗi.

### Lỗi thường gặp

`except:` không kèm loại và chỉ có `pass` sẽ giấu cả lỗi gõ sai tên biến. Bạn nhận kết quả sai mà không có dấu hiệu nào.

### Tóm tắt

Bắt lỗi hẹp, ghi lại dòng bị bỏ qua, và báo cho người dùng biết.
$md$, $quiz$[
  {
    "prompt": "int(\"bảy\") gây ngoại lệ nào?",
    "choices": [
      "KeyError",
      "ValueError",
      "IndexError"
    ],
    "correctIndex": 1,
    "explanation": "Chuỗi đúng kiểu str nhưng nội dung không đổi được thành số nguyên."
  },
  {
    "prompt": "Khối else của try chạy khi nào?",
    "choices": [
      "Khi try không phát sinh ngoại lệ",
      "Khi có ngoại lệ",
      "Luôn luôn chạy"
    ],
    "correctIndex": 0,
    "explanation": "Khối luôn chạy là finally."
  },
  {
    "prompt": "Vì sao nên tránh except: pass?",
    "choices": [
      "Vì chạy chậm",
      "Vì Python cấm",
      "Vì che giấu cả lỗi ngoài dự kiến"
    ],
    "correctIndex": 2,
    "explanation": "Lỗi bị nuốt khiến chương trình cho kết quả sai mà không báo."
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
