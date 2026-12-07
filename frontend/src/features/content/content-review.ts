import { lessonTextError, type LessonText } from "./lesson-markdown";

export const contentKinds = {
  LESSON: {
    label: "Bài học",
    template:
      "## Mục tiêu\n\n## Khái niệm\n\n## Ví dụ\n\n## Lỗi thường gặp\n\n## Tóm tắt\n\n## Quiz\n\n## Bài tập\n",
  },
  COURSE: {
    label: "Khóa học",
    template:
      "## Tóm tắt\n\n## Đối tượng học\n\n## Yêu cầu đầu vào\n\n## Kết quả học tập\n\n## Danh sách bài học\n",
  },
  BLOG: {
    label: "Bài blog",
    template: "## Tóm tắt\n\n## Nội dung\n\n## Tài liệu tham khảo\n",
  },
  EXERCISE: {
    label: "Bài tập",
    template:
      "## Khóa và bài học liên quan\n\n## Đề bài\n\n## Đầu vào và đầu ra\n\n## Ví dụ công khai\n\n## Mã khởi đầu\n\n## Ràng buộc\n",
  },
  TEST_CASES: {
    label: "Bộ test case",
    template:
      "## Bài tập liên quan\n\n## Test công khai\n\n## Test ẩn (chỉ gửi quản trị viên)\n",
  },
} as const;

export type ContentKind = keyof typeof contentKinds;
export type ReviewContent = LessonText & {
  kind: ContentKind;
  reference: string;
};

export function isContentKind(value: unknown): value is ContentKind {
  return typeof value === "string" && Object.hasOwn(contentKinds, value);
}

function readReviewFile(text: string, format: string, invalid: string) {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(invalid);
  }
  if (
    !data ||
    typeof data !== "object" ||
    !("format" in data) ||
    data.format !== format ||
    !("content" in data)
  )
    throw new Error(invalid);
  const item = data.content;
  if (
    !item ||
    typeof item !== "object" ||
    !("kind" in item) ||
    !isContentKind(item.kind) ||
    !("reference" in item) ||
    typeof item.reference !== "string" ||
    item.reference.length > 200 ||
    !("title" in item) ||
    typeof item.title !== "string" ||
    !("bodyMarkdown" in item) ||
    typeof item.bodyMarkdown !== "string"
  )
    throw new Error(invalid);
  const content = {
    kind: item.kind,
    reference: item.reference,
    title: item.title,
    bodyMarkdown: item.bodyMarkdown,
  };
  const error = lessonTextError(content);
  if (error) throw new Error(error);
  return { data, content };
}

export function parseReviewPackage(text: string): ReviewContent {
  return readReviewFile(
    text,
    "edusky-content-review-v1",
    "Chọn gói gửi duyệt EduSky được tải từ Bàn biên soạn.",
  ).content;
}

export function parseReviewFeedback(text: string) {
  const invalid = "Chọn tệp phản hồi EduSky từ quản trị viên.";
  const { data, content } = readReviewFile(
    text,
    "edusky-content-feedback-v1",
    invalid,
  );
  if (
    !("decision" in data) ||
    (data.decision !== "APPROVE" && data.decision !== "REQUEST_CHANGES") ||
    !("comment" in data) ||
    typeof data.comment !== "string" ||
    data.comment.length > 2500
  )
    throw new Error(invalid);
  return { content, decision: data.decision, comment: data.comment };
}
