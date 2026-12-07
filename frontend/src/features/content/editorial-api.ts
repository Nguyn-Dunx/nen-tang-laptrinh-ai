import type { components } from "@/lib/api/schema";

type Schema = components["schemas"];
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
