import type { components } from "@/lib/api/schema";
type Schema = components["schemas"];
type Content = Schema["ExerciseDraftContent"];

export const blank: Content = {
  title: "",
  difficulty: "EASY",
  statementMarkdown: "",
  starterCode: "",
  referenceSolution: "",
  maxScore: 100,
  testCases: [],
};

export function ExerciseFields({
  content,
  onChange,
}: {
  content: Content;
  onChange: (next: Content) => void;
}) {
  function set<K extends keyof Content>(key: K, value: Content[K]) {
    onChange({ ...content, [key]: value });
  }
  return (
    <>
      <label className="form-field">
        <span>Tiêu đề bài tập</span>
        <input
          className="input"
          value={content.title}
          required
          maxLength={200}
          onChange={({ target }) => set("title", target.value)}
        />
      </label>
      <label className="form-field">
        <span>Độ khó</span>
        <select
          className="input"
          value={content.difficulty}
          onChange={({ target }) =>
            set("difficulty", target.value as Content["difficulty"])
          }
        >
          <option value="EASY">Cơ bản</option>
          <option value="MEDIUM">Trung bình</option>
          <option value="HARD">Nâng cao</option>
        </select>
      </label>
      <label className="form-field">
        <span>Đề bài Markdown</span>
        <textarea
          className="input"
          rows={5}
          value={content.statementMarkdown}
          required
          maxLength={10000}
          onChange={({ target }) => set("statementMarkdown", target.value)}
        />
      </label>
      <label className="form-field">
        <span>Mã mẫu Python</span>
        <textarea
          className="input"
          rows={3}
          value={content.starterCode}
          maxLength={16000}
          onChange={({ target }) => set("starterCode", target.value)}
        />
      </label>
      <label className="form-field">
        <span>Lời giải riêng của tác giả</span>
        <textarea
          className="input"
          rows={4}
          value={content.referenceSolution ?? ""}
          maxLength={16000}
          onChange={({ target }) => set("referenceSolution", target.value)}
        />
      </label>
      <label className="form-field">
        <span>Điểm tối đa</span>
        <input
          className="input"
          type="number"
          min={1}
          max={1000}
          required
          value={Number.isNaN(content.maxScore) ? "" : content.maxScore}
          onChange={({ target }) => set("maxScore", target.valueAsNumber)}
        />
      </label>
      <TestCases
        items={content.testCases}
        change={(testCases) => set("testCases", testCases)}
      />
    </>
  );
}

function TestCases({
  items,
  change,
}: {
  items: Content["testCases"];
  change: (items: Content["testCases"]) => void;
}) {
  function update(
    index: number,
    part: Partial<Schema["ExerciseDraftTestCase"]>,
  ) {
    change(
      items.map((item, current) =>
        current === index ? { ...item, ...part } : item,
      ),
    );
  }
  return (
    <>
      {items.map((item, index) => (
        <fieldset key={index}>
          <legend>Test case {index + 1}</legend>
          <label className="form-field">
            <span>Đầu vào test {index + 1}</span>
            <textarea
              className="input"
              rows={2}
              value={item.stdin}
              maxLength={4096}
              onChange={({ target }) => update(index, { stdin: target.value })}
            />
          </label>
          <label className="form-field">
            <span>Đầu ra mong đợi test {index + 1}</span>
            <textarea
              className="input"
              rows={2}
              value={item.expectedOutput}
              maxLength={4096}
              onChange={({ target }) =>
                update(index, { expectedOutput: target.value })
              }
            />
          </label>
          <label className="form-field">
            <span>Trọng số test {index + 1}</span>
            <input
              className="input"
              type="number"
              min={1}
              max={100}
              required
              value={Number.isNaN(item.weight) ? "" : item.weight}
              onChange={({ target }) =>
                update(index, { weight: target.valueAsNumber })
              }
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={item.public}
              onChange={({ target }) =>
                update(index, { public: target.checked })
              }
            />{" "}
            Công khai test {index + 1}
          </label>
          <button
            className="button button-secondary"
            type="button"
            onClick={() =>
              change(items.filter((_, current) => current !== index))
            }
          >
            Xóa test {index + 1}
          </button>
        </fieldset>
      ))}
      <button
        className="button button-secondary"
        type="button"
        disabled={items.length >= 20}
        onClick={() =>
          change([
            ...items,
            { stdin: "", expectedOutput: "", public: false, weight: 1 },
          ])
        }
      >
        Thêm test case
      </button>
    </>
  );
}
