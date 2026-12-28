"use client";
import {
  CareerPlan,
  route,
  careerLesson,
  achieved,
  total,
  completed,
} from "./career-plan";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Check,
  ClipboardCheck,
  ChevronRight,
  BookOpen,
  CodeXml,
  CircleCheck,
  ListChecks,
  Terminal,
  Database,
  Coffee,
  PanelsTopLeft,
  Server,
  Cloud,
} from "lucide-react";
import { useAuth } from "@/features/auth/use-auth";
import { CourseArt } from "@/features/courses/course-art";
import { api } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { coursePath } from "@/lib/catalog";
import { LoadingState, ErrorState } from "@/components/feedback";
import s from "./career.module.css";

type Stage = components["schemas"]["CareerStage"];
type Skill = Stage["skills"][number];
const icons: Record<string, typeof Coffee> = {
  java: Coffee,
  frontend: PanelsTopLeft,
  python: Server,
  devops: Cloud,
  data: Database,
};
function subscribe(refresh: () => void) {
  window.addEventListener("storage", refresh);
  window.addEventListener("edusky:career", refresh);
  return () => {
    window.removeEventListener("storage", refresh);
    window.removeEventListener("edusky:career", refresh);
  };
}
function localChecks(key: string) {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}
const ownPath = "/me/learning/careers";
export function CareerGuide({
  level,
  empty,
}: {
  level?: string;
  empty: ReactNode;
}) {
  const { user, isPending } = useAuth();
  const selected =
    useSearchParams().get("career") ?? (level ? "java" : undefined);
  const query = useQuery({
    queryKey: ["careers", user?.id ?? "guest"],
    queryFn: ({ signal }) =>
      api.get<Stage[]>(user ? ownPath : "/careers", { signal }),
    enabled: !isPending,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
  });
  if (query.isPending || isPending)
    return <LoadingState label="Đang tải lộ trình…" />;
  if (query.isError)
    return (
      <ErrorState error={query.error} retry={() => void query.refetch()} />
    );
  const paths = query.data;
  if (!paths.length) return empty;
  const tracks = new Map(paths.map((stage) => [stage.track, stage.name]));
  const goal = paths.find((stage) => stage.selected);
  const track =
    selected && tracks.has(selected)
      ? selected
      : goal
        ? goal.track
        : tracks.has("java")
          ? "java"
          : paths[0].track;
  const career = paths.filter((stage) => stage.track === track);
  const index = Math.max(
    0,
    career.findIndex(
      (stage) =>
        stage.level ===
        (level ?? (track === goal?.track ? goal.level : undefined)),
    ),
  );
  const step = career[index],
    next = career[index + 1];
  const done = career.reduce((sum, stage) => sum + completed(stage), 0);
  const count = career.reduce((sum, stage) => sum + total(stage), 0);
  const percent = count ? Math.floor((100 * done) / count) : 0;
  const course = coursePath(step.skills[0].courseSlug);
  return (
    <>
      <nav className={s.tracks} aria-label="Hướng nghề nghiệp">
        {Array.from(tracks, ([slug, name]) => {
          const Icon = Object.hasOwn(icons, slug) ? icons[slug] : CodeXml;
          return (
            <Link
              key={slug}
              href={route(slug, step.level)}
              aria-current={slug === track ? "page" : undefined}
            >
              <Icon size={19} aria-hidden />
              {name}
            </Link>
          );
        })}
      </nav>
      <CareerPlan
        key={track + ":" + (user?.id ?? "guest")}
        career={career}
        step={step}
        userId={user?.id}
      />
      <div className={s.guide}>
        <div>
          <div className={s.rail}>
            <Link href={course} className={s.cover}>
              <CourseArt
                key={track}
                course={{ slug: step.cover, title: step.name }}
              />
              <span>
                {step.skills[0].courseSlug === "nghe-" + track
                  ? "Khóa " + step.name
                  : "Mở khóa học đầu tiên"}{" "}
                <ArrowRight size={16} aria-hidden />
              </span>
            </Link>
            {user && (
              <div className={s.progress}>
                <span>
                  Tiến độ <b>{percent}%</b>
                </span>
                <progress
                  value={done}
                  max={count}
                  aria-label="Tiến độ nghề nghiệp"
                />
                <small>
                  {done}/{count} mục đạt yêu cầu
                </small>
              </div>
            )}
            <nav aria-label={"Cấp bậc " + step.name}>
              <ol>
                {career.map((stage, i) => (
                  <li key={stage.id}>
                    <Link
                      aria-current={index === i ? "step" : undefined}
                      href={route(track, stage.level)}
                    >
                      <span className={s.index}>
                        {completed(stage) === total(stage) ? (
                          <Check size={19} aria-label="Hoàn thành" />
                        ) : (
                          i + 1
                        )}
                      </span>
                      <span>
                        {stage.label}
                        <small>{stage.experience}</small>
                      </span>
                      {user ? (
                        <span className={s.fraction}>
                          {completed(stage)}/{total(stage)}
                        </span>
                      ) : (
                        <ChevronRight
                          className={s.pointer}
                          size={18}
                          aria-hidden
                        />
                      )}
                    </Link>
                  </li>
                ))}
              </ol>
            </nav>
            {!user && (
              <p>
                <Link
                  className={s.login}
                  href={
                    "/login?returnTo=" +
                    encodeURIComponent(route(track, step.level))
                  }
                >
                  Đăng nhập
                </Link>{" "}
                để làm quiz và lưu tiến độ trên mọi thiết bị.
              </p>
            )}
          </div>
        </div>
        <article className={s.detail} aria-labelledby="career-title">
          <header>
            <h2 id="career-title">{step.title}</h2>
            <p>{step.goal}</p>
            <small>
              {step.label} · {step.experience} kinh nghiệm tham khảo
            </small>
          </header>
          {user && (
            <p className={s.info}>
              Hoàn thành bài học và các yêu cầu của từng kỹ năng. Mục tự chọn
              không tính vào tiến độ.
            </p>
          )}
          <dl>
            {step.skills.map((skill) => {
              const href = careerLesson(step, skill);
              const scenario = skill.courseSlug.startsWith("nghe-");
              return (
                <div key={href}>
                  <dt>
                    {skill.title}
                    {!skill.mandatory && <small>Tự chọn</small>}
                    {user && (
                      <small className={achieved(skill) ? s.done : undefined}>
                        {achieved(skill)
                          ? "Đã đạt"
                          : skill.started
                            ? "Đang học"
                            : "Chưa học"}
                      </small>
                    )}
                  </dt>
                  <dd>
                    {skill.description}
                    <div className={s.resources}>
                      <Link href={href}>
                        {skill.completed ? (
                          <CircleCheck size={16} />
                        ) : (
                          <BookOpen size={16} />
                        )}
                        {skill.completed
                          ? "Ôn bài"
                          : skill.started
                            ? "Học tiếp"
                            : "Bài học"}
                      </Link>
                      {skill.exerciseId && (
                        <Link href={"/exercises/" + skill.exerciseId}>
                          <CodeXml size={16} />
                          {skill.exerciseAccepted
                            ? "Bài tập đã đạt"
                            : "Làm bài tập"}
                        </Link>
                      )}
                      {skill.quizAvailable && (
                        <Link
                          href={
                            user
                              ? href + "#quiz"
                              : scenario
                                ? href + "#tinh-huong"
                                : "/login?returnTo=" +
                                  encodeURIComponent(href + "#quiz")
                          }
                        >
                          {skill.quizPassed ? (
                            <CircleCheck size={16} />
                          ) : (
                            <ListChecks size={16} />
                          )}
                          {skill.quizPassed
                            ? "Quiz đã đạt"
                            : user
                              ? skill.needsQuiz
                                ? "Làm quiz"
                                : "Quiz tự chọn"
                              : scenario
                                ? "Bài tập tình huống"
                                : "Đăng nhập làm quiz"}
                        </Link>
                      )}
                    </div>
                  </dd>
                </div>
              );
            })}
          </dl>
          {step.exerciseId && (
            <Link href={"/exercises/" + step.exerciseId} className={s.lab}>
              <Terminal aria-hidden size={22} />
              <span>
                <small>
                  Bài lập trình Python ·{" "}
                  {step.accepted ? "Đã đạt" : "Chấm tự động"}
                </small>
                {step.exerciseTitle}
              </span>
              <ArrowRight size={19} aria-hidden />
            </Link>
          )}
          <Project
            key={(user?.id ?? "guest") + "-" + step.id}
            stage={step}
            userId={user?.id}
          />
          <footer>
            {index > 0 && (
              <Link href={route(track, career[index - 1].level)}>
                ← {career[index - 1].label}
              </Link>
            )}
            <Link
              className="button button-primary"
              href={next ? route(track, next.level) : course}
            >
              {next ? "Khám phá bậc " + next.label : "Xem khóa học"}
              <ArrowRight size={17} />
            </Link>
          </footer>
        </article>
      </div>
    </>
  );
}

function Project({ stage, userId }: { stage: Stage; userId?: number }) {
  const client = useQueryClient();
  const key = "edusky:" + stage.track + ":v1:guest";
  const saved = useSyncExternalStore(
    subscribe,
    () => localChecks(key),
    () => "",
  );
  const [error, setError] = useState(false);
  const change = useMutation({
    mutationFn: (item: number) =>
      api.put<void>(ownPath + "/" + stage.id + "/checks/" + item, {
        checked: !stage.checked[item],
      }),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: ["careers", userId] }),
  });
  function toggle(item: number) {
    if (userId) {
      change.mutate(item);
      return;
    }
    const entries = new Set(localChecks(key).split(",").filter(Boolean));
    const id = stage.level + item;
    if (entries.has(id)) entries.delete(id);
    else entries.add(id);
    try {
      localStorage.setItem(key, Array.from(entries).join(","));
      window.dispatchEvent(new Event("edusky:career"));
      setError(false);
    } catch {
      setError(true);
    }
  }
  return (
    <section className={s.project}>
      <h3>
        <ClipboardCheck size={20} aria-hidden />
        {stage.project}
      </h3>
      {stage.checks.map((check, i) => (
        <label key={i}>
          <input
            type="checkbox"
            checked={
              userId
                ? stage.checked[i]
                : saved.split(",").includes(stage.level + i)
            }
            disabled={change.isPending}
            onChange={() => toggle(i)}
          />
          {check}
        </label>
      ))}
      {error || change.isError ? (
        <small role="alert">
          Chưa lưu được lựa chọn. Hãy kiểm tra kết nối hoặc quyền lưu dữ liệu và
          thử lại.
        </small>
      ) : (
        <small>
          Tự đánh giá ·{" "}
          {userId ? "Lưu theo tài khoản" : "Chỉ lưu trên trình duyệt này"}.
          Không cộng vào điểm học tập.
        </small>
      )}
    </section>
  );
}
