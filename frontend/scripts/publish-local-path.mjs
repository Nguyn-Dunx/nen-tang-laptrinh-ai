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
// Follow the learning milestones, not every individual page in the course.
const pilots = [
  {
    slug: "web-nhat-ky",
    title: "Web · Tự làm nhật ký học tập",
    description:
      "Từ cấu trúc HTML đến một ứng dụng ghi chú có thể thao tác bằng bàn phím.",
    course: "web-co-ban",
    milestones: [
      [
        "bai-viet",
        "Viết trang đầu tiên",
        "Đặt tiêu đề và chia đoạn cho nhật ký.",
      ],
      ["nhan-truong", "Biểu mẫu", "Nối nhãn với ô nhập và thử bằng bàn phím."],
      ["khoang-cach", "Bố cục CSS", "Tính đúng chiều rộng thẻ nhật ký."],
      ["luoi", "Lưới thích ứng", "Thử thay đổi chiều rộng khung xem trước."],
      ["loc-bai", "Lọc dữ liệu", "Đếm những ngày có hoạt động."],
      [
        "thao-tac-form",
        "Sự kiện gửi",
        "Ghi nhận ghi chú mà không tải lại trang.",
      ],
      [
        "ve-danh-sach",
        "Hiển thị ghi chú",
        "Tạo danh sách hiển thị văn bản an toàn.",
      ],
      [
        "du-an-web",
        "Nhật ký cá nhân",
        "Kết hợp dữ liệu, sự kiện và giao diện. Thử xóa một ghi chú.",
      ],
    ],
    questions: [
      ["Thẻ nào tạo một liên kết?", 1, "<p>", "<a>", "<ul>"],
      [
        "Thuộc tính CSS nào tạo khoảng cách bên trong?",
        0,
        "padding",
        "margin",
        "gap",
      ],
      ["Phương thức nào lọc một mảng?", 2, "push", "join", "filter"],
      ["Sự kiện gửi form tên là gì?", 1, "load", "submit", "focus"],
      [
        "Ghi văn bản thuần vào phần tử bằng gì?",
        0,
        "textContent",
        "innerHTML",
        "outerHTML",
      ],
    ],
  },
  {
    slug: "python-thuc-hanh",
    title: "Python · Từ dòng lệnh đến báo cáo học tập",
    description:
      "Luyện nhập liệu, giải bài tập có chấm tự động rồi tổng hợp báo cáo theo môn.",
    course: "python-co-ban",
    milestones: [
      [
        "xin-chao-python",
        "Chạy dòng đầu tiên",
        "Dùng print và kiểm tra kết quả đầu ra.",
      ],
      [
        "nhap-va-chuyen-kieu",
        "Nhập liệu",
        "Chuyển chuỗi nhập từ bàn phím thành số.",
      ],
      ["dieu-kien", "Rẽ nhánh", "Xử lý trường hợp biên của điều kiện."],
      [
        "vong-lap",
        "Luyện vòng lặp",
        "Chạy thử với test công khai và nộp bài để nhận Accepted.",
        true,
      ],
      ["ham-co-ban", "Tách hàm", "Viết hàm trả kết quả có thể tái sử dụng."],
      [
        "dem-theo-mon",
        "Tích lũy theo môn",
        "Gom số phút của các buổi học bằng dict.",
      ],
      [
        "kiem-thu",
        "Kiểm thử biên",
        "Kiểm tra các giá trị sát ngưỡng mục tiêu.",
      ],
      [
        "du-an-python",
        "Báo cáo học tập",
        "Hoàn thiện hàm báo cáo và kiểm tra dữ liệu trùng.",
      ],
    ],
    questions: [
      ["Lệnh nào in lời chào?", 0, "print('Chào')", "input()", "return"],
      ["int('7') + 2 trả về gì?", 2, "72", "Lỗi", "9"],
      ["Dãy range(3) có bao nhiêu số?", 1, "2", "3", "4"],
      ["Kiểu nào lưu các cặp khóa và giá trị?", 2, "set", "list", "dict"],
      [
        "Để kiểm tra điều kiện n >= 5 tại biên cần thử gì?",
        1,
        "0 và 10",
        "4, 5 và 6",
        "6 và 7",
      ],
    ],
  },
];
async function publish({ course, milestones, questions, ...info }, existing) {
  const current = existing.find((p) => p.slug === info.slug);
  if (current) {
    if (!current.publishedRevision)
      throw Error("Đã có bản nháp, hãy kiểm tra trong Admin: " + info.slug);
    console.log("Giữ bản đã xuất bản:", info.slug);
    return;
  }
  const nodes = [];
  for (const [lessonSlug, title, description, exercise] of milestones) {
    const url = "/courses/" + course + "/lessons/" + lessonSlug;
    await call(url);
    let resource = { type: "LESSON", courseSlug: course, lessonSlug };
    if (exercise) {
      const result = await call(url + "/exercises");
      const first = (result.items ?? result)[0];
      if (!first?.id) throw Error("Chưa có bài tập cho " + lessonSlug);
      resource = { type: "EXERCISE", exerciseId: first.id };
    }
    const position = nodes.length;
    const level = [
      "BEGINNER",
      "FOUNDATION",
      "FOUNDATION",
      "INTERMEDIATE",
      "INTERMEDIATE",
      "ADVANCED",
      "ADVANCED",
      "SENIOR",
    ][position];
    nodes.push({
      id: lessonSlug,
      title,
      description,
      level,
      position,
      resource,
      durationMinutes: position === 7 ? 45 : exercise ? 25 : 15,
    });
  }
  const edges = [
    [0, 1],
    [0, 2],
    [1, 3],
    [2, 4],
    [3, 5],
    [4, 6],
    [5, 7],
    [6, 7],
  ].map(([i, j]) => ({ fromNodeId: nodes[i].id, toNodeId: nodes[j].id }));
  const placement = questions.map(([prompt, correct, ...labels], i) => ({
    id: "q" + i,
    prompt,
    correctChoiceId: "a" + correct,
    choices: labels.map((label, j) => ({ id: "a" + j, label })),
  }));
  const base = "/admin/learning-paths";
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
  await call("/auth/login", "POST", {
    email: admin.email,
    password: admin.password,
  });
  const existing = [];
  for (let page = 0; ; page++) {
    const result = await call("/admin/learning-paths?page=" + page);
    existing.push(...result.items);
    if (existing.length >= result.totalElements || !result.items.length) break;
  }
  for (const pilot of pilots) await publish(pilot, existing);
} finally {
  await context.dispose();
}
