import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createActionTokenStore,
  takeActionToken,
  passwordError,
} from "./action-token.ts";
import { authorDraftKey, clearSessionDrafts } from "./session-drafts.ts";
import {
  isAccountActionPath,
  sessionReturnPath,
} from "./session-navigation.ts";

test("account action consumes the mail fragment and removes it from the address", () => {
  const cleaned = [];
  const token = takeActionToken(
    {
      pathname: "/verify-email",
      search: "?returnTo=%2Faccount",
      hash: "#token=mail%2Bproof%2F123",
    },
    (url) => cleaned.push(url),
  );
  assert.equal(token, "mail+proof/123");
  assert.deepEqual(cleaned, ["/verify-email?returnTo=%2Faccount"]);
  assert.ok(!cleaned[0].includes("proof"));
});

test("missing or empty token does not invent a credential from the query string", () => {
  const cleaned = [];
  assert.equal(
    takeActionToken(
      { pathname: "/reset-password", search: "?token=query-proof", hash: "" },
      (url) => cleaned.push(url),
    ),
    null,
  );
  assert.equal(
    takeActionToken(
      { pathname: "/reset-password", search: "", hash: "#token=" },
      (url) => cleaned.push(url),
    ),
    "",
  );
  assert.deepEqual(cleaned, ["/reset-password"]);
});

test("password confirmation counts Unicode code points rather than UTF-16 units", () => {
  assert.match(passwordError("🔒".repeat(8), "🔒".repeat(8)), /15/);
  assert.equal(passwordError("🔒".repeat(15), "🔒".repeat(15)), "");
  assert.match(passwordError("a".repeat(129), "a".repeat(129)), /128/);
  assert.match(
    passwordError("a valid long password", "a different long password"),
    /khớp/,
  );
});

test("opening a replacement mail link in the same tab scrubs it and keeps it separate", () => {
  const firstToken = "a".repeat(43);
  const replacementToken = "b".repeat(43);
  const location = {
    pathname: "/verify-email",
    search: "",
    hash: `#token=${firstToken}`,
  };
  let locationChanged;
  const store = createActionTokenStore(() => ({
    location,
    replaceUrl() {
      location.hash = "";
    },
    listen(listener) {
      locationChanged = listener;
      return () => {
        locationChanged = undefined;
      };
    },
  }));
  const unsubscribe = store.subscribe(() => {});
  assert.equal(location.hash, "");
  const first = store.getSnapshot();
  assert.equal(first.token, firstToken);

  location.hash = `#token=${replacementToken}`;
  locationChanged();
  assert.equal(location.hash, "");
  store.forget(first.generation);
  assert.equal(store.getSnapshot().token, replacementToken);
  store.forget(store.getSnapshot().generation);
  assert.equal(store.getSnapshot().token, null);

  location.hash = "#token=malformed";
  locationChanged();
  assert.equal(location.hash, "");
  assert.equal(store.getSnapshot().token, null);
  assert.equal(store.getSnapshot().invalid, true);
  unsubscribe();
  assert.equal(locationChanged, undefined);
});

test("a late private failure does not interrupt public account action routes", () => {
  for (const path of [
    "/login",
    "/register",
    "/verify-email",
    "/reset-password/",
  ]) {
    assert.equal(isAccountActionPath(path), true);
  }
  assert.equal(isAccountActionPath("/account"), false);
  assert.equal(isAccountActionPath("/login-admin"), false);
});

test("session return navigation preserves context without carrying account secrets", () => {
  assert.equal(
    sessionReturnPath({
      pathname: "/exercises/3",
      search:
        "?course=python&lesson=conditions&token=secret&access_token=private&password=never&clientSecret=hidden",
    }),
    "/exercises/3?course=python&lesson=conditions",
  );
});

test("session change purges private drafts and preserves guest work only at first login", () => {
  const originalWindow = globalThis.window;
  const storageDescriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    "sessionStorage",
  );
  const data = new Map([
    ["edusky:exercise:4:user:1", "first private code"],
    ["edusky:exercise:4:user:2", "second private code"],
    ["edusky:exercise:4:guest", "guest code"],
    [authorDraftKey(3), "author draft"],
    ["unrelated-preference", "keep"],
  ]);
  const resets = [];
  const target = new EventTarget();
  target.addEventListener("edusky-session-reset", (event) =>
    resets.push(event.detail),
  );
  globalThis.window = target;
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: {
      get length() {
        return data.size;
      },
      key: (index) => [...data.keys()][index] ?? null,
      removeItem: (key) => data.delete(key),
    },
  });
  try {
    clearSessionDrafts(true);
    assert.deepEqual(
      [...data],
      [
        ["edusky:exercise:4:guest", "guest code"],
        ["unrelated-preference", "keep"],
      ],
    );
    clearSessionDrafts(false);
    assert.deepEqual([...data], [["unrelated-preference", "keep"]]);
    assert.deepEqual(resets, [
      { preserveGuest: true },
      { preserveGuest: false },
    ]);
  } finally {
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
    if (storageDescriptor)
      Object.defineProperty(globalThis, "sessionStorage", storageDescriptor);
    else delete globalThis.sessionStorage;
  }
});
