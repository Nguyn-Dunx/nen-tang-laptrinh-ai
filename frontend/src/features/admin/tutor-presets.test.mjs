import assert from "node:assert/strict";
import { test } from "node:test";
import { detectTutorPreset, TUTOR_PROVIDER_PRESETS } from "./tutor-presets.ts";

test("includes presets for NVIDIA NIM, Z.ai, OpenAI, and Azure OpenAI", () => {
  const nvidia = TUTOR_PROVIDER_PRESETS.find((p) => p.id === "NVIDIA_NIM");
  assert.ok(nvidia);
  assert.equal(nvidia.provider, "OPENAI_COMPATIBLE");
  assert.equal(nvidia.apiBaseUrl, "https://integrate.api.nvidia.com/v1");
  assert.equal(nvidia.defaultModel, "nvidia/nemotron-3-ultra-550b-a55b");

  const zai = TUTOR_PROVIDER_PRESETS.find((p) => p.id === "ZAI");
  assert.ok(zai);
  assert.equal(zai.provider, "OPENAI_COMPATIBLE");
  assert.equal(zai.apiBaseUrl, "https://api.z.ai/api/paas/v4");
});

test("detects preset ids from provider dialect and base URL", () => {
  assert.equal(
    detectTutorPreset(
      "OPENAI_COMPATIBLE",
      "https://integrate.api.nvidia.com/v1/",
    ),
    "NVIDIA_NIM",
  );
  assert.equal(
    detectTutorPreset("OPENAI_COMPATIBLE", "https://api.z.ai/api/paas/v4/"),
    "ZAI",
  );
  assert.equal(
    detectTutorPreset(
      "OPENAI_COMPATIBLE",
      "https://api.z.ai/api/coding/paas/v4",
    ),
    "ZAI_CODING",
  );
  assert.equal(detectTutorPreset("OPENAI", ""), "OPENAI");
  assert.equal(
    detectTutorPreset("AZURE_OPENAI", "https://demo.openai.azure.com/openai/v1"),
    "AZURE_OPENAI",
  );
  assert.equal(
    detectTutorPreset("OPENAI_COMPATIBLE", "https://openrouter.ai/api/v1"),
    "CUSTOM",
  );
});
