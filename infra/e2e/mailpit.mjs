import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";

export const mailpitUrl = "http://127.0.0.1:18025";

export async function accountMailLink(email, pathname) {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const response = await fetch(`${mailpitUrl}/api/v1/messages`, {
      signal: AbortSignal.timeout(2000),
    });
    assert.equal(response.status, 200, "Mailpit inbox is reachable");
    const inbox = await response.json();
    for (const message of inbox.messages ?? []) {
      if (!message.To?.some((recipient) => recipient.Address === email))
        continue;
      const detail = await fetch(`${mailpitUrl}/api/v1/message/${message.ID}`, {
        signal: AbortSignal.timeout(2000),
      }).then((item) => item.json());
      const link = (detail.Text ?? "")
        .match(/http:\/\/127\.0\.0\.1:13000\/[^\s]+/g)
        ?.find((value) => new URL(value).pathname === pathname);
      if (link) return link;
    }
    await delay(200);
  }
  throw new Error(`No ${pathname} mail received by isolated test inbox`);
}

export async function verifySession(session, email) {
  const requested = await session.write(
    "/api/v1/auth/email-verification/request",
  );
  assert.equal(requested.status, 202);
  const link = await accountMailLink(email, "/verify-email");
  const token = new URLSearchParams(new URL(link).hash.slice(1)).get("token");
  assert.ok(token);
  const result = await session.write(
    "/api/v1/auth/email-verification/confirm",
    { token },
  );
  assert.equal(result.status, 204);
}
