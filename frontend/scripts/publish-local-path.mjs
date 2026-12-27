// Local pilot only. Run from frontend after starting the local Web proxy and API.
import { request } from "@playwright/test";
import { readFile } from "node:fs/promises";

const origin = "http://127.0.0.1:3000";
const accounts = JSON.parse(
  await readFile(
    new URL("../../.local/edusky-demo-accounts.json", import.meta.url),
    "utf8",
  ),
);
const admin = accounts.find((a) => a.role === "ADMIN");
if (!admin) throw new Error("Thiếu tài khoản Admin local");
const context = await request.newContext({
  baseURL: origin,
  extraHTTPHeaders: { Origin: origin },
});
async function call(path, method = "GET", data) {
  const headers = {};
  if (method !== "GET") {
    const csrf = await call("/auth/csrf");
    headers[csrf.headerName] = csrf.token;
  }
  const response = await context.fetch("/api/v1" + path, {
    method,
    data,
    headers,
    maxRedirects: 0,
  });
  if (!response.ok())
    throw new Error(method + " " + path + " HTTP " + response.status());
  return response.status() === 204 ? null : response.json();
}
const info = {
  slug: "lap-trinh-web-va-python",
  title: "Từ dòng mã đầu tiên đến ứng dụng Web",
  description:
    "Thử sức với Python và Web, rồi tìm hiểu cách trình duyệt trao đổi dữ liệu với máy chủ.",
};
const nodes = [
  [
    "start",
    "BEGINNER",
    "Chạy dòng mã đầu tiên",
    "In một lời chào và quan sát kết quả.",
    "python-co-ban",
    "xin-chao-python",
  ],
  [
    "web",
    "FOUNDATION",
    "Dựng trang HTML",
    "Tạo cấu trúc trang với tiêu đề và đoạn văn.",
    "html-nhap-mon",
    "cau-truc",
  ],
  [
    "python",
    "FOUNDATION",
    "Nhập dữ liệu với Python",
    "Nhận dữ liệu từ bàn phím và chuyển chuỗi thành số.",
    "python-co-ban",
    "nhap-va-chuyen-kieu",
  ],
  [
    "events",
    "INTERMEDIATE",
    "Xử lý sự kiện",
    "Thay đổi nội dung trang khi người dùng nhấn nút.",
    "javascript-can-ban",
    "su-kien",
  ],
  [
    "functions",
    "INTERMEDIATE",
    "Viết hàm Python",
    "Tách logic xử lý thành hàm có tham số và giá trị trả về.",
    "python-co-ban",
    "ham-co-ban",
  ],
  [
    "http",
    "ADVANCED",
    "Giao tiếp qua HTTP",
    "Đọc một yêu cầu từ trình duyệt và phản hồi từ máy chủ.",
    "http-va-rest-api",
    "yeu-cau-va-phan-hoi",
  ],
  [
    "rest",
    "SENIOR",
    "Thiết kế API",
    "Chọn tài nguyên và đường dẫn cho một API REST.",
    "http-va-rest-api",
    "thiet-ke-rest",
  ],
].map(([id, level, title, description, courseSlug, lessonSlug], position) => ({
  id,
  level,
  title,
  description,
  position,
  resource: { type: "LESSON", courseSlug, lessonSlug },
}));
const edges = [
  "start web",
  "start python",
  "web events",
  "python functions",
  "events http",
  "functions http",
  "http rest",
].map((pair) => {
  const [fromNodeId, toNodeId] = pair.split(" ");
  return { fromNodeId, toNodeId };
});
const placement = [
  [
    "Lệnh nào in lời chào trong Python?",
    0,
    'print("Chào")',
    "input()",
    "return",
  ],
  ["Thẻ HTML nào tạo một liên kết?", 1, "<p>", "<a>", "<ul>"],
  ["Biểu thức int('7') + 2 trả về gì?", 2, "72", "Lỗi", "9"],
  [
    "Sự kiện nào thường dùng khi người dùng nhấn nút?",
    1,
    "load",
    "click",
    "input",
  ],
  [
    "Phương thức HTTP nào dùng để đọc một tài nguyên?",
    0,
    "GET",
    "DELETE",
    "PATCH",
  ],
].map(([prompt, correct, ...labels], i) => ({
  id: "q" + i,
  prompt,
  correctChoiceId: "a" + correct,
  choices: labels.map((label, j) => ({ id: "a" + j, label })),
}));
async function publish() {
  await call("/auth/login", "POST", {
    email: admin.email,
    password: admin.password,
  });
  const base = "/admin/learning-paths";
  if ((await call(base)).totalElements > 0) {
    console.log("Đã có lộ trình. Giữ nguyên bản hiện tại.");
    return;
  }
  for (const n of nodes)
    await call(
      "/courses/" + n.resource.courseSlug + "/lessons/" + n.resource.lessonSlug,
    );
  const draft = await call(base, "POST", info);
  const url = base + "/" + draft.id;
  const saved = await call(url + "/draft", "PUT", {
    title: info.title,
    description: info.description,
    nodes,
    edges,
    placement,
    revision: draft.revision,
  });
  const path = await call(url + "/publication", "POST", {
    revision: saved.revision,
  });
  console.log(path.slug, path.nodes.length, path.hasPlacement);
}
try {
  await publish();
} finally {
  await context.dispose();
}
