-- Lessons are added only when this file creates the course, so later edits stay in place.
WITH new_course AS (
    INSERT INTO course (slug, title, summary, published_at)
    VALUES ('java-nhap-mon', 'Java nhập môn', 'Viết chương trình Java đầu tiên, làm quen với kiểu dữ liệu, phương thức, lớp và danh sách.', CURRENT_TIMESTAMP)
    ON CONFLICT (slug) DO NOTHING
    RETURNING id
),
sample (position, slug, title, body, questions) AS (
    VALUES
    (1, 'chuong-trinh-dau-tien', 'Chương trình và kiểu dữ liệu', $md$**Mục tiêu** · Chạy một chương trình Java và chọn kiểu cho biến.

### Khái niệm

Chương trình bắt đầu từ phương thức `main`. Java yêu cầu mỗi biến có kiểu xác định và trình biên dịch kiểm tra kiểu trước khi chạy. Các kiểu hay gặp: `int` cho số nguyên, `double` cho số thực, `boolean` cho đúng sai, `String` cho văn bản.

### Ví dụ

Lưu thành `Main.java` rồi chạy `java Main.java`.

```java
public class Main {
    public static void main(String[] args) {
        String name = "An";
        int correct = 7;
        int total = 10;
        System.out.println(name + ": " + correct + "/" + total);
        System.out.println(correct / total);
        System.out.println((double) correct / total);
    }
}
```

**Kết quả của ví dụ**

```text
An: 7/10
0
0.7
```

Hai số `int` chia nhau cho ra `int`, phần thập phân bị bỏ. Đổi một số sang `double` để giữ phần lẻ.

### Bài thực hành

In tỉ lệ phần trăm `70.0%` từ hai biến có sẵn. Thử viết `correct * 100 / total` và so sánh.

### Lỗi thường gặp

Quên dấu chấm phẩy hoặc viết `string` thay cho `String` khiến chương trình không biên dịch. Đọc số dòng trong thông báo lỗi đầu tiên trước.

### Tóm tắt

Kiểu dữ liệu quyết định phép toán. Cẩn thận với phép chia hai số nguyên.
$md$, $quiz$[
  {
    "prompt": "Phép tính 7 / 10 với hai số int cho kết quả nào?",
    "choices": [
      "0",
      "0.7",
      "1"
    ],
    "correctIndex": 0,
    "explanation": "Phép chia số nguyên bỏ phần thập phân."
  },
  {
    "prompt": "Chương trình Java bắt đầu chạy từ đâu?",
    "choices": [
      "Dòng đầu tiên của tệp",
      "Phương thức được viết sau cùng",
      "Phương thức main"
    ],
    "correctIndex": 2,
    "explanation": "Máy ảo Java tìm và gọi main."
  },
  {
    "prompt": "Kiểu nào phù hợp để lưu \"đã hoàn thành hay chưa\"?",
    "choices": [
      "String",
      "boolean",
      "double"
    ],
    "correctIndex": 1,
    "explanation": "boolean chỉ có hai giá trị true và false."
  }
]$quiz$::jsonb),
    (2, 'dieu-kien-va-lap', 'Rẽ nhánh và vòng lặp', $md$**Mục tiêu** · Kết hợp `if` với `for` để xử lý một dãy số.

### Khái niệm

`for` gồm ba phần: khởi tạo, điều kiện tiếp tục và bước tăng. Vòng lặp kiểm tra điều kiện **trước** mỗi lượt. Toán tử `%` cho số dư, thường dùng để kiểm tra chia hết.

### Ví dụ

```java
public class Main {
    public static void main(String[] args) {
        int sum = 0;
        for (int i = 1; i <= 10; i++) {
            if (i % 3 == 0) {
                sum += i;
                System.out.println("Cộng " + i + ", tổng " + sum);
            }
        }
    }
}
```

**Kết quả của ví dụ**

```text
Cộng 3, tổng 3
Cộng 6, tổng 9
Cộng 9, tổng 18
```

### Bài thực hành

Sửa chương trình để cộng các số chia hết cho 3 **hoặc** 5 trong khoảng từ 1 đến 20. Toán tử hoặc là `||`.

### Lỗi thường gặp

Viết `i < 10` khi muốn tính cả số 10 sẽ thiếu một lượt. Thử với khoảng thật nhỏ, ví dụ từ 1 đến 3, để kiểm tra hai đầu.

### Tóm tắt

Kiểm tra giá trị đầu, giá trị cuối và trường hợp vòng lặp không chạy lần nào.
$md$, $quiz$[
  {
    "prompt": "for (int i = 0; i < 4; i++) chạy mấy lượt?",
    "choices": [
      "3",
      "4",
      "5"
    ],
    "correctIndex": 1,
    "explanation": "i nhận các giá trị 0, 1, 2, 3."
  },
  {
    "prompt": "14 % 5 bằng bao nhiêu?",
    "choices": [
      "2",
      "2.8",
      "4"
    ],
    "correctIndex": 2,
    "explanation": "14 = 5 × 2 + 4, số dư là 4."
  },
  {
    "prompt": "Biến sum phải khai báo ở đâu để giữ tổng qua các lượt?",
    "choices": [
      "Trước vòng lặp",
      "Trong khối if",
      "Trong thân vòng lặp"
    ],
    "correctIndex": 0,
    "explanation": "Khai báo bên trong thân sẽ tạo lại biến ở mỗi lượt."
  }
]$quiz$::jsonb),
    (3, 'lop-va-doi-tuong', 'Lớp và đối tượng', $md$**Mục tiêu** · Gom dữ liệu với hành vi vào một lớp và bảo vệ dữ liệu bên trong.

### Khái niệm

Lớp là bản thiết kế, đối tượng là thứ được tạo từ bản thiết kế bằng `new`. **Hàm khởi tạo** đặt giá trị ban đầu. Trường `private` chỉ truy cập được bên trong lớp, nhờ đó mọi thay đổi phải đi qua phương thức có kiểm tra.

### Ví dụ

```java
public class Main {
    static class Wallet {
        private int balance;

        Wallet(int balance) {
            this.balance = balance;
        }

        boolean pay(int amount) {
            if (amount <= 0 || amount > balance) {
                return false;
            }
            balance -= amount;
            return true;
        }
    }

    public static void main(String[] args) {
        Wallet wallet = new Wallet(100);
        System.out.println(wallet.pay(30) + " " + wallet.balance);
        System.out.println(wallet.pay(500) + " " + wallet.balance);
    }
}
```

**Kết quả của ví dụ**

```text
true 70
false 70
```

`main` đọc được `balance` vì hai phần nằm chung lớp ngoài `Main`. Khi tách `Wallet` ra tệp riêng, bạn cần thêm một phương thức `getBalance()`.

### Bài thực hành

Thêm phương thức `topUp(int amount)` chỉ nhận số dương. Tạo hai ví và xác nhận nạp tiền vào ví này không làm đổi ví kia.

### Lỗi thường gặp

Trong hàm khởi tạo, viết `balance = balance` chỉ gán tham số cho chính nó. `this.balance` chỉ rõ trường của đối tượng.

### Tóm tắt

Giữ trường ở dạng `private` và để phương thức bảo đảm dữ liệu luôn hợp lệ.
$md$, $quiz$[
  {
    "prompt": "Từ khóa nào tạo một đối tượng mới?",
    "choices": [
      "class",
      "this",
      "new"
    ],
    "correctIndex": 2,
    "explanation": "new gọi hàm khởi tạo và trả về đối tượng."
  },
  {
    "prompt": "Vì sao balance nên là private?",
    "choices": [
      "Để mọi thay đổi đi qua phương thức có kiểm tra",
      "Để chương trình chạy nhanh hơn",
      "Để biến không đổi được"
    ],
    "correctIndex": 0,
    "explanation": "private giới hạn truy cập, giá trị vẫn thay đổi được bên trong lớp."
  },
  {
    "prompt": "pay(500) trên ví 70 trả về gì?",
    "choices": [
      "true",
      "false",
      "Báo lỗi biên dịch"
    ],
    "correctIndex": 1,
    "explanation": "Số tiền lớn hơn số dư nên phương thức trả false và giữ nguyên số dư."
  }
]$quiz$::jsonb),
    (4, 'danh-sach-va-map', 'Danh sách và bảng tra', $md$**Mục tiêu** · Lưu nhiều phần tử với `ArrayList` và đếm với `Map`.

### Khái niệm

`List` giữ các phần tử theo thứ tự, truy cập bằng chỉ số từ 0. `Map` lưu cặp khóa và giá trị, mỗi khóa chỉ xuất hiện một lần. `TreeMap` duyệt khóa theo thứ tự tăng dần, `HashMap` không bảo đảm thứ tự.

### Ví dụ

```java
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

public class Main {
    public static void main(String[] args) {
        List<String> votes = new ArrayList<>(List.of("java", "sql", "java"));
        votes.add("git");

        Map<String, Integer> counts = new TreeMap<>();
        for (String vote : votes) {
            counts.merge(vote, 1, Integer::sum);
        }
        System.out.println(votes.size() + " phiếu");
        System.out.println(counts);
    }
}
```

**Kết quả của ví dụ**

```text
4 phiếu
{git=1, java=2, sql=1}
```

`merge` đặt giá trị 1 nếu khóa chưa có, ngược lại cộng thêm 1.

### Bài thực hành

Duyệt `counts.entrySet()` để tìm môn nhiều phiếu nhất. Nếu hai môn bằng phiếu, chương trình của bạn chọn môn nào?

### Lỗi thường gặp

So sánh chuỗi bằng `==` kiểm tra hai biến có trỏ cùng một đối tượng hay không. Dùng `a.equals(b)` để so sánh nội dung. Ngoài ra, `List.of(...)` tạo danh sách không sửa được, nên ví dụ bọc nó trong `new ArrayList<>`.

### Tóm tắt

Cần thứ tự thì dùng `List`, cần tra theo tên thì dùng `Map`.
$md$, $quiz$[
  {
    "prompt": "So sánh nội dung hai chuỗi dùng gì?",
    "choices": [
      "a == b",
      "a.equals(b)",
      "a = b"
    ],
    "correctIndex": 1,
    "explanation": "== so sánh tham chiếu, equals so sánh nội dung."
  },
  {
    "prompt": "Gọi add trên danh sách tạo bởi List.of(\"a\") thì sao?",
    "choices": [
      "Ném UnsupportedOperationException",
      "Thêm thành công",
      "Thay phần tử đầu"
    ],
    "correctIndex": 0,
    "explanation": "List.of tạo danh sách bất biến."
  },
  {
    "prompt": "Phần tử đầu tiên của List có chỉ số nào?",
    "choices": [
      "1",
      "-1",
      "0"
    ],
    "correctIndex": 2,
    "explanation": "Chỉ số trong Java bắt đầu từ 0."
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
