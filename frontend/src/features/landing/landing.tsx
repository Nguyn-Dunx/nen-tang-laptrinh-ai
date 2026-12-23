"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ArrowUpRight, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { ErrorState, LoadingState } from "@/components/feedback";
import { SiteFooter } from "@/components/site-footer";
import { useAuth } from "@/features/auth/use-auth";
import { CourseArt, subject } from "@/features/courses/course-art";
import { catalogQueries, coursePath } from "@/lib/catalog";
import s from "./landing.module.css";

const colors = [
  ["Vàng", "#ffbf40"],
  ["Xanh ngọc", "#69dbc1"],
  ["Tím", "#b49bff"],
  ["Cam", "#ff8461"],
];
function CssLab() {
  const [color, setColor] = useState(colors[0][1]);
  const [radius, setRadius] = useState(28);
  const [angle, setAngle] = useState(-8);
  const valid = /^#[a-f0-9]{6}$/i.test(color);
  const css: CSSProperties = {
    backgroundColor: valid ? color : "#fff",
    borderRadius: radius + "px",
    transform: "rotate(" + angle + "deg)",
  };
  return (
    <section className={s.lab} aria-label="Thử viết CSS">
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
          <label>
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
          <label>
            border-radius:{" "}
            <input
              type="number"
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
          <label>
            transform: rotate(
            <input
              className={s.angle}
              type="number"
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
        <div className={s.stage}>
          <div aria-hidden className={s.bot} style={css}>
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
              aria-pressed={color === c}
              aria-label={"Màu " + name.toLowerCase()}
              style={{ backgroundColor: c }}
              onClick={() => setColor(c)}
            />
          ))}
        </div>
        <span role="status">
          {valid
            ? "Chọn màu hoặc sửa số trong mã CSS."
            : "Dùng dấu # và 6 chữ số hệ 16."}
        </span>
      </div>
    </section>
  );
}

const order = ["python", "html", "css", "javascript", "code"];
function Courses() {
  const query = useQuery(catalogQueries.courses());
  if (query.isPending) return <LoadingState />;
  if (query.isError)
    return (
      <ErrorState error={query.error} retry={() => void query.refetch()} />
    );
  const courses = [...query.data.items]
    .sort((a, b) => order.indexOf(subject(a)) - order.indexOf(subject(b)))
    .slice(0, 4);
  if (!courses.length)
    return (
      <Link className="text-link" href="/playground">
        Mở trình soạn thảo Web
      </Link>
    );
  return (
    <div className={s.courses}>
      {courses.map((c) => (
        <Link key={c.slug} href={coursePath(c.slug)}>
          <CourseArt course={c} />
          <h3>
            {c.title}
            <ArrowUpRight size={19} />
          </h3>
          <p>{c.summary}</p>
        </Link>
      ))}
    </div>
  );
}

export function Landing() {
  const { user } = useAuth();
  return (
    <>
      <main id="main-content" className={s.home}>
        <div className={s.mast}>
          <div className={"page-container " + s.hero}>
            <div className={s.intro}>
              <h1>
                Học lập trình
                <br />
                <span>từ dòng đầu tiên.</span>
              </h1>
              <p>
                Thử một dòng CSS và xem robot đổi màu. Học tiếp với các bài
                ngắn, tự kiểm tra bằng quiz và luyện viết code ngay trên trình
                duyệt.
              </p>
              <div className={s.actions}>
                <Link
                  href={user ? "/dashboard" : "/courses"}
                  className="button button-primary"
                >
                  {user ? "Vào góc học tập" : "Khám phá khóa học"}
                  <ArrowRight size={18} />
                </Link>
                <Link href="/playground">
                  Mở Playground <ArrowUpRight size={17} />
                </Link>
              </div>
            </div>
            <CssLab />
          </div>
        </div>
        <section className={"page-container " + s.shelf}>
          <div className={s.title}>
            <h2>Chọn chủ đề bạn muốn học</h2>
            <Link href="/courses">
              Tất cả khóa học <ArrowRight size={18} />
            </Link>
          </div>
          <Courses />
        </section>
        <section className={"page-container " + s.path}>
          <div>
            <h2>Chưa biết bắt đầu từ đâu?</h2>
            <p>
              Xem các bước trong lộ trình và thử bài kiểm tra đầu vào để chọn
              bài phù hợp.
            </p>
          </div>
          <Link href="/roadmaps" className="button button-secondary">
            Xem lộ trình <ArrowRight size={17} />
          </Link>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
