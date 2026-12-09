"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ErrorState, LoadingState } from "@/components/feedback";
import { useAuth } from "@/features/auth/use-auth";
import { api } from "@/lib/api/client";
import type { AdminAnalyticsOverview } from "@/lib/api/types";
import styles from "./admin-analytics.module.css";

const WINDOW_OPTIONS = [7, 30, 90] as const;

const STAMP_FORMATTER = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

const VERDICT_META: Record<string, { label: string; tone: string }> = {
  ACCEPTED: { label: "Accepted", tone: styles.barFillAccepted },
  WRONG_ANSWER: { label: "Wrong Answer", tone: styles.barFillWarn },
  TIME_LIMIT: { label: "Time Limit", tone: styles.barFillDanger },
  MEMORY_LIMIT: { label: "Memory Limit", tone: styles.barFillDanger },
  RUNTIME_ERROR: { label: "Runtime Error", tone: styles.barFillDanger },
  COMPILE_ERROR: { label: "Compile Error", tone: styles.barFillWarn },
};

function formatPercent(value: number | null | undefined) {
  if (value === null || value === undefined) return "Chưa có dữ liệu";
  return `${value.toFixed(1)}%`;
}

export function AdminAnalytics() {
  const { user } = useAuth();
  const [days, setDays] = useState<number>(30);

  const overview = useQuery({
    queryKey: ["admin-analytics", days],
    queryFn: ({ signal }) =>
      api.get<AdminAnalyticsOverview>(`/admin/analytics?days=${days}`, {
        signal,
      }),
    enabled: user?.role === "ADMIN",
  });

  if (user?.role !== "ADMIN") return null;

  return (
    <div className={styles.container}>
      <header className="admin-page-heading">
        <div>
          <h1>Thống kê vận hành</h1>
          <p>
            Theo dõi quy mô người dùng, lượt học, hiệu suất Sandbox chấm bài và
            mức độ hài lòng của học viên đối với Gia sư AI.
          </p>
        </div>
        <div className={styles.controls}>
          <div
            className={styles.windowSwitch}
            role="group"
            aria-label="Khung thời gian thống kê"
          >
            {WINDOW_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                className={`${styles.windowButton} ${
                  days === option ? styles.windowActive : ""
                }`}
                aria-pressed={days === option}
                onClick={() => setDays(option)}
              >
                {option} ngày
              </button>
            ))}
          </div>
          <button
            type="button"
            className="button button-secondary"
            disabled={overview.isFetching}
            onClick={() => void overview.refetch()}
          >
            <RefreshCw size={15} aria-hidden="true" />
            Làm mới
          </button>
        </div>
      </header>

      {overview.isPending ? (
        <LoadingState label="Đang tổng hợp số liệu vận hành…" />
      ) : overview.isError || !overview.data ? (
        <ErrorState
          error={overview.error}
          retry={() => void overview.refetch()}
        />
      ) : (
        <AnalyticsBody data={overview.data} />
      )}
    </div>
  );
}

function AnalyticsBody({ data }: { data: AdminAnalyticsOverview }) {
  const helpfulRatio =
    data.tutor.ratedCount > 0
      ? (data.tutor.helpfulCount / data.tutor.ratedCount) * 100
      : 0;
  const notHelpfulRatio =
    data.tutor.ratedCount > 0
      ? (data.tutor.notHelpfulCount / data.tutor.ratedCount) * 100
      : 0;

  const maxTierCount = Math.max(
    1,
    ...data.tutor.hintLevelBreakdown.map((item) => item.count),
  );
  const maxVerdictCount = Math.max(
    1,
    ...data.submissions.verdictBreakdown.map((item) => item.count),
  );

  return (
    <>
      <section
        className={styles.summaryStrip}
        aria-label="Chỉ số tổng quan hệ thống"
      >
        <div className={styles.summaryCell}>
          <span className={styles.summaryLabel}>Người dùng</span>
          <strong className={styles.summaryValue}>
            {data.users.total.toLocaleString("vi-VN")}
          </strong>
          <span className={styles.summaryNote}>
            +{data.users.newInWindow} trong {data.windowDays} ngày ·{" "}
            {data.users.verified} đã xác minh
          </span>
        </div>
        <div className={styles.summaryCell}>
          <span className={styles.summaryLabel}>Lượt học bài</span>
          <strong className={styles.summaryValue}>
            {data.learning.completedLessons.toLocaleString("vi-VN")}
          </strong>
          <span className={styles.summaryNote}>
            Hoàn thành / {data.learning.totalLessonViews.toLocaleString("vi-VN")}{" "}
            lượt mở
          </span>
        </div>
        <div className={styles.summaryCell}>
          <span className={styles.summaryLabel}>Bài nộp chấm code</span>
          <strong className={styles.summaryValue}>
            {data.submissions.total.toLocaleString("vi-VN")}
          </strong>
          <span className={styles.summaryNote}>
            Accepted: {formatPercent(data.submissions.acceptanceRatePercent)}
          </span>
        </div>
        <div className={styles.summaryCell}>
          <span className={styles.summaryLabel}>Lượt hỏi Gia sư AI</span>
          <strong className={styles.summaryValue}>
            {data.tutor.totalQuestions.toLocaleString("vi-VN")}
          </strong>
          <span className={styles.summaryNote}>
            {data.tutor.questionsInWindow} câu trong {data.windowDays} ngày
          </span>
        </div>
        <div className={styles.summaryCell}>
          <span className={styles.summaryLabel}>Tỷ lệ AI Hữu ích</span>
          <strong className={styles.summaryValue}>
            {formatPercent(data.tutor.helpfulRatePercent)}
          </strong>
          <span className={styles.summaryNote}>
            {data.tutor.helpfulCount} hữu ích · {data.tutor.notHelpfulCount}{" "}
            chưa hữu ích
          </span>
        </div>
      </section>

      <div className={styles.bandGrid}>
        <section className="panel" aria-labelledby="tutor-analytics-heading">
          <div className={styles.bandHeader}>
            <h2 id="tutor-analytics-heading">
              Chất lượng &amp; Phản hồi Gia sư AI
            </h2>
            <Link className={styles.inlineLink} href="/admin/settings">
              Tối ưu System Prompt <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          <div
            className={styles.ratioTrack}
            role="img"
            aria-label={`Tỷ lệ phản hồi AI: ${data.tutor.helpfulCount} hữu ích, ${data.tutor.notHelpfulCount} chưa hữu ích`}
          >
            <div
              className={styles.ratioHelpful}
              style={{ width: `${helpfulRatio}%` }}
            />
            <div
              className={styles.ratioNotHelpful}
              style={{ width: `${notHelpfulRatio}%` }}
            />
          </div>

          <div className={styles.ratioLegend}>
            <span className={styles.legendItem}>
              <span className={`${styles.swatch} ${styles.swatchHelpful}`} />
              Hữu ích: {data.tutor.helpfulCount}
            </span>
            <span className={styles.legendItem}>
              <span className={`${styles.swatch} ${styles.swatchNotHelpful}`} />
              Chưa hữu ích: {data.tutor.notHelpfulCount}
            </span>
            <span>Tổng đánh giá: {data.tutor.ratedCount}</span>
          </div>

          <div className={styles.subSection}>
            <h3>Xu hướng câu hỏi AI ({data.windowDays} ngày qua)</h3>
            <DailyChart
              points={data.tutor.dailyTrend.map((point) => ({
                day: point.day,
                primary: point.total,
                highlight: point.helpful,
              }))}
              primaryLabel="Tổng lượt hỏi"
              highlightLabel="Đánh giá hữu ích"
            />
          </div>

          <div className={styles.subSection}>
            <h3>Phân bố bậc gợi ý &amp; hiệu năng</h3>
            {data.tutor.hintLevelBreakdown.map((tier) => (
              <div className={styles.barRow} key={tier.hintLevel}>
                <span>Bậc gợi ý {tier.hintLevel}</span>
                <div className={styles.barTrack}>
                  <div
                    className={styles.barFill}
                    style={{ width: `${(tier.count / maxTierCount) * 100}%` }}
                  />
                </div>
                <span>{tier.count}</span>
              </div>
            ))}
            <table className={styles.kvTable}>
              <tbody>
                <tr>
                  <th>Độ trễ phản hồi trung bình</th>
                  <td>{data.tutor.avgLatencyMs} ms</td>
                </tr>
                <tr>
                  <th>Token đầu vào / đầu ra</th>
                  <td>
                    {data.tutor.totalInputTokens.toLocaleString("vi-VN")} /{" "}
                    {data.tutor.totalOutputTokens.toLocaleString("vi-VN")}
                  </td>
                </tr>
                <tr>
                  <th>Lỗi kết nối nhà cung cấp AI</th>
                  <td>{data.tutor.providerErrors}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section
          className="panel"
          aria-labelledby="submission-analytics-heading"
        >
          <div className={styles.bandHeader}>
            <h2 id="submission-analytics-heading">
              Chấm bài Sandbox &amp; Cộng đồng
            </h2>
            <Link className={styles.inlineLink} href="/admin/reviews">
              Hàng đợi duyệt bài <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          <div className={styles.chartWrap}>
            <DailyChart
              points={data.submissions.dailyTrend.map((point) => ({
                day: point.day,
                primary: point.total,
                highlight: point.accepted,
              }))}
              primaryLabel="Tổng bài nộp"
              highlightLabel="Accepted"
            />
          </div>

          <div className={styles.subSection}>
            <h3>Phân bố kết quả chấm (Verdicts)</h3>
            {data.submissions.verdictBreakdown.map((item) => {
              const meta = VERDICT_META[item.verdict] ?? {
                label: item.verdict,
                tone: "",
              };
              return (
                <div className={styles.barRow} key={item.verdict}>
                  <span>{meta.label}</span>
                  <div className={styles.barTrack}>
                    <div
                      className={`${styles.barFill} ${meta.tone}`}
                      style={{
                        width: `${(item.count / maxVerdictCount) * 100}%`,
                      }}
                    />
                  </div>
                  <span>{item.count}</span>
                </div>
              );
            })}
          </div>

          <div className={styles.subSection}>
            <h3>Học liệu &amp; Tài khoản</h3>
            <table className={styles.kvTable}>
              <tbody>
                <tr>
                  <th>Học viên / Tác giả / Quản trị</th>
                  <td>
                    {data.users.learners} / {data.users.authors} /{" "}
                    {data.users.admins}
                  </td>
                </tr>
                <tr>
                  <th>Học viên hoạt động ({data.windowDays} ngày)</th>
                  <td>{data.learning.activeLearnersInWindow}</td>
                </tr>
                <tr>
                  <th>Khóa học (Xuất bản / Nháp)</th>
                  <td>
                    {data.content.publishedCourses} /{" "}
                    {data.content.draftCourses}
                  </td>
                </tr>
                <tr>
                  <th>Bài học &amp; Roadmap đã xuất bản</th>
                  <td>
                    {data.content.publishedLessons} bài ·{" "}
                    {data.content.publishedPaths} lộ trình
                  </td>
                </tr>
                <tr>
                  <th>Bài nháp đang chờ Admin duyệt</th>
                  <td>{data.content.pendingReviews}</td>
                </tr>
                <tr>
                  <th>Job đang chờ chấm / Lỗi hạ tầng</th>
                  <td>
                    {data.submissions.pendingOrRunning} /{" "}
                    {data.submissions.failedTotal}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <p className={styles.footerStamp}>
        Cập nhật lúc {STAMP_FORMATTER.format(new Date(data.generatedAt))}
      </p>
    </>
  );
}

function DailyChart({
  points,
  primaryLabel,
  highlightLabel,
}: {
  points: { day: string; primary: number; highlight: number }[];
  primaryLabel: string;
  highlightLabel: string;
}) {
  const max = Math.max(1, ...points.map((point) => point.primary));
  const width = Math.max(points.length * 10, 100);
  const height = 120;
  const barWidth = 6;
  const firstDay = points[0]?.day ?? "";
  const lastDay = points[points.length - 1]?.day ?? "";

  return (
    <div className={styles.chartWrap}>
      <svg
        className={styles.chartSvg}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`${primaryLabel} và ${highlightLabel} từ ${firstDay} đến ${lastDay}`}
      >
        {points.map((point, index) => {
          const x = index * 10 + 2;
          const totalHeight = Math.round((point.primary / max) * (height - 12));
          const highlightHeight = Math.round(
            (point.highlight / max) * (height - 12),
          );
          return (
            <g key={point.day}>
              <rect
                x={x}
                y={height - totalHeight}
                width={barWidth}
                height={Math.max(totalHeight, point.primary > 0 ? 3 : 1)}
                rx={2}
                fill="#cbd8e6"
              >
                <title>
                  {`${point.day}: ${point.primary} (${highlightLabel}: ${point.highlight})`}
                </title>
              </rect>
              {highlightHeight > 0 && (
                <rect
                  x={x}
                  y={height - highlightHeight}
                  width={barWidth}
                  height={Math.max(highlightHeight, 3)}
                  rx={2}
                  fill="#0e766e"
                />
              )}
            </g>
          );
        })}
      </svg>
      <div className={styles.chartAxis}>
        <span>{firstDay}</span>
        <span>
          <span className={styles.legendItem}>
            <span className={`${styles.swatch} ${styles.swatchTotal}`} />
            {primaryLabel}
          </span>{" "}
          ·{" "}
          <span className={styles.legendItem}>
            <span className={`${styles.swatch} ${styles.swatchAccepted}`} />
            {highlightLabel}
          </span>
        </span>
        <span>{lastDay}</span>
      </div>
    </div>
  );
}
