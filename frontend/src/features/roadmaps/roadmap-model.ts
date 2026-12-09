import type { components } from "@/lib/api/schema";

type PlacementDraftQuestion = components["schemas"]["PlacementDraftQuestion"];

export const roadmapLevels = [
  "Beginner",
  "Foundation",
  "Intermediate",
  "Advanced",
  "Senior",
] as const;

export type RoadmapLevel = (typeof roadmapLevels)[number];
export const MAX_NODES = 100;
export const MAX_DURATION_MINUTES = 6000;

export type RoadmapNode = {
  id: string;
  level: RoadmapLevel;
  title: string;
  description: string;
  courseSlug: string;
  lessonSlug?: string;
  exerciseId?: number;
  durationMinutes?: number;
  x?: number | null;
  y?: number | null;
};
export type RoadmapEdge = { from: string; to: string };
export type RoadmapDraft = {
  version: 1;
  title: string;
  description?: string;
  placement?: PlacementDraftQuestion[];
  nodes: RoadmapNode[];
  edges: RoadmapEdge[];
};

export const newRoadmap: RoadmapDraft = {
  version: 1,
  title: "",
  nodes: [],
  edges: [],
};

export function edgeError(
  { nodes, edges }: RoadmapDraft,
  { from, to }: RoadmapEdge,
) {
  const source = nodes.find(({ id }) => id === from);
  const target = nodes.find(({ id }) => id === to);
  if (!source || !target || from === to) return "Hãy chọn hai nút khác nhau.";
  if (edges.some((edge) => edge.from === from && edge.to === to))
    return "Hai nút đã được nối theo hướng này.";
  const pending = [to];
  const visited = new Set<string>();
  while (pending.length) {
    const node = pending.pop()!;
    if (node === from) return "Liên kết này tạo vòng lặp tiên quyết.";
    if (visited.has(node)) continue;
    visited.add(node);
    for (const edge of edges) {
      if (edge.from === node) pending.push(edge.to);
    }
  }
  return null;
}

export function moveNode(
  draft: RoadmapDraft,
  id: string,
  level: RoadmapLevel,
  before?: string,
): RoadmapDraft {
  const moving = draft.nodes.find((node) => node.id === id);
  if (!moving || id === before) return draft;
  const nodes = draft.nodes.filter((node) => node.id !== id);
  const target = nodes.findIndex(
    (node) => node.id === before && node.level === level,
  );
  nodes.splice(target < 0 ? nodes.length : target, 0, { ...moving, level });
  return { ...draft, nodes };
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

export const validCourseSlug = /^(?:[a-z0-9]+(?:-[a-z0-9]+)*)?$/;

function isNode(value: unknown): value is RoadmapNode {
  return (
    object(value) &&
    typeof value.id === "string" &&
    /^[a-zA-Z0-9_-]{1,80}$/.test(value.id) &&
    roadmapLevels.some((level) => level === value.level) &&
    typeof value.title === "string" &&
    value.title.trim().length > 0 &&
    value.title.length <= 200 &&
    typeof value.description === "string" &&
    value.description.length <= 700 &&
    typeof value.courseSlug === "string" &&
    value.courseSlug.length <= 100 &&
    validCourseSlug.test(value.courseSlug) &&
    (value.lessonSlug === undefined ||
      (typeof value.lessonSlug === "string" &&
        validCourseSlug.test(value.lessonSlug))) &&
    (value.exerciseId === undefined ||
      (typeof value.exerciseId === "number" &&
        Number.isSafeInteger(value.exerciseId) &&
        value.exerciseId > 0)) &&
    (value.durationMinutes === undefined ||
      value.durationMinutes === null ||
      (typeof value.durationMinutes === "number" &&
        Number.isSafeInteger(value.durationMinutes) &&
        value.durationMinutes >= 1 &&
        value.durationMinutes <= MAX_DURATION_MINUTES)) &&
    [value.x, value.y].every(
      (coordinate) =>
        coordinate == null ||
        (typeof coordinate === "number" && Math.abs(coordinate) <= 100_000),
    )
  );
}

export function parseRoadmap(text: string): RoadmapDraft {
  const invalid =
    "Tệp Roadmap không hợp lệ hoặc dùng định dạng chưa được hỗ trợ.";
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error(invalid);
  }
  if (
    !object(value) ||
    value.version !== 1 ||
    typeof value.title !== "string" ||
    value.title.length > 200 ||
    (value.description !== undefined &&
      (typeof value.description !== "string" ||
        value.description.length > 1000)) ||
    (value.placement !== undefined && !validPlacement(value.placement)) ||
    !Array.isArray(value.nodes) ||
    value.nodes.length > MAX_NODES ||
    !value.nodes.every(isNode) ||
    new Set(value.nodes.map(({ id }) => id)).size !== value.nodes.length ||
    !Array.isArray(value.edges) ||
    value.edges.length > (MAX_NODES * (MAX_NODES - 1)) / 2
  )
    throw new Error(invalid);

  const draft: RoadmapDraft = {
    version: 1,
    title: value.title,
    ...(typeof value.description === "string"
      ? { description: value.description }
      : {}),
    ...(validPlacement(value.placement) ? { placement: value.placement } : {}),
    nodes: value.nodes.map((node) => {
      if (node.durationMinutes !== null) return node;
      const copy = { ...node };
      delete copy.durationMinutes;
      return copy;
    }),
    edges: [],
  };
  for (const edge of value.edges) {
    if (
      !object(edge) ||
      typeof edge.from !== "string" ||
      typeof edge.to !== "string"
    )
      throw new Error(invalid);
    const problem = edgeError(draft, { from: edge.from, to: edge.to });
    if (problem) throw new Error(problem);
    draft.edges.push({ from: edge.from, to: edge.to });
  }
  return draft;
}

function validPlacement(value: unknown): value is PlacementDraftQuestion[] {
  return (
    Array.isArray(value) &&
    value.length <= 25 &&
    value.every(
      (item) =>
        object(item) &&
        typeof item.id === "string" &&
        typeof item.prompt === "string" &&
        typeof item.correctChoiceId === "string" &&
        Array.isArray(item.choices) &&
        item.choices.length >= 2 &&
        item.choices.length <= 6 &&
        item.choices.every(
          (choice) =>
            object(choice) &&
            typeof choice.id === "string" &&
            typeof choice.label === "string",
        ),
    )
  );
}
