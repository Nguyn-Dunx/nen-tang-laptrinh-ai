// Local Docker demo only. Never run as a Flyway migration or on staging.
import { argon2Sync, randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { labs } from "./python-exercises.mjs";
import { web } from "./pilot-lessons.mjs";
import { python } from "./python-labs.mjs";
import { courses } from "./web-courses.mjs";

const db = "edusky-demo-postgres-1";
function docker(args, input) {
  return execFileSync("docker", args, {
    encoding: "utf8",
    input,
    stdio: ["pipe", "pipe", "pipe"],
  }).trim();
}
const labels = JSON.parse(
  docker(["inspect", db, "--format", "{{json .Config.Labels}}"]),
);
if (
  labels["com.docker.compose.project"] !== "edusky-demo" ||
  labels["com.docker.compose.service"] !== "postgres"
)
  throw Error("Expected local edusky-demo PostgreSQL.");
const folder = new URL("../../.local/", import.meta.url);
const file = new URL("edusky-demo-accounts.json", folder);
mkdirSync(folder, { recursive: true });
const roles = ["LEARNER", "AUTHOR", "ADMIN"];
if (!existsSync(file)) {
  const accounts = roles.map((role) => ({
    role,
    email: role.toLowerCase() + "@edusky.example.test",
    password: randomBytes(18).toString("base64url"),
    salt: randomBytes(16).toString("hex"),
  }));
  writeFileSync(file, JSON.stringify(accounts, null, 2) + "\n", {
    flag: "wx",
    mode: 0o600,
  });
}
const accounts = JSON.parse(readFileSync(file, "utf8"));
const quote = (s) => "'" + s.replaceAll("'", "''") + "'";
function hash(account) {
  const nonce = Buffer.from(account.salt, "hex");
  const digest = argon2Sync("argon2id", {
    message: Buffer.from(account.password),
    nonce,
    parallelism: 1,
    tagLength: 32,
    memory: 19456,
    passes: 2,
  });
  const b64 = (b) => b.toString("base64").replace(/=+$/, "");
  return "$argon2id$v=19$m=19456,t=2,p=1$" + b64(nonce) + "$" + b64(digest);
}
const accountsSql = roles
  .map((role, i) => {
    const a = accounts[i];
    if (
      a.role !== role ||
      a.email !== role.toLowerCase() + "@edusky.example.test"
    )
      throw Error("Invalid local account file");
    return "(" + [a.email, hash(a), role].map(quote).join(",") + ")";
  })
  .join(",\n");
const statements = [
  `BEGIN;
SET LOCAL standard_conforming_strings = on;
CREATE TEMP TABLE demo_user(email text PRIMARY KEY, password_hash text, role text) ON COMMIT DROP;
INSERT INTO demo_user VALUES ${accountsSql};
CREATE TEMP TABLE demo_new_accounts ON COMMIT DROP AS
WITH added AS (
  INSERT INTO account(email,password_hash,role,email_verified_at)
  SELECT email,password_hash,role,now() FROM demo_user ON CONFLICT(email) DO NOTHING
  RETURNING id
) SELECT id FROM added;
DO $$ BEGIN
IF EXISTS (SELECT FROM account a JOIN demo_user d USING(email)
  WHERE a.password_hash<>d.password_hash OR a.role<>d.role) THEN
  RAISE EXCEPTION 'Demo account conflict';
END IF;
END $$;
CREATE TEMP TABLE demo_courses(id bigint PRIMARY KEY) ON COMMIT DROP;`,
];
for (const [slug, title, summary, lang, lessons] of courses) {
  statements.push(`WITH added AS (
 INSERT INTO course(slug,title,summary,published_at)
 VALUES (${quote(slug)},${quote(title)},${quote(summary)},now())
 ON CONFLICT(slug) DO NOTHING RETURNING id
 ) INSERT INTO demo_courses SELECT id FROM added;`);
  lessons.forEach(
    ([key, name, concept, code, exercise, mistake, questions], index) => {
      const markdown = [
        "## " + name,
        concept,
        "### Thử trong trình duyệt",
        "\x60\x60\x60" + lang + "\n" + code + "\n\x60\x60\x60",
        "### Bài thực hành",
        exercise,
        "### Lỗi thường gặp",
        mistake,
      ].join("\n\n");
      const quiz = questions.map(
        ([prompt, choices, correctIndex, explanation]) => ({
          prompt,
          choices,
          correctIndex,
          explanation,
        }),
      );
      statements.push(`WITH added AS (
   INSERT INTO lesson(course_id,slug,title,position,body_markdown,published_at)
   SELECT c.id,${quote(key)},${quote(name)},${index + 1},${quote(markdown)},now()
   FROM course c JOIN demo_courses d USING(id) WHERE c.slug=${quote(slug)} RETURNING id
  ) INSERT INTO lesson_quiz(lesson_id,questions) SELECT id,${quote(JSON.stringify(quiz))}::jsonb FROM added;`);
    },
  );
}
statements.push(`WITH added AS (
 INSERT INTO course(slug,title,summary,published_at)
 VALUES ('web-co-ban','Web cơ bản','Xây nhật ký học tập bằng HTML, CSS và JavaScript qua 20 bài thực hành.',now())
 ON CONFLICT(slug) DO NOTHING RETURNING id
 ) INSERT INTO demo_courses SELECT id FROM added;`);

// Do not overwrite editorial content or silently resequence an existing pilot.
const diagrams = {
  "thao-tac-form": [
    "Nhấn Enter hoặc bấm Lưu",
    "Kiểm tra ô nhập",
    "Xử lý sự kiện submit",
    "Cập nhật nội dung",
  ],
  "du-an-web": [
    "Đọc ghi chú",
    "Kiểm tra khoảng trắng",
    "Thêm vào mảng notes",
    "Vẽ lại danh sách",
  ],
  "kiem-tra-du-lieu": [
    "Đọc mục kế tiếp",
    "Thử đổi sang số nguyên",
    "Bỏ qua mục lỗi hoặc cộng số",
  ],
  "tong-tich-luy": ["Đọc dãy số", "Tạo bảng tổng tiền tố", "Lấy hiệu hai mốc"],
  "du-an-python": [
    "Đọc từng phiên",
    "Tổng hợp theo môn",
    "Sắp xếp tên môn",
    "In báo cáo",
  ],
};
function pilot(slug, lessons, offset) {
  lessons.forEach(
    (
      [
        key,
        title,
        lang,
        concept,
        example,
        task,
        mistake,
        prompt,
        choices,
        correctIndex,
        explanation,
      ],
      index,
    ) => {
      const position = offset + index + 1;
      // HTML inserted into the sandbox with innerHTML cannot execute script tags.
      const parts = example.match(/^([\s\S]+)<script>([\s\S]+)<\/script>$/);
      const code = parts
        ? 'document.querySelector("#preview").innerHTML = ' +
          JSON.stringify(parts[1].trim()) +
          ";\n" +
          parts[2].trim()
        : example;
      const body = [
        "## " + title,
        "### Mục tiêu",
        task,
        "### Khái niệm",
        concept,
        ...(diagrams[key]
          ? ["\x60\x60\x60flow\n" + diagrams[key].join("\n") + "\n\x60\x60\x60"]
          : []),
        "### Ví dụ",
        "\x60\x60\x60" +
          (parts ? "javascript" : lang) +
          "\n" +
          code +
          "\n\x60\x60\x60",
        "### Lỗi thường gặp",
        mistake,
        "### Tóm tắt",
        explanation,
        "### Bài thực hành",
        lang === "python"
          ? "Thử thay một giá trị trong ví dụ rồi dự đoán kết quả. Đối chiếu với chương trình trước khi chuyển sang bài chấm tự động ở cuối trang."
          : "Mở khung thử, quan sát ví dụ gốc rồi thực hiện mục tiêu ở đầu bài. Kiểm tra thêm một trường hợp biên và mô tả sự khác biệt.",
      ].join("\n\n");
      const quiz = JSON.stringify([
        { prompt, choices, correctIndex, explanation },
      ]);
      statements.push(`WITH added AS (
      INSERT INTO lesson(course_id,slug,title,position,body_markdown,published_at)
      SELECT id,${quote(key)},${quote(title)},${position},${quote(body)},now()
      FROM course WHERE slug=${quote(slug)} AND published_at IS NOT NULL
      AND NOT EXISTS (SELECT FROM lesson l WHERE l.course_id=course.id AND l.slug=${quote(key)}) RETURNING id
    ) INSERT INTO lesson_quiz(lesson_id,questions) SELECT id,${quote(quiz)}::jsonb FROM added;
    DO $$ BEGIN
    IF NOT EXISTS (SELECT FROM lesson l JOIN course c ON c.id=l.course_id WHERE c.slug=${quote(slug)}
       AND l.slug=${quote(key)} AND l.position=${position} AND l.published_at IS NOT NULL)
    THEN RAISE EXCEPTION 'Pilot position conflict or missing course'; END IF;
    END $$;`);
    },
  );
}
pilot("web-co-ban", web, 0);
pilot(
  "python-co-ban",
  python.map(([key, title, ...row]) => [key, title, "python", ...row]),
  6,
);

for (const [
  lesson,
  title,
  difficulty,
  statement,
  starter,
  solution,
  examples,
  hidden,
] of labs) {
  const rows = [...examples, ...hidden].map(
    ([input, output], i) =>
      `(${i + 1},${quote(input)},${quote(output)},${i < examples.length})`,
  );
  statements.push(`WITH added AS (
   INSERT INTO exercise(lesson_id,title,language,difficulty,statement_md,starter_code,grading_type,max_score)
   SELECT l.id,${quote(title)},'python',${quote(difficulty)},${quote(statement)},${quote(starter)},'OUTPUT_MATCH',100
   FROM lesson l JOIN course c ON c.id=l.course_id
   WHERE c.slug='python-co-ban' AND l.slug=${quote(lesson)}
     AND NOT EXISTS(SELECT 1 FROM exercise e WHERE e.lesson_id=l.id)
   RETURNING id
 ), reference AS (
   INSERT INTO exercise_reference_solution(exercise_id,language,source_code)
   SELECT id,'python',${quote(solution)} FROM added
 )
 INSERT INTO test_case(exercise_id,position,stdin,expected_output,is_public,weight)
 SELECT id,t.pos,t.input,t.output,t.visible,1 FROM added CROSS JOIN (VALUES ${rows.join(",")}) t(pos,input,output,visible);`);
}
statements.push(`INSERT INTO course_author_assignment(course_id,author_id,assigned_by)
 SELECT c.id,a.id,m.id FROM course c CROSS JOIN account a CROSS JOIN account m
 WHERE ((c.slug='python-co-ban' AND a.id IN (SELECT id FROM demo_new_accounts))
        OR c.id IN (SELECT id FROM demo_courses))
 AND a.email='author@edusky.example.test' AND m.email='admin@edusky.example.test'
 ON CONFLICT DO NOTHING;
UPDATE course SET study_level='BEGINNER' WHERE id IN (SELECT id FROM demo_courses);
${readFileSync(new URL("../../backend/src/main/resources/db/careers/R__career_library.sql", import.meta.url), "utf8")}
SELECT count(*) AS new_courses FROM demo_courses;
COMMIT;`);
try {
  console.log(
    docker(
      [
        "exec",
        "-i",
        db,
        "sh",
        "-c",
        'psql -X -q -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"',
      ],
      statements.join("\n"),
    ),
  );
  console.log("Local sign-ins saved in .local/edusky-demo-accounts.json");
} catch (error) {
  console.error(
    "Seed rolled back. Check migrations, existing courses and local account ownership.",
  );
  console.error(
    error.stderr
      ?.split("\n")
      .find((line) => line.startsWith("ERROR:"))
      ?.split("DETAIL:")[0],
  );
  process.exitCode = 1;
}
