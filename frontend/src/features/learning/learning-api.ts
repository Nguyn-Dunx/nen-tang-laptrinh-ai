import { api } from "@/lib/api/client";
import type {
  CourseProgress,
  ContinueLearning,
  LessonProgress,
  PublishedRoadmap,
  UpdateProgress,
} from "@/lib/api/types";

export const learningKeys = {
  course: (userId: number | undefined, slug: string) =>
    ["learning", userId, "course", slug] as const,
  continue: (userId: number | undefined) =>
    ["learning", userId, "continue"] as const,
  account: (userId: number) => ["learning", userId] as const,
  achievements: (userId: number) =>
    ["learning", userId, "achievements"] as const,
};

export const learningQueries = {
  course: (userId: number | undefined, courseSlug: string) => ({
    queryKey: learningKeys.course(userId, courseSlug),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      api.get<CourseProgress>(
        `/me/learning/courses/${encodeURIComponent(courseSlug)}`,
        { signal },
      ),
    enabled: Boolean(userId),
  }),
  continue: (userId: number | undefined) => ({
    queryKey: learningKeys.continue(userId),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      api.get<ContinueLearning>("/me/learning/continue", { signal }),
    enabled: Boolean(userId),
  }),
  roadmap: (courseSlug: string) => ({
    queryKey: ["roadmap", courseSlug],
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      api.get<PublishedRoadmap>(`/roadmaps/${encodeURIComponent(courseSlug)}`, {
        signal,
      }),
  }),
};

export function recordLessonProgress(
  courseSlug: string,
  lessonSlug: string,
  status: UpdateProgress["status"],
) {
  return api.put<LessonProgress>(
    `/me/learning/courses/${encodeURIComponent(courseSlug)}/lessons/${encodeURIComponent(lessonSlug)}`,
    { status },
  );
}

export const progressLabels = {
  NOT_STARTED: "Chưa bắt đầu",
  IN_PROGRESS: "Đang học",
  COMPLETED: "Đã hoàn thành",
};
