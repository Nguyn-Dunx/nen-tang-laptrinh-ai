-- Lessons are added only when this file creates the course, so later edits stay in place.
WITH new_course AS (
    INSERT INTO course (slug, title, summary, published_at)
    VALUES ('sql-nhap-mon', 'SQL nhập môn', 'Truy vấn dữ liệu của một hiệu sách nhỏ: lọc, thống kê, nối bảng và cập nhật an toàn.', CURRENT_TIMESTAMP)
    ON CONFLICT (slug) DO NOTHING
    RETURNING id
),
sample (position, slug, title, body, questions) AS (
    VALUES
    (1, 'chon-va-loc', 'Chọn cột và lọc dòng', $md$**Mục tiêu** · Lấy đúng cột, đúng dòng và đúng thứ tự.

### Khái niệm

`SELECT` chọn cột, `FROM` chọn bảng, `WHERE` giữ lại dòng thỏa điều kiện, `ORDER BY` sắp xếp kết quả. Nếu không có `ORDER BY`, cơ sở dữ liệu được phép trả dòng theo thứ tự bất kỳ.

### Dữ liệu mẫu

```sql
CREATE TABLE sach (id int PRIMARY KEY, ten text, the_loai text, gia int);
INSERT INTO sach VALUES
  (1, 'Dế Mèn phiêu lưu ký', 'thiếu nhi', 60000),
  (2, 'Số đỏ', 'tiểu thuyết', 85000),
  (3, 'Đất rừng phương Nam', 'thiếu nhi', 90000),
  (4, 'Nhập môn SQL', 'kỹ thuật', 150000);
```

### Ví dụ

```sql
SELECT ten, gia
FROM sach
WHERE gia < 100000 AND the_loai = 'thiếu nhi'
ORDER BY gia DESC;
```

**Kết quả của ví dụ**

| ten | gia |
| --- | --- |
| Đất rừng phương Nam | 90000 |
| Dế Mèn phiêu lưu ký | 60000 |

### Bài thực hành

Lấy tên các sách giá từ 80000 đến 150000 bằng `BETWEEN`, xếp theo giá tăng dần. Kiểm tra xem hai đầu mút có được tính không.

### Lỗi thường gặp

Chuỗi trong SQL dùng nháy đơn. `"thiếu nhi"` với nháy kép được PostgreSQL hiểu là tên cột và sẽ báo lỗi.

### Tóm tắt

Viết `WHERE` để giảm số dòng, liệt kê tên cột thay cho `SELECT *` khi viết ứng dụng.
$md$, $quiz$[
  {
    "prompt": "Mệnh đề nào lọc dòng theo điều kiện?",
    "choices": [
      "SELECT",
      "ORDER BY",
      "WHERE"
    ],
    "correctIndex": 2,
    "explanation": "WHERE quyết định dòng nào được giữ lại."
  },
  {
    "prompt": "Sắp xếp giá từ cao xuống thấp viết thế nào?",
    "choices": [
      "ORDER BY gia DESC",
      "ORDER BY gia",
      "SORT gia"
    ],
    "correctIndex": 0,
    "explanation": "Mặc định ORDER BY xếp tăng dần, DESC đảo lại."
  },
  {
    "prompt": "Không viết ORDER BY thì thứ tự dòng ra sao?",
    "choices": [
      "Luôn theo khóa chính",
      "Không được bảo đảm",
      "Luôn theo thứ tự chèn"
    ],
    "correctIndex": 1,
    "explanation": "Thứ tự có thể trông ổn định khi thử nhưng cơ sở dữ liệu không cam kết điều đó."
  }
]$quiz$::jsonb),
    (2, 'thong-ke', 'Thống kê với GROUP BY', $md$**Mục tiêu** · Đếm và tính tổng theo từng nhóm.

### Khái niệm

`COUNT`, `SUM`, `AVG`, `MIN`, `MAX` gộp nhiều dòng thành một giá trị. `GROUP BY` chia dòng thành nhóm trước khi tính. `HAVING` lọc **nhóm** sau khi tính, còn `WHERE` lọc **dòng** trước khi tính.

### Dữ liệu mẫu

```sql
CREATE TABLE don_hang (id int PRIMARY KEY, khach text, tong int);
INSERT INTO don_hang VALUES
  (1, 'An', 120000), (2, 'Bình', 80000), (3, 'An', 50000),
  (4, 'Chi', 200000), (5, 'Bình', 40000);
```

### Ví dụ

```sql
SELECT khach, COUNT(*) AS so_don, SUM(tong) AS tong_tien
FROM don_hang
GROUP BY khach
HAVING SUM(tong) > 150000
ORDER BY tong_tien DESC;
```

**Kết quả của ví dụ**

| khach | so_don | tong_tien |
| --- | --- | --- |
| Chi | 1 | 200000 |
| An | 2 | 170000 |

Bình có hai đơn, tổng 120000, nên bị `HAVING` loại.

### Bài thực hành

Tìm khách có từ hai đơn trở lên. Sau đó thêm `WHERE tong >= 50000` và giải thích vì sao kết quả thay đổi.

### Lỗi thường gặp

Viết `WHERE SUM(tong) > 150000` sẽ báo lỗi, vì lúc `WHERE` chạy chưa có nhóm nào để tính tổng.

### Tóm tắt

Mỗi cột trong `SELECT` hoặc nằm trong `GROUP BY`, hoặc nằm trong một hàm gộp.
$md$, $quiz$[
  {
    "prompt": "HAVING khác WHERE ở điểm nào?",
    "choices": [
      "HAVING lọc nhóm sau khi tính",
      "HAVING lọc dòng trước khi tính",
      "Hai mệnh đề giống nhau"
    ],
    "correctIndex": 0,
    "explanation": "WHERE chạy trước khi gom nhóm, HAVING chạy sau."
  },
  {
    "prompt": "Bảng don_hang mẫu, SELECT COUNT(*) không có GROUP BY trả về gì?",
    "choices": [
      "3",
      "Năm dòng",
      "5"
    ],
    "correctIndex": 2,
    "explanation": "Không gom nhóm thì cả bảng là một nhóm gồm 5 dòng."
  },
  {
    "prompt": "Vì sao Bình không có trong kết quả?",
    "choices": [
      "Bình chỉ có một đơn",
      "Tổng của Bình là 120000, chưa vượt 150000",
      "Tên Bình có dấu"
    ],
    "correctIndex": 1,
    "explanation": "80000 + 40000 = 120000, không thỏa điều kiện HAVING."
  }
]$quiz$::jsonb),
    (3, 'noi-bang', 'Nối hai bảng với JOIN', $md$**Mục tiêu** · Ghép dữ liệu từ hai bảng và biết khi nào cần `LEFT JOIN`.

### Khái niệm

Thông tin thường nằm ở nhiều bảng và liên kết qua khóa. `JOIN` chỉ giữ các cặp dòng khớp điều kiện `ON`. `LEFT JOIN` giữ mọi dòng của bảng bên trái, phần không khớp ở bảng bên phải mang giá trị `NULL`.

### Dữ liệu mẫu

```sql
CREATE TABLE khach (id int PRIMARY KEY, ten text);
CREATE TABLE don (id int PRIMARY KEY, khach_id int REFERENCES khach (id), tong int);
INSERT INTO khach VALUES (1, 'An'), (2, 'Bình'), (3, 'Chi');
INSERT INTO don VALUES (10, 1, 120000), (11, 1, 50000), (12, 2, 80000);
```

### Ví dụ

```sql
SELECT khach.ten, COUNT(don.id) AS so_don
FROM khach
LEFT JOIN don ON don.khach_id = khach.id
GROUP BY khach.id, khach.ten
ORDER BY khach.id;
```

**Kết quả của ví dụ**

| ten | so_don |
| --- | --- |
| An | 2 |
| Bình | 1 |
| Chi | 0 |

`COUNT(don.id)` bỏ qua `NULL`, nhờ vậy Chi có 0 đơn.

### Bài thực hành

Đổi `LEFT JOIN` thành `JOIN` và xem ai biến mất. Sau đó tìm khách chưa mua lần nào bằng `WHERE don.id IS NULL`.

### Lỗi thường gặp

Dùng `COUNT(*)` ở ví dụ trên khiến Chi có 1 đơn, vì dòng chứa toàn `NULL` vẫn là một dòng. Ngoài ra, `= NULL` không bao giờ đúng, hãy viết `IS NULL`.

### Tóm tắt

Cần cả những dòng không có dữ liệu liên quan thì dùng `LEFT JOIN`.
$md$, $quiz$[
  {
    "prompt": "Kiểu nối nào giữ cả khách chưa có đơn?",
    "choices": [
      "JOIN",
      "khach LEFT JOIN don",
      "Không kiểu nào"
    ],
    "correctIndex": 1,
    "explanation": "LEFT JOIN giữ mọi dòng của bảng bên trái là khach."
  },
  {
    "prompt": "Trong ví dụ, đổi COUNT(don.id) thành COUNT(*) thì Chi có mấy đơn?",
    "choices": [
      "0",
      "2",
      "1"
    ],
    "correctIndex": 2,
    "explanation": "COUNT(*) đếm dòng, kể cả dòng có phần don toàn NULL."
  },
  {
    "prompt": "Kiểm tra giá trị rỗng viết thế nào?",
    "choices": [
      "don.id IS NULL",
      "don.id = NULL",
      "don.id = ''"
    ],
    "correctIndex": 0,
    "explanation": "So sánh bằng với NULL cho kết quả không xác định nên dòng bị loại."
  }
]$quiz$::jsonb),
    (4, 'cap-nhat-an-toan', 'Cập nhật dữ liệu an toàn', $md$**Mục tiêu** · Sửa, xóa đúng dòng và dùng giao dịch để có đường lui.

### Khái niệm

`UPDATE` sửa dòng, `DELETE` xóa dòng. Cả hai tác động lên **toàn bộ bảng** nếu thiếu `WHERE`.

Giao dịch gom nhiều lệnh thành một khối. `COMMIT` lưu tất cả, `ROLLBACK` bỏ tất cả. Chuyển tiền là ví dụ quen thuộc: trừ ở tài khoản này và cộng ở tài khoản kia phải cùng xảy ra.

### Dữ liệu mẫu

```sql
CREATE TABLE vi (chu text PRIMARY KEY, so_du int CHECK (so_du >= 0));
INSERT INTO vi VALUES ('An', 100000), ('Bình', 20000);
```

### Ví dụ

```sql
BEGIN;
UPDATE vi SET so_du = so_du - 30000 WHERE chu = 'An';
UPDATE vi SET so_du = so_du + 30000 WHERE chu = 'Bình';
COMMIT;

SELECT chu, so_du FROM vi ORDER BY chu;
```

**Kết quả của ví dụ**

| chu | so_du |
| --- | --- |
| An | 70000 |
| Bình | 50000 |

### Bài thực hành

Thử chuyển 500000 từ An sang Bình trong một giao dịch. Ràng buộc `CHECK` báo lỗi ở lệnh nào? Chạy `ROLLBACK` rồi xem lại số dư.

### Lỗi thường gặp

Chạy `DELETE FROM vi` khi định xóa một dòng. Hãy viết `SELECT` với cùng điều kiện `WHERE` trước, xem đúng dòng rồi mới đổi thành `DELETE`.

### Tóm tắt

Thử điều kiện bằng `SELECT`, mở giao dịch, sửa, kiểm tra, rồi mới `COMMIT`.
$md$, $quiz$[
  {
    "prompt": "UPDATE thiếu WHERE sẽ làm gì?",
    "choices": [
      "Báo lỗi cú pháp",
      "Sửa mọi dòng trong bảng",
      "Chỉ sửa dòng đầu tiên"
    ],
    "correctIndex": 1,
    "explanation": "Không có điều kiện thì mọi dòng đều được chọn."
  },
  {
    "prompt": "Lệnh nào bỏ các thay đổi chưa lưu của giao dịch?",
    "choices": [
      "ROLLBACK",
      "COMMIT",
      "DELETE"
    ],
    "correctIndex": 0,
    "explanation": "COMMIT lưu lại, ROLLBACK quay về trước BEGIN."
  },
  {
    "prompt": "Vì sao chuyển tiền nên nằm trong một giao dịch?",
    "choices": [
      "Để chạy nhanh hơn",
      "Để khỏi cần WHERE",
      "Để hai lệnh cùng thành công hoặc cùng bị bỏ"
    ],
    "correctIndex": 2,
    "explanation": "Nếu chỉ một nửa được thực hiện, tiền sẽ mất hoặc tự sinh ra."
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
