// Local Docker demo only. Never run as a Flyway migration or on staging.
import { argon2Sync, randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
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
statements.push(`INSERT INTO course_author_assignment(course_id,author_id,assigned_by)
 SELECT c.id,a.id,m.id FROM course c CROSS JOIN account a CROSS JOIN account m
 WHERE ((c.slug='python-co-ban' AND a.id IN (SELECT id FROM demo_new_accounts))
        OR c.id IN (SELECT id FROM demo_courses))
 AND a.email='author@edusky.example.test' AND m.email='admin@edusky.example.test'
 ON CONFLICT DO NOTHING;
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
