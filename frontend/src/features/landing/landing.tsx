"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Check,
  ArrowRight,
  ArrowUpRight,
  RotateCcw,
  Play,
  ChevronRight,
  ChevronLeft,
  Map,
  Terminal,
} from "lucide-react";
import Link from "next/link";
import { useState, useRef, type CSSProperties } from "react";
import { ErrorState, LoadingState } from "@/components/feedback";
import { SiteFooter } from "@/components/site-footer";
import { useAuth } from "@/features/auth/use-auth";
import Image from "next/image";
import { CourseArt } from "@/features/courses/course-art";
import { CatalogItem } from "@/features/courses/course-catalog";
import { learningQueries } from "@/features/learning/learning-api";
import {
  catalogQueries,
  coursePath,
  lessonPath,
  type CourseSummary,
} from "@/lib/catalog";
import { SkyEffects, type Cue } from "./sky-effects";
import sky from "./sky-effects.module.css";
import { WelcomeScreen } from "./welcome-screen";
import s from "./landing.module.css";

const colors = [
  ["Vàng", "#ffbf40"],
  ["Xanh ngọc", "#69dbc1"],
  ["Tím", "#b49bff"],
  ["Cam", "#ff8461"],
];
function CssLab() {
  const eyes = useRef<HTMLDivElement>(null);
  function look(x: number, y: number) {
    const robot = eyes.current;
    if (!robot) return;
    robot.style.setProperty("--eye-x", x + "px");
    robot.style.setProperty("--eye-y", y + "px");
  }
  const [color, setColor] = useState(colors[0][1]);
  const [radius, setRadius] = useState(28);
  const [angle, setAngle] = useState(-8);
  const valid = /^#[a-f0-9]{6}$/i.test(color);
  const steps = [
    color.toLowerCase() === colors[2][1],
    radius === 50,
    angle === 15,
  ];
  const done = steps.filter(Boolean).length;
  const css: CSSProperties = {
    backgroundColor: valid ? color : "#fff",
    borderRadius: radius + "px",
    transform: "rotate(" + angle + "deg)",
  };
  return (
    <section
      className={s.lab}
      aria-label="Thử viết CSS"
      onPointerMove={(event) => {
        if (event.pointerType !== "mouse" || !eyes.current) return;
        const b = eyes.current.getBoundingClientRect();
        const dx = event.clientX - b.left - b.width / 2,
          dy = event.clientY - b.top - b.height / 2;
        const d = Math.max(80, Math.hypot(dx, dy));
        look((9 * dx) / d, (6 * dy) / d);
      }}
      onPointerLeave={() => look(0, 0)}
    >
      <div className={s.head}>
        <strong>robot.css</strong>
        <button
          onClick={() => {
            setColor(colors[0][1]);
            setRadius(28);
            setAngle(-8);
          }}
        >
          <RotateCcw size={15} /> Đặt lại
        </button>
      </div>
      <div className={s.panel}>
        <div className={s.code}>
          <div>
            <b>.robot</b> {"{"}
          </div>
          <label data-complete={steps[0]}>
            <Check aria-hidden size={15} />
            background:{" "}
            <input
              type="text"
              maxLength={7}
              spellCheck={false}
              value={color}
              onChange={(e) => setColor(e.target.value)}
              aria-invalid={!valid}
              aria-label="Mã màu CSS"
            />
            ;
          </label>
          <label data-complete={steps[1]}>
            <Check aria-hidden size={15} />
            border-radius:{" "}
            <input
              type="number"
              onFocus={(event) => event.currentTarget.select()}
              min={0}
              max={80}
              value={radius}
              onChange={(e) =>
                setRadius(Math.min(80, Math.max(0, Number(e.target.value))))
              }
              aria-label="Độ bo góc"
            />
            px;
          </label>
          <label data-complete={steps[2]}>
            <Check aria-hidden size={15} />
            transform: rotate(
            <input
              className={s.angle}
              type="number"
              onFocus={(event) => event.currentTarget.select()}
              min={-90}
              max={90}
              value={angle}
              onChange={(e) =>
                setAngle(Math.min(90, Math.max(-90, Number(e.target.value))))
              }
              aria-label="Góc xoay"
            />
            deg);
          </label>
          <div>{"}"}</div>
        </div>
        <div className={s.stage} data-solved={done === 3 || undefined}>
          {done === 3 && (
            <div className={s.burst} aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>
          )}
          <div ref={eyes} aria-hidden className={s.bot} style={css}>
            <span />
            <i />
            <i />
            <strong>
              <em />
              <em />
            </strong>
          </div>
        </div>
      </div>
      <div className={s.slider}>
        <div>
          {colors.map(([name, c]) => (
            <button
              key={c}
              aria-pressed={color.toLowerCase() === c}
              aria-label={"Màu " + name.toLowerCase()}
              style={{ backgroundColor: c }}
              onClick={() => setColor(c)}
            />
          ))}
        </div>
        <span role="status">
          {!valid
            ? "Dùng dấu # và 6 chữ số hệ 16."
            : done === 3
              ? "Đúng cả 3 bước! Bạn đã chỉnh được CSS cho robot."
              : `Đã hoàn thành ${done}/3 bước`}
        </span>
      </div>
    </section>
  );
}

const order = [
  "python-co-ban",
  "html-nhap-mon",
  "javascript-can-ban",
  "sql-nhap-mon",
  "java-nhap-mon",
  "css-thuc-hanh",
  "git-co-ban",
  "dong-lenh-linux",
  "http-va-rest-api",
  "thuat-toan-can-ban",
  "python-xu-ly-du-lieu",
];
const rank = (c: CourseSummary) => {
  const i = order.indexOf(c.slug);
  return i < 0 ? order.length : i;
};

function Featured({ courses }: { courses: CourseSummary[] }) {
  const [offset, setOffset] = useState(0);
  const size = courses.length;
  const start = offset % size;
  const visible = [...courses.slice(start), ...courses.slice(0, start)].slice(
    0,
    4,
  );
  return (
    <section className={s.shelf} aria-labelledby="sky-courses">
      <div className={s.title}>
        <h2 id="sky-courses">Khóa học nổi bật</h2>
        <div>
          <Link href="/courses">
            Xem tất cả <ArrowRight size={17} />
          </Link>
          {size > 4 && (
            <div className={s.pager}>
              <button
                aria-label="Các khóa học trước"
                onClick={() => setOffset((start + size - 4) % size)}
              >
                <ChevronLeft size={19} />
              </button>
              <button
                aria-label="Các khóa học tiếp theo"
                onClick={() => setOffset((start + 4) % size)}
              >
                <ChevronRight size={19} />
              </button>
            </div>
          )}
        </div>
      </div>
      <div key={start} className={s.courses} aria-live="polite">
        {visible.map((course) => (
          <CatalogItem key={course.slug} course={course} />
        ))}
      </div>
    </section>
  );
}

const paths = [
  {
    name: "Tạo trang web",
    intro:
      "Dựng trang đầu tiên với HTML, sắp xếp bố cục bằng CSS rồi thêm tương tác bằng JavaScript.",
    slugs: ["html-nhap-mon", "css-thuc-hanh", "javascript-can-ban"],
  },
  {
    name: "Học Python",
    intro:
      "Bắt đầu với biến và điều kiện, sau đó thử sức với thuật toán và xử lý dữ liệu.",
    slugs: ["python-co-ban", "thuat-toan-can-ban", "python-xu-ly-du-lieu"],
  },
  {
    name: "Làm quen backend",
    intro:
      "Học cú pháp Java, viết truy vấn SQL và tìm hiểu cách ứng dụng trao đổi dữ liệu qua HTTP.",
    slugs: ["java-nhap-mon", "sql-nhap-mon", "http-va-rest-api"],
  },
  {
    name: "Dùng công cụ lập trình",
    intro:
      "Làm việc với tệp trong terminal và theo dõi từng thay đổi của mã nguồn bằng Git.",
    slugs: ["dong-lenh-linux", "git-co-ban"],
  },
];

function Guide({ courses }: { courses: CourseSummary[] }) {
  const [choice, setChoice] = useState("");
  const available = paths
    .map((path) => ({
      ...path,
      items: path.slugs.flatMap((slug) =>
        courses.filter((c) => c.slug === slug),
      ),
    }))
    .filter((p) => p.items.length);
  const active = available.find((p) => p.name === choice) ?? available[0];
  if (!active || available.length < 2) return null;
  return (
    <section className={s.guide} aria-label="Gợi ý theo mục tiêu">
      <div>
        <h2>Bạn muốn học để làm gì?</h2>
        <div className={s.goals}>
          {available.map((path) => (
            <button
              key={path.name}
              onClick={() => setChoice(path.name)}
              aria-pressed={path.name === active.name}
            >
              {path.name}
              <ArrowRight size={19} />
            </button>
          ))}
        </div>
      </div>
      <div className={s.steps} aria-live="polite">
        <p>{active.intro}</p>
        <ol key={active.name}>
          {active.items.map((course, i) => (
            <li key={course.slug}>
              <Link href={coursePath(course.slug)}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                <CourseArt course={course} />
                {course.title}
                <ArrowUpRight size={19} />
              </Link>
            </li>
          ))}
        </ol>
        <Link className={s.more} href="/roadmaps">
          <Map size={19} /> Xem bản đồ lộ trình
        </Link>
      </div>
    </section>
  );
}

function Hero() {
  const [ready, setReady] = useState(false);
  const [night, setNight] = useState(false);
  const [cue, setCue] = useState<Cue>({ action: "greet", id: 0 });
  function trigger(action: Cue["action"]) {
    setCue((previous) => ({ id: previous.id + 1, action }));
  }
  const { user } = useAuth();
  const next = useQuery(learningQueries.continue(user?.id)).data?.item;
  return (
    <div className={`${s.hero} ${sky.hero}`} data-night={night}>
      <div className={s.landscape}>
        <div className={s.scene}>
          <Image
            src="/sky/meadow.png"
            onLoad={() => setReady(true)}
            alt=""
            fill
            sizes="(max-width: 780px) 168vw, (max-width: 1190px) 120vw, 100vw"
            preload
          />
          {ready && (
            <>
              <div className={sky.shade} aria-hidden />
              <WelcomeScreen key={cue.id} action={cue.action} />
              <SkyEffects night={night} cue={cue} />
              <button
                type="button"
                className={sky.skySwitch}
                aria-label={
                  night ? "Chuyển sang ban ngày" : "Chuyển sang ban đêm"
                }
                title={night ? "Chuyển sang ban ngày" : "Chuyển sang ban đêm"}
                onClick={() => {
                  setNight(!night);
                  trigger("greet");
                }}
              />
              <button
                type="button"
                className={sky.pet}
                aria-label="Vuốt ve mèo"
                title="Vuốt ve mèo"
                onClick={() => trigger("meow")}
              />
              <button
                type="button"
                className={sky.screen}
                aria-label="Chạy lệnh in sao"
                title="Chạy lệnh in sao"
                onClick={() => trigger("stars")}
              />
            </>
          )}
        </div>
      </div>
      <div className={s.inner}>
        <div className={s.intro}>
          <h1>
            Học lập trình
            <br />
            <span>từ con số 0.</span>
          </h1>
          <p>
            Học từng bước bằng tiếng Việt, viết code ngay trên trình duyệt và
            nhận gợi ý khi bạn gặp khó.
          </p>
          <div className={s.actions}>
            <Link
              className={s.primary}
              href={
                next
                  ? lessonPath(next.courseSlug, next.lessonSlug)
                  : user
                    ? "/dashboard"
                    : "/courses"
              }
            >
              {next ? "Học tiếp" : user ? "Góc học tập" : "Khám phá khóa học"}
              <ArrowRight size={19} />
            </Link>
            <Link className={s.tryLink} href="#thu-code">
              <Play size={16} fill="currentColor" /> Thử viết code
            </Link>
          </div>
          <span role="status" className="sr-only" key={cue.id}>
            {cue.action === "meow"
              ? "Meo! Meo!"
              : cue.action === "stars"
                ? "Máy tính in 5 ngôi sao và bắn 5 chùm pháo hoa."
                : ""}
          </span>
        </div>
      </div>
    </div>
  );
}
export function Landing() {
  const query = useQuery(catalogQueries.courses());
  const courses = [...(query.data?.items ?? [])].sort(
    (a, b) => rank(a) - rank(b),
  );
  return (
    <>
      <main id="main-content" className={s.home}>
        <Hero />
        <div className={s.inner}>
          {query.isPending ? (
            <LoadingState />
          ) : query.isError ? (
            <ErrorState
              error={query.error}
              retry={() => void query.refetch()}
            />
          ) : (
            courses.length > 0 && <Featured courses={courses} />
          )}
        </div>
        <section className={s.try} id="thu-code" aria-label="Thực hành CSS">
          <div className={s.inner}>
            <div className={s.challenge}>
              <h2>Thử sức với CSS</h2>
              <p>
                Chọn ô màu tím cho robot. Trong mã CSS, đổi{" "}
                <code>border-radius</code> thành <code>50px</code> rồi đặt góc
                xoay <code>rotate</code> là <code>15deg</code>.
              </p>
              <Link href="/playground" className={s.more}>
                <Terminal size={19} /> Mở Playground <ArrowUpRight size={17} />
              </Link>
            </div>
            <CssLab />
          </div>
        </section>
        <div className={s.inner}>
          <Guide courses={courses} />
          <section className={s.faq}>
            <h2>Câu hỏi thường gặp</h2>
            {[
              [
                "Chưa từng viết code thì học gì trước?",
                "Nếu bạn thích nhìn thấy kết quả ngay, hãy thử HTML nhập môn. Nếu muốn luyện tư duy và giải bài tập, hãy bắt đầu với Python cơ bản.",
              ],
              [
                "Có cần cài phần mềm không?",
                "Bạn có thể đọc bài và thử HTML, CSS, JavaScript ngay trên trình duyệt. Bài nộp Python được gửi tới hệ thống chấm bài khi dịch vụ hoạt động.",
              ],
              [
                "Khi nào cần đăng nhập?",
                "Bạn có thể xem bài học và thử Playground với tư cách khách. Đăng nhập để làm quiz, nộp bài, thêm ghi chú và theo dõi chuỗi ngày học.",
              ],
              [
                "EduSky giúp tôi ôn lại bài như thế nào?",
                "Góc học tập lưu các câu quiz còn sai và bài tập chưa đạt. Bạn có thể làm lại riêng các câu sai hoặc quay về bài học để xem giải thích.",
              ],
            ].map(([question, answer]) => (
              <details key={question}>
                <summary>
                  {question}
                  <ChevronRight size={18} />
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
