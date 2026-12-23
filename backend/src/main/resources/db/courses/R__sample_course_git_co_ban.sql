-- Lessons are added only when this file creates the course, so later edits stay in place.
WITH new_course AS (
    INSERT INTO course (slug, title, summary, published_at)
    VALUES ('git-co-ban', 'Git cơ bản', 'Lưu lại từng bước thay đổi của mã nguồn, làm việc trên nhánh riêng và xử lý xung đột khi gộp.', CURRENT_TIMESTAMP)
    ON CONFLICT (slug) DO NOTHING
    RETURNING id
),
sample (position, slug, title, body, questions) AS (
    VALUES
    (1, 'luu-thay-doi', 'Tạo kho và lưu thay đổi', $md$**Mục tiêu** · Tạo một kho Git, chọn thay đổi cần lưu và ghi thành một commit.

### Khái niệm

Git chia công việc thành ba chỗ. **Thư mục làm việc** là nơi bạn sửa tệp. **Vùng chuẩn bị** (staging) chứa những thay đổi sẽ đi vào lần lưu kế tiếp. **Lịch sử** gồm các commit đã lưu.

`git add` đưa thay đổi vào vùng chuẩn bị, còn `git commit` ghi vùng đó vào lịch sử.

### Ví dụ

```bash
git init -q ghi-chu
cd ghi-chu
echo "Học Git" > README.md
git status --short
git add README.md
git status --short
git commit -q -m "Thêm ghi chú đầu tiên"
git log --format=%s
```

**Kết quả của ví dụ**

```text
?? README.md
A  README.md
Thêm ghi chú đầu tiên
```

`??` nghĩa là Git chưa theo dõi tệp. `A` nghĩa là tệp mới đã nằm trong vùng chuẩn bị.

### Bài thực hành

Thêm một dòng vào `README.md` rồi chạy `git status --short`. Ký hiệu nào xuất hiện? Lưu thay đổi đó thành commit thứ hai.

### Lỗi thường gặp

Nếu Git báo `Please tell me who you are`, bạn chưa khai báo tên và email. Chạy `git config --global user.name "Tên của bạn"` và `git config --global user.email "email@example.com"` một lần trên máy.

### Tóm tắt

Sửa tệp, chọn bằng `git add`, lưu bằng `git commit`. Thông điệp commit nên nói rõ thay đổi làm gì.
$md$, $quiz$[
  {
    "prompt": "Lệnh nào đưa thay đổi vào vùng chuẩn bị?",
    "choices": [
      "git commit",
      "git add",
      "git log"
    ],
    "correctIndex": 1,
    "explanation": "git add chọn thay đổi cho commit kế tiếp, git commit mới ghi chúng vào lịch sử."
  },
  {
    "prompt": "Ký hiệu ?? trong git status --short nghĩa là gì?",
    "choices": [
      "Tệp chưa được Git theo dõi",
      "Tệp bị lỗi cú pháp",
      "Tệp đã được commit"
    ],
    "correctIndex": 0,
    "explanation": "Tệp mới tạo hiện ?? cho tới khi được thêm bằng git add."
  },
  {
    "prompt": "Bạn sửa hai tệp nhưng chỉ git add một tệp rồi commit. Commit chứa gì?",
    "choices": [
      "Cả hai tệp",
      "Không tệp nào",
      "Chỉ tệp đã add"
    ],
    "correctIndex": 2,
    "explanation": "Commit ghi lại nội dung vùng chuẩn bị, thay đổi còn lại vẫn nằm trong thư mục làm việc."
  }
]$quiz$::jsonb),
    (2, 'xem-va-hoan-tac', 'Xem khác biệt và hoàn tác', $md$**Mục tiêu** · Đọc được `git diff` và bỏ một thay đổi chưa commit.

### Khái niệm

`git diff` so sánh thư mục làm việc với vùng chuẩn bị. Dòng bắt đầu bằng `-` bị bỏ đi, dòng bắt đầu bằng `+` được thêm vào.

`git restore <tệp>` đưa tệp về nội dung trong vùng chuẩn bị. Nếu bạn chưa add gì, đó cũng là nội dung của commit gần nhất. `git restore --staged <tệp>` chỉ rút tệp khỏi vùng chuẩn bị và giữ nguyên phần bạn đã sửa.

### Ví dụ

```bash
git init -q cua-hang
cd cua-hang
echo "gia = 100" > gia.txt
git add gia.txt
git commit -q -m "Đặt giá ban đầu"
echo "gia = 999" > gia.txt
git diff | tail -n 2
git restore gia.txt
cat gia.txt
```

**Kết quả của ví dụ**

```text
-gia = 100
+gia = 999
gia = 100
```

### Bài thực hành

Sửa giá thành 120, chạy `git add gia.txt` rồi `git diff`. Vì sao không thấy gì? Thử tiếp `git diff --staged`.

### Lỗi thường gặp

Thay đổi chưa commit mà bị `git restore` ghi đè thì Git không lấy lại được. Đọc `git diff` trước khi hoàn tác.

### Tóm tắt

Xem `git diff` trước khi add, xem `git diff --staged` trước khi commit.
$md$, $quiz$[
  {
    "prompt": "Trong git diff, dòng bắt đầu bằng dấu + là gì?",
    "choices": [
      "Dòng được thêm vào",
      "Dòng bị xóa",
      "Dòng có lỗi"
    ],
    "correctIndex": 0,
    "explanation": "Dấu + là nội dung mới, dấu - là nội dung cũ."
  },
  {
    "prompt": "Muốn xem thay đổi đã nằm trong vùng chuẩn bị, dùng lệnh nào?",
    "choices": [
      "git diff",
      "git restore",
      "git diff --staged"
    ],
    "correctIndex": 2,
    "explanation": "git diff không kèm tùy chọn chỉ hiện phần chưa được add."
  },
  {
    "prompt": "git restore --staged gia.txt làm gì?",
    "choices": [
      "Xóa gia.txt khỏi ổ đĩa",
      "Rút tệp khỏi vùng chuẩn bị, giữ nội dung đã sửa",
      "Xóa commit gần nhất"
    ],
    "correctIndex": 1,
    "explanation": "Tùy chọn --staged chỉ tác động lên vùng chuẩn bị."
  }
]$quiz$::jsonb),
    (3, 'lam-viec-tren-nhanh', 'Làm việc trên nhánh', $md$**Mục tiêu** · Tạo nhánh cho một tính năng rồi gộp về nhánh chính.

### Khái niệm

Nhánh là một tên trỏ tới một commit. Khi bạn commit, nhánh đang dùng tiến lên commit mới, các nhánh khác đứng yên. Nhờ vậy `main` luôn chạy được trong lúc bạn thử nghiệm ở nơi khác.

### Ví dụ

```bash
git init -q -b main trang-web
cd trang-web
echo "Trang chủ" > index.txt
git add . && git commit -q -m "Tạo trang chủ"
git switch -q -c them-lien-he
echo "Liên hệ" > lien-he.txt
git add . && git commit -q -m "Thêm trang liên hệ"
git switch -q main
ls
git merge -q them-lien-he
ls
```

**Kết quả của ví dụ**

```text
index.txt
index.txt
lien-he.txt
```

Lần `ls` đầu tiên chỉ có một tệp, vì trang liên hệ mới tồn tại trên nhánh `them-lien-he`.

### Bài thực hành

Tạo nhánh `sua-tieu-de` từ `main`, đổi nội dung `index.txt`, commit rồi gộp lại. Sau đó xóa nhánh bằng `git branch -d sua-tieu-de`.

### Lỗi thường gặp

`git merge` gộp nhánh được nêu tên **vào nhánh đang đứng**. Chạy `git branch --show-current` để biết mình đang ở đâu trước khi gộp.

### Tóm tắt

Mỗi việc một nhánh. Chuyển nhánh bằng `git switch`, tạo và chuyển cùng lúc bằng `git switch -c`.
$md$, $quiz$[
  {
    "prompt": "Lệnh nào tạo nhánh mới và chuyển sang nhánh đó?",
    "choices": [
      "git merge moi",
      "git branch -d moi",
      "git switch -c moi"
    ],
    "correctIndex": 2,
    "explanation": "Tùy chọn -c là viết tắt của create."
  },
  {
    "prompt": "Bạn đang ở main và chạy git merge them-lien-he. Nhánh nào nhận thay đổi?",
    "choices": [
      "main",
      "them-lien-he",
      "Cả hai nhánh đều đổi"
    ],
    "correctIndex": 0,
    "explanation": "Git gộp nhánh được nêu tên vào nhánh hiện tại."
  },
  {
    "prompt": "Vì sao lần ls đầu tiên không có lien-he.txt?",
    "choices": [
      "Tệp đã bị xóa vĩnh viễn",
      "Tệp chỉ có trong commit của nhánh kia",
      "git add bị lỗi"
    ],
    "correctIndex": 1,
    "explanation": "Khi chuyển nhánh, Git đổi thư mục làm việc theo commit của nhánh đó."
  }
]$quiz$::jsonb),
    (4, 'xu-ly-xung-dot', 'Xử lý xung đột khi gộp', $md$**Mục tiêu** · Hiểu vì sao có xung đột và tự tay giải quyết một xung đột.

### Khái niệm

Git tự gộp được khi hai nhánh sửa những chỗ khác nhau. Nếu cả hai sửa cùng một dòng, Git dừng lại để bạn quyết định. Tệp bị xung đột có ba dấu mốc:

- `<<<<<<<` mở đầu phần của nhánh hiện tại.
- `=======` ngăn cách hai phần.
- `>>>>>>>` kết thúc phần của nhánh đang gộp vào.

### Ví dụ

```bash
git init -q -b main thuc-don
cd thuc-don
echo "Món chính: phở" > mon.txt
git add . && git commit -q -m "Tạo thực đơn"
git switch -q -c doi-mon
echo "Món chính: bún chả" > mon.txt
git commit -q -am "Đổi sang bún chả"
git switch -q main
echo "Món chính: cơm tấm" > mon.txt
git commit -q -am "Đổi sang cơm tấm"
git merge -q doi-mon > /dev/null || cat mon.txt
```

**Kết quả của ví dụ**

```text
<<<<<<< HEAD
Món chính: cơm tấm
=======
Món chính: bún chả
>>>>>>> doi-mon
```

Để giải quyết, sửa tệp thành nội dung cuối cùng bạn muốn, xóa cả ba dấu mốc, rồi chạy `git add mon.txt` và `git commit`.

### Bài thực hành

Giải quyết xung đột trên sao cho thực đơn có cả hai món, mỗi món một dòng. Kiểm tra bằng `git status` trước khi commit.

### Lỗi thường gặp

Commit khi dấu mốc còn trong tệp sẽ làm hỏng mã nguồn. Tìm lại bằng `git diff --check`. Nếu muốn bỏ lần gộp và làm lại, dùng `git merge --abort`.

### Tóm tắt

Xung đột là câu hỏi Git dành cho bạn. Trao đổi với người viết phần kia khi chưa rõ nên giữ nội dung nào.
$md$, $quiz$[
  {
    "prompt": "Khi nào Git báo xung đột?",
    "choices": [
      "Mỗi khi gộp hai nhánh",
      "Khi hai nhánh sửa cùng một chỗ theo cách khác nhau",
      "Khi hai nhánh có tên giống nhau"
    ],
    "correctIndex": 1,
    "explanation": "Các thay đổi ở những chỗ tách biệt thường được gộp tự động."
  },
  {
    "prompt": "Phần nằm giữa <<<<<<< HEAD và ======= thuộc về đâu?",
    "choices": [
      "Nhánh hiện tại",
      "Nhánh đang gộp vào",
      "Kho trên máy chủ"
    ],
    "correctIndex": 0,
    "explanation": "HEAD chỉ commit của nhánh bạn đang đứng."
  },
  {
    "prompt": "Lệnh nào bỏ lần gộp đang dở?",
    "choices": [
      "git restore --staged",
      "git branch -d",
      "git merge --abort"
    ],
    "correctIndex": 2,
    "explanation": "Lệnh này đưa kho về trạng thái trước khi bắt đầu gộp."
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
