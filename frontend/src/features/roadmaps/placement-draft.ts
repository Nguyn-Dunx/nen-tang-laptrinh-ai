export function clearPlacementDraft(key: string) {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // The form can still run with answers in memory.
  }
}

export function readPlacementDraft(
  key: string,
  version: number,
): Record<string, string> {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key) ?? "null");
    if (
      draft?.version === version &&
      draft.answers &&
      typeof draft.answers === "object"
    ) {
      return Object.fromEntries(
        Object.entries(draft.answers).filter(
          (entry): entry is [string, string] => typeof entry[1] === "string",
        ),
      );
    }
  } catch {
    // A missing or corrupt draft is equivalent to a fresh attempt.
  }
  clearPlacementDraft(key);
  return {};
}

export function savePlacementDraft(
  key: string,
  version: number,
  answers: Record<string, string>,
) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ version, answers }));
    return true;
  } catch {
    clearPlacementDraft(key);
    return false;
  }
}
