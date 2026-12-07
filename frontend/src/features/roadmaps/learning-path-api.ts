import type { components } from "@/lib/api/schema";
import {
  roadmapLevels,
  type RoadmapDraft,
  type RoadmapNode,
} from "./roadmap-model";

type Schema = components["schemas"];
export type LearningPathDraft = Schema["LearningPathDraft"];
export type LearningPathDraftPage = Schema["LearningPathDraftPage"];
export type LearningPathPage = Schema["LearningPathPage"];
export type PublishedLearningPath = Schema["PublishedLearningPath"];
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
): Schema["SaveLearningPathDraft"] {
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
