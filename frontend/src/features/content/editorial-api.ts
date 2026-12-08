import type { components } from "@/lib/api/schema";

type Schema = components["schemas"];
export type AdminAuthor = Schema["AdminAuthor"];
export type AdminAuthorPage = Schema["AdminAuthorPage"];
export type AuthorCourse = Schema["AuthorCourse"];
export type AuthorCoursePage = Schema["AuthorCoursePage"];
export type LessonDraftPage = Schema["LessonDraftPage"];
export type LessonDraft = Schema["LessonDraft"];
export type EditorialReviewPage = Schema["EditorialReviewPage"];
export type EditorialReviewDetail = Schema["EditorialReviewDetail"];
export type EditorialReview = Schema["EditorialReview"];
export type EditorialDecision = Schema["EditorialDecision"];
export type CourseAuthorList = Schema["CourseAuthorList"];
export const reviewStatus = {
  DRAFT: "Bản nháp",
  IN_REVIEW: "Chờ duyệt",
  CHANGES_REQUESTED: "Cần chỉnh sửa",
  APPROVED: "Đã duyệt",
  PUBLISHED: "Đã xuất bản",
} satisfies Record<LessonDraft["status"], string>;

export const courseDraftsPath = (courseId: number) =>
  "/author/courses/" + courseId + "/lesson-drafts";
export const lessonDraftPath = (id: number) => "/author/lesson-drafts/" + id;
export const reviewPath = (id: number) => "/admin/reviews/" + id;

export function adminAuthorsPath(
  params: { query?: string; page?: number; size?: number } = {},
) {
  const search = new URLSearchParams();
  const trimmed = params.query?.trim();
  if (trimmed) search.set("query", trimmed);
  if (params.page !== undefined) search.set("page", String(params.page));
  if (params.size !== undefined) search.set("size", String(params.size));
  const queryString = search.toString();
  return queryString ? `/admin/authors?${queryString}` : "/admin/authors";
}

export function reviewQueuePath(params: {
  status: EditorialReview["status"];
  courseId?: number;
  page: number;
}) {
  const search = new URLSearchParams({
    status: params.status,
    page: String(params.page),
  });
  if (params.courseId !== undefined)
    search.set("courseId", String(params.courseId));
  return `/admin/review-queue?${search.toString()}`;
}

const editorialTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatEditorialTimestamp(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return editorialTimeFormatter.format(date);
}
