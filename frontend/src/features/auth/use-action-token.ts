"use client";

import { useState, useSyncExternalStore } from "react";
import { createActionTokenStore } from "./action-token";

function createTokenStore() {
  return createActionTokenStore(() => ({
    location: window.location,
    replaceUrl: (url) => {
      window.history.replaceState(window.history.state, "", url);
    },
    listen: (listener) => {
      window.addEventListener("hashchange", listener);
      window.addEventListener("popstate", listener);
      return () => {
        window.removeEventListener("hashchange", listener);
        window.removeEventListener("popstate", listener);
      };
    },
  }));
}

export function useActionToken() {
  const [store] = useState(createTokenStore);
  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getServerSnapshot,
  );
  return {
    ...snapshot,
    forget: (invalid = false) => store.forget(snapshot.generation, invalid),
  };
}
