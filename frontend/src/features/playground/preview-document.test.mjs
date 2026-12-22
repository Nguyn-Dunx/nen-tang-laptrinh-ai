import assert from "node:assert/strict";
import { test } from "node:test";
import { isWebSourceChanged, webExample } from "./preview-document.ts";

test("returns false when all three regions match exactly", () => {
  assert.equal(isWebSourceChanged({ ...webExample }, { ...webExample }), false);
  const lessonOnly = { html: "<p>Xin chào</p>", css: "", javascript: "" };
  assert.equal(isWebSourceChanged({ ...lessonOnly }, { ...lessonOnly }), false);
});

test("returns true when any single region differs", () => {
  assert.equal(
    isWebSourceChanged({ ...webExample, html: "<p>Mới</p>" }, webExample),
    true,
  );
  assert.equal(
    isWebSourceChanged(
      { ...webExample, css: "h1 { color: red; }" },
      webExample,
    ),
    true,
  );
  assert.equal(
    isWebSourceChanged(
      { ...webExample, javascript: "console.log(1);" },
      webExample,
    ),
    true,
  );
});

test("compares raw strings without trimming whitespace", () => {
  assert.equal(
    isWebSourceChanged(
      { ...webExample, html: `${webExample.html} ` },
      webExample,
    ),
    true,
  );
  assert.equal(
    isWebSourceChanged(
      { ...webExample, css: `${webExample.css}\n` },
      webExample,
    ),
    true,
  );
  assert.equal(
    isWebSourceChanged(
      { html: " ", css: "", javascript: "" },
      { html: "", css: "", javascript: "" },
    ),
    true,
  );
});

test("detects clearing all regions back to empty strings", () => {
  assert.equal(
    isWebSourceChanged({ html: "", css: "", javascript: "" }, webExample),
    true,
  );
});
