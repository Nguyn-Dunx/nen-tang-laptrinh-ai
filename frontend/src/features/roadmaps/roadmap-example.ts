import type { RoadmapDraft } from "./roadmap-model";

export const roadmapExample: RoadmapDraft = {
  version: 1,
  title: "Lộ trình phát triển phần mềm",
  nodes: [
    {
      id: "logic",
      level: "Beginner",
      title: "Tư duy lập trình",
      description:
        "Chia bài toán thành các bước nhỏ, diễn đạt bằng luồng điều khiển và kiểm tra kết quả qua ví dụ.",
      courseSlug: "",
    },
    {
      id: "web",
      level: "Foundation",
      title: "Nền tảng Web",
      description:
        "Tạo một trang Web với HTML có ngữ nghĩa, CSS responsive và tương tác JavaScript.",
      courseSlug: "",
    },
    {
      id: "python",
      level: "Foundation",
      title: "Python cơ bản",
      description:
        "Viết chương trình với biến, điều kiện, vòng lặp, hàm và cấu trúc dữ liệu cơ bản.",
      courseSlug: "python-co-ban",
    },
    {
      id: "frontend",
      level: "Intermediate",
      title: "Ứng dụng Frontend",
      description:
        "Xây giao diện có nhiều trạng thái, kết nối API và kiểm thử các luồng người dùng.",
      courseSlug: "",
    },
    {
      id: "data",
      level: "Intermediate",
      title: "Dữ liệu & API",
      description:
        "Thiết kế dữ liệu quan hệ, truy vấn SQL và hợp đồng HTTP cho ứng dụng.",
      courseSlug: "",
    },
    {
      id: "delivery",
      level: "Advanced",
      title: "Tích hợp & triển khai",
      description:
        "Đưa một tính năng qua kiểm thử tự động, triển khai và theo dõi lỗi trong vận hành.",
      courseSlug: "",
    },
    {
      id: "design",
      level: "Senior",
      title: "Thiết kế hệ thống",
      description:
        "Đánh đổi giữa độ tin cậy, hiệu năng và chi phí khi chọn kiến trúc phù hợp.",
      courseSlug: "",
    },
  ],
  edges: [
    { from: "logic", to: "web" },
    { from: "logic", to: "python" },
    { from: "web", to: "frontend" },
    { from: "python", to: "data" },
    { from: "frontend", to: "delivery" },
    { from: "data", to: "delivery" },
    { from: "delivery", to: "design" },
  ],
};
