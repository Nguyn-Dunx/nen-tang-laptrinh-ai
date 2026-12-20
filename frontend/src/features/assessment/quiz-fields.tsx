import type { components } from "@/lib/api/schema";
import styles from "./assessment.module.css";

type Question = components["schemas"]["QuizQuestion"];
export function emptyQuestion(): Question {
  return { prompt: "", choices: ["", ""], correctIndex: 0, explanation: "" };
}

export function QuizFields({
  questions,
  onChange,
}: {
  questions: Question[];
  onChange: (next: Question[]) => void;
}) {
  function edit(i: number, change: Partial<Question>) {
    onChange(questions.map((q, j) => (j === i ? { ...q, ...change } : q)));
  }
  return (
    <>
      {questions.map((q, i) => (
        <fieldset key={i} className={styles.quizItem}>
          <legend>Câu {i + 1}</legend>
          <label className="form-field">
            Nội dung câu {i + 1}
            <textarea
              className="input"
              required
              maxLength={500}
              value={q.prompt}
              onChange={(e) => edit(i, { prompt: e.target.value })}
            />
          </label>
          <div>
            <strong>Chọn đáp án đúng</strong>
            {q.choices.map((choice, j) => (
              <div key={j} className={styles.answer}>
                <input
                  type="radio"
                  aria-label={`Câu ${i + 1} chọn đáp án ${j + 1}`}
                  name={`correct-${i}`}
                  checked={q.correctIndex === j}
                  onChange={() => edit(i, { correctIndex: j })}
                />
                <input
                  className="input"
                  aria-label={`Câu ${i + 1} đáp án ${j + 1}`}
                  required
                  maxLength={300}
                  value={choice}
                  onChange={(e) =>
                    edit(i, {
                      choices: q.choices.map((v, k) =>
                        k === j ? e.target.value : v,
                      ),
                    })
                  }
                />
                {q.choices.length > 2 && (
                  <button
                    type="button"
                    className="text-link"
                    onClick={() =>
                      edit(i, {
                        choices: q.choices.filter((_, k) => j !== k),
                        correctIndex:
                          q.correctIndex === j
                            ? 0
                            : q.correctIndex > j
                              ? q.correctIndex - 1
                              : q.correctIndex,
                      })
                    }
                  >
                    Xóa
                  </button>
                )}
              </div>
            ))}
            {q.choices.length < 5 && (
              <button
                className="text-link"
                type="button"
                onClick={() => edit(i, { choices: [...q.choices, ""] })}
              >
                + Thêm đáp án
              </button>
            )}
          </div>
          <label className="form-field">
            Giải thích câu {i + 1}
            <textarea
              required
              className="input"
              maxLength={1000}
              value={q.explanation}
              onChange={(e) => edit(i, { explanation: e.target.value })}
            />
          </label>
          {questions.length > 1 && (
            <button
              type="button"
              className="text-link"
              onClick={() => onChange(questions.filter((_, j) => j !== i))}
            >
              Xóa câu {i + 1}
            </button>
          )}
        </fieldset>
      ))}
      {questions.length < 10 && (
        <button
          type="button"
          className="button button-secondary"
          onClick={() => onChange([...questions, emptyQuestion()])}
        >
          Thêm câu hỏi
        </button>
      )}
    </>
  );
}
