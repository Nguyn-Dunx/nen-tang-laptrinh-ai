-- Lessons are added only when this file creates the course, so later edits stay in place.
WITH new_course AS (
    INSERT INTO course (slug, title, summary, published_at)
    VALUES ('dong-lenh-linux', 'Dòng lệnh Linux', 'Di chuyển, tìm kiếm và xử lý tệp bằng terminal, đủ để tự tin làm việc trên một máy chủ.', CURRENT_TIMESTAMP)
    ON CONFLICT (slug) DO NOTHING
    RETURNING id
),
sample (position, slug, title, body, questions) AS (
    VALUES
    (1, 'di-chuyen-thu-muc', 'Di chuyển giữa các thư mục', $md$**Mục tiêu** · Biết mình đang ở đâu, tạo thư mục và đi lại bằng đường dẫn.

### Khái niệm

`pwd` in thư mục hiện tại, `ls` liệt kê nội dung, `cd` chuyển thư mục.

**Đường dẫn tuyệt đối** bắt đầu bằng `/` và đúng ở mọi nơi. **Đường dẫn tương đối** tính từ chỗ bạn đang đứng. Dấu `..` là thư mục cha, `~` là thư mục cá nhân.

### Ví dụ

```bash
mkdir -p du-an/tai-lieu
cd du-an
touch ghi-chu.txt
ls
cd tai-lieu
basename "$(pwd)"
cd ..
basename "$(pwd)"
```

**Kết quả của ví dụ**

```text
ghi-chu.txt
tai-lieu
tai-lieu
du-an
```

`basename` chỉ giữ lại phần tên cuối của đường dẫn, nên kết quả giống nhau trên mọi máy.

### Bài thực hành

Từ `du-an`, tạo `anh/2026` bằng một lệnh. Đi vào đó rồi quay về `du-an` bằng `cd ../..`.

### Lỗi thường gặp

`cd /tai-lieu` tìm thư mục nằm ngay dưới gốc hệ thống. Bỏ dấu `/` ở đầu nếu ý bạn là thư mục con của nơi đang đứng.

### Tóm tắt

Khi lạc, chạy `pwd` rồi `ls`. Nhấn phím Tab để tự điền tên và tránh gõ sai.
$md$, $quiz$[
  {
    "prompt": "Lệnh nào in thư mục hiện tại?",
    "choices": [
      "pwd",
      "ls",
      "cd"
    ],
    "correctIndex": 0,
    "explanation": "pwd là viết tắt của print working directory."
  },
  {
    "prompt": "Bạn đang ở /home/an/du-an. Lệnh cd .. đưa bạn tới đâu?",
    "choices": [
      "/home",
      "/home/an",
      "/"
    ],
    "correctIndex": 1,
    "explanation": "Hai dấu chấm là thư mục cha trực tiếp."
  },
  {
    "prompt": "Đường dẫn nào là tuyệt đối?",
    "choices": [
      "tai-lieu/bai1.txt",
      "../bai1.txt",
      "/var/log/syslog"
    ],
    "correctIndex": 2,
    "explanation": "Đường dẫn tuyệt đối bắt đầu từ gốc /."
  }
]$quiz$::jsonb),
    (2, 'doc-va-tim', 'Đọc tệp và tìm nội dung', $md$**Mục tiêu** · Xem nhanh một tệp dài và lọc ra dòng cần tìm.

### Khái niệm

`cat` in cả tệp, `head` in phần đầu, `tail` in phần cuối. Với tệp dài, `less` cho cuộn từng trang, nhấn `q` để thoát.

`grep` in các dòng khớp với mẫu. Tùy chọn hay dùng: `-i` bỏ qua hoa thường, `-n` hiện số dòng, `-c` đếm số dòng khớp.

### Ví dụ

```bash
printf 'INFO khởi động\nERROR mất kết nối\nINFO thử lại\nERROR hết giờ\n' > app.log
tail -n 1 app.log
grep -n ERROR app.log
grep -c INFO app.log
```

**Kết quả của ví dụ**

```text
ERROR hết giờ
2:ERROR mất kết nối
4:ERROR hết giờ
2
```

### Bài thực hành

Tìm các dòng **không** chứa INFO bằng tùy chọn `-v`. Kết quả có khác với tìm ERROR trong tệp này không? Khi nào thì khác?

### Lỗi thường gặp

`grep mất kết nối app.log` khiến grep tìm chữ `mất` trong ba tệp `kết`, `nối` và `app.log`. Đặt mẫu có khoảng trắng trong dấu nháy: `grep "mất kết nối" app.log`.

### Tóm tắt

Dùng `tail -f app.log` để theo dõi nhật ký đang được ghi, nhấn Ctrl+C để dừng.
$md$, $quiz$[
  {
    "prompt": "Lệnh nào in 5 dòng cuối của app.log?",
    "choices": [
      "head -n 5 app.log",
      "tail -n 5 app.log",
      "grep 5 app.log"
    ],
    "correctIndex": 1,
    "explanation": "tail đọc phần cuối, head đọc phần đầu."
  },
  {
    "prompt": "grep -c ERROR app.log trả về gì?",
    "choices": [
      "Các dòng chứa ERROR",
      "Vị trí ký tự đầu tiên",
      "Số dòng chứa ERROR"
    ],
    "correctIndex": 2,
    "explanation": "Tùy chọn -c đếm dòng khớp thay vì in ra."
  },
  {
    "prompt": "Vì sao cần dấu nháy trong grep \"hết giờ\" app.log?",
    "choices": [
      "Để cả cụm được hiểu là một mẫu",
      "Để tìm nhanh hơn",
      "Để bỏ qua chữ hoa"
    ],
    "correctIndex": 0,
    "explanation": "Không có dấu nháy, shell tách cụm từ thành hai đối số."
  }
]$quiz$::jsonb),
    (3, 'noi-lenh', 'Nối lệnh bằng ống dẫn', $md$**Mục tiêu** · Ghép các lệnh nhỏ để trả lời một câu hỏi về dữ liệu.

### Khái niệm

Dấu `|` chuyển đầu ra của lệnh bên trái thành đầu vào của lệnh bên phải. Dấu `>` ghi đầu ra vào tệp và **xóa nội dung cũ**, còn `>>` ghi nối vào cuối.

`sort` sắp xếp các dòng. `uniq -c` đếm các dòng giống nhau **đứng liền nhau**, vì vậy thường đi sau `sort`.

### Ví dụ

```bash
printf 'an\nbinh\nan\nchi\nan\nbinh\n' > dang-nhap.txt
sort dang-nhap.txt | uniq -c | sort -rn | awk '{print $2, $1}' > thong-ke.txt
cat thong-ke.txt
wc -l < dang-nhap.txt
```

**Kết quả của ví dụ**

```text
an 3
binh 2
chi 1
6
```

Chuỗi lệnh sắp xếp tên, đếm từng tên, xếp số lớn lên trước, rồi `awk` đổi chỗ hai cột.

### Bài thực hành

Chỉ lấy người đăng nhập nhiều nhất bằng cách thêm `head -n 1` vào đúng vị trí trong chuỗi lệnh.

### Lỗi thường gặp

`sort du-lieu.txt > du-lieu.txt` làm mất dữ liệu, vì shell xóa rỗng tệp trước khi `sort` kịp đọc. Hãy ghi sang tệp khác.

### Tóm tắt

Xây chuỗi lệnh từng đoạn một và xem kết quả trước khi nối thêm.
$md$, $quiz$[
  {
    "prompt": "Dấu >> khác dấu > ở điểm nào?",
    "choices": [
      ">> chạy nhanh hơn",
      ">> ghi nối vào cuối tệp",
      ">> chỉ ghi lỗi"
    ],
    "correctIndex": 1,
    "explanation": "Dấu > thay toàn bộ nội dung cũ, >> giữ lại và ghi thêm."
  },
  {
    "prompt": "Vì sao thường chạy sort trước uniq -c?",
    "choices": [
      "uniq chỉ gộp các dòng giống nhau đứng liền nhau",
      "uniq không đọc được chữ",
      "sort tự xóa dòng trùng"
    ],
    "correctIndex": 0,
    "explanation": "Sắp xếp đưa các dòng giống nhau về cạnh nhau."
  },
  {
    "prompt": "ls | wc -l cho biết điều gì?",
    "choices": [
      "Dung lượng thư mục",
      "Tên tệp dài nhất",
      "Số mục mà ls liệt kê"
    ],
    "correctIndex": 2,
    "explanation": "Khi nối vào ống dẫn, ls in mỗi mục một dòng và wc -l đếm số dòng."
  }
]$quiz$::jsonb),
    (4, 'quyen-tep', 'Quyền của tệp', $md$**Mục tiêu** · Đọc chuỗi quyền và cấp quyền vừa đủ cho một script.

### Khái niệm

Mỗi tệp có quyền cho ba nhóm: **chủ sở hữu**, **nhóm** và **những người khác**. Quyền gồm đọc `r`, ghi `w` và chạy `x`.

Dạng số cộng các giá trị r = 4, w = 2, x = 1. Ví dụ `640` là chủ sở hữu đọc và ghi (4 + 2), nhóm chỉ đọc (4), người khác không có quyền.

### Ví dụ

```bash
printf '#!/bin/bash\necho "Đã chạy"\n' > chao.sh
chmod 640 chao.sh
stat -c '%a %A' chao.sh
chmod u+x chao.sh
stat -c '%a %A' chao.sh
./chao.sh
```

**Kết quả của ví dụ**

```text
640 -rw-r-----
740 -rwxr-----
Đã chạy
```

### Bài thực hành

Tạo tệp `mat-khau.txt` và đặt quyền để chỉ chủ sở hữu đọc, ghi được. Số cần dùng là bao nhiêu?

### Lỗi thường gặp

`chmod 777` cho mọi tài khoản trên máy sửa tệp của bạn. Khi gặp `Permission denied`, hãy xem ai đang sở hữu tệp bằng `ls -l` rồi cấp đúng quyền còn thiếu.

### Tóm tắt

Cấp quyền ít nhất mà công việc vẫn chạy được. Tệp chứa mật khẩu nên để `600`.
$md$, $quiz$[
  {
    "prompt": "Quyền 600 nghĩa là gì?",
    "choices": [
      "Mọi người đều đọc được",
      "Chỉ chủ sở hữu đọc và ghi",
      "Chỉ chủ sở hữu chạy được"
    ],
    "correctIndex": 1,
    "explanation": "6 = 4 + 2 cho chủ sở hữu, hai số 0 là không có quyền."
  },
  {
    "prompt": "Lệnh nào cho chủ sở hữu quyền chạy và giữ các quyền khác?",
    "choices": [
      "chmod 777 chao.sh",
      "chmod u-x chao.sh",
      "chmod u+x chao.sh"
    ],
    "correctIndex": 2,
    "explanation": "u là chủ sở hữu, +x thêm quyền chạy."
  },
  {
    "prompt": "Chuỗi -rw-r--r-- tương ứng số nào?",
    "choices": [
      "644",
      "755",
      "600"
    ],
    "correctIndex": 0,
    "explanation": "rw- là 6, r-- là 4, r-- là 4."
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
