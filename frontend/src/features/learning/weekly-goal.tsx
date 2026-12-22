"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ErrorState, LoadingState } from "@/components/feedback";
import { api, getErrorMessage } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { learningKeys } from "./learning-api";
import styles from "./weekly-goal.module.css";

type Goal = components["schemas"]["WeeklyGoal"];
const endpoint = "/me/learning/weekly-goal";
const weekDate = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeZone: "UTC",
});

export function WeeklyGoal({ userId }: { userId: number }) {
  const client = useQueryClient();
  const key = [...learningKeys.account(userId), "weekly-goal"];
  const goal = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api.get<Goal>(endpoint, { signal }),
  });
  const save = useMutation({
    mutationFn: (daysPerWeek: number) =>
      api.put<Goal>(endpoint, { daysPerWeek }),
    onSuccess: (data) => {
      client.setQueryData(key, data);
      void client.invalidateQueries({
        queryKey: learningKeys.achievements(userId),
      });
    },
  });
  const data = goal.data;

  return (
    <section
      className={`panel ${styles.goal}`}
      aria-labelledby="weekly-goal-title"
    >
      <h2 id="weekly-goal-title">Mục tiêu học tập tuần</h2>
      {goal.isPending && <LoadingState />}
      {goal.isError && (
        <ErrorState error={goal.error} retry={() => void goal.refetch()} />
      )}
      {data && (
        <>
          <p>
            Tuần từ {weekDate.format(new Date(data.weekStart))}. Một ngày học
            được tính khi bạn hoàn thành ít nhất một bài học mới.
          </p>
          {data.daysPerWeek > 0 ? (
            <div className={styles.progress}>
              <progress
                aria-label="Tiến độ mục tiêu tuần"
                value={Math.min(data.completedDays, data.daysPerWeek)}
                max={data.daysPerWeek}
              />
              <span>
                {data.completedDays}/{data.daysPerWeek} ngày học
                {data.completedDays >= data.daysPerWeek && " · Đã đạt mục tiêu"}
              </span>
            </div>
          ) : (
            <p>Mục tiêu đang tắt.</p>
          )}
          <form
            key={data.daysPerWeek}
            onSubmit={(event) => {
              event.preventDefault();
              save.mutate(
                Number(new FormData(event.currentTarget).get("days")),
              );
            }}
          >
            <label>
              Ngày học mỗi tuần
              <select
                name="days"
                defaultValue={data.daysPerWeek}
                disabled={save.isPending}
              >
                <option value={0}>Tắt mục tiêu</option>
                {Array.from({ length: 7 }, (_, index) => index + 1).map(
                  (day) => (
                    <option key={day} value={day}>
                      {day} ngày
                    </option>
                  ),
                )}
              </select>
            </label>
            <button
              type="submit"
              className="button button-primary"
              disabled={save.isPending}
            >
              {save.isPending ? "Đang lưu…" : "Lưu mục tiêu"}
            </button>
          </form>
          {save.isSuccess && <p role="status">Đã lưu mục tiêu.</p>}
          {save.isError && (
            <p role="alert">
              {getErrorMessage(
                save.error,
                "Chưa lưu được mục tiêu. Hãy thử lại.",
              )}
            </p>
          )}
        </>
      )}
    </section>
  );
}
