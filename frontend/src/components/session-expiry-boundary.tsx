"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { updateSessionCache } from "@/features/auth/use-auth";
import {
  isAccountActionPath,
  sessionReturnPath,
} from "@/features/auth/session-navigation";

export function SessionExpiryBoundary() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const processing = useRef(false);

  useEffect(() => {
    async function handleExpiry() {
      if (processing.current || isAccountActionPath(window.location.pathname))
        return;
      processing.current = true;
      const returnTo = sessionReturnPath(window.location);
      try {
        const cleared = await updateSessionCache(queryClient, null);
        if (cleared && !isAccountActionPath(window.location.pathname)) {
          router.replace(
            `/login?returnTo=${encodeURIComponent(returnTo)}&expired=1`,
          );
        }
      } finally {
        processing.current = false;
      }
    }
    window.addEventListener("edusky-session-expired", handleExpiry);
    return () =>
      window.removeEventListener("edusky-session-expired", handleExpiry);
  }, [queryClient, router]);
  return null;
}
