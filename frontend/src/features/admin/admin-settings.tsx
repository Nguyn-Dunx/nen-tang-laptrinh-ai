"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bot,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  LoaderCircle,
  PlugZap,
  RotateCcw,
  Save,
  XCircle,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { ErrorState, LoadingState } from "@/components/feedback";
import { useAuth } from "@/features/auth/use-auth";
import { api } from "@/lib/api/client";
import type {
  AdminSandboxSettings,
  AdminTutorSettings,
  SandboxLimitItem,
  TestTutorConnectionRequest,
  TestTutorConnectionResult,
  UpdateAdminSandboxSettings,
  UpdateAdminTutorSettings,
} from "@/lib/api/types";
import { AdminError } from "./admin-shared";
import {
  TUTOR_PROVIDER_PRESETS,
  detectTutorPreset,
  type TutorDialect,
  type TutorProviderPreset,
} from "./tutor-presets";
import styles from "./admin-settings.module.css";

type SettingsTab = "TUTOR" | "SANDBOX";

const AUDIT_FORMATTER = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const CATEGORY_TITLES: Record<SandboxLimitItem["category"], string> = {
  EXECUTION: "Tài nguyên thực thi Judge0",
  RATE_QUOTA: "Giới hạn tần suất & Kích thước mã",
  WORKER: "Hàng đợi & Khôi phục Worker",
};

const API_KEY_SOURCE_LABEL: Record<AdminTutorSettings["apiKeySource"], string> =
  {
    DATABASE: "Lưu trong DB",
    ENV: "Biến môi trường",
    NONE: "Chưa cấu hình",
  };

export function AdminSettings() {
  const { user } = useAuth();
  const [tab, setTab] = useState<SettingsTab>("TUTOR");

  if (user?.role !== "ADMIN") return null;

  return (
    <div className={styles.container}>
      <header className="admin-page-heading">
        <div>
          <h1>Cấu hình hệ thống</h1>
          <p>
            Điều chỉnh nhà cung cấp AI Tutor, model, System Prompt, hạn mức sử
            dụng và giới hạn tài nguyên Sandbox Runner theo thời gian thực.
          </p>
        </div>
      </header>

      <div
        className={styles.tabs}
        role="tablist"
        aria-label="Phân nhóm cấu hình hệ thống"
      >
        <button
          id="tab-tutor-settings"
          type="button"
          role="tab"
          aria-selected={tab === "TUTOR"}
          aria-controls="panel-tutor-settings"
          className={`${styles.tabButton} ${tab === "TUTOR" ? styles.tabActive : ""}`}
          onClick={() => setTab("TUTOR")}
        >
          <Bot size={16} aria-hidden="true" />
          Cấu hình AI Tutor
        </button>
        <button
          id="tab-sandbox-settings"
          type="button"
          role="tab"
          aria-selected={tab === "SANDBOX"}
          aria-controls="panel-sandbox-settings"
          className={`${styles.tabButton} ${tab === "SANDBOX" ? styles.tabActive : ""}`}
          onClick={() => setTab("SANDBOX")}
        >
          <Cpu size={16} aria-hidden="true" />
          Giới hạn Sandbox Runner
        </button>
      </div>

      {tab === "TUTOR" ? (
        <section
          id="panel-tutor-settings"
          role="tabpanel"
          aria-labelledby="tab-tutor-settings"
        >
          <TutorSettingsSection />
        </section>
      ) : (
        <section
          id="panel-sandbox-settings"
          role="tabpanel"
          aria-labelledby="tab-sandbox-settings"
        >
          <SandboxSettingsSection />
        </section>
      )}
    </div>
  );
}

function TutorSettingsSection() {
  const [notice, setNotice] = useState("");
  const settings = useQuery({
    queryKey: ["admin-settings", "tutor"],
    queryFn: ({ signal }) =>
      api.get<AdminTutorSettings>("/admin/settings/tutor", { signal }),
  });

  if (settings.isPending) {
    return <LoadingState label="Đang tải cấu hình AI Tutor…" />;
  }
  if (settings.isError || !settings.data) {
    return (
      <ErrorState
        error={settings.error}
        retry={() => void settings.refetch()}
      />
    );
  }

  return (
    <TutorSettingsForm
      key={settings.data.updatedAt ?? "initial"}
      initial={settings.data}
      notice={notice}
      onNotice={setNotice}
    />
  );
}

function TutorSettingsForm({
  initial,
  notice,
  onNotice,
}: {
  initial: AdminTutorSettings;
  notice: string;
  onNotice: (value: string) => void;
}) {
  const queryClient = useQueryClient();
  const [enabled, setEnabled] = useState(initial.enabled);
  const [provider, setProvider] = useState<TutorDialect>(initial.provider);
  const [apiBaseUrl, setApiBaseUrl] = useState(initial.apiBaseUrl);
  const [model, setModel] = useState(initial.model);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [clearApiKey, setClearApiKey] = useState(false);
  const [systemPrompt, setSystemPrompt] = useState(initial.systemPrompt);
  const [maxPerMinute, setMaxPerMinute] = useState(initial.maxPerMinute);
  const [maxPerUserDay, setMaxPerUserDay] = useState(initial.maxPerUserDay);
  const [maxTotalPerDay, setMaxTotalPerDay] = useState(initial.maxTotalPerDay);
  const [maxOutputTokens, setMaxOutputTokens] = useState(
    initial.maxOutputTokens,
  );
  const [requestTimeoutSeconds, setRequestTimeoutSeconds] = useState(
    initial.requestTimeoutSeconds,
  );
  const [tier2Threshold, setTier2Threshold] = useState(initial.tier2Threshold);
  const [tier3Threshold, setTier3Threshold] = useState(initial.tier3Threshold);
  const [solutionUnlockThreshold, setSolutionUnlockThreshold] = useState(
    initial.solutionUnlockThreshold,
  );
  const [testResult, setTestResult] =
    useState<TestTutorConnectionResult | null>(null);

  const activePresetId = detectTutorPreset(provider, apiBaseUrl);
  const activePreset =
    TUTOR_PROVIDER_PRESETS.find((item) => item.id === activePresetId) ??
    TUTOR_PROVIDER_PRESETS[TUTOR_PROVIDER_PRESETS.length - 1];

  const locked = initial.keyProtection === "RECOVERY_REQUIRED";
  const unavailable =
    !initial.keyProtection || initial.keyProtection === "UNAVAILABLE";
  const canStore = !locked && !unavailable;
  const normalize = (url: string) => url.trim().replace(/\/+$/, "");
  const targetChanged =
    provider !== initial.provider ||
    normalize(apiBaseUrl) !== normalize(initial.apiBaseUrl);
  const hasNewKey = !!apiKeyInput.trim();
  const needsNewKey =
    targetChanged &&
    !hasNewKey &&
    !clearApiKey &&
    (initial.apiKeySource === "DATABASE" || enabled);
  const mustEnterKey = enabled && !hasNewKey && !initial.hasApiKey;
  const problem = locked
    ? "Không đọc được API key đã lưu. Hãy khôi phục khóa bảo vệ gốc trên máy chủ. Dữ liệu cũ vẫn được giữ nguyên."
    : unavailable
      ? "Chưa thể lưu API key mới. Hãy kiểm tra quyền truy cập vùng lưu khóa trên máy chủ."
      : needsNewKey
        ? "Địa chỉ API hoặc chuẩn kết nối đã đổi. Nhập key mới cho dịch vụ này."
        : mustEnterKey
          ? "Nhập API key để bật Gia sư AI."
          : "";
  const blockSave =
    locked ||
    needsNewKey ||
    mustEnterKey ||
    (unavailable &&
      (hasNewKey || (initial.apiKeySource === "DATABASE" && !clearApiKey))) ||
    ((enabled || hasNewKey) && provider !== "OPENAI" && !apiBaseUrl.trim()) ||
    (enabled && (!model.trim() || clearApiKey));
  const saveMutation = useMutation({
    gcTime: 0,
    mutationFn: (body: UpdateAdminTutorSettings) =>
      api.put<AdminTutorSettings>("/admin/settings/tutor", body),
    onSuccess: (updated) => {
      setApiKeyInput("");
      setClearApiKey(false);
      onNotice(
        "Đã lưu cấu hình AI Tutor. Mọi thay đổi có hiệu lực ngay lập tức.",
      );
      queryClient.setQueryData(["admin-settings", "tutor"], updated);
    },
    onError: () => onNotice(""),
  });

  const testMutation = useMutation({
    gcTime: 0,
    mutationFn: (body: TestTutorConnectionRequest) =>
      api.post<TestTutorConnectionResult>("/admin/settings/tutor/test", body, {
        timeoutMs: 30_000,
      }),
    onSuccess: (result) => {
      setTestResult(result);
    },
    onError: () => {
      setTestResult(null);
    },
  });

  const busy = testMutation.isPending || saveMutation.isPending;
  const active = initial.enabled && initial.hasApiKey && !locked;
  function resetProbe(changeTarget = false) {
    setTestResult(null);
    testMutation.reset();
    saveMutation.reset();
    onNotice("");
    if (changeTarget) {
      setApiKeyInput("");
      setShowKey(false);
      setClearApiKey(false);
    }
  }

  function applyPreset(preset: TutorProviderPreset) {
    resetProbe(
      preset.provider !== provider ||
        normalize(preset.apiBaseUrl) !== normalize(apiBaseUrl),
    );
    setProvider(preset.provider);
    setApiBaseUrl(preset.apiBaseUrl);
    if (preset.defaultModel) setModel(preset.defaultModel);
    setMaxOutputTokens(preset.maxOutputTokens);
    setRequestTimeoutSeconds(preset.requestTimeoutSeconds);
    onNotice("");
    setTestResult(null);
  }

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || blockSave) return;
    if (
      clearApiKey &&
      !window.confirm(
        "Xóa API key trong cơ sở dữ liệu và tắt Gia sư AI? Bạn sẽ cần nhập lại key hoặc dùng cấu hình môi trường khi bật lại.",
      )
    )
      return;
    if (
      hasNewKey &&
      initial.apiKeySource === "DATABASE" &&
      !window.confirm(
        "Thay API key đang lưu bằng key mới cho " + apiBaseUrl.trim() + "?",
      )
    )
      return;
    saveMutation.mutate({
      enabled,
      provider,
      apiBaseUrl: apiBaseUrl.trim() || null,
      model: model.trim() || null,
      apiKey: apiKeyInput.trim() || null,
      clearApiKey,
      systemPrompt,
      maxPerMinute,
      maxPerUserDay,
      maxTotalPerDay,
      maxOutputTokens,
      requestTimeoutSeconds,
      tier2Threshold,
      tier3Threshold,
      solutionUnlockThreshold,
    });
  }

  function handleTestConnection() {
    setTestResult(null);
    testMutation.mutate({
      provider,
      apiBaseUrl: apiBaseUrl.trim() || null,
      model: model.trim(),
      apiKey: apiKeyInput.trim() || null,
    });
  }

  return (
    <form onSubmit={handleSave} onChange={() => onNotice("")}>
      <fieldset className={styles.sectionGrid} disabled={busy} aria-busy={busy}>
        <div className={styles.stack}>
          <div className="panel">
            <div className={styles.statusRow}>
              <label className={styles.toggleLabel}>
                <input
                  type="checkbox"
                  checked={enabled}
                  disabled={clearApiKey || locked}
                  onChange={(event) => {
                    setEnabled(event.target.checked);
                    onNotice("");
                  }}
                />
                Bật Gia sư AI cho học viên
              </label>
              <div className={styles.metaPills}>
                <span
                  className={`status-badge ${active ? "status-published" : "status-draft"}`}
                >
                  {locked ? "Chờ khôi phục" : active ? "Đang bật" : "Đang tắt"}
                </span>
                <span className="status-badge">
                  API Key: {API_KEY_SOURCE_LABEL[initial.apiKeySource]}
                  {initial.hasApiKey ? ` (${initial.apiKeyMasked})` : ""}
                </span>
              </div>
            </div>

            <div
              className={styles.protection}
              data-warning={!!problem}
              role={problem ? "alert" : "status"}
            >
              {canStore ? (
                <ShieldCheck size={18} aria-hidden="true" />
              ) : (
                <ShieldAlert size={18} aria-hidden="true" />
              )}
              <span>
                {problem ||
                  (initial.keyProtection === "LEGACY"
                    ? "Key cũ chưa mã hóa. Lưu cấu hình để mã hóa key hiện tại."
                    : initial.keyProtection === "ENCRYPTED"
                      ? "API key đã được mã hóa."
                      : "Sẵn sàng mã hóa API key khi lưu.")}
              </span>
            </div>
            <div className={`admin-form`} style={{ marginTop: 18 }}>
              <div className={styles.presetGroup}>
                <p className={styles.presetLabel}>
                  Chọn nhanh nhà cung cấp LLM
                </p>
                <div className={styles.presetButtons}>
                  {TUTOR_PROVIDER_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className={`${styles.presetButton} ${
                        activePresetId === preset.id ? styles.presetActive : ""
                      }`}
                      aria-pressed={activePresetId === preset.id}
                      onClick={() => applyPreset(preset)}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <p className={styles.presetHelp}>{activePreset.helperText}</p>
              </div>

              <div className={styles.fieldRow}>
                <div className="form-field">
                  <label htmlFor="tutor-provider-dialect">
                    Chuẩn API Dialect
                  </label>
                  <select
                    id="tutor-provider-dialect"
                    className="select"
                    value={provider}
                    onChange={(event) => {
                      resetProbe(true);
                      setProvider(event.target.value as TutorDialect);
                    }}
                  >
                    <option value="OPENAI_COMPATIBLE">
                      Tương thích OpenAI
                    </option>
                    <option value="OPENAI">OpenAI</option>
                    <option value="AZURE_OPENAI">Azure OpenAI</option>
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="tutor-model">
                    Model ID / Deployment Name
                  </label>
                  <input
                    id="tutor-model"
                    className="input"
                    value={model}
                    onChange={(event) => {
                      resetProbe();
                      setModel(event.target.value);
                    }}
                    placeholder="vd: nvidia/nemotron-3-ultra-550b-a55b"
                  />
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="tutor-base-url">API Base URL</label>
                <input
                  id="tutor-base-url"
                  className="input"
                  type="url"
                  value={apiBaseUrl}
                  onChange={(event) => {
                    resetProbe(
                      normalize(event.target.value) !== normalize(apiBaseUrl),
                    );
                    setApiBaseUrl(event.target.value);
                  }}
                  placeholder="https://integrate.api.nvidia.com/v1"
                />
                <small>
                  Bắt buộc HTTPS (không kèm đuôi <code>/chat/completions</code>
                  ).
                </small>
              </div>

              <div className="form-field">
                <label htmlFor="tutor-api-key">
                  API Key mới{" "}
                  {initial.hasApiKey &&
                    !targetChanged &&
                    "(để trống để giữ key đang dùng)"}
                </label>
                <div className={styles.keyRow}>
                  <input
                    id="tutor-api-key"
                    className="input"
                    type={showKey ? "text" : "password"}
                    autoComplete="new-password"
                    value={apiKeyInput}
                    disabled={clearApiKey || !canStore}
                    maxLength={500}
                    onChange={(event) => {
                      resetProbe();
                      setApiKeyInput(event.target.value);
                    }}
                    placeholder={
                      initial.hasApiKey && !targetChanged
                        ? `Đang dùng: ${initial.apiKeyMasked}`
                        : "Dán API key (nvapi-..., sk-...)"
                    }
                  />
                  <button
                    type="button"
                    className={styles.iconButton}
                    aria-label={showKey ? "Ẩn API key" : "Hiện API key"}
                    onClick={() => setShowKey((current) => !current)}
                  >
                    {showKey ? (
                      <EyeOff size={16} aria-hidden="true" />
                    ) : (
                      <Eye size={16} aria-hidden="true" />
                    )}
                  </button>
                </div>
                {initial.apiKeySource === "DATABASE" && !locked && (
                  <label className={styles.inlineCheck}>
                    <input
                      type="checkbox"
                      checked={clearApiKey}
                      onChange={(event) => {
                        resetProbe();
                        setClearApiKey(event.target.checked);
                        setApiKeyInput("");
                        setShowKey(false);
                        setEnabled(
                          event.target.checked ? false : initial.enabled,
                        );
                      }}
                    />
                    Xóa key trong DB và tắt Gia sư AI khi lưu
                  </label>
                )}
              </div>

              <div className={styles.actionsGroup}>
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={
                    busy ||
                    locked ||
                    clearApiKey ||
                    !model.trim() ||
                    (provider !== "OPENAI" && !apiBaseUrl.trim()) ||
                    (!hasNewKey && (!initial.hasApiKey || targetChanged))
                  }
                  onClick={handleTestConnection}
                >
                  {testMutation.isPending ? (
                    <LoaderCircle size={16} aria-hidden="true" />
                  ) : (
                    <PlugZap size={16} aria-hidden="true" />
                  )}
                  {testMutation.isPending
                    ? "Đang kiểm tra kết nối…"
                    : "Kiểm tra kết nối"}
                </button>
              </div>

              <AdminError error={testMutation.error} />
              {needsNewKey && (
                <small>Key đã lưu chỉ được dùng với địa chỉ API ban đầu.</small>
              )}

              {testResult && (
                <div
                  className={`${styles.testBox} ${
                    testResult.ok ? styles.testOk : styles.testFail
                  }`}
                  role="status"
                >
                  <div className={styles.testSummary}>
                    {testResult.ok ? (
                      <CheckCircle2 size={17} aria-hidden="true" />
                    ) : (
                      <XCircle size={17} aria-hidden="true" />
                    )}
                    <span>
                      {testResult.ok
                        ? `Kết nối thành công tới ${testResult.model} (${testResult.latencyMs} ms)`
                        : `Kiểm tra thất bại (${testResult.latencyMs} ms)`}
                    </span>
                  </div>
                  {testResult.replyPreview && (
                    <p className={styles.testDetail}>
                      Phản hồi thử: “{testResult.replyPreview}”
                    </p>
                  )}
                  {testResult.errorMessage && (
                    <p className={styles.testDetail}>
                      {testResult.errorMessage}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="panel">
            <div className={styles.promptHeader}>
              <h2>System Prompt của Gia sư AI</h2>
              <div className={styles.promptMeta}>
                <span>{Array.from(systemPrompt).length}/4.000 ký tự</span>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => setSystemPrompt(initial.defaultSystemPrompt)}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  Khôi phục prompt mặc định
                </button>
              </div>
            </div>
            <div className="form-field" style={{ marginTop: 12 }}>
              <label htmlFor="tutor-system-prompt">
                Chỉ dẫn hệ thống (System Instructions)
              </label>
              <textarea
                id="tutor-system-prompt"
                className="textarea"
                rows={7}
                value={systemPrompt}
                onChange={(event) => setSystemPrompt(event.target.value)}
              />
              <small>
                Ngữ cảnh bài học và bài tập vẫn được đóng gói tách riêng để ngăn
                lộ lời giải hoặc test case ẩn.
              </small>
            </div>
          </div>
        </div>

        <aside className={styles.stack}>
          <div className="panel admin-form">
            <h2>Hạn mức &amp; Ngưỡng gợi ý bậc thang</h2>

            <div className={styles.fieldRow}>
              <div className="form-field">
                <label htmlFor="tutor-max-tokens">Max Output Tokens</label>
                <input
                  id="tutor-max-tokens"
                  className="input"
                  type="number"
                  min={100}
                  max={8192}
                  value={maxOutputTokens}
                  onChange={(event) =>
                    setMaxOutputTokens(Number(event.target.value))
                  }
                />
              </div>
              <div className="form-field">
                <label htmlFor="tutor-timeout">Timeout (giây)</label>
                <input
                  id="tutor-timeout"
                  className="input"
                  type="number"
                  min={5}
                  max={120}
                  value={requestTimeoutSeconds}
                  onChange={(event) =>
                    setRequestTimeoutSeconds(Number(event.target.value))
                  }
                />
              </div>
            </div>

            <div className={styles.fieldTriple}>
              <div className="form-field">
                <label htmlFor="tutor-per-min">Tối đa / phút</label>
                <input
                  id="tutor-per-min"
                  className="input"
                  type="number"
                  min={1}
                  max={120}
                  value={maxPerMinute}
                  onChange={(event) =>
                    setMaxPerMinute(Number(event.target.value))
                  }
                />
              </div>
              <div className="form-field">
                <label htmlFor="tutor-per-user-day">
                  Tối đa / người / ngày
                </label>
                <input
                  id="tutor-per-user-day"
                  className="input"
                  type="number"
                  min={1}
                  max={10000}
                  value={maxPerUserDay}
                  onChange={(event) =>
                    setMaxPerUserDay(Number(event.target.value))
                  }
                />
              </div>
              <div className="form-field">
                <label htmlFor="tutor-total-day">Tổng hệ thống / ngày</label>
                <input
                  id="tutor-total-day"
                  className="input"
                  type="number"
                  min={1}
                  max={1000000}
                  value={maxTotalPerDay}
                  onChange={(event) =>
                    setMaxTotalPerDay(Number(event.target.value))
                  }
                />
              </div>
            </div>

            <div className={styles.fieldTriple}>
              <div className="form-field">
                <label htmlFor="tutor-tier2">Ngưỡng Bậc 2 (lượt sai)</label>
                <input
                  id="tutor-tier2"
                  className="input"
                  type="number"
                  min={1}
                  max={50}
                  value={tier2Threshold}
                  onChange={(event) =>
                    setTier2Threshold(Number(event.target.value))
                  }
                />
              </div>
              <div className="form-field">
                <label htmlFor="tutor-tier3">Ngưỡng Bậc 3 (lượt sai)</label>
                <input
                  id="tutor-tier3"
                  className="input"
                  type="number"
                  min={1}
                  max={50}
                  value={tier3Threshold}
                  onChange={(event) =>
                    setTier3Threshold(Number(event.target.value))
                  }
                />
              </div>
              <div className="form-field">
                <label htmlFor="tutor-unlock">Mở lời giải (lượt sai)</label>
                <input
                  id="tutor-unlock"
                  className="input"
                  type="number"
                  min={1}
                  max={100}
                  value={solutionUnlockThreshold}
                  onChange={(event) =>
                    setSolutionUnlockThreshold(Number(event.target.value))
                  }
                />
              </div>
            </div>

            <AdminError error={saveMutation.error} />
            {notice && (
              <p className={styles.notice} role="status">
                {notice}
              </p>
            )}

            <div className={styles.actionsBar}>
              <span className={styles.auditMeta}>
                {initial.updatedAt
                  ? `Cập nhật lúc ${AUDIT_FORMATTER.format(new Date(initial.updatedAt))}${initial.updatedByEmail ? ` · ${initial.updatedByEmail}` : ""}`
                  : "Đang dùng mặc định từ biến môi trường"}
              </span>
              {blockSave && (
                <small className={styles.blocked}>
                  {problem || "Kiểm tra URL, model và API key trước khi lưu."}
                </small>
              )}
              <button
                type="submit"
                className="button button-primary"
                disabled={busy || blockSave}
              >
                <Save size={16} aria-hidden="true" />
                {saveMutation.isPending ? "Đang lưu…" : "Lưu cấu hình AI Tutor"}
              </button>
            </div>
          </div>

          {initial.recentChanges.length > 0 && (
            <details className={`panel ${styles.auditBox}`}>
              <summary>
                Lịch sử thay đổi AI Tutor ({initial.recentChanges.length})
              </summary>
              <ul className={styles.auditList}>
                {initial.recentChanges.map((entry) => (
                  <li key={entry.id}>
                    <span>{entry.summary}</span>
                    <span className={styles.auditMeta}>
                      {entry.actorEmail} ·{" "}
                      {AUDIT_FORMATTER.format(new Date(entry.createdAt))}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </aside>
      </fieldset>
    </form>
  );
}

function SandboxSettingsSection() {
  const [notice, setNotice] = useState("");
  const query = useQuery({
    queryKey: ["admin-settings", "sandbox"],
    queryFn: ({ signal }) =>
      api.get<AdminSandboxSettings>("/admin/settings/sandbox", { signal }),
  });

  if (query.isPending) {
    return <LoadingState label="Đang tải thông số Sandbox Runner…" />;
  }
  if (query.isError || !query.data) {
    return (
      <ErrorState error={query.error} retry={() => void query.refetch()} />
    );
  }

  return (
    <SandboxSettingsForm
      key={query.data.limits.map((l) => l.value).join(":")}
      initial={query.data}
      notice={notice}
      onNotice={setNotice}
    />
  );
}

function SandboxSettingsForm({
  initial,
  notice,
  onNotice,
}: {
  initial: AdminSandboxSettings;
  notice: string;
  onNotice: (value: string) => void;
}) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState<Record<string, number>>(() =>
    Object.fromEntries(initial.limits.map((item) => [item.key, item.value])),
  );

  const dirty = initial.limits.some((item) => values[item.key] !== item.value);

  const saveMutation = useMutation({
    mutationFn: (body: UpdateAdminSandboxSettings) =>
      api.put<AdminSandboxSettings>("/admin/settings/sandbox", body),
    onSuccess: (updated) => {
      onNotice(
        "Đã cập nhật giới hạn Sandbox. Mọi lượt chấm tiếp theo sẽ dùng ngay ngưỡng mới.",
      );
      queryClient.setQueryData(["admin-settings", "sandbox"], updated);
    },
    onError: () => onNotice(""),
  });

  function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    saveMutation.mutate({
      limits: initial.limits.map((item) => ({
        key: item.key,
        value: Number(values[item.key]),
      })),
    });
  }

  function resetUnsaved() {
    setValues(
      Object.fromEntries(initial.limits.map((item) => [item.key, item.value])),
    );
    onNotice("");
    saveMutation.reset();
  }

  const categories: SandboxLimitItem["category"][] = [
    "EXECUTION",
    "RATE_QUOTA",
    "WORKER",
  ];

  return (
    <form className={styles.stack} onSubmit={handleSave}>
      <div className="panel admin-form">
        {categories.map((category) => {
          const items = initial.limits.filter(
            (item) => item.category === category,
          );
          if (items.length === 0) return null;
          return (
            <div className={styles.sandboxSection} key={category}>
              <h3>{CATEGORY_TITLES[category]}</h3>
              <div className={styles.limitTable}>
                {items.map((item) => (
                  <div className={styles.limitRow} key={item.key}>
                    <div className={styles.limitInfo}>
                      <div className={styles.limitTitleRow}>
                        <label htmlFor={`sandbox-${item.key}`}>
                          <strong>{item.label}</strong>
                        </label>
                        <code className={styles.limitKey}>{item.key}</code>
                      </div>
                      <p className={styles.limitDesc}>{item.description}</p>
                    </div>
                    <div className={styles.limitInputWrap}>
                      <div className={styles.limitControl}>
                        <input
                          id={`sandbox-${item.key}`}
                          className="input"
                          type="number"
                          min={item.min}
                          max={item.max}
                          value={values[item.key] ?? item.value}
                          onChange={(event) => {
                            const next = Number(event.target.value);
                            setValues((current) => ({
                              ...current,
                              [item.key]: next,
                            }));
                            onNotice("");
                          }}
                        />
                        <span className={styles.unitTag}>{item.unit}</span>
                      </div>
                      <span className={styles.limitRange}>
                        Phạm vi: {item.min.toLocaleString("vi-VN")} –{" "}
                        {item.max.toLocaleString("vi-VN")}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}

        <AdminError error={saveMutation.error} />
        {notice && (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        )}

        <div className={styles.actionsBar}>
          <span className={styles.auditMeta}>
            {dirty
              ? "Có thay đổi chưa lưu"
              : "Tất cả thông số đang đồng bộ với cơ sở dữ liệu"}
          </span>
          <div className={styles.actionsGroup}>
            <button
              type="button"
              className="button button-secondary"
              disabled={!dirty || saveMutation.isPending}
              onClick={resetUnsaved}
            >
              Hoàn tác
            </button>
            <button
              type="submit"
              className="button button-primary"
              disabled={!dirty || saveMutation.isPending}
            >
              <Save size={16} aria-hidden="true" />
              {saveMutation.isPending ? "Đang lưu…" : "Lưu giới hạn Sandbox"}
            </button>
          </div>
        </div>
      </div>

      {initial.recentChanges.length > 0 && (
        <details className={`panel ${styles.auditBox}`}>
          <summary>
            Lịch sử thay đổi Sandbox ({initial.recentChanges.length})
          </summary>
          <ul className={styles.auditList}>
            {initial.recentChanges.map((entry) => (
              <li key={entry.id}>
                <span>{entry.summary}</span>
                <span className={styles.auditMeta}>
                  {entry.actorEmail} ·{" "}
                  {AUDIT_FORMATTER.format(new Date(entry.createdAt))}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </form>
  );
}
