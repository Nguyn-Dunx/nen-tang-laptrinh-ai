import {
  Bug,
  CodeXml,
  CornerDownLeft,
  MousePointer2,
  Lightbulb,
  Check,
  Braces,
} from "lucide-react";
import type { Entry } from "./posts";
import s from "./blog.module.css";

export function Cover({ post }: { post: Entry }) {
  const tags = post.article.tags.map((t) => t.toLowerCase());
  const kind =
    post.slug === "hoc-voi-goi-y"
      ? "hint"
      : tags.includes("css")
        ? "layout"
        : tags.includes("dom")
          ? "form"
          : tags.includes("kiểm thử")
            ? "test"
            : tags.includes("debug")
              ? "bug"
              : "code";
  const Icon = {
    hint: Lightbulb,
    layout: Braces,
    form: CornerDownLeft,
    test: Check,
    bug: Bug,
    code: CodeXml,
  }[kind];
  return (
    <svg
      className={s.cover}
      aria-hidden="true"
      viewBox="0 0 480 260"
      data-kind={kind}
    >
      <g fill="none" stroke="#fff" opacity=".28">
        <circle cx="244" cy="130" r="116" />
        <circle cx="244" cy="130" r="153" />
        <path
          d="M0 65H480 M0 195H480 M90 0V260 M390 0V260"
          strokeDasharray="5 6"
        />
      </g>
      <g stroke="#0c2148" strokeWidth="4" strokeLinejoin="round">
        <rect x="94" y="51" rx="12" width="253" height="165" fill="#122447" />
        <rect x="86" y="43" rx="12" width="253" height="165" fill="#f7fbff" />
        <path d="M86 78H339" />
        <circle cx="107" cy="61" r="5" fill="#ff786e" />
        <circle cx="126" cy="61" r="5" fill="#ffcf54" />
        <circle cx="145" cy="61" r="5" fill="#71dfb9" />
      </g>
      {kind === "layout" ? (
        <g fill="#cfe0fd" stroke="#2852ab" strokeWidth="3">
          <rect x="110" y="99" width="204" height="88" strokeDasharray="7 5" />
          <rect x="124" y="114" width="57" height="58" fill="white" />
          <rect x="192" y="114" width="155" height="58" fill="#71dfb9" />
        </g>
      ) : kind === "form" ? (
        <g stroke="#122447" strokeWidth="4">
          <rect x="110" y="101" rx="5" width="195" height="33" fill="white" />
          <path d="M125 109V126" />
          <rect x="110" y="148" rx="5" width="95" height="35" fill="#2758df" />
          <path d="M134 166H181" stroke="#fff" />
        </g>
      ) : kind === "test" ? (
        <g fill="#102451" textAnchor="middle" fontWeight="700" fontSize="23">
          <path d="M103 143H304" stroke="#102451" strokeWidth="4" />
          {[29, 30, 31].map((n, i) => (
            <g key={n} transform={"translate(" + (128 + 72 * i) + " 143)"}>
              <circle
                r="10"
                fill={n === 30 ? "#ff7655" : "#79dfc2"}
                stroke="#102451"
                strokeWidth="4"
              />
              <text y="40">{n}</text>
            </g>
          ))}
        </g>
      ) : (
        <g strokeLinecap="round" strokeWidth="10">
          <path
            d="M115 104h35m24 0h79M133 155h59m22 0h29M115 180h31"
            stroke="#2357da"
          />
          <path
            d="M133 130h42m24 0h68M167 180h65"
            stroke={kind === "bug" ? "#ef6243" : "#264168"}
          />
        </g>
      )}
      <g transform="translate(283 88) rotate(-7)">
        <path
          d="M0 19Q0 0 19 0H93Q112 0 112 19V69Q112 88 93 88H52L24 108V88H19Q0 88 0 69Z"
          fill="#ffd65a"
          stroke="#102451"
          strokeLinejoin="round"
          strokeWidth="5"
        />
        <Icon
          x="30"
          y="18"
          width="52"
          height="52"
          color="#102451"
          strokeWidth={2.2}
        />
      </g>
      <MousePointer2
        x="215"
        y="168"
        width="53"
        height="53"
        color="#102451"
        fill="white"
        strokeWidth={2}
      />
      <path
        d="M56 123h22m-11-11v22M377 43h24m-12-12v24M408 183h19m-9-10v19"
        stroke="#fff"
        strokeWidth="5"
      />
    </svg>
  );
}
