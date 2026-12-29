import type { CsrfToken } from "./types";

const API_BASE = "/api/v1";
const REQUEST_TIMEOUT_MS = 15_000;
let writeSession = new AbortController();

export function cancelSessionWrites() {
  writeSession.abort();
  writeSession = new AbortController();
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly traceId?: string;
  readonly detail?: string;
  readonly retryAfterSeconds?: number;
  readonly retryAfterAt?: number;

  constructor(
    status: number,
    code: string,
    options: {
      detail?: string;
      traceId?: string;
      retryAfterSeconds?: number;
    } = {},
  ) {
    super(options.detail ?? code);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.detail = options.detail;
    this.traceId = options.traceId;
    this.retryAfterSeconds = options.retryAfterSeconds;
    this.retryAfterAt =
      options.retryAfterSeconds !== undefined
        ? Date.now() + options.retryAfterSeconds * 1000
        : undefined;
  }
}

type RequestOptions = {
  onDelta?: (text: string) => void;
  signal?: AbortSignal;
  timeoutMs?: number;
};
type RequestMethod = "GET" | "POST" | "PUT" | "DELETE";

function readString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

async function responseError(response: Response): Promise<ApiError> {
  const data: unknown = await response.json().catch(() => null);
  const problem = data && typeof data === "object" ? data : {};
  const code = "code" in problem ? readString(problem.code) : undefined;
  const detail = "detail" in problem ? readString(problem.detail) : undefined;
  const traceId =
    "traceId" in problem ? readString(problem.traceId) : undefined;
  const retryAfterValue = response.headers.get("Retry-After");
  const parsedRetryAfter = retryAfterValue ? Number(retryAfterValue) : NaN;
  const retryAfterSeconds =
    Number.isSafeInteger(parsedRetryAfter) && parsedRetryAfter > 0
      ? parsedRetryAfter
      : undefined;

  return new ApiError(response.status, code ?? `HTTP_${response.status}`, {
    detail,
    traceId: traceId ?? response.headers.get("X-Request-Id") ?? undefined,
    retryAfterSeconds,
  });
}

async function readStream<T>(
  response: Response,
  onDelta: (text: string) => void,
): Promise<T> {
  const failure = new ApiError(502, "TUTOR_PROVIDER_UNAVAILABLE");
  if (!response.body) throw failure;
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) throw failure;
      pending += value;
      const lines = pending.split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) {
        const event = JSON.parse(line);
        if (event.error) throw failure;
        if (event.result) return event.result as T;
        if (typeof event.delta === "string") onDelta(event.delta);
      }
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

async function request<T>(
  path: string,
  method: RequestMethod,
  body: unknown,
  options: RequestOptions = {},
): Promise<T> {
  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new Error("API paths must be relative to /api/v1.");
  }

  const timeout = AbortSignal.timeout(options.timeoutMs ?? REQUEST_TIMEOUT_MS);
  const isAuth = path.startsWith("/auth/");
  const sessionSignal =
    method !== "GET" && !isAuth ? writeSession.signal : null;
  const signals = [timeout];
  if (options.signal) signals.push(options.signal);
  if (sessionSignal) signals.push(sessionSignal);
  const signal = AbortSignal.any(signals);
  const headers = new Headers({ Accept: "application/json" });
  if (options.onDelta) headers.set("X-Tutor-Stream", "1");

  try {
    if (method !== "GET") {
      // Authentication rotates CSRF. Read a fresh token for every write.
      const csrf = await request<CsrfToken>("/auth/csrf", "GET", undefined, {
        signal,
      });
      headers.set(csrf.headerName, csrf.token);
    }
    if (body !== undefined) headers.set("Content-Type", "application/json");

    // The session can change while a write is waiting for its CSRF token.
    signal.throwIfAborted();
    const response = await fetch(`${API_BASE}${path}`, {
      method,
      credentials: "include",
      cache: "no-store",
      headers,
      signal,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });

    if (!response.ok) throw await responseError(response);
    if (response.status === 204) return undefined as T;

    if (
      options.onDelta &&
      response.headers.get("content-type")?.includes("application/x-ndjson")
    )
      return await readStream<T>(response, options.onDelta);
    const responseBody = await response.text();
    return responseBody ? (JSON.parse(responseBody) as T) : (undefined as T);
  } catch (error) {
    if (options.signal?.aborted || sessionSignal?.aborted) throw signal.reason;
    if (
      error instanceof ApiError &&
      error.status === 401 &&
      !isAuth &&
      !signal.aborted &&
      typeof window !== "undefined"
    ) {
      window.dispatchEvent(new Event("edusky-session-expired"));
    }
    if (error instanceof ApiError) throw error;
    if (timeout.aborted) throw new ApiError(0, "REQUEST_TIMEOUT");
    throw new ApiError(0, "NETWORK_ERROR");
  }
}

export const api = {
  get: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, "GET", undefined, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, "POST", body, options),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, "PUT", body, options),
  delete: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, "DELETE", undefined, options),
};

const errorMessages: Record<string, string> = {
  TUTOR_CONFIG_SECRET_REQUIRED:
    "Chưa thể lưu API key. Hãy kiểm tra vùng lưu khóa bảo vệ trên máy chủ.",
  TUTOR_KEY_RECOVERY_REQUIRED:
    "Không đọc được API key đã lưu. Cần khôi phục khóa bảo vệ gốc.",
  TUTOR_NEW_KEY_REQUIRED:
    "Nhập API key mới cho nhà cung cấp hoặc địa chỉ API vừa chọn.",
  BLOG_VERSION_CONFLICT: "Bài đã thay đổi. Tải lại để xem phiên bản mới nhất.",
  BLOG_SLUG_EXISTS: "Đường dẫn đã tồn tại. Hãy chọn tên khác.",
  BLOG_REASON_REQUIRED: "Nhập lý do trước khi trả bài.",
  BLOG_INDEPENDENT_REVIEW_REQUIRED:
    "Một quản trị viên khác cần duyệt bài của bạn.",
  QUIZ_VERSION_CONFLICT:
    "Quiz đã có phiên bản mới. Mở lại bài học hoặc tạo bản nháp mới.",
  QUIZ_INVALID_ANSWERS: "Hãy chọn một đáp án hợp lệ cho mỗi câu.",
  QUIZ_INVALID_CHOICES: "Các đáp án phải khác nhau và có một đáp án đúng.",
  PROPOSAL_TESTS_REQUIRED:
    "Thêm lời giải, ít nhất một test công khai và một test ẩn trước khi kiểm tra.",
  PROPOSAL_NOT_FOUND:
    "Không tìm thấy bản soạn. Kiểm tra quyền phân công và trạng thái bài học.",
  PROPOSAL_CHECK_BUSY:
    "Bạn có một lượt kiểm tra khác đang chạy. Hãy đợi kết quả.",
  UNAUTHENTICATED: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
  FORBIDDEN: "Bạn chưa có quyền thực hiện thao tác này. Hãy thử tải lại trang.",
  VALIDATION_ERROR: "Vui lòng kiểm tra lại thông tin đã nhập.",
  CONFLICT:
    "Thông tin đã được sử dụng hoặc vừa thay đổi. Vui lòng kiểm tra lại.",
  NOT_FOUND: "Nội dung này không tồn tại hoặc chưa được xuất bản.",
  ACCOUNT_NOT_FOUND: "Không tìm thấy tài khoản người dùng này.",
  CANNOT_DEMOTE_SELF:
    "Bạn không thể tự hạ vai trò quản trị viên của chính mình.",
  LAST_ADMIN_REQUIRED:
    "Hệ thống cần giữ lại ít nhất một quản trị viên khác trước khi hạ quyền tài khoản này.",
  COURSE_NOT_FOUND: "Không tìm thấy khóa học này.",
  LESSON_NOT_FOUND: "Không tìm thấy bài học này.",
  EXERCISE_NOT_FOUND: "Bài tập này không còn khả dụng.",
  LANGUAGE_NOT_SUPPORTED: "Ngôn ngữ này chưa được hỗ trợ cho bài tập.",
  SOURCE_CODE_TOO_LARGE: "Mã nguồn vượt quá kích thước cho phép.",
  RATE_LIMITED: "Bạn thao tác quá nhanh. Vui lòng chờ một lúc rồi thử lại.",
  TOO_MANY_PENDING_SUBMISSIONS:
    "Bạn đang có nhiều bài chờ chấm. Hãy chờ kết quả trước khi nộp tiếp.",
  TRIAL_RATE_LIMITED: "Bạn chạy thử quá nhanh, thử lại sau ít giây.",
  TOO_MANY_PENDING_TRIALS:
    "Bạn đang có lượt chạy thử chờ xử lý. Hãy đợi kết quả rồi thử lại.",
  NO_PUBLIC_TESTS: "Bài này chưa có ví dụ công khai để chạy thử.",
  TRIAL_RUN_NOT_FOUND: "Không tìm thấy lượt chạy thử này.",
  SUBMISSION_NOT_FOUND: "Không tìm thấy lượt nộp bài này.",
  SUBMISSION_STREAM_UNAVAILABLE:
    "Kênh theo dõi kết quả chấm đang tạm gián đoạn. Vui lòng thử lại.",
  SUBMISSION_STREAM_LIMIT:
    "Bạn đang mở quá nhiều phiên theo dõi kết quả chấm cùng lúc.",
  GRADER_UNAVAILABLE: "Dịch vụ chấm bài đang bận. Vui lòng thử lại sau.",
  AUTH_RATE_LIMITED: "Bạn thao tác quá nhanh. Vui lòng chờ rồi thử lại.",
  AUTH_UNAVAILABLE: "Tài khoản đang tạm thời không khả dụng. Vui lòng thử lại.",
  SUBMISSION_QUOTA_UNAVAILABLE:
    "Hạn mức nộp bài tạm thời chưa khả dụng. Vui lòng thử lại.",
  EMAIL_DELIVERY_UNAVAILABLE: "Chưa thể gửi email. Vui lòng thử lại sau.",
  EMAIL_VERIFICATION_REQUIRED: "Hãy xác minh email để sử dụng chức năng này.",
  ACCOUNT_TOKEN_INVALID:
    "Liên kết đã hết hạn hoặc đã dùng. Hãy yêu cầu liên kết mới.",
  TUTOR_RATE_LIMITED: "Bạn gửi câu hỏi quá nhanh. Vui lòng chờ rồi thử lại.",
  TUTOR_QUOTA_EXCEEDED: "Hạn mức trợ lý hôm nay đã hết. Vui lòng quay lại sau.",
  TUTOR_UNAVAILABLE: "Trợ lý hiện chưa khả dụng.",
  TUTOR_PROVIDER_UNAVAILABLE: "Trợ lý chưa trả lời được. Vui lòng thử lại.",
  TUTOR_INTERACTION_NOT_FOUND:
    "Không tìm thấy lượt gợi ý để gửi đánh giá. Hãy thử hỏi lại.",
  TUTOR_CONFIG_INVALID:
    "Cấu hình AI Tutor chưa hợp lệ. Hãy kiểm tra URL (https://), model, API key và thứ tự ngưỡng bậc thang.",
  SANDBOX_LIMIT_INVALID:
    "Giới hạn Sandbox chưa hợp lệ. Hãy kiểm tra phạm vi cho phép và đảm bảo wall_time_limit_ms >= time_limit_ms.",
  SOLUTION_LOCKED:
    "Lời giải mở khi bạn đã Accepted hoặc có ít nhất 6 lượt chấm chưa đạt.",
  SOLUTION_NOT_FOUND: "Bài tập chưa có lời giải khả dụng.",
  DRAFT_REVISION_CONFLICT:
    "Máy chủ đã có bản mới hơn. Hãy đối chiếu chỉnh sửa trước khi tải lại.",
  NOTEBOOK_ACCOUNT_CHANGED:
    "Tài khoản đã thay đổi. Tải lại trang để mở đúng sổ tay.",
  NOTEBOOK_REVISION_CONFLICT:
    "Bài này đã được chỉnh sửa ở tab khác. Hãy sao chép phần muốn giữ trước khi tải bản mới.",
  REVIEW_STATE_CONFLICT:
    "Trạng thái duyệt đã thay đổi. Hãy tải lại bản đang làm.",
  REVIEW_COMMENT_REQUIRED:
    "Vui lòng nhập nhận xét để tác giả biết phần cần chỉnh sửa.",
  REVIEW_NOT_FOUND: "Không tìm thấy yêu cầu duyệt này.",
  LESSON_DRAFT_NOT_FOUND: "Không tìm thấy bản nháp bài học này.",
  EXERCISE_DRAFT_NOT_FOUND: "Không tìm thấy bản nháp bài tập này.",
  CONTENT_TARGET_CHANGED:
    "Bài đang công khai đã thay đổi. Yêu cầu tác giả đối chiếu và gửi duyệt lại.",
  AUTHOR_NOT_FOUND: "Tài khoản này không có vai trò tác giả.",
  EXERCISE_DRAFT_PUBLISHED:
    "Bài tập đã phát hành. Hãy tạo bản nháp mới để bảo toàn các kết quả chấm.",
  EXERCISE_LESSON_NOT_PUBLISHED:
    "Xuất bản khóa và bài học trước khi phát hành bài tập.",
  EXERCISE_TESTS_REQUIRED:
    "Thêm ít nhất một test case trước khi xuất bản bài tập.",
  ROADMAP_REVISION_CONFLICT:
    "Lộ trình đã có phiên bản mới. Hãy tải lại trước khi tiếp tục.",
  ROADMAP_NODE_RESOURCE_CHANGED:
    "Nút đã xuất bản cần giữ tài nguyên cũ. Hãy tạo nút khác để đổi tài nguyên.",
  ROADMAP_RESOURCE_UNAVAILABLE:
    "Một nút trong lộ trình đang gắn tài nguyên chưa xuất bản hoặc không còn khả dụng. Hãy kiểm tra lại các nút được cảnh báo.",
  ROADMAP_CYCLE:
    "Lộ trình đang có vòng lặp tiên quyết giữa các nút. Hãy gỡ bớt liên kết tạo vòng lặp.",
  ROADMAP_EMPTY: "Lộ trình cần có ít nhất một nút trước khi xuất bản.",
  ROADMAP_NOT_FOUND: "Lộ trình này không tồn tại hoặc chưa được xuất bản.",
  ROADMAP_DUPLICATE_NODE:
    "Mã nút trong lộ trình bị trùng. Hãy tải lại trang hoặc tạo nút mới.",
  ROADMAP_INVALID_RESOURCE:
    "Tài nguyên gắn cho nút lộ trình chưa hợp lệ. Hãy chọn lại khóa học, bài học hoặc bài tập.",
  ROADMAP_INVALID_EDGE:
    "Liên kết tiên quyết giữa hai nút lộ trình chưa hợp lệ.",
  ROADMAP_INVALID_QUESTION:
    "Câu hỏi kiểm tra đầu vào chưa hợp lệ. Hãy kiểm tra các lựa chọn và đáp án đúng.",
  PLACEMENT_INVALID_ANSWERS:
    "Bài nộp kiểm tra đầu vào chưa đầy đủ hoặc có lựa chọn không hợp lệ.",
  PLACEMENT_NOT_AVAILABLE: "Lộ trình này hiện chưa có bài kiểm tra đầu vào.",
  PLACEMENT_ATTEMPT_NOT_FOUND:
    "Không tìm thấy kết quả bài kiểm tra đầu vào này.",
  ROADMAP_SLUG_TAKEN: "Đường dẫn lộ trình đã được dùng.",
  COURSE_SLUG_TAKEN: "Đường dẫn khóa học đã được sử dụng.",
  LESSON_SLUG_TAKEN: "Đường dẫn bài học đã được sử dụng trong khóa này.",
  COURSE_IS_PUBLISHED: "Hãy thu hồi xuất bản khóa học trước khi chỉnh sửa.",
  LESSON_IS_PUBLISHED: "Hãy thu hồi xuất bản bài học trước khi chỉnh sửa.",
  COURSE_HAS_NO_PUBLISHED_LESSONS:
    "Khóa học cần ít nhất một bài học đã xuất bản.",
  COURSE_REQUIRES_PUBLISHED_LESSON:
    "Khóa học đang xuất bản cần giữ ít nhất một bài học đã xuất bản.",
  INVALID_LESSON_ORDER: "Thứ tự cần chứa đầy đủ mỗi bài học đúng một lần.",
  REQUEST_TIMEOUT: "Kết nối phản hồi chậm. Vui lòng thử lại.",
  NETWORK_ERROR:
    "Chưa kết nối được đến máy chủ. Vui lòng kiểm tra lại kết nối.",
};

export function getErrorMessage(
  error: unknown,
  fallback = "Đã có lỗi xảy ra. Vui lòng thử lại.",
): string {
  if (!(error instanceof ApiError)) return fallback;
  if (errorMessages[error.code]) return errorMessages[error.code];
  if (error.status === 401) return errorMessages.UNAUTHENTICATED;
  if (error.status === 403) return errorMessages.FORBIDDEN;
  if (error.status === 404) return errorMessages.NOT_FOUND;
  if (error.status === 429) return errorMessages.RATE_LIMITED;
  if (error.status < 500 && error.detail && error.detail.length <= 300) {
    return error.detail;
  }
  return fallback;
}
