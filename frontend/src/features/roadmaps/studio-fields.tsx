import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { CourseArt } from "@/features/courses/course-art";
import {
  moved,
  type Doc,
  type Resource,
  type Stage,
  type Skill,
} from "./studio-model";
import s from "./studio.module.css";

export function Field({
  label,
  value,
  set,
  limit = 200,
  multi = false,
  locked = false,
}: {
  label: string;
  value: string;
  set: (v: string) => void;
  limit?: number;
  multi?: boolean;
  locked?: boolean;
}) {
  return (
    <label className={s.field}>
      {label}
      {multi ? (
        <textarea
          value={value}
          maxLength={limit}
          rows={3}
          onChange={(e) => set(e.target.value)}
        />
      ) : (
        <input
          value={value}
          maxLength={limit}
          readOnly={locked}
          onChange={(e) => set(e.target.value)}
        />
      )}
    </label>
  );
}
export function Order({
  index,
  count,
  move,
  label,
}: {
  index: number;
  count: number;
  move: (to: number) => void;
  label: string;
}) {
  return (
    <span className={s.order}>
      {[-1, 1].map((d) => (
        <button
          type="button"
          key={d}
          aria-label={(d === 1 ? "Hạ xuống " : "Đưa lên ") + label}
          disabled={index + d < 0 || index + d >= count}
          onClick={() => move(index + d)}
        >
          {d === 1 ? <ArrowDown size={15} /> : <ArrowUp size={15} />}
        </button>
      ))}
    </span>
  );
}
const images = [
  "code",
  "java",
  "javascript",
  "python",
  "linux",
  "data",
  "sql",
  "git",
  "html",
  "css",
  "http",
  "algorithm",
];
export function Overview({
  doc,
  update,
  slug,
  changeSlug,
  locked,
}: {
  doc: Doc;
  update: (d: Partial<Doc>) => void;
  slug: string;
  changeSlug: (v: string) => void;
  locked: boolean;
}) {
  return (
    <>
      <h3>Thông tin lộ trình</h3>
      <div className={s.two}>
        <Field
          label="Tên lộ trình"
          value={doc.name}
          set={(name) => update({ name })}
          limit={80}
        />
        <Field
          label="Đường dẫn lộ trình"
          value={slug}
          set={changeSlug}
          limit={40}
          locked={locked}
        />
      </div>
      <small>
        {locked
          ? "Đường dẫn cố định để giữ liên kết đã chia sẻ."
          : "Dùng chữ thường a–z và dấu gạch ngang. Ví dụ mobile-app."}
      </small>
      <Field
        label="Mô tả lộ trình"
        value={doc.summary}
        set={(summary) => update({ summary })}
        limit={600}
        multi
      />
      <label className={s.field}>
        Thứ tự hiển thị
        <input
          type="number"
          min={1}
          max={9999}
          value={doc.position || ""}
          onChange={(e) => update({ position: Number(e.target.value) })}
        />
      </label>
      <h4>Ảnh đại diện</h4>
      <div className={s.images}>
        {images.map((slug) => (
          <button
            type="button"
            key={slug}
            aria-pressed={slug === doc.cover}
            aria-label={"Ảnh " + slug}
            onClick={() => update({ cover: slug })}
          >
            <CourseArt course={{ slug, title: "" }} />
          </button>
        ))}
      </div>
    </>
  );
}
function Picker({
  items,
  value,
  onSelect,
  label,
  clear,
}: {
  items: { value: number; name: string }[];
  value: number | null;
  onSelect: (id: number | null) => void;
  label: string;
  clear: string;
}) {
  const [filter, set] = useState("");
  const active = items.some((x) => x.value === value);
  return (
    <div className={s.picker}>
      <input
        type="search"
        aria-label={"Tìm " + label}
        placeholder={"Tìm " + label + "…"}
        value={filter}
        onChange={(e) => set(e.target.value)}
      />
      <label className={s.field}>
        {label}
        <select
          value={value ?? ""}
          onChange={(e) => {
            onSelect(Number(e.target.value) || null);
            set("");
          }}
        >
          <option value="">{clear}</option>
          {value && !active && (
            <option value={value} disabled>
              Không còn công khai
            </option>
          )}
          {items
            .filter(
              (x) =>
                x.value === value ||
                x.name.toLowerCase().includes(filter.trim().toLowerCase()),
            )
            .map((x) => (
              <option key={x.value} value={x.value}>
                {x.name}
              </option>
            ))}
        </select>
      </label>
    </div>
  );
}
type Links = { resources: Resource[] };
function Lab({
  resources,
  value,
  set,
}: { value: number | null; set: (id: number | null) => void } & Links) {
  return (
    <Picker
      label="Bài lập trình"
      clear="Không yêu cầu bài lập trình"
      value={value}
      onSelect={set}
      items={resources.flatMap((r) =>
        r.exerciseId
          ? [{ value: r.exerciseId, name: r.course + " / " + r.exercise }]
          : [],
      )}
    />
  );
}
export function StageFields({
  step,
  patch,
  resources,
}: { step: Stage; patch: (p: Partial<Stage>) => void } & Links) {
  return (
    <>
      <h3>Thiết lập bậc</h3>
      <div className={s.two}>
        <Field
          label="Tên bậc"
          value={step.label}
          set={(label) => patch({ label })}
          limit={80}
        />
        <Field
          label="Kinh nghiệm tham khảo"
          value={step.experience}
          set={(experience) => patch({ experience })}
          limit={80}
        />
      </div>
      <Field
        label="Tiêu đề bậc"
        value={step.title}
        set={(title) => patch({ title })}
      />
      <Field
        label="Mục tiêu"
        value={step.goal}
        set={(goal) => patch({ goal })}
        multi
        limit={1500}
      />
      <Field
        label="Dự án thực hành"
        value={step.project}
        set={(project) => patch({ project })}
        limit={250}
      />
      {step.checks.map((v, i) => (
        <Field
          key={i}
          label={"Tiêu chí tự đánh giá " + (i + 1)}
          value={v}
          set={(val) =>
            patch({ checks: step.checks.map((k, n) => (i === n ? val : k)) })
          }
          limit={600}
        />
      ))}
      <Lab
        resources={resources}
        value={step.labId}
        set={(labId) => patch({ labId })}
      />
    </>
  );
}
export function SkillFields({
  item,
  patch,
  resources,
  remove,
}: {
  item: Skill;
  patch: (p: Partial<Skill>) => void;
  remove: () => void;
} & Links) {
  const lessons = new Map(resources.map((r) => [r.id, r]));
  const lesson = lessons.get(item.lessonId ?? 0);
  return (
    <>
      <h3>Chi tiết kỹ năng</h3>
      <Field
        label="Tên kỹ năng"
        value={item.title}
        set={(title) => patch({ title })}
      />
      <Field
        label="Mô tả kỹ năng"
        multi
        value={item.description}
        limit={1200}
        set={(description) => patch({ description })}
      />
      <h4>Tài nguyên đã xuất bản</h4>
      <Picker
        key={item.lessonId}
        label="Khóa học / Bài học"
        clear="Chọn một bài học"
        value={item.lessonId}
        items={Array.from(lessons.values(), (r) => ({
          value: r.id,
          name: r.course + " / " + r.title,
        }))}
        onSelect={(lessonId) => {
          const next = lessons.get(lessonId ?? 0);
          patch({
            lessonId,
            title: item.title || next?.title || "",
            needsQuiz: !!next?.quiz,
          });
        }}
      />
      <Lab
        resources={resources}
        value={item.exerciseId}
        set={(exerciseId) => patch({ exerciseId })}
      />
      <h4>Điều kiện hoàn thành</h4>
      <label className={s.check}>
        <input
          type="checkbox"
          checked={item.mandatory}
          onChange={(e) => patch({ mandatory: e.target.checked })}
        />
        Bắt buộc để hoàn thành lộ trình
      </label>
      <label className={s.check}>
        <input
          type="checkbox"
          checked={item.needsQuiz}
          disabled={!lesson?.quiz && !item.needsQuiz}
          onChange={(e) => patch({ needsQuiz: e.target.checked })}
        />
        Đạt tối đa quiz của bài học
      </label>
      <small>
        Luôn cần hoàn thành bài học. Bài lập trình liên kết cần kết quả
        Accepted.
      </small>
      <button type="button" className={s.remove} onClick={remove}>
        <Trash2 size={16} /> Xóa kỹ năng
      </button>
    </>
  );
}
export function Exam({
  doc,
  update,
}: {
  doc: Doc;
  update: (patch: Partial<Doc>) => void;
}) {
  const qs = doc.questions;
  return (
    <>
      <h3>Bài kiểm tra đầu vào</h3>
      <p>
        Soạn 3–30 câu. Chọn đáp án đúng cho từng câu. Tỷ lệ đúng dùng để gợi ý
        một trong bốn bậc theo thứ tự hiển thị.
      </p>
      {qs.map((q, i) => {
        const edit = (patch: Partial<typeof q>) =>
          update({
            questions: qs.map((x, n) => (i === n ? { ...x, ...patch } : x)),
          });
        return (
          <fieldset className={s.question} key={i}>
            <legend>Câu {i + 1}</legend>
            <Field
              label="Nội dung câu hỏi"
              value={q.prompt}
              set={(prompt) => edit({ prompt })}
              multi
              limit={500}
            />
            {q.choices.map((v, j) => (
              <div className={s.choice} key={j}>
                <input
                  type="radio"
                  aria-label={"Chọn đáp án " + (j + 1) + " đúng"}
                  name={"answer-" + i}
                  checked={q.answer === j}
                  onChange={() => edit({ answer: j })}
                />
                <input
                  value={v}
                  aria-label={"Đáp án " + (j + 1)}
                  maxLength={240}
                  onChange={(e) =>
                    edit({
                      choices: q.choices.map((x, n) =>
                        j === n ? e.target.value : x,
                      ),
                    })
                  }
                />
                <button
                  disabled={q.choices.length <= 2}
                  aria-label={"Xóa đáp án " + (j + 1)}
                  onClick={() =>
                    edit({
                      choices: q.choices.filter((_, n) => n !== j),
                      answer:
                        j === q.answer ? 0 : q.answer - Number(j < q.answer),
                    })
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
            <div className={s.actions}>
              <button
                disabled={q.choices.length >= 5}
                onClick={() => edit({ choices: [...q.choices, ""] })}
              >
                Thêm đáp án
              </button>
              <Order
                index={i}
                count={qs.length}
                label={"câu " + (i + 1)}
                move={(to) => update({ questions: moved(qs, i, to) })}
              />
              <button
                onClick={() =>
                  update({ questions: qs.filter((_, n) => i !== n) })
                }
              >
                Xóa câu
              </button>
            </div>
          </fieldset>
        );
      })}
      <button
        className={s.add}
        disabled={qs.length >= 30}
        onClick={() =>
          update({
            questions: [...qs, { prompt: "", choices: ["", ""], answer: 0 }],
          })
        }
      >
        <Plus size={16} />
        Thêm câu hỏi
      </button>
    </>
  );
}
