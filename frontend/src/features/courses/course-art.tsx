import Image from "next/image";
import type { CourseSummary } from "@/lib/catalog";

// Three columns, four rows in /sky/subjects.png. Each cell is 512 × 256.
const subjects = [
  "python",
  "html",
  "javascript",
  "css",
  "sql",
  "java",
  "git",
  "linux",
  "http",
  "algorithm",
  "data",
  "code",
] as const;
type CourseIdentity = Pick<CourseSummary, "title" | "slug">;
export function subject(course: CourseIdentity) {
  if (course.slug === "nghe-frontend") return "javascript";
  if (course.slug === "nghe-devops") return "linux";
  if (course.slug === "web-co-ban") return "html";
  const text = course.slug + " " + course.title;
  if (/thuat-toan|thuật toán/i.test(text)) return "algorithm";
  if (/xu-ly-du-lieu|xử lý dữ liệu/i.test(text)) return "data";
  return (
    subjects.find((key) => new RegExp("\\b" + key + "\\b", "i").test(text)) ??
    "code"
  );
}

export function CourseArt({ course }: { course: CourseIdentity }) {
  const type = subject(course);
  const index = subjects.indexOf(type);
  return (
    <div className={"study-art art-" + type} aria-hidden="true">
      <div className="subject-tile">
        <Image
          src="/sky/subjects.png"
          alt=""
          width={1536}
          height={1024}
          sizes="(max-width: 720px) 100vw, 1200px"
          style={{
            left: -100 * (index % 3) + "%",
            top: -100 * Math.floor(index / 3) + "%",
          }}
        />
      </div>
    </div>
  );
}
