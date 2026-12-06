import { randomUUID } from "node:crypto";
import { createServer } from "node:http";

// Matches fixture strings. The test double never evaluates submitted source.
const solution = 'print("PASS" if int(input()) >= 5 else "RETRY")';
const inputs = new Map([
  ["4", "RETRY"],
  ["5", "PASS"],
  ["10", "PASS"],
]);
const responses = new Map([
  ['print("fixture-wrong")', { status: { id: 3 }, stdout: "INCORRECT" }],
  ['print("fixture-time")', { status: { id: 5 } }],
  ['print("fixture-memory")', { status: { id: 11 }, memory: 65536 }],
  [
    'print("fixture-runtime")',
    { status: { id: 11 }, stderr: "RuntimeError: fixture" },
  ],
  ['print("fixture-compile")', { status: { id: 6 } }],
]);
const pending = new Map();

function send(response, status, value) {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(value));
}

async function submit(request, response) {
  let length = 0;
  const chunks = [];
  for await (const chunk of request) {
    length += chunk.length;
    if (length > 128 * 1024) {
      return send(response, 413, {});
    }
    chunks.push(chunk);
  }
  const body = JSON.parse(Buffer.concat(chunks).toString());
  const input = body.stdin;
  const code = body.source_code?.trim();
  if (
    body.enable_network !== false ||
    body.language_id !== 71 ||
    "expected_output" in body ||
    !inputs.has(input)
  ) {
    return send(response, 422, {});
  }
  const result =
    code === solution
      ? {
          status: { id: 3 },
          stdout: inputs.get(input) + "\n",
          time: 0.02,
          memory: 512,
        }
      : responses.get(code);
  if (!result) return send(response, 422, {});
  const token = randomUUID();
  pending.set(token, result);
  return send(response, 201, { token });
}

createServer(async (request, response) => {
  const url = new URL(request.url, "http://stub");
  try {
    if (
      request.method === "POST" &&
      url.pathname === "/submissions" &&
      url.searchParams.get("wait") === "false"
    ) {
      return await submit(request, response);
    }
    if (request.method === "GET" && url.pathname.startsWith("/submissions/")) {
      const token = url.pathname.split("/").at(-1);
      const result = pending.get(token);
      if (result) {
        pending.delete(token);
        return send(response, 200, result);
      }
    }
    return send(response, 404, {});
  } catch {
    return send(response, 400, {});
  }
}).listen(2358, "0.0.0.0");
