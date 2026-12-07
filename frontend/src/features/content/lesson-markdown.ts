export const LESSON_TITLE_LIMIT = 200;
export const LESSON_MARKDOWN_LIMIT = 50_000;

export type LessonText = { title: string; bodyMarkdown: string };

export function lessonTextError({ title, bodyMarkdown }: LessonText) {
  if (!title.trim()) return "Nhập tiêu đề.";
  if (Array.from(title.trim()).length > LESSON_TITLE_LIMIT)
    return "Tiêu đề tối đa 200 ký tự.";
  if (!bodyMarkdown.trim()) return "Nhập nội dung Markdown.";
  if (Array.from(bodyMarkdown).length > LESSON_MARKDOWN_LIMIT)
    return "Nội dung tối đa 50.000 ký tự.";
  return null;
}

export async function readLessonMarkdown(file: File): Promise<LessonText> {
  if (!/\.(md|markdown|txt)$/i.test(file.name))
    throw new Error("Chọn tệp Markdown hoặc văn bản (.md, .markdown, .txt).");
  if (file.size > LESSON_MARKDOWN_LIMIT * 4 + LESSON_TITLE_LIMIT * 4 + 8)
    throw new Error("Tệp vượt quá giới hạn của một bài học.");
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(
      await file.arrayBuffer(),
    );
  } catch {
    throw new Error("Chưa đọc được tệp. Hãy chọn tệp văn bản mã hóa UTF-8.");
  }
  const heading = /^#[ \t]+([^\r\n]+)\r?\n(?:\r?\n)?/.exec(text);
  const lesson = {
    title: (heading?.[1] ?? file.name.replace(/\.[^.]+$/, "")).trim(),
    bodyMarkdown: heading ? text.slice(heading[0].length) : text,
  };
  if (text.includes("\0"))
    throw new Error("Tệp phải chứa văn bản Markdown hợp lệ.");
  const error = lessonTextError(lesson);
  if (error) throw new Error(error);
  return lesson;
}

export function lessonMarkdownDownload({ title, bodyMarkdown }: LessonText) {
  const heading = title.trim().replace(/[\r\n]+/g, " ");
  const slug = heading
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
  return {
    name: `${slug || "bai-hoc"}.md`,
    text: `# ${heading}\n\n${bodyMarkdown}`,
  };
}
