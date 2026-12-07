import type { DraftQuestion } from "./learning-path-api";
import styles from "./roadmap.module.css";

export function PlacementEditor({
  items,
  save,
}: {
  items: DraftQuestion[];
  save: (items: DraftQuestion[]) => void;
}) {
  function update(index: number, next: DraftQuestion) {
    save(items.map((item, idx) => (idx === index ? next : item)));
  }
  function add() {
    const correct = crypto.randomUUID();
    save([
      ...items,
      {
        id: crypto.randomUUID(),
        prompt: "",
        correctChoiceId: correct,
        choices: [
          { id: correct, label: "" },
          { id: crypto.randomUUID(), label: "" },
        ],
      },
    ]);
  }
  return (
    <details className={styles.form}>
      <summary>Bài kiểm tra đầu vào ({items.length} câu)</summary>
      {items.map((item, index) => (
        <fieldset className={styles.form} key={item.id}>
          <legend>Câu {index + 1}</legend>
          <label className="form-field">
            <span>Nội dung câu hỏi {index + 1}</span>
            <input
              className="input"
              value={item.prompt}
              maxLength={300}
              onChange={({ target }) =>
                update(index, { ...item, prompt: target.value })
              }
            />
          </label>
          {item.choices.map((choice, choiceIndex) => (
            <label className="form-field" key={choice.id}>
              <span>Lựa chọn {choiceIndex + 1}</span>
              <input
                className="input"
                value={choice.label}
                maxLength={200}
                onChange={({ target }) =>
                  update(index, {
                    ...item,
                    choices: item.choices.map((value) =>
                      value.id === choice.id
                        ? { ...value, label: target.value }
                        : value,
                    ),
                  })
                }
              />
            </label>
          ))}
          <label className="form-field">
            <span>Đáp án đúng cho câu {index + 1}</span>
            <select
              className="input"
              value={item.correctChoiceId}
              onChange={({ target }) =>
                update(index, { ...item, correctChoiceId: target.value })
              }
            >
              {item.choices.map((choice, idx) => (
                <option value={choice.id} key={choice.id}>
                  {choice.label || "Lựa chọn " + (idx + 1)}
                </option>
              ))}
            </select>
          </label>
          <div className={styles.actions}>
            <button
              className="button button-secondary"
              type="button"
              disabled={item.choices.length >= 6}
              onClick={() =>
                update(index, {
                  ...item,
                  choices: [
                    ...item.choices,
                    { id: crypto.randomUUID(), label: "" },
                  ],
                })
              }
            >
              Thêm lựa chọn
            </button>
            <button
              className="button button-secondary"
              type="button"
              onClick={() =>
                save(items.filter((question) => question.id !== item.id))
              }
            >
              Xóa câu hỏi
            </button>
          </div>
        </fieldset>
      ))}
      <button
        className="button button-secondary"
        type="button"
        disabled={items.length >= 25}
        onClick={add}
      >
        Thêm câu hỏi đầu vào
      </button>
    </details>
  );
}
