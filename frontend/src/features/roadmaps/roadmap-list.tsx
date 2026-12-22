import {
  AlertTriangle,
  Circle,
  CircleCheck,
  CircleDot,
  Flag,
} from "lucide-react";
import Link from "next/link";
import { coursePath, lessonPath } from "@/lib/catalog";
import { progressLabels } from "@/features/learning/learning-api";
import type {
  LearningPathProgress,
  LearningPathPublicNode,
} from "./learning-path-api";
import { roadmapLevels, type RoadmapDraft } from "./roadmap-model";
import styles from "./roadmap.module.css";

type Status = LearningPathProgress["nodes"][number]["status"];
type ViewMode = "graph" | "list";
const statuses = {
  NOT_STARTED: { icon: Circle, label: progressLabels.NOT_STARTED },
  IN_PROGRESS: { icon: CircleDot, label: progressLabels.IN_PROGRESS },
  COMPLETED: { icon: CircleCheck, label: progressLabels.COMPLETED },
  UNAVAILABLE: { icon: AlertTriangle, label: "Chưa khả dụng" },
};

function StatusLabel({ status }: { status: Status }) {
  const { icon: Icon, label } = statuses[status];
  return (
    <span className={styles.listBadge}>
      <Icon size={14} aria-hidden="true" /> {label}
    </span>
  );
}

export function RoadmapStart() {
  return (
    <span className={`${styles.listBadge} ${styles.startBadge}`}>
      <Flag size={14} aria-hidden="true" /> Điểm bắt đầu
    </span>
  );
}

export function RoadmapLegend() {
  return (
    <ul className={styles.legend} aria-label="Chú giải lộ trình" role="list">
      <li>
        <RoadmapStart />
      </li>
      {(Object.keys(statuses) as Status[]).map((status) => (
        <li key={status}>
          <StatusLabel status={status} />
        </li>
      ))}
    </ul>
  );
}

export function RoadmapViewControls({
  view,
  onChange,
}: {
  view: ViewMode;
  onChange: (mode: ViewMode) => void;
}) {
  return (
    <div
      className={styles.viewControls}
      role="group"
      aria-label="Cách xem lộ trình"
    >
      <button
        type="button"
        className="button button-secondary"
        aria-pressed={view === "graph"}
        onClick={() => onChange("graph")}
      >
        Sơ đồ
      </button>
      <button
        type="button"
        className="button button-secondary"
        aria-pressed={view === "list"}
        onClick={() => onChange("list")}
      >
        Danh sách
      </button>
    </div>
  );
}

export function roadmapResourceHref(node: LearningPathPublicNode) {
  const { type, courseSlug, lessonSlug, exerciseId } = node.resource;
  if (!node.available) return null;
  if (type === "COURSE" && courseSlug) return coursePath(courseSlug);
  if (type === "LESSON" && courseSlug && lessonSlug)
    return lessonPath(courseSlug, lessonSlug);
  if (type === "EXERCISE" && exerciseId) return `/exercises/${exerciseId}`;
  return null;
}

export function RoadmapList({
  draft,
  getNodeDetails,
  starts,
}: {
  draft: RoadmapDraft;
  getNodeDetails: (id: string) => { href: string | null; status?: Status };
  starts: ReadonlySet<string>;
}) {
  const titles = new Map(draft.nodes.map(({ id, title }) => [id, title]));
  return (
    <div
      className={styles.roadmapList}
      role="region"
      aria-label="Danh sách lộ trình"
    >
      {roadmapLevels.map((level) => {
        const items = draft.nodes.filter((node) => node.level === level);
        if (!items.length) return null;
        return (
          <section aria-label={level} key={level}>
            <h3>{level}</h3>
            <ul role="list">
              {items.map((node) => {
                const { href, status } = getNodeDetails(node.id);
                const prerequisites = draft.edges
                  .filter(({ to }) => to === node.id)
                  .map(({ from }) => titles.get(from))
                  .filter(Boolean);
                return (
                  <li className={styles.listNode} key={node.id}>
                    <h4>
                      {href ? (
                        <Link href={href}>{node.title}</Link>
                      ) : (
                        node.title
                      )}
                    </h4>
                    <div className={styles.listBadges}>
                      {starts.has(node.id) && <RoadmapStart />}
                      {status ? (
                        <StatusLabel status={status} />
                      ) : (
                        <span className={styles.listBadge}>
                          Chưa có dữ liệu tiến độ
                        </span>
                      )}
                    </div>
                    {!href && node.description && <p>{node.description}</p>}
                    <p>
                      Tiên quyết
                      {prerequisites.length
                        ? `: ${prerequisites.join(", ")}`
                        : ": Không có"}
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
