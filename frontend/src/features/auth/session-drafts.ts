const DRAFT_PREFIX = "edusky:exercise:";
const AUTHOR_DRAFT_PREFIX = "edusky:author-drafts:v1:";
const ROADMAP_DRAFT_PREFIX = "edusky:roadmap-draft:v1:";
const PLACEMENT_DRAFT_PREFIX = "edusky:placement:v1:";

export function authorDraftKey(accountId: number) {
  return AUTHOR_DRAFT_PREFIX + accountId;
}

export function placementDraftKey(accountId: number, pathId: number) {
  return `${PLACEMENT_DRAFT_PREFIX}${accountId}:${pathId}`;
}

export function clearSessionDrafts(preserveGuest: boolean) {
  if (typeof window === "undefined") return;

  try {
    const keys = Array.from({ length: sessionStorage.length }, (_, index) =>
      sessionStorage.key(index),
    );
    for (const key of keys) {
      if (!key) continue;
      const isExercise = key.startsWith(DRAFT_PREFIX);
      if (
        !isExercise &&
        !key.startsWith(AUTHOR_DRAFT_PREFIX) &&
        !key.startsWith(ROADMAP_DRAFT_PREFIX) &&
        !key.startsWith(PLACEMENT_DRAFT_PREFIX)
      )
        continue;
      if (preserveGuest && isExercise && key.endsWith(":guest")) continue;
      sessionStorage.removeItem(key);
    }
  } catch {
    // The editor also receives the event when browser storage is unavailable.
  }
  window.dispatchEvent(
    new CustomEvent("edusky-session-reset", { detail: { preserveGuest } }),
  );
}
