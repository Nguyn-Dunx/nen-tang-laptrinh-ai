"use client";

import { getErrorMessage } from "@/lib/api/client";
import { ErrorReference } from "@/components/error-reference";

export function SecurityError({ error }: { error: unknown }) {
  if (!error) return null;

  return (
    <div className="security-error" role="alert">
      <p className="error-message">{getErrorMessage(error)}</p>
      <ErrorReference error={error} />
    </div>
  );
}
