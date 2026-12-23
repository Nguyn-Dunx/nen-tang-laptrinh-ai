-- Lessons are added only when this file creates the course, so later edits stay in place.
WITH new_course AS (
    INSERT INTO course (slug, title, summary, published_at)
    VALUES ('thuat-toan-can-ban', 'Thuật toán căn bản với Python', 'Đo độ phức tạp, tìm kiếm, sắp xếp và đệ quy qua những chương trình ngắn có thể tự kiểm chứng.', CURRENT_TIMESTAMP)
    ON CONFLICT (slug) DO NOTHING
    RETURNING id
),
sample (position, slug, title, body, questions) AS (
    VALUES
    (1, 'do-phuc-tap', 'Đếm bước và độ phức tạp', $md$**Mục tiêu** · Ước lượng chương trình chậm đi thế nào khi dữ liệu lớn lên.

### Khái niệm

Thay vì đo bằng giây, ta đếm số bước theo kích thước dữ liệu `n`. Ký hiệu O lớn giữ lại phần tăng nhanh nhất:

- **O(1)** · số bước không đổi, ví dụ lấy phần tử theo chỉ số.
- **O(n)** · duyệt một lần.
- **O(n²)** · hai vòng lặp lồng nhau cùng chạy theo n.

### Ví dụ

```python
def single(n):
    return sum(1 for i in range(n))

def nested(n):
    return sum(1 for i in range(n) for j in range(n))

for n in (10, 20, 40):
    print(n, single(n), nested(n))
```

**Kết quả của ví dụ**

```text
10 10 100
20 20 400
40 40 1600
```

Khi `n` tăng gấp đôi, cột giữa tăng gấp đôi còn cột cuối tăng gấp bốn.

### Bài thực hành

Sửa `nested` để `j` chạy từ `i + 1` tới `n`. Số bước còn bao nhiêu với `n = 10`? Vì sao vẫn gọi là O(n²)?

### Lỗi thường gặp

`x in danh_sách` trông như một bước nhưng phải dò từng phần tử, tức O(n). Đặt nó trong vòng lặp thành O(n²). Dùng `set` khi cần kiểm tra nhiều lần, vì tra cứu trung bình là O(1).

### Tóm tắt

Tìm vòng lặp chạy nhiều nhất và hỏi nó phụ thuộc `n` ra sao.
$md$, $quiz$[
  {
    "prompt": "Thuật toán O(n²) chạy trên dữ liệu gấp 3 lần thì số bước tăng khoảng bao nhiêu?",
    "choices": [
      "3 lần",
      "6 lần",
      "9 lần"
    ],
    "correctIndex": 2,
    "explanation": "3² = 9."
  },
  {
    "prompt": "Kiểm tra một phần tử trong set trung bình tốn bao nhiêu?",
    "choices": [
      "O(1)",
      "O(n)",
      "O(n²)"
    ],
    "correctIndex": 0,
    "explanation": "set dùng bảng băm nên không phải dò tuần tự."
  },
  {
    "prompt": "Hai vòng lặp chạy nối tiếp nhau, mỗi vòng n lượt, là độ phức tạp nào?",
    "choices": [
      "O(n²)",
      "O(n)",
      "O(1)"
    ],
    "correctIndex": 1,
    "explanation": "Tổng là 2n bước, hằng số 2 được bỏ qua."
  }
]$quiz$::jsonb),
    (2, 'tim-kiem-nhi-phan', 'Tìm kiếm nhị phân', $md$**Mục tiêu** · Tìm nhanh trong dãy đã sắp xếp bằng cách loại một nửa mỗi bước.

### Khái niệm

So sánh giá trị cần tìm với phần tử giữa. Nếu cần tìm số lớn hơn thì bỏ nửa trái, nhỏ hơn thì bỏ nửa phải. Mỗi bước còn một nửa, nên một triệu phần tử chỉ cần khoảng 20 bước. Độ phức tạp là O(log n).

Điều kiện bắt buộc: dãy **đã được sắp xếp**.

### Ví dụ

```python
def binary_search(items, target):
    low, high = 0, len(items) - 1
    steps = 0
    while low <= high:
        steps += 1
        middle = (low + high) // 2
        if items[middle] == target:
            return middle, steps
        if items[middle] < target:
            low = middle + 1
        else:
            high = middle - 1
    return -1, steps

numbers = list(range(0, 2000, 2))
print(len(numbers))
print(binary_search(numbers, 1998))
print(binary_search(numbers, 7))
```

**Kết quả của ví dụ**

```text
1000
(999, 10)
(-1, 10)
```

### Bài thực hành

Thử với danh sách rỗng, danh sách một phần tử và giá trị đứng đầu. Sau đó so sánh với `bisect.bisect_left` trong thư viện chuẩn.

### Lỗi thường gặp

Viết `low = middle` thay cho `low = middle + 1` có thể khiến vòng lặp không bao giờ kết thúc, vì khoảng tìm kiếm không nhỏ đi.

### Tóm tắt

Mỗi bước phải thu hẹp khoảng tìm. Kiểm tra kỹ hai đầu mút.
$md$, $quiz$[
  {
    "prompt": "Điều kiện bắt buộc để dùng tìm kiếm nhị phân là gì?",
    "choices": [
      "Dãy đã sắp xếp",
      "Dãy có số phần tử chẵn",
      "Dãy không có số âm"
    ],
    "correctIndex": 0,
    "explanation": "Ta chỉ loại được một nửa khi biết thứ tự các phần tử."
  },
  {
    "prompt": "Dãy 1000 phần tử cần tối đa khoảng mấy bước?",
    "choices": [
      "500",
      "1000",
      "10"
    ],
    "correctIndex": 2,
    "explanation": "2¹⁰ = 1024, đủ bao phủ 1000 phần tử."
  },
  {
    "prompt": "Vì sao phải dùng middle + 1 khi dịch low?",
    "choices": [
      "Để chạy nhanh gấp đôi",
      "Để loại phần tử giữa đã xét và khoảng tìm luôn nhỏ đi",
      "Để tránh số âm"
    ],
    "correctIndex": 1,
    "explanation": "Giữ lại middle có thể làm khoảng tìm không đổi và lặp vô hạn."
  }
]$quiz$::jsonb),
    (3, 'sap-xep', 'Sắp xếp và khóa so sánh', $md$**Mục tiêu** · Hiểu sắp xếp chèn và biết dùng `sorted` với `key`.

### Khái niệm

**Sắp xếp chèn** lấy từng phần tử và đưa vào đúng chỗ trong phần đã xếp bên trái, giống cách xếp bài trên tay. Trường hợp xấu nhất là O(n²).

Hàm `sorted` của Python chạy O(n log n) và **ổn định**: các phần tử có khóa bằng nhau giữ nguyên thứ tự ban đầu.

### Ví dụ

```python
def insertion_sort(items):
    result = list(items)
    for i in range(1, len(result)):
        current = result[i]
        j = i - 1
        while j >= 0 and result[j] > current:
            result[j + 1] = result[j]
            j -= 1
        result[j + 1] = current
    return result

print(insertion_sort([5, 2, 9, 2]))

students = [("An", 8), ("Bình", 9), ("Chi", 8)]
print(sorted(students, key=lambda s: -s[1]))
```

**Kết quả của ví dụ**

```text
[2, 2, 5, 9]
[('Bình', 9), ('An', 8), ('Chi', 8)]
```

An và Chi cùng 8 điểm nên vẫn giữ thứ tự ban đầu.

### Bài thực hành

Xếp học viên theo điểm giảm dần, nếu bằng điểm thì theo tên từ Z về A. Gợi ý: sắp xếp hai lần và tận dụng tính ổn định.

### Lỗi thường gặp

Danh sách `["10", "9", "2"]` sau khi sắp xếp thành `["10", "2", "9"]`, vì chuỗi được so từng ký tự. Dùng `key=int` để so theo giá trị số.

### Tóm tắt

Tự viết để hiểu cách hoạt động, dùng `sorted` trong chương trình thật.
$md$, $quiz$[
  {
    "prompt": "sorted([\"10\", \"9\", \"2\"]) trả về gì?",
    "choices": [
      "[\"2\", \"9\", \"10\"]",
      "[\"10\", \"2\", \"9\"]",
      "[\"10\", \"9\", \"2\"]"
    ],
    "correctIndex": 1,
    "explanation": "Chuỗi được so theo từng ký tự, \"1\" đứng trước \"2\"."
  },
  {
    "prompt": "Sắp xếp ổn định nghĩa là gì?",
    "choices": [
      "Luôn chạy cùng thời gian",
      "Không cần thêm bộ nhớ",
      "Phần tử có khóa bằng nhau giữ thứ tự ban đầu"
    ],
    "correctIndex": 2,
    "explanation": "Tính chất này giúp sắp xếp theo nhiều tiêu chí bằng nhiều lượt."
  },
  {
    "prompt": "Trường hợp xấu nhất của sắp xếp chèn là gì?",
    "choices": [
      "O(n²)",
      "O(n)",
      "O(log n)"
    ],
    "correctIndex": 0,
    "explanation": "Dãy xếp ngược buộc mỗi phần tử phải dịch qua toàn bộ phần bên trái."
  }
]$quiz$::jsonb),
    (4, 'de-quy', 'Đệ quy và ghi nhớ kết quả', $md$**Mục tiêu** · Viết hàm gọi lại chính nó và tránh tính lặp.

### Khái niệm

Hàm đệ quy cần hai phần: **trường hợp dừng** và **bước thu nhỏ** bài toán. Số Fibonacci là ví dụ quen thuộc: mỗi số bằng tổng hai số trước.

Cách viết trực tiếp tính lại cùng một giá trị rất nhiều lần. **Ghi nhớ** (memoization) lưu kết quả đã có để dùng lại.

### Ví dụ

```python
calls = 0

def slow(n):
    global calls
    calls += 1
    return n if n < 2 else slow(n - 1) + slow(n - 2)

def fast(n, memo):
    if n < 2:
        return n
    if n not in memo:
        memo[n] = fast(n - 1, memo) + fast(n - 2, memo)
    return memo[n]

print(slow(20), "sau", calls, "lần gọi")
memo = {}
print(fast(20, memo), "với", len(memo), "kết quả đã lưu")
```

**Kết quả của ví dụ**

```text
6765 sau 21891 lần gọi
6765 với 19 kết quả đã lưu
```

### Bài thực hành

Viết hàm đệ quy tính tổng các chữ số của một số nguyên không âm. Trường hợp dừng là gì? Thử với 0, 7 và 2026.

### Lỗi thường gặp

Thiếu trường hợp dừng, hoặc bước đệ quy không tiến về phía nó, gây `RecursionError`. Python mặc định giới hạn khoảng 1000 lời gọi lồng nhau.

### Tóm tắt

Viết trường hợp dừng trước. Nếu cùng một đầu vào bị tính nhiều lần, hãy ghi nhớ.
$md$, $quiz$[
  {
    "prompt": "Hàm đệ quy bắt buộc phải có gì để kết thúc?",
    "choices": [
      "Biến toàn cục",
      "Trường hợp dừng",
      "Vòng lặp while"
    ],
    "correctIndex": 1,
    "explanation": "Không có điểm dừng, hàm gọi mãi cho tới khi vượt giới hạn."
  },
  {
    "prompt": "Ghi nhớ kết quả giúp ích khi nào?",
    "choices": [
      "Khi cùng một đầu vào được tính lại nhiều lần",
      "Khi mỗi đầu vào chỉ tính một lần",
      "Khi hàm không trả giá trị"
    ],
    "correctIndex": 0,
    "explanation": "Kết quả đã lưu thay cho việc tính lại."
  },
  {
    "prompt": "Vượt giới hạn lời gọi lồng nhau, Python báo lỗi gì?",
    "choices": [
      "ValueError",
      "KeyError",
      "RecursionError"
    ],
    "correctIndex": 2,
    "explanation": "Đây là dấu hiệu nên xem lại trường hợp dừng."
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
