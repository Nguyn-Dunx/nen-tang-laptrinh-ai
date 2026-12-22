-- Only upgrade bundled lessons. Never replace an edited lesson or an existing quiz.
WITH sample(slug, original, body, questions) AS (
    VALUES
    ('xin-chao-python', $original$# Chương trình đầu tiên

Hàm `print()` hiển thị giá trị ra màn hình.

```python
print("Xin chào, Python!")
```

Thử thay câu chào bằng tên của bạn.
$original$, $lesson$## In đúng một dòng

**Mục tiêu** · Hiểu cách Python chạy lệnh từ trên xuống, phân biệt mã nguồn với kết quả và in đúng từng ký tự.

### Khái niệm

Mỗi lần gọi `print()` mặc định kết thúc bằng một dòng mới. Dấu nháy bao quanh chuỗi thuộc về mã nguồn. Chúng không xuất hiện trên màn hình.

### Ví dụ

```python
print("Bắt đầu")
print("Python", 3)
```

Hai đối số trong lệnh thứ hai được ngăn bằng một khoảng trắng. Thử đổi `3` thành `4` và dự đoán dòng nào thay đổi.

**Kết quả của ví dụ**

```text
Bắt đầu
Python 3
```

### Lỗi thường gặp

Viết `print(Hello)` khiến Python tìm một biến có tên Hello. Nếu chưa khai báo biến, chương trình báo `NameError`. Trong bài chấm tự động, lời chào thêm vào cũng có thể làm sai kết quả.

### Tóm tắt

Dùng dấu nháy cho văn bản. Đối chiếu số dòng và khoảng trắng trước khi nộp.

Sau phần tự kiểm tra, hãy làm bài **In nhãn lớp học** bên dưới.
$lesson$, $quiz$[
  {
    "prompt": "Lệnh print(\"A\", \"B\") in gì?",
    "choices": [
      "AB",
      "A B",
      "\"A\" \"B\""
    ],
    "correctIndex": 1,
    "explanation": "print tách hai đối số bằng một khoảng trắng theo mặc định."
  },
  {
    "prompt": "Hai lệnh print(\"Một\") và print(\"Hai\") liên tiếp tạo mấy dòng?",
    "choices": [
      "Hai dòng",
      "Một dòng",
      "Không dòng nào"
    ],
    "correctIndex": 0,
    "explanation": "Mỗi lời gọi kết thúc bằng ký tự xuống dòng."
  },
  {
    "prompt": "Vì sao print(Lan) có thể gây NameError?",
    "choices": [
      "print chỉ nhận số",
      "Thiếu dấu chấm phẩy",
      "Lan được hiểu là tên biến"
    ],
    "correctIndex": 2,
    "explanation": "Muốn in văn bản Lan, hãy đặt nó trong dấu nháy."
  }
]$quiz$::jsonb),
    ('bien-va-gia-tri', $original$# Đặt tên cho giá trị

Biến cho phép bạn dùng lại một giá trị trong chương trình.

```python
name = "Lan"
print("Xin chào,", name)
```

Thử gán giá trị mới cho `name` rồi chạy lại chương trình.
$original$, $lesson$## Theo dõi giá trị của biến

**Mục tiêu** · Gán giá trị, cập nhật một biến và phân biệt phép cộng số với nối chuỗi.

### Khái niệm

Python tính biểu thức bên phải trước rồi gán kết quả cho tên bên trái. Đổi giá trị một biến không tự cập nhật biến khác đã nhận giá trị số trước đó.

### Ví dụ

```python
books = 3
before = books
books = books + 2
print(before, books)
```

Ban đầu cả hai biến cùng có giá trị 3. Sau phép cộng, `books` bằng 5, còn `before` vẫn bằng 3. Thử đổi thứ tự hai dòng giữa.

**Kết quả của ví dụ**

```text
3 5
```

### Lỗi thường gặp

`"3" + "2"` cho chuỗi `"32"`. Để cộng số nhập trên cùng một dòng, `a, b = map(int, input().split())` tách hai phần rồi chuyển từng phần thành số nguyên.

### Tóm tắt

Chọn tên biến mô tả dữ liệu. Theo dõi kiểu dữ liệu trước mỗi phép tính.

Sau phần tự kiểm tra, hãy làm bài **Tính tổng hai số** bên dưới.
$lesson$, $quiz$[
  {
    "prompt": "Sau x = 7 rồi x = x - 2, x bằng bao nhiêu?",
    "choices": [
      "7",
      "2",
      "5"
    ],
    "correctIndex": 2,
    "explanation": "Biểu thức 7 - 2 được tính trước khi gán lại cho x."
  },
  {
    "prompt": "Giá trị của \"8\" + \"1\" là gì?",
    "choices": [
      "Chuỗi \"81\"",
      "Số 9",
      "Số 81"
    ],
    "correctIndex": 0,
    "explanation": "Cả hai toán hạng là chuỗi nên dấu cộng nối chúng."
  },
  {
    "prompt": "Tên biến nào hợp lệ?",
    "choices": [
      "2books",
      "book_count",
      "book-count"
    ],
    "correctIndex": 1,
    "explanation": "Tên biến có thể chứa dấu gạch dưới nhưng không được bắt đầu bằng chữ số."
  }
]$quiz$::jsonb),
    ('nhap-va-chuyen-kieu', $original$# Dữ liệu nhập là chuỗi

`input()` đọc một dòng từ bàn phím. Dùng `int()` khi cần tính toán với số nguyên.

```python
age = int(input())
print(age + 1)
```

Với đầu vào `20`, chương trình in `21`. Hãy thử đọc hai số trên cùng một dòng bằng `map(int, input().split())`, rồi in tổng. Trong bài chấm tự động, chỉ in kết quả yêu cầu.
$original$, $lesson$## Tính toán với dữ liệu nhập

**Mục tiêu** · Đọc số nguyên từ bàn phím và dùng phép chia lấy phần nguyên, phần dư.

### Khái niệm

`input()` đọc một dòng dưới dạng chuỗi. Dùng `int()` nếu dữ liệu là số nguyên. Khi chia một lượng thành các nhóm bằng nhau, `//` cho số nhóm đầy đủ, `%` cho phần dư với số không âm.

### Ví dụ

```python
stickers = int(input())
print(stickers // 4, stickers % 4)
```

Nhập `14`. Ba nhóm dùng hết 12 nhãn, còn 2 nhãn lẻ. Thử nhập `0`, `4` rồi `5` để quan sát hai phía của một mốc chia hết.

**Kết quả của ví dụ khi nhập 14**

```text
3 2
```

### Lỗi thường gặp

`int("3.5")` gây `ValueError`. Phép chia `/` cho kết quả thực, không phù hợp nếu đề yêu cầu số nhóm nguyên. Đừng thêm lời nhắc vào `input()` khi nộp bài.

### Tóm tắt

Chuyển kiểu trước khi tính. Kiểm tra lại bằng công thức số nhóm × kích thước nhóm + phần dư.

Sau phần tự kiểm tra, hãy làm bài **Đổi phút thành giờ** bên dưới.
$lesson$, $quiz$[
  {
    "prompt": "input() trả về kiểu gì khi bạn nhập 42?",
    "choices": [
      "int",
      "str",
      "float"
    ],
    "correctIndex": 1,
    "explanation": "Dữ liệu một dòng ban đầu luôn là chuỗi."
  },
  {
    "prompt": "17 // 5 bằng bao nhiêu?",
    "choices": [
      "2",
      "3.4",
      "3"
    ],
    "correctIndex": 2,
    "explanation": "Có ba nhóm đủ 5 trong 17."
  },
  {
    "prompt": "17 % 5 bằng bao nhiêu?",
    "choices": [
      "2",
      "3",
      "0"
    ],
    "correctIndex": 0,
    "explanation": "17 = 3 × 5 + 2 nên phần dư là 2."
  }
]$quiz$::jsonb),
    ('dieu-kien', $original$# Chọn một nhánh

`if` thực thi khối lệnh khi điều kiện đúng. `else` xử lý trường hợp còn lại. Python dùng thụt lề để xác định khối.

```python
score = int(input())
if score >= 5:
    print("PASS")
else:
    print("RETRY")
```

Thử các đầu vào `4`, `5` và `6`. Giá trị ngay tại ngưỡng giúp kiểm tra bạn đã dùng đúng phép so sánh.
$original$, $lesson$## Chọn một nhánh

**Mục tiêu** · Dùng `if`, `else` để xử lý hai trường hợp loại trừ nhau và kiểm tra giá trị biên.

### Khái niệm

Điều kiện tạo giá trị `True` hoặc `False`. Python dùng dấu hai chấm và thụt lề để xác định khối. Với `if` và `else`, mỗi lần chạy chỉ một nhánh được chọn.

### Ví dụ

```python
age = int(input())
if age < 6:
    print("FREE")
else:
    print("TICKET")
```

Nhập `6`. Vì 6 không nhỏ hơn 6 nên chương trình chạy nhánh `else`. Thử cả `5` và `7`. Nếu trẻ đúng 6 tuổi cũng được miễn vé, cần sửa toán tử nào?

**Kết quả của ví dụ khi nhập 6**

```text
TICKET
```

### Lỗi thường gặp

Nhầm `<` với `<=` làm sai trường hợp bằng ngưỡng. Dùng `==` để so sánh bằng, dùng `=` để gán. Căn đều bốn khoảng trắng cho các lệnh trong cùng khối.

### Tóm tắt

Viết riêng các ví dụ dưới ngưỡng, bằng ngưỡng và trên ngưỡng trước khi lập trình.

Sau phần tự kiểm tra, hãy làm bài **Qua ngưỡng điểm** bên dưới.
$lesson$, $quiz$[
  {
    "prompt": "Với x = 6, biểu thức nào đúng?",
    "choices": [
      "x < 6",
      "x >= 6",
      "x != 6"
    ],
    "correctIndex": 1,
    "explanation": "Toán tử >= gồm cả trường hợp bằng."
  },
  {
    "prompt": "Khi điều kiện if sai, khối nào được chạy nếu có?",
    "choices": [
      "else",
      "Cả hai",
      "if"
    ],
    "correctIndex": 0,
    "explanation": "Nhánh else xử lý trường hợp điều kiện không thỏa mãn."
  },
  {
    "prompt": "Nhóm đầu vào nào tốt để kiểm tra mốc 10?",
    "choices": [
      "0, 1, 2",
      "11, 12, 13",
      "9, 10, 11"
    ],
    "correctIndex": 2,
    "explanation": "Ba giá trị bao phủ hai phía và đúng tại ngưỡng."
  }
]$quiz$::jsonb),
    ('vong-lap', $original$# Lặp với range

`range(1, n + 1)` tạo các số từ 1 đến n. Biến `total` giữ tổng sau mỗi lượt lặp.

```python
n = int(input())
total = 0
for value in range(1, n + 1):
    total += value
print(total)
```

Với đầu vào `3`, các giá trị được cộng là 1, 2 và 3. Với `0`, vòng lặp không chạy và tổng bằng 0.
$original$, $lesson$## Lặp với range

**Mục tiêu** · Dự đoán số lần lặp và cập nhật biến tích lũy qua từng lượt.

### Khái niệm

`range(start, stop)` bắt đầu ở `start` và không bao gồm `stop`. Khởi tạo biến tổng bên ngoài vòng lặp rồi cộng một giá trị trong mỗi lượt.

### Ví dụ

```python
total = 0
for day in range(1, 4):
    total += day * 2
print(total)
```

Các ngày 1, 2, 3 lần lượt thêm 2, 4, 6. Tổng sau mỗi lượt là 2, 6, 12. Hãy thay `4` bằng `1` và giải thích kết quả.

**Kết quả của ví dụ**

```text
12
```

### Lỗi thường gặp

Đặt `total = 0` trong vòng lặp xóa kết quả các lượt trước. Nếu `print()` bị thụt vào khối lặp, bạn sẽ in cả các tổng trung gian.

### Tóm tắt

Để lặp đến n với bước 1, dùng cận dừng n + 1. Kiểm tra trường hợp vòng lặp chạy 0 lần.

Sau phần tự kiểm tra, hãy làm bài **Tổng từ 1 đến n** bên dưới.
$lesson$, $quiz$[
  {
    "prompt": "range(2, 5) tạo dãy nào?",
    "choices": [
      "2, 3, 4",
      "2, 3, 4, 5",
      "3, 4, 5"
    ],
    "correctIndex": 0,
    "explanation": "Giá trị dừng 5 không được lấy."
  },
  {
    "prompt": "Nên khởi tạo biến tổng ở đâu?",
    "choices": [
      "Cuối mỗi lượt",
      "Bên trong mỗi lượt",
      "Trước vòng lặp"
    ],
    "correctIndex": 2,
    "explanation": "Khởi tạo một lần để giữ kết quả đã tích lũy."
  },
  {
    "prompt": "range(1, 1) có bao nhiêu giá trị?",
    "choices": [
      "1",
      "0",
      "2"
    ],
    "correctIndex": 1,
    "explanation": "Cận bắt đầu bằng cận dừng nên dãy rỗng."
  }
]$quiz$::jsonb),
    ('ham-co-ban', $original$# Tách phần tính toán thành hàm

Hàm nhận đầu vào qua tham số và trả kết quả bằng `return`. Tách việc tính toán khỏi nhập/xuất giúp bạn thử hàm với nhiều dữ liệu.

```python
def square(number):
    return number * number

print(square(4))
```

Thử `square(0)` và `square(-3)`. Sau đó viết một hàm nhận hai số và trả giá trị lớn hơn.
$original$, $lesson$## Tách phần tính toán thành hàm

**Mục tiêu** · Viết hàm có tham số, trả về kết quả và gọi lại hàm với nhiều bộ dữ liệu.

### Khái niệm

`def` khai báo hàm. Tham số nhận giá trị khi gọi. `return` kết thúc lần gọi và chuyển kết quả về nơi sử dụng. Hàm thuần tính toán giúp bạn thử nhiều trường hợp mà không cần nhập lại.

### Ví dụ

```python
def square(number):
    return number * number

value = square(-3)
print(value + 1)
```

`square(-3)` trả về 9. Dòng cuối dùng giá trị ấy để tính 10. Thử `square(0)` rồi `square(4)` và ghi lại kết quả.

**Kết quả của ví dụ**

```text
10
```

### Lỗi thường gặp

Một hàm chỉ `print()` mà thiếu `return` sẽ trả về `None`. Phân biệt phần nhập dữ liệu, hàm tính toán và phần in kết quả để tránh in thừa.

### Tóm tắt

Đặt tên hàm theo công việc. Thử với số âm, số 0 và hai đầu vào bằng nhau khi viết hàm so sánh.

Sau phần tự kiểm tra, hãy làm bài **Số lớn hơn** bên dưới.
$lesson$, $quiz$[
  {
    "prompt": "Lệnh nào trả giá trị cho nơi gọi?",
    "choices": [
      "print",
      "input",
      "return"
    ],
    "correctIndex": 2,
    "explanation": "return chuyển giá trị về nơi gọi và kết thúc hàm."
  },
  {
    "prompt": "square(-4) trong ví dụ trả về gì?",
    "choices": [
      "-16",
      "16",
      "8"
    ],
    "correctIndex": 1,
    "explanation": "Hai số âm nhân với nhau được số dương 16."
  },
  {
    "prompt": "Hàm chạy hết mà không gặp return sẽ trả gì?",
    "choices": [
      "None",
      "0",
      "Chuỗi rỗng"
    ],
    "correctIndex": 0,
    "explanation": "Python tự trả về None khi không có giá trị trả về rõ ràng."
  }
]$quiz$::jsonb)
), upgraded AS (
    UPDATE lesson l SET body_markdown = s.body, updated_at = clock_timestamp()
    FROM course c, sample s
    WHERE c.id = l.course_id AND c.slug = 'python-co-ban' AND l.slug = s.slug
      AND replace(l.body_markdown, chr(13), '') = replace(s.original, chr(13), '')
      AND NOT EXISTS (SELECT 1 FROM lesson_draft d WHERE d.lesson_id = l.id)
    RETURNING l.id, s.questions
)
INSERT INTO lesson_quiz(lesson_id, questions)
SELECT id, questions FROM upgraded u
WHERE NOT EXISTS (SELECT 1 FROM lesson_quiz q WHERE q.lesson_id = u.id);

-- Attach solutions and tests only to rows created by this statement.
WITH sample(slug, title, statement, starter, solution, cases) AS (
    VALUES
    ('xin-chao-python', 'In nhãn lớp học', 'Đọc tên lớp trên một dòng. In một dòng gồm chữ Lop, một khoảng trắng rồi tên lớp. Giữ nguyên chữ hoa, chữ thường và khoảng trắng bên trong tên.', $py$# Đọc tên lớp rồi in nhãn$py$, $py$name = input()
print("Lop", name)$py$,
     $tests$[["A1","Lop A1"],["Python 3","Lop Python 3"],["abc","Lop abc"]]$tests$::jsonb),
    ('nhap-va-chuyen-kieu', 'Đổi phút thành giờ', 'Đọc số phút nguyên từ 0 đến 100000. In số giờ trọn vẹn và số phút còn lại, cách nhau bằng một khoảng trắng. Một giờ có 60 phút.', $py$minutes = int(input())
# Tính giờ và phút lẻ$py$, $py$minutes = int(input())
print(minutes // 60, minutes % 60)$py$,
     $tests$[["125","2 5"],["45","0 45"],["0","0 0"],["60","1 0"],["100000","1666 40"]]$tests$::jsonb),
    ('ham-co-ban', 'Số lớn hơn', 'Đọc hai số nguyên trong khoảng từ -100000 đến 100000 trên một dòng. Viết hàm larger(a, b) trả về số lớn hơn. In giá trị trả về một lần. Nếu hai số bằng nhau, in giá trị chung. Hệ thống chấm theo kết quả in ra.', $py$def larger(a, b):
    pass

a, b = map(int, input().split())
print(larger(a, b))$py$, $py$def larger(a, b):
    return a if a >= b else b

a, b = map(int, input().split())
print(larger(a, b))$py$,
     $tests$[["3 8","8"],["10 1","10"],["-7 -2","-2"],["0 0","0"],["-100000 100000","100000"]]$tests$::jsonb)
), added AS (
    INSERT INTO exercise(lesson_id, title, language, difficulty, statement_md, starter_code, grading_type, max_score)
    SELECT l.id, s.title, 'python', 'beginner', s.statement, s.starter, 'OUTPUT_MATCH', 100
    FROM sample s JOIN published_lesson l ON l.slug=s.slug AND l.course_slug='python-co-ban'
    WHERE NOT EXISTS (SELECT 1 FROM exercise e WHERE e.lesson_id=l.id AND e.title=s.title)
      AND l.body_markdown LIKE '%**' || s.title || '** bên dưới.%'
    RETURNING id, title
), solutions AS (
    INSERT INTO exercise_reference_solution(exercise_id, language, source_code)
    SELECT a.id, 'python', s.solution FROM added a JOIN sample s ON s.title=a.title
)
INSERT INTO test_case(exercise_id, position, stdin, expected_output, is_public, weight)
SELECT a.id, t.pos, t.val->>0, t.val->>1, t.pos<=2, 1
FROM added a JOIN sample s ON a.title=s.title
CROSS JOIN LATERAL jsonb_array_elements(s.cases) WITH ORDINALITY AS t(val,pos);
