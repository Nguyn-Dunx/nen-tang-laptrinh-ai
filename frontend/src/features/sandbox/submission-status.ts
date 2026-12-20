export function submissionLabel(status: string, verdict?: string | null) {
  if (status === "QUEUED") return "Đang chờ chấm";
  if (status === "RUNNING") return "Đang chấm bài";
  if (status === "FAILED") return "Hệ thống chấm gặp sự cố";

  const labels: Record<string, string> = {
    ACCEPTED: "Bài làm chính xác",
    WRONG_ANSWER: "Sai kết quả",
    TIME_LIMIT: "Vượt thời gian",
    MEMORY_LIMIT: "Vượt bộ nhớ",
    RUNTIME_ERROR: "Lỗi khi chạy",
    COMPILE_ERROR: "Lỗi cú pháp hoặc biên dịch",
  };
  return (verdict && labels[verdict]) || "Đã chấm xong";
}

export function submissionTone(status: string, verdict?: string | null) {
  if (status === "QUEUED" || status === "RUNNING") return "pending";
  if (status === "FAILED") return "warning";
  return verdict === "ACCEPTED" ? "success" : "danger";
}

export function isSubmissionPending(status: string) {
  return status === "QUEUED" || status === "RUNNING";
}

export type VerdictGuidance = {
  explanation: string;
  oneLine?: string;
  tips: string[];
};

const guidanceByVerdict: Record<string, VerdictGuidance> = {
  ACCEPTED: {
    explanation: "Chúc mừng! Bài làm cho kết quả đúng ở mọi test đã chấm.",
    tips: ["Xem lời giải tham khảo để so sánh cách làm.", "Tiếp tục bài học."],
  },
  WRONG_ANSWER: {
    explanation: "Chương trình chạy xong nhưng in ra kết quả khác mong đợi.",
    oneLine: "Kết quả in ra khác kết quả mong đợi.",
    tips: [
      "So từng dòng kết quả với mong đợi, chú ý khoảng trắng và xuống dòng.",
      "Kiểm tra đọc đúng định dạng đầu vào.",
      "Thử lại các ví dụ công khai.",
    ],
  },
  TIME_LIMIT: {
    explanation: "Chương trình chạy lâu hơn giới hạn thời gian.",
    oneLine: "Chạy quá thời gian cho phép.",
    tips: [
      "Kiểm tra vòng lặp có điều kiện dừng.",
      "Tránh lồng nhiều vòng lặp trên dữ liệu lớn.",
      "Đảm bảo không chờ input() nhiều hơn số dòng đầu vào.",
    ],
  },
  MEMORY_LIMIT: {
    explanation: "Chương trình dùng nhiều bộ nhớ hơn giới hạn.",
    oneLine: "Dùng quá bộ nhớ cho phép.",
    tips: [
      "Tránh tạo danh sách quá lớn không cần thiết.",
      "Kiểm tra đệ quy không kết thúc.",
    ],
  },
  RUNTIME_ERROR: {
    explanation: "Chương trình dừng giữa chừng vì lỗi khi chạy.",
    oneLine: "Chương trình gặp lỗi khi chạy.",
    tips: [
      "Đọc dòng cuối của thông báo lỗi (ví dụ IndexError, ValueError).",
      "Kiểm tra chia cho 0, chỉ số ngoài phạm vi, chuyển kiểu từ chuỗi rỗng.",
    ],
  },
  COMPILE_ERROR: {
    explanation:
      "Python không đọc được mã, thường do lỗi cú pháp hoặc thụt lề.",
    oneLine: "Lỗi cú pháp, chưa chạy được.",
    tips: [
      "Xem số dòng trong thông báo lỗi.",
      "Kiểm tra dấu : sau if/for/def, ngoặc đóng mở, thụt lề nhất quán.",
    ],
  },
};

const failedSystemGuidance: VerdictGuidance = {
  explanation: "Hệ thống chấm gặp sự cố, không phải lỗi trong bài của bạn.",
  tips: [
    "Bấm “Kiểm tra lại trạng thái”.",
    "Nếu vẫn lỗi, thử nộp lại sau ít phút.",
  ],
};

const fallbackGuidance: VerdictGuidance = {
  explanation: "Bài làm chưa đạt.",
  oneLine: "Bài làm chưa đạt.",
  tips: ["Đối chiếu với đề bài và ví dụ công khai."],
};

export function verdictGuidance(
  status: string,
  verdict?: string | null,
): VerdictGuidance | null {
  if (isSubmissionPending(status)) return null;
  if (status === "FAILED") return failedSystemGuidance;
  return (verdict && guidanceByVerdict[verdict]) || fallbackGuidance;
}

export function firstFailedTest<
  T extends { position: number; passed: boolean },
>(tests: T[]): T | undefined {
  let first: T | undefined;
  for (const test of tests) {
    if (test.passed) continue;
    if (!first || test.position < first.position) {
      first = test;
    }
  }
  return first;
}

export function formatSubmittedAt(value: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}
