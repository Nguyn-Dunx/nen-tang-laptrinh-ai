"use client";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, ClipboardList, Flag, X } from "lucide-react";
import { api, ApiError } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { lessonPath } from "@/lib/catalog";
import s from "./career.module.css";

type Stage = components["schemas"]["CareerStage"];
type Skill = Stage["skills"][number];
const own = "/me/learning/careers";
export function route(track: string, level: string) {
  return (
    "/roadmaps?" +
    (track === "java" ? "" : "career=" + encodeURIComponent(track) + "&") +
    "level=" +
    level
  );
}
export function achieved(k: Skill) {
  return (
    k.completed &&
    (!k.needsQuiz || k.quizPassed) &&
    (!k.exerciseId || k.exerciseAccepted)
  );
}
export function completed(stage: Stage) {
  return (
    stage.skills.filter((k) => k.mandatory && achieved(k)).length +
    Number(stage.accepted && !!stage.exerciseId)
  );
}
export function total(stage: Stage) {
  return (
    stage.skills.filter((k) => k.mandatory).length + Number(!!stage.exerciseId)
  );
}

export function careerLesson(stage: Stage, skill: Skill) {
  return (
    lessonPath(skill.courseSlug, skill.lessonSlug) +
    "?" +
    new URLSearchParams({ career: stage.track, level: stage.level })
  );
}
function nextResource(stages: Stage[]) {
  const start = stages.findIndex((stage) => stage.selected);
  for (const stage of stages.slice(Math.max(0, start))) {
    const skill = stage.skills.find((k) => k.mandatory && !achieved(k));
    if (skill) {
      const url = careerLesson(stage, skill);
      if (!skill.completed) return { stage, title: skill.title, url };
      if (skill.needsQuiz && !skill.quizPassed)
        return { stage, title: "Quiz · " + skill.title, url: url + "#quiz" };
      if (skill.exerciseId)
        return {
          stage,
          title: "Bài tập · " + skill.title,
          url: "/exercises/" + skill.exerciseId,
        };
    }
    if (stage.exerciseId && !stage.accepted)
      return {
        stage,
        title: stage.exerciseTitle,
        url: "/exercises/" + stage.exerciseId,
      };
  }
}
export function CareerResume({ id }: { id: number }) {
  const { data, isError, refetch } = useQuery({
    queryKey: ["careers", id],
    queryFn: ({ signal }) => api.get<Stage[]>(own, { signal }),
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
  });
  if (isError)
    return (
      <button className="text-link" onClick={() => void refetch()}>
        Tải lại mục tiêu nghề nghiệp
      </button>
    );
  if (!data?.length) return null;
  const goal = data.find((row) => row.selected);
  if (!goal)
    return (
      <Link href="/roadmaps" className={s.resume}>
        <Flag size={20} />
        Chọn mục tiêu nghề nghiệp <ArrowRight size={16} />
      </Link>
    );
  const stages = data.filter((row) => row.track === goal.track);
  const next = nextResource(stages);
  const step = next?.stage ?? goal;
  return (
    <section className={s.resume} aria-label="Mục tiêu nghề nghiệp">
      <div>
        <Link href={route(step.track, step.level)}>
          {goal.name} · {step.label}
        </Link>
        <strong>{next?.title ?? "Đã đạt các yêu cầu từ bậc đã chọn"}</strong>
      </div>
      <Link
        className={s.primary}
        href={next?.url ?? route(step.track, step.level)}
      >
        {next ? "Học tiếp" : "Xem lộ trình"}
        <ArrowRight size={16} />
      </Link>
    </section>
  );
}
export function CareerPlan({
  step,
  career,
  userId,
}: {
  step: Stage;
  career: Stage[];
  userId?: number;
}) {
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const refresh = () =>
    client.invalidateQueries({ queryKey: ["careers", userId] });
  const target = own + "/" + step.track;
  const router = useRouter();
  const save = useMutation({
    mutationFn: (level: string) => api.put<void>(target + "/goal", { level }),
    onSuccess: async (_, level) => {
      await refresh();
      if (level !== step.level)
        router.replace(route(step.track, level), { scroll: false });
    },
  });
  const result = career.find((row) => row.level === step.recommended);
  return (
    <section className={s.plan} aria-label="Kế hoạch nghề nghiệp">
      <div className={s.intro}>
        <div>
          <strong>{step.name}</strong>
          <p>{step.summary}</p>
        </div>
        {userId ? (
          <div className={s.actions}>
            <button className={s.secondary} onClick={() => setOpen(!open)}>
              <ClipboardList size={17} />
              {open ? "Đóng bài kiểm tra" : "Kiểm tra đầu vào"}
            </button>
            <button
              disabled={step.selected || save.isPending}
              className={s.primary}
              onClick={() => save.mutate(step.level)}
            >
              {step.selected ? <Check size={16} /> : <Flag size={16} />}
              {step.selected ? "Mục tiêu hiện tại" : "Chọn làm mục tiêu"}
            </button>
          </div>
        ) : (
          <Link
            className={s.secondary}
            href={
              "/login?returnTo=" +
              encodeURIComponent(route(step.track, step.level))
            }
          >
            Đăng nhập để kiểm tra đầu vào
            <ArrowRight size={16} />
          </Link>
        )}
      </div>
      {save.isError && (
        <p role="alert">
          Không lưu được mục tiêu. Hãy tải lại trang để xem phiên bản mới nhất.
        </p>
      )}
      {userId && step.selected && (
        <p role="status">
          Bắt đầu từ {step.label}.{" "}
          <Link className="text-link" href="/dashboard">
            Xem bài tiếp theo trong Góc học tập
          </Link>
        </p>
      )}
      {userId && result && (
        <div className={s.result}>
          <span>
            Đúng {step.score}/{step.total} · Đề xuất{" "}
            <Link href={route(step.track, result.level)}>{result.label}</Link>
          </span>
          {!result.selected && (
            <button
              className={s.secondary}
              disabled={save.isPending}
              onClick={() => save.mutate(result.level)}
            >
              Chọn bậc {result.label}
            </button>
          )}
        </div>
      )}
      {userId && open && (
        <Placement
          target={target}
          id={userId}
          close={() => setOpen(false)}
          refresh={refresh}
        />
      )}
    </section>
  );
}
function Placement({
  target,
  id,
  close,
  refresh,
}: {
  target: string;
  id: number;
  close: () => void;
  refresh: () => Promise<void>;
}) {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const endpoint = target + "/placement";
  const test = useQuery({
    queryKey: ["career-placement", id, target],
    queryFn: ({ signal }) =>
      api.get<components["schemas"]["CareerPlacement"]>(endpoint, { signal }),
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const submit = useMutation({
    mutationFn: () =>
      api.post<components["schemas"]["CareerResult"]>(endpoint, {
        revision: test.data?.revision,
        answers: test.data?.questions.map((_, i) => answers[i]),
      }),
    onSuccess: async () => {
      await refresh();
      close();
    },
  });
  if (test.isPending) return <p role="status">Đang mở bài kiểm tra…</p>;
  if (test.isError)
    return (
      <button className={s.secondary} onClick={() => void test.refetch()}>
        Tải lại bài kiểm tra
      </button>
    );
  return (
    <form
      className={s.test}
      onSubmit={(e) => {
        e.preventDefault();
        submit.mutate();
      }}
    >
      <div className={s.intro}>
        <strong>
          Kiểm tra đầu vào · {Object.keys(answers).length}/
          {test.data.questions.length} câu
        </strong>
        <button
          type="button"
          onClick={close}
          aria-label="Đóng"
          className={s.secondary}
        >
          <X size={16} />
        </button>
      </div>
      <p>Kết quả gợi ý bậc bắt đầu. Bạn vẫn có thể học ở mọi bậc.</p>
      {test.data.questions.map((q, i) => (
        <fieldset key={i} disabled={submit.isPending}>
          <legend>
            {i + 1}. {q.prompt}
          </legend>
          {q.choices.map((c, j) => (
            <label key={j}>
              <input
                type="radio"
                name={"career-" + i}
                required
                checked={answers[i] === j}
                onChange={() => setAnswers({ ...answers, [i]: j })}
              />
              {c}
            </label>
          ))}
        </fieldset>
      ))}
      {submit.isError && (
        <p role="alert">
          {submit.error instanceof ApiError && submit.error.status === 409
            ? "Đề đã thay đổi. Hãy đóng và mở lại bài kiểm tra."
            : "Không gửi được bài. Vui lòng thử lại."}
        </p>
      )}
      <button
        className={s.primary}
        disabled={
          submit.isPending ||
          Object.keys(answers).length !== test.data.questions.length
        }
      >
        Xem kết quả
      </button>
    </form>
  );
}
