"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Flame, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api, getErrorMessage } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { catalogQueries, exercisePath, lessonPath } from "@/lib/catalog";
import { PageNavigation } from "@/components/page-navigation";
import { ErrorState, LoadingState } from "@/components/feedback";
import s from "./personal.module.css";

type Week = components["schemas"]["StudyOverview"];
type Preferences = components["schemas"]["StudyPreferences"];

function PlanForm({
  week,
  id,
  close,
}: {
  week: Week;
  id: number;
  close: () => void;
}) {
  const [page, setPage] = useState(0);
  const courses = useQuery(catalogQueries.courses(page));
  const client = useQueryClient();
  const existing = week.plan?.preferences;
  const save = useMutation({
    mutationFn: (values: Preferences) =>
      api.put<Week>("/me/learning/study/plan", values),
    onSuccess: (data) => {
      client.setQueryData(["learning", id, "study"], data);
      close();
    },
  });
  if (courses.isError)
    return (
      <>
        <ErrorState
          error={courses.error}
          retry={() => void courses.refetch()}
        />
        <button className="button button-secondary" onClick={close}>
          Đóng
        </button>
      </>
    );
  if (courses.isPending) return <LoadingState />;
  const options = courses.data.items.slice();
  if (
    existing &&
    week.plan &&
    !options.some((c) => c.slug === existing.courseSlug)
  )
    options.unshift({
      slug: existing.courseSlug,
      title: week.plan.courseTitle,
      summary: "",
    });
  const defaultCourse =
    existing?.courseSlug ??
    options.find((c) => c.slug === "python-co-ban")?.slug;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (save.isPending) return;
        const form = new FormData(e.currentTarget);
        save.mutate({
          courseSlug: String(form.get("course")),
          experience: form.get("experience") === "NEW" ? "NEW" : "FAMILIAR",
          focus: form.get("focus") === "LEARN" ? "LEARN" : "PRACTICE",
        });
      }}
    >
      <fieldset disabled={save.isPending}>
        <label>
          Khóa muốn học
          <select required name="course" defaultValue={defaultCourse}>
            {options.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Kinh nghiệm
          <select name="experience" defaultValue={existing?.experience}>
            <option value="NEW">Mới bắt đầu</option>
            <option value="FAMILIAR">Đã học cơ bản</option>
          </select>
        </label>
        <label>
          Mục tiêu
          <select name="focus" defaultValue={existing?.focus}>
            <option value="LEARN">Học từng bài</option>
            <option value="PRACTICE">Luyện bài tập</option>
          </select>
        </label>
      </fieldset>
      <PageNavigation {...courses.data} onPage={setPage} />
      <p>
        Người mới học theo thứ tự. Nếu đã có nền tảng, bạn sẽ được gợi ý bài
        đang học gần nhất. Chọn luyện tập để ưu tiên bài code chưa đạt.
      </p>
      {save.isError && (
        <p role="alert">
          {getErrorMessage(
            save.error,
            "Kiểm tra khóa học còn bài đã xuất bản rồi lưu lại.",
          )}
        </p>
      )}
      <button
        type="submit"
        className="button button-primary"
        disabled={!options.length || save.isPending}
      >
        Lưu kế hoạch
      </button>
      <button
        className="button button-secondary"
        type="button"
        disabled={save.isPending}
        onClick={close}
      >
        {week.plan ? "Hủy" : "Để sau"}
      </button>
    </form>
  );
}

export function PersonalPlan({ week, id }: { week: Week; id: number }) {
  const client = useQueryClient();
  const [editing, setEditing] = useState(
    () =>
      !week.plan && client.getQueryData(["learning", id, "welcome"]) === true,
  );
  function close() {
    client.removeQueries({ queryKey: ["learning", id, "welcome"] });
    setEditing(false);
  }
  const { plan, review } = week;
  const next = plan?.next;
  const slug = plan?.preferences.courseSlug ?? "";
  const quiz = review.find((item) => item.courseSlug === slug);
  const prioritizeQuiz = quiz && !next?.exerciseId;
  const web =
    plan?.preferences.focus === "PRACTICE" &&
    /^(html|css|javascript)-/.test(slug);
  const target = prioritizeQuiz
    ? lessonPath(slug, quiz.lessonSlug) + "#quiz"
    : next?.exerciseId
      ? exercisePath(next.exerciseId, slug, next.lessonSlug)
      : next
        ? lessonPath(slug, next.lessonSlug) + (web ? "#vi-du" : "")
        : "/courses";
  const reason = prioritizeQuiz
    ? "Ôn " + quiz.missed.length + " câu sai"
    : next?.exerciseId
      ? "Luyện bài tập"
      : web
        ? "Thử mã Web"
        : next?.started
          ? "Tiếp tục bài đang học"
          : "Bài tiếp theo";
  return (
    <section className={s.plan} aria-label="Kế hoạch cá nhân">
      <div className="study-line">
        <h2>{plan ? "Kế hoạch của bạn" : "Bạn muốn học gì?"}</h2>
        {!editing && (
          <button className="study-edit" onClick={() => setEditing(true)}>
            <SlidersHorizontal size={16} />
            {plan ? "Đổi kế hoạch" : "Tạo kế hoạch"}
          </button>
        )}
      </div>
      {editing ? (
        <PlanForm id={id} week={week} close={close} />
      ) : plan ? (
        <>
          <p>
            {plan.courseTitle} ·{" "}
            {plan.preferences.experience === "NEW"
              ? "Mới bắt đầu"
              : "Đã học cơ bản"}{" "}
            ·{" "}
            {plan.preferences.focus === "LEARN"
              ? "Học từng bài"
              : "Luyện bài tập"}
          </p>
          <Link href={target}>
            {prioritizeQuiz || next
              ? reason + " · " + (prioritizeQuiz ? quiz.title : next?.title)
              : "Đã hoàn thành kế hoạch. Chọn khóa tiếp theo"}{" "}
            <ArrowRight size={16} />
          </Link>
        </>
      ) : (
        <p>
          Chọn khóa học, kinh nghiệm và mục tiêu để nhận gợi ý cho buổi học tiếp
          theo.
        </p>
      )}
    </section>
  );
}

const dayMs = 86400000;
export function Activity({ week }: { week: Week }) {
  const { days, streak, longest } = week.activity;
  const [picked, setPicked] = useState<string | null>(null);
  const start = Date.parse(week.monday + "T00:00:00Z") - 84 * dayMs;
  const counts = new Map(days.map((d) => [d.date, d.lessons]));
  const dates = Array.from({ length: 84 + week.today }, (_, i) =>
    new Date(start + i * dayMs).toISOString().slice(0, 10),
  );
  const selected =
    picked && dates.includes(picked) ? picked : dates[dates.length - 1];
  const caption = (day: string) =>
    day.split("-").reverse().join("/") +
    " · " +
    (counts.get(day) ?? 0) +
    " bài";
  return (
    <section className={s.activity} aria-label="Hoạt động 13 tuần">
      <div className="study-line">
        <h2>
          <Flame size={22} aria-hidden /> {streak} ngày liên tiếp
        </h2>
        <span>Kỷ lục {longest}</span>
      </div>
      <div
        className={s.calendar}
        role="group"
        aria-label="Lịch học từ thứ Hai đến Chủ nhật, dùng phím mũi tên để chọn ngày"
      >
        <span>T2</span>
        <span>T4</span>
        <span>T6</span>
        <span>CN</span>
        {dates.map((day, i) => (
          <button
            key={day}
            style={{ gridColumn: 2 + Math.floor(i / 7), gridRow: (i % 7) + 1 }}
            type="button"
            title={caption(day)}
            aria-label={caption(day)}
            aria-pressed={day === selected}
            tabIndex={day === selected ? 0 : -1}
            onKeyDown={(e) => {
              const by = (
                {
                  ArrowUp: -1,
                  ArrowDown: 1,
                  ArrowLeft: -7,
                  ArrowRight: 7,
                  Home: -i,
                  End: dates.length - i - 1,
                } as Record<string, number>
              )[e.key];
              if (by === undefined) return;
              e.preventDefault();
              const target = i + by;
              if (dates[target])
                e.currentTarget.parentElement
                  ?.querySelectorAll("button")
                  [target]?.focus();
            }}
            onClick={() => setPicked(day)}
            onFocus={() => setPicked(day)}
            data-count={Math.min(3, counts.get(day) ?? 0)}
          />
        ))}
      </div>
      <div className={s.legend}>
        <output>{caption(selected)}</output>
        <span>
          Ít <i />
          <i />
          <i />
          <i /> Nhiều
        </span>
      </div>
      <details>
        <summary>{days.length} ngày học trong 13 tuần</summary>
        <p>
          Hoàn thành bài lần đầu, chấm quiz hoặc nộp code có kết quả. Mỗi bài
          tính một lần mỗi ngày theo giờ Việt Nam. Chuỗi còn hiệu lực nếu bạn đã
          học hôm qua.
        </p>
      </details>
    </section>
  );
}
