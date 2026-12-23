"use client";

import { useMemo, useSyncExternalStore } from "react";

const DRAFT_EVENT = "edusky-draft-change";
const memoryDrafts = new Map<string, string>();

// Keep fallback drafts private even when the editor is unmounted at logout.
if (typeof window !== "undefined") {
  window.addEventListener("edusky-session-reset", (event) => {
    const preserveGuest = (event as CustomEvent<{ preserveGuest: boolean }>)
      .detail?.preserveGuest;
    for (const key of memoryDrafts.keys()) {
      if (!preserveGuest || !key.endsWith(":guest")) memoryDrafts.delete(key);
    }
    window.dispatchEvent(new Event(DRAFT_EVENT));
  });
}

export function useDraftCode(
  exerciseId: number | string,
  userId: number | undefined,
  starterCode: string,
) {
  const draft = useMemo(() => {
    const guestKey = `edusky:exercise:${exerciseId}:guest`;
    const key = userId
      ? `edusky:exercise:${exerciseId}:user:${userId}`
      : guestKey;

    const storage = () => (userId ? localStorage : sessionStorage);
    const read = (name: string) => {
      try {
        return (name === guestKey ? sessionStorage : storage()).getItem(name);
      } catch {
        return null;
      }
    };
    return {
      subscribe(listener: () => void) {
        window.addEventListener(DRAFT_EVENT, listener);
        const cleared = (e: StorageEvent) => {
          if ((e.key === key || e.key === null) && e.newValue === null) {
            memoryDrafts.delete(key);
            listener();
          }
        };
        window.addEventListener("storage", cleared);
        return () => {
          window.removeEventListener(DRAFT_EVENT, listener);
          window.removeEventListener("storage", cleared);
        };
      },
      getSnapshot() {
        return (
          memoryDrafts.get(key) ??
          read(key) ??
          memoryDrafts.get(guestKey) ??
          read(guestKey) ??
          starterCode
        );
      },
      getServerSnapshot: () => starterCode,
      set(value: string) {
        memoryDrafts.set(key, value);
        try {
          if (value === starterCode) {
            storage().removeItem(key);
            memoryDrafts.delete(guestKey);
            sessionStorage.removeItem(guestKey);
          } else storage().setItem(key, value);
        } catch {
          // Editing remains available when the browser disables session storage.
        }
        window.dispatchEvent(new Event(DRAFT_EVENT));
      },
      status() {
        const current = memoryDrafts.get(key);
        if (
          current !== undefined &&
          current !== starterCode &&
          read(key) !== current
        )
          return "Chỉ giữ trong bộ nhớ";
        if (userId && read(key) !== null) return "Đã lưu trên trình duyệt";
        if (read(guestKey) !== null) return "Bản nháp trong tab này";
        return userId ? "Tự lưu trên trình duyệt" : "Bản nháp trong tab này";
      },
    };
  }, [exerciseId, userId, starterCode]);

  const code = useSyncExternalStore(
    draft.subscribe,
    draft.getSnapshot,
    draft.getServerSnapshot,
  );
  const status = useSyncExternalStore(draft.subscribe, draft.status, () => "");
  return [code, draft.set, status] as const;
}
