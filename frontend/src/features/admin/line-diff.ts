export type DiffLine = {
  kind: "add" | "del" | "same";
  text: string;
  oldNo?: number;
  newNo?: number;
};

export type DiffHunk = {
  lines: DiffLine[];
  collapsed?: number;
  hiddenLines?: DiffLine[];
};

function shortestEditScript(oldLines: string[], newLines: string[]) {
  const n = oldLines.length;
  const m = newLines.length;
  const max = n + m;
  const frontier = new Map<number, number>([[1, 0]]);
  const trace: Map<number, number>[] = [];

  for (let distance = 0; distance <= max; distance += 1) {
    trace.push(new Map(frontier));
    for (let diagonal = -distance; diagonal <= distance; diagonal += 2) {
      const down = frontier.get(diagonal + 1) ?? -1;
      const right = frontier.get(diagonal - 1) ?? -1;
      let x =
        diagonal === -distance ||
        (diagonal !== distance && right < down)
          ? down
          : right + 1;
      let y = x - diagonal;
      while (x < n && y < m && oldLines[x] === newLines[y]) {
        x += 1;
        y += 1;
      }
      frontier.set(diagonal, x);
      if (x >= n && y >= m) {
        const edits: Array<{ kind: DiffLine["kind"]; text: string }> = [];
        let backX = n;
        let backY = m;
        for (let d = distance; d >= 0; d -= 1) {
          const previous = trace[d];
          const k = backX - backY;
          const prevK =
            k === -d || (k !== d && (previous.get(k - 1) ?? -1) < (previous.get(k + 1) ?? -1))
              ? k + 1
              : k - 1;
          const prevX = previous.get(prevK) ?? 0;
          const prevY = prevX - prevK;
          while (backX > prevX && backY > prevY) {
            edits.push({ kind: "same", text: oldLines[backX - 1] });
            backX -= 1;
            backY -= 1;
          }
          if (d === 0) break;
          if (backX === prevX) {
            edits.push({ kind: "add", text: newLines[backY - 1] });
            backY -= 1;
          } else {
            edits.push({ kind: "del", text: oldLines[backX - 1] });
            backX -= 1;
          }
        }
        return edits.reverse();
      }
    }
  }
  return [];
}

export function diffMarkdown(oldText: string, newText: string): {
  hunks: DiffHunk[];
  added: number;
  removed: number;
} {
  const oldLines = oldText.replaceAll("\r\n", "\n").split("\n");
  const newLines = newText.replaceAll("\r\n", "\n").split("\n");
  const edits = shortestEditScript(oldLines, newLines);
  let oldNo = 1;
  let newNo = 1;
  let added = 0;
  let removed = 0;
  const lines = edits.map((edit): DiffLine => {
    if (edit.kind === "same") {
      return { ...edit, oldNo: oldNo++, newNo: newNo++ };
    }
    if (edit.kind === "del") {
      removed += 1;
      return { ...edit, oldNo: oldNo++ };
    }
    added += 1;
    return { ...edit, newNo: newNo++ };
  });

  const hunks: DiffHunk[] = [];
  for (let index = 0; index < lines.length; ) {
    if (lines[index].kind !== "same") {
      const changed: DiffLine[] = [];
      while (index < lines.length && lines[index].kind !== "same")
        changed.push(lines[index++]);
      hunks.push({ lines: changed });
      continue;
    }
    let end = index;
    while (end < lines.length && lines[end].kind === "same") end += 1;
    const unchanged = lines.slice(index, end);
    if (unchanged.length > 6) {
      hunks.push({
        lines: unchanged.slice(0, 3),
        collapsed: unchanged.length - 6,
        hiddenLines: unchanged.slice(3, -3),
      });
      hunks.push({ lines: unchanged.slice(-3) });
    } else {
      hunks.push({ lines: unchanged });
    }
    index = end;
  }
  return { hunks, added, removed };
}
