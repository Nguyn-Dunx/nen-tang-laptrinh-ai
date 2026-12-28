// Only local accounts, via the same two-person workflow used in the UI.
import { request } from "@playwright/test";
import { readFile } from "node:fs/promises";
const origin = "http://127.0.0.1:3000";
const accounts = JSON.parse(
  await readFile(
    new URL("../../.local/edusky-demo-accounts.json", import.meta.url),
    "utf8",
  ),
);
const articles = [
  [
    "kiem-tra-bien",
    "Ba con số giúp bạn tìm ra lỗi ở dấu bằng",
    "Python",
    ["Python", "Kiểm thử"],
    "Một hàm tính mục tiêu học tập có thể đúng với 29 và 31 phút nhưng lại sai ở phút thứ 30.",
    `## Câu hỏi nằm ở đúng phút thứ 30

Giả sử ứng dụng đánh dấu đạt mục tiêu khi bạn học **ít nhất 30 phút**. Người viết hàm dùng điều kiện sau.

\`\`\`python
def reached(minutes):
    return minutes > 30
\`\`\`

Chạy với 10 và 60, bạn đều thấy kết quả như mong muốn. Cả hai ca thử này đều không phân biệt được hai cách viết > và >=.

## Chọn dữ liệu để phân biệt hai giả thuyết

| Số phút | Kỳ vọng | Kết quả hiện tại |
| --- | --- | --- |
| 29 | Chưa đạt | Chưa đạt |
| 30 | Đạt | Chưa đạt |
| 31 | Đạt | Đạt |

Thay dấu so sánh bằng >= rồi giữ lại cả ba ca kiểm thử. Lần tới khi thay đổi mục tiêu, hãy tính ba giá trị này từ chính ngưỡng thay vì ghi cứng.

## Thử thêm một trường hợp

Nếu mục tiêu là 0 phút, bạn muốn đánh dấu hoàn thành hay báo cấu hình sai? Đây là quyết định nghiệp vụ. Hãy viết kỳ vọng trước khi sửa hàm.

[Thử bài kiểm thử biên](/courses/python-co-ban/lessons/kiem-thu)`,
  ],
  [
    "doc-loi-python",
    "Đọc traceback Python từ đâu?",
    "Python",
    ["Python", "Debug"],
    "Tìm nguyên nhân của ValueError bằng một đầu vào nhỏ, sau đó quyết định khi nào nên bắt ngoại lệ.",
    `## Bắt đầu từ dòng cuối

Bạn nhập thời lượng buổi học là 15 phút. Chương trình lại dừng ở dòng chuyển kiểu.

\`\`\`python
raw = "15 phút"
minutes = int(raw)
\`\`\`

Dòng cuối cho biết loại lỗi là **ValueError**. Dòng phía trên dẫn bạn tới biểu thức int(raw). In repr(raw) để thấy chính xác dữ liệu, kể cả dấu cách và ký tự xuống dòng.

## Thu nhỏ dữ liệu

Thử lần lượt "15", " 15 " và "15 phút". Hai chuỗi đầu hợp lệ. Phần đơn vị trong chuỗi cuối khiến phép chuyển kiểu thất bại. Nếu giao diện đã ghi đơn vị ngay cạnh ô nhập, hãy yêu cầu người dùng chỉ nhập số.

## Giữ thông báo có ích

Chỉ bắt ValueError quanh phép đổi kiểu. Nhắc người dùng nhập lại và giữ nguyên dữ liệu để họ sửa. Tránh đổi mọi đầu vào sai thành số 0 vì cách đó làm sai báo cáo tổng thời lượng.

[Học cách xử lý đầu vào](/courses/python-co-ban/lessons/kiem-tra-du-lieu)`,
  ],
  [
    "css-chieu-rong",
    "Vì sao một thẻ rộng 100% vẫn tràn màn hình?",
    "Web",
    ["CSS", "Layout"],
    "Dùng một ví dụ 300 pixel để đọc Box Model thay vì thử xóa từng thuộc tính CSS.",
    `## Đếm cả phần viền

Một thẻ có chiều rộng 300px, padding hai bên 16px và đường viền 2px. Với content-box, tổng bề ngang là 336px. Nếu phần tử cha chỉ rộng 300px, thanh cuộn ngang sẽ xuất hiện.

\`\`\`css
article {
  box-sizing: border-box;
  width: 100%;
  padding: 16px;
  border: 2px solid navy;
}
\`\`\`

Khi dùng border-box, trình duyệt trừ khoảng đệm và viền khỏi vùng nội dung. Với ví dụ này bạn còn lại 264px để hiển thị chữ.

## Nếu vẫn còn tràn

Mở DevTools, chọn thẻ rộng nhất rồi xem kích thước thực trong Box Model. Kiểm tra cả ảnh lớn, chuỗi dài và chiều rộng tối thiểu của phần tử con. Margin vẫn nằm ngoài khung.

[So sánh hai chế độ ngay trong bài học](/courses/web-co-ban/lessons/khoang-cach)`,
  ],
  [
    "su-kien-form",
    "Một biểu mẫu nên nghe click hay submit?",
    "Web",
    ["JavaScript", "DOM"],
    "Cùng thử gửi một ghi chú bằng chuột và bàn phím để chọn đúng nơi đặt trình xử lý.",
    `## Người học có nhiều cách gửi

Nút Lưu là một cách hoàn thành biểu mẫu. Trong nhiều tình huống bạn cũng có thể nhấn Enter trong ô nhập. Hãy đặt xử lý tại form để giữ một luồng kiểm tra chung.

\`\`\`javascript
const form = document.querySelector("form");
form.addEventListener("submit", event => {
  event.preventDefault();
  const note = form.elements[0].value.trim();
  if (note) console.log(note);
});
\`\`\`

Đoạn code giả định trường đầu tiên là ô ghi chú. Khi biểu mẫu có thêm trường, hãy dùng tên trường để truy cập đúng dữ liệu.

## Thử ba lần

1. Bấm Lưu với một ghi chú hợp lệ.
2. Nhấn Enter khi con trỏ đang nằm trong ô.
3. Nhập toàn khoảng trắng.

Hai lần đầu cần tạo đúng một ghi chú mỗi lần. Lần cuối không nên tạo dòng trống. Nếu thấy hai ghi chú giống nhau, kiểm tra xem có hai listener cùng lưu dữ liệu hay không.

[Mở bài xử lý biểu mẫu](/courses/web-co-ban/lessons/thao-tac-form)`,
  ],
  [
    "hoc-voi-goi-y",
    "Khi nào nên hỏi gia sư thay vì nộp lại?",
    "Cách học",
    ["Python", "Debug"],
    "Một mẫu câu hỏi ngắn để nhận được gợi ý sát lỗi mà vẫn tự viết lời giải.",
    `## Giữ lại một ví dụ nhỏ

Khi bài tính tổng từ 1 đến n trả Wrong Answer, hãy thử n bằng 1 rồi 3. Với n bằng 3, kết quả mong đợi là 6. Nếu nhận được 3, hãy ghi lại các giá trị vòng lặp thực sự đi qua.

## Nói rõ điều bạn đã thử

> Mình muốn cộng từ 1 tới 3. Chương trình in 3, mình dự đoán là 6. Mình đã kiểm tra biến tổng khởi tạo bằng 0. Hãy gợi ý cách kiểm tra điểm dừng của vòng lặp.

Bổ sung đoạn mã liên quan sau khi đã loại bỏ thông tin riêng. Nếu có dữ liệu chạy thử, chỉ đưa ví dụ công khai. Đừng dán API key hay mật khẩu.

## Kiểm tra lại nhận định

Viết dự đoán trước khi chạy. Dùng nút chạy thử để xem từng ví dụ công khai. Nộp chính thức khi bạn giải thích được vì sao cách sửa có tác dụng. Bậc gợi ý dựa trên kết quả chấm của chính bạn.

[Ôn vòng lặp Python](/courses/python-co-ban/lessons/vong-lap)`,
  ],
];
const sessions = [];
async function session(role) {
  const { email, password } = accounts.find((a) => a.role === role);
  const ctx = await request.newContext({
    baseURL: origin,
    extraHTTPHeaders: { Origin: origin },
  });
  sessions.push(ctx);
  async function call(path, data) {
    const headers = {};
    if (data) {
      const csrf = await call("/auth/csrf");
      headers[csrf.headerName] = csrf.token;
    }
    const res = await ctx.fetch("/api/v1" + path, {
      method: data ? "POST" : "GET",
      headers,
      data,
      maxRedirects: 0,
    });
    if (!res.ok()) throw Error(path + " HTTP " + res.status());
    return res.status() === 204 ? null : res.json();
  }
  await call("/auth/login", { email, password });
  return call;
}
try {
  const author = await session("AUTHOR"),
    admin = await session("ADMIN");
  const existing = await admin("/author/blog");
  for (const [slug, title, category, tags, summary, markdown] of articles) {
    if (existing.some((d) => d.slug === slug)) {
      console.log("Giữ nguyên", slug);
      continue;
    }
    const d = await author("/author/blog", {
      slug,
      article: {
        title,
        category,
        tags,
        summary,
        markdown,
        byline: "Ban biên tập EduSky",
      },
    });
    const review = await author("/author/blog/" + d.id + "/submit", {
      revision: d.revision,
    });
    await admin("/admin/blog/" + d.id + "/decision", {
      revision: review.revision,
      approve: true,
    });
    console.log("Xuất bản", slug);
  }
} finally {
  await Promise.all(sessions.map((s) => s.dispose()));
}
