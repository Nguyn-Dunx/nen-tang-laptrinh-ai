// A convenience filter, not a guarantee that a draft is free of private information.
export function snippetForTutor(source: string) {
  const scrubbed = source
    .replace(
      /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/gi,
      "[redacted]",
    )
    .split(/\r?\n/)
    .map((line) =>
      /(?:password|passwd|secret|api[_-]?key|access[_-]?token|authorization|bearer\s+|sk-[a-z0-9_-]{12,})/i.test(
        line,
      )
        ? "[redacted]"
        : line.replace(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi, "[email]"),
    )
    .join("\n");
  return Array.from(scrubbed).slice(0, 600).join("");
}
