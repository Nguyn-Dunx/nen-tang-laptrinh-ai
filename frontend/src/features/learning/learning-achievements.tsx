"use client";

import { useQuery } from "@tanstack/react-query";
import { Award } from "lucide-react";
import { ErrorState, LoadingState } from "@/components/feedback";
import { api } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { AchievementShare } from "./achievement-share";
import { learningKeys } from "./learning-api";
import styles from "./learning-achievements.module.css";

type Achievement = components["schemas"]["LearningAchievement"];
const badges: Record<
  Achievement["code"],
  { title: string; description: string }
> = {
  FIRST_LESSON: {
    title: "Bài học đầu tiên",
    description: "Hoàn thành bài học đầu tiên.",
  },
  FIRST_COURSE: {
    title: "Khóa học đầu tiên",
    description: "Hoàn thành mọi bài học trong một khóa.",
  },
  FIRST_WEEKLY_GOAL: {
    title: "Tuần đầu đạt mục tiêu",
    description: "Đạt mục tiêu số ngày học lần đầu.",
  },
};

const dateFormat = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "medium",
  timeZone: "Asia/Ho_Chi_Minh",
});

export function LearningAchievements({ userId }: { userId: number }) {
  const earned = useQuery({
    queryKey: learningKeys.achievements(userId),
    queryFn: ({ signal }) =>
      api.get<Achievement[]>("/me/learning/achievements", { signal }),
  });

  return (
    <section
      className={`panel ${styles.achievements}`}
      aria-labelledby="achievements-title"
    >
      <h2 id="achievements-title">Huy hiệu thành tựu</h2>
      {earned.isPending ? (
        <LoadingState />
      ) : earned.isError ? (
        <ErrorState error={earned.error} retry={() => void earned.refetch()} />
      ) : (
        <ul role="list">
          {Object.entries(badges).map(([code, badge]) => {
            const achievement = earned.data.find((item) => item.code === code);
            return (
              <li key={code}>
                <Award size={22} aria-hidden="true" />
                <div>
                  <h3>{badge.title}</h3>
                  <p>{badge.description}</p>
                  {achievement ? (
                    <p>
                      Đã nhận{" "}
                      <time dateTime={achievement.earnedAt}>
                        {dateFormat.format(new Date(achievement.earnedAt))}
                      </time>
                    </p>
                  ) : (
                    <p>Chưa nhận</p>
                  )}
                  {achievement && (
                    <AchievementShare
                      title={badge.title}
                      description={badge.description}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
