const ACCOUNT_ACTION_PATHS = new Set([
  "/login",
  "/register",
  "/verify-email",
  "/reset-password",
]);

export function isAccountActionPath(pathname: string) {
  return ACCOUNT_ACTION_PATHS.has(pathname.replace(/\/$/, ""));
}

export function sessionReturnPath(
  location: Pick<Location, "pathname" | "search">,
) {
  const search = new URLSearchParams(location.search);
  for (const key of [...search.keys()]) {
    if (/token|password|secret/i.test(key)) search.delete(key);
  }
  const query = search.toString();
  return location.pathname + (query ? `?${query}` : "");
}
