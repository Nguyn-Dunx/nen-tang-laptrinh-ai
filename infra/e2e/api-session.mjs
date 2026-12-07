import assert from "node:assert/strict";

export const api = "http://127.0.0.1:18089";
export const password = "e2e-only-password-long";

export class ApiSession {
  cookie;

  async request(path, { method = "GET", body, csrf } = {}) {
    const headers = {};
    if (this.cookie) headers.Cookie = this.cookie;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (csrf) headers["X-CSRF-TOKEN"] = csrf;
    const response = await fetch(api + path, {
      method,
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    }).catch((cause) => {
      throw new Error(`${method} ${path} could not reach the isolated API`, {
        cause,
      });
    });
    for (const cookie of response.headers.getSetCookie()) {
      if (cookie.startsWith("CODELEARN_SESSION="))
        this.cookie = cookie.split(";")[0];
    }
    const text = await response.text();
    return { status: response.status, value: text ? JSON.parse(text) : null };
  }

  async write(path, body, method = "POST") {
    const csrf = await this.request("/api/v1/auth/csrf");
    assert.equal(csrf.status, 200);
    return this.request(path, { method, body, csrf: csrf.value.token });
  }
}

export async function register(email) {
  const session = new ApiSession();
  const result = await session.write("/api/v1/auth/register", {
    email,
    password,
  });
  assert.equal(result.status, 201, "Test account registration");
  return session;
}
