import { api } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import {
  roadmapLevels,
  type RoadmapDraft,
  type RoadmapNode,
} from "./roadmap-model";

type Schema = components["schemas"];
export type AdminCourseItem = Schema["AdminCourseItem"];
export type AdminCourseDetail = Schema["AdminCourseDetail"];
export type AdminCoursePage = Schema["AdminCoursePage"];
export type AdminLessonItem = Schema["AdminLessonItem"];
export type AdminExerciseItem = {
  id: number;
  title: string;
  language: string;
  difficulty: string;
  courseSlug: string;
  courseTitle: string;
  lessonSlug: string;
  lessonTitle: string;
  published: boolean;
};
export type AdminExercisePage = {
  items: AdminExerciseItem[];
  page: number;
  size: number;
  totalElements: number;
};
export type RoadmapResourceType = "COURSE" | "LESSON" | "EXERCISE";
export type LearningPathNode = Omit<
  Schema["LearningPathNode"],
  "durationMinutes"
> & {
  durationMinutes?: number | null;
};
export type LearningPathPublicNode = Omit<
  Schema["LearningPathPublicNode"],
  "durationMinutes"
> & {
  durationMinutes?: number | null;
};
export type LearningPathDraft = Omit<
  Schema["LearningPathDraft"],
  "nodes" | "unavailableNodeIds"
> & {
  nodes: LearningPathNode[];
  unavailableNodeIds?: string[];
};
export type LearningPathDraftPage = Schema["LearningPathDraftPage"];
export type LearningPathPage = Schema["LearningPathPage"];
export type PublishedLearningPath = Omit<
  Schema["PublishedLearningPath"],
  "nodes"
> & {
  nodes: LearningPathPublicNode[];
};
export type SaveLearningPathDraft = Omit<
  Schema["SaveLearningPathDraft"],
  "nodes"
> & {
  nodes: LearningPathNode[];
};
export type PublishedPlacement = Schema["PublishedPlacement"];
export type PlacementAttempt = Schema["PlacementAttempt"];
export type PlacementAttemptPage = Schema["PlacementAttemptPage"];
export type LearningPathProgress = Schema["LearningPathProgress"];
export type DraftQuestion = Schema["PlacementDraftQuestion"];
type Level = PublishedLearningPath["levels"][number];

const levelCodes: Level[] = [
  "BEGINNER",
  "FOUNDATION",
  "INTERMEDIATE",
  "ADVANCED",
  "SENIOR",
];
export const levelLabel = (level: Level) =>
  roadmapLevels[levelCodes.indexOf(level)];

export function fromLearningPath(
  path: LearningPathDraft | PublishedLearningPath,
): RoadmapDraft {
  return {
    version: 1,
    title: path.title,
    description: path.description,
    ...("placement" in path ? { placement: path.placement } : {}),
    nodes: [...path.nodes]
      .sort(
        (a, b) =>
          levelCodes.indexOf(a.level) - levelCodes.indexOf(b.level) ||
          a.position - b.position,
      )
      .map((node) => ({
        id: node.id,
        level: levelLabel(node.level),
        title: node.title,
        description: node.description,
        courseSlug: node.resource.courseSlug ?? "",
        lessonSlug: node.resource.lessonSlug ?? undefined,
        exerciseId: node.resource.exerciseId ?? undefined,
        ...(node.durationMinutes != null
          ? { durationMinutes: node.durationMinutes }
          : {}),
        x: node.x,
        y: node.y,
      })),
    edges: path.edges.map(({ fromNodeId, toNodeId }) => ({
      from: fromNodeId,
      to: toNodeId,
    })),
  };
}

export function saveLearningPath(
  draft: RoadmapDraft,
  revision: number,
): SaveLearningPathDraft {
  const positions = new Map<Level, number>();
  return {
    title: draft.title.trim(),
    description: draft.description?.trim() ?? "",
    revision,
    nodes: draft.nodes.map((node) => {
      const level = levelCodes[roadmapLevels.indexOf(node.level)];
      const position = positions.get(level) ?? 0;
      positions.set(level, position + 1);
      return {
        id: node.id,
        title: node.title,
        description: node.description,
        level,
        position,
        durationMinutes: node.durationMinutes ?? null,
        x: node.x ?? null,
        y: node.y ?? null,
        resource: resourceFor(node),
      };
    }),
    edges: draft.edges.map(({ from, to }) => ({
      fromNodeId: from,
      toNodeId: to,
    })),
    placement: draft.placement ?? [],
  };
}

function resourceFor(node: RoadmapNode): Schema["LearningPathResource"] {
  if (node.exerciseId) {
    return {
      type: "EXERCISE",
      courseSlug: null,
      lessonSlug: null,
      exerciseId: node.exerciseId,
    };
  }
  if (!node.courseSlug)
    throw new Error("Nút “" + node.title + "” cần được gắn một tài nguyên.");
  return {
    type: node.lessonSlug ? "LESSON" : "COURSE",
    courseSlug: node.courseSlug,
    lessonSlug: node.lessonSlug || null,
    exerciseId: null,
  };
}

export const adminRoadmapPath = (id: number) => "/admin/learning-paths/" + id;
export const publicRoadmapPath = (slug: string) =>
  "/learning-paths/" + encodeURIComponent(slug);
export const ownRoadmapPath = (id: number) => "/me/learning-paths/" + id;

type PageResponse<T> = {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
};

async function fetchAllPages<T>(
  pathForPage: (page: number) => string,
  signal?: AbortSignal,
): Promise<T[]> {
  const first = await api.get<PageResponse<T>>(pathForPage(0), { signal });
  const items = [...first.items];
  const totalPages = Math.ceil(first.totalElements / Math.max(first.size, 1));
  for (let page = 1; page < totalPages; page += 1) {
    const next = await api.get<PageResponse<T>>(pathForPage(page), { signal });
    items.push(...next.items);
  }
  return items;
}

export function fetchAllAdminCourses(
  signal?: AbortSignal,
): Promise<AdminCourseItem[]> {
  return fetchAllPages<AdminCourseItem>(
    (page) => `/admin/courses?page=${page}&size=50`,
    signal,
  );
}

export function fetchAdminCourseDetail(
  courseSlug: string,
  signal?: AbortSignal,
): Promise<AdminCourseDetail> {
  return api.get<AdminCourseDetail>(
    `/admin/courses/${encodeURIComponent(courseSlug)}`,
    { signal },
  );
}

export function fetchAdminExercises({
  courseSlug,
  lessonSlug,
  signal,
}: {
  courseSlug?: string;
  lessonSlug?: string;
  signal?: AbortSignal;
} = {}): Promise<AdminExerciseItem[]> {
  return fetchAllPages<AdminExerciseItem>((page) => {
    const params = new URLSearchParams({
      page: String(page),
      size: "50",
    });
    if (courseSlug) params.set("courseSlug", courseSlug);
    if (lessonSlug) params.set("lessonSlug", lessonSlug);
    return `/admin/exercises?${params.toString()}`;
  }, signal);
}
