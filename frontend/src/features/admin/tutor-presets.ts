export type TutorDialect = "OPENAI" | "AZURE_OPENAI" | "OPENAI_COMPATIBLE";

export type TutorProviderPresetId =
  | "NVIDIA_NIM"
  | "ZAI"
  | "ZAI_CODING"
  | "OPENAI"
  | "AZURE_OPENAI"
  | "CUSTOM";

export type TutorProviderPreset = {
  id: TutorProviderPresetId;
  label: string;
  provider: TutorDialect;
  apiBaseUrl: string;
  defaultModel: string;
  maxOutputTokens: number;
  requestTimeoutSeconds: number;
  helperText: string;
};

export const TUTOR_PROVIDER_PRESETS: readonly TutorProviderPreset[] = [
  {
    id: "NVIDIA_NIM",
    label: "NVIDIA NIM",
    provider: "OPENAI_COMPATIBLE",
    apiBaseUrl: "https://integrate.api.nvidia.com/v1",
    defaultModel: "nvidia/nemotron-3-ultra-550b-a55b",
    maxOutputTokens: 1536,
    requestTimeoutSeconds: 45,
    helperText:
      "Dùng API key (nvapi-...) từ build.nvidia.com. Nên đặt Max Output Tokens >= 1024 và Timeout >= 30s cho model suy luận Nemotron 550B.",
  },
  {
    id: "ZAI",
    label: "Z.ai (Standard API)",
    provider: "OPENAI_COMPATIBLE",
    apiBaseUrl: "https://api.z.ai/api/paas/v4",
    defaultModel: "glm-5.3",
    maxOutputTokens: 1024,
    requestTimeoutSeconds: 30,
    helperText:
      "Endpoint chuẩn Z.ai Chat Completions (glm-5.3, glm-5.4, glm-4.5-air...).",
  },
  {
    id: "ZAI_CODING",
    label: "Z.ai (GLM Coding Plan)",
    provider: "OPENAI_COMPATIBLE",
    apiBaseUrl: "https://api.z.ai/api/coding/paas/v4",
    defaultModel: "glm-5.3",
    maxOutputTokens: 1024,
    requestTimeoutSeconds: 30,
    helperText: "Endpoint chuyên dụng cho gói thuê bao Z.ai GLM Coding Plan.",
  },
  {
    id: "OPENAI",
    label: "OpenAI",
    provider: "OPENAI",
    apiBaseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4.1-mini",
    maxOutputTokens: 450,
    requestTimeoutSeconds: 15,
    helperText: "OpenAI chính thức, hỗ trợ cả OPENAI_API_KEY từ môi trường.",
  },
  {
    id: "AZURE_OPENAI",
    label: "Azure OpenAI",
    provider: "AZURE_OPENAI",
    apiBaseUrl: "https://your-resource.openai.azure.com/openai/v1",
    defaultModel: "gpt-4o-mini",
    maxOutputTokens: 450,
    requestTimeoutSeconds: 15,
    helperText: "Base URL bắt buộc phải kết thúc bằng /openai/v1.",
  },
  {
    id: "CUSTOM",
    label: "Tùy chỉnh khác",
    provider: "OPENAI_COMPATIBLE",
    apiBaseUrl: "",
    defaultModel: "",
    maxOutputTokens: 1024,
    requestTimeoutSeconds: 30,
    helperText:
      "Tương thích mọi endpoint OpenAI Chat Completions (OpenRouter, Groq, DeepSeek, proxy Ollama/vLLM qua HTTPS...).",
  },
];

export function detectTutorPreset(
  provider: TutorDialect,
  apiBaseUrl: string,
): TutorProviderPresetId {
  const normalized = apiBaseUrl.trim().replace(/\/+$/, "").toLowerCase();
  if (provider === "AZURE_OPENAI") return "AZURE_OPENAI";
  if (
    provider === "OPENAI" &&
    (!normalized || normalized === "https://api.openai.com/v1")
  ) {
    return "OPENAI";
  }
  if (normalized === "https://integrate.api.nvidia.com/v1") return "NVIDIA_NIM";
  if (normalized === "https://api.z.ai/api/paas/v4") return "ZAI";
  if (normalized === "https://api.z.ai/api/coding/paas/v4")
    return "ZAI_CODING";
  return "CUSTOM";
}
