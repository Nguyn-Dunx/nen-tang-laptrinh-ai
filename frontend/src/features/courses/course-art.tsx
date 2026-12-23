import type { CourseSummary } from "@/lib/catalog";

export function subject(course: CourseSummary) {
  const text = course.title + " " + course.slug;
  return /python/i.test(text)
    ? "python"
    : /javascript/i.test(text)
      ? "javascript"
      : /html/i.test(text)
        ? "html"
        : /css/i.test(text)
          ? "css"
          : "code";
}

const ink = "#142b40";
const paper = "#fff9ed";
const orange = "#ff773f";
const blue = "#4777de";
const yellow = "#ffd45e";

function Computer() {
  return (
    <>
      <path
        d="M251 109c72-35 93 35 46 42s-29 36 5 31"
        fill="none"
        strokeWidth="4"
      />
      <path fill={paper} d="m139 149-7 18h99l-9-21" />
      <path fill="#a9a6a6" d="M139 149h83l4 10h-91z" />
      <rect x="96" y="33" width="180" height="121" rx="13" fill="#c2beb5" />
      <rect x="85" y="33" width="175" height="121" rx="13" fill={paper} />
      <rect x="97" y="45" width="150" height="88" rx="8" fill={ink} />
      <path
        d="m113 65 8 6-8 6m14 0h11"
        stroke="#93e7cf"
        strokeWidth="4"
        fill="none"
      />
      <path d="M133 91h25m5 0h32m-60 13h40" stroke={yellow} strokeWidth="4" />
      <path
        d="M146 65h31m7 0h18m-42 12h59m-33 27h18"
        stroke="#91affe"
        strokeWidth="4"
      />
      <path d="M109 143h22" strokeWidth="3" />
      <circle cx="236" cy="143" r="3" fill={orange} />
      <path d="M101 172h144l15 19v6H80v-6Z" fill="#bcb7a9" />
      <path d="M101 172h144l15 19H80Z" fill={paper} />
      {[0, 1].map((i) => (
        <path
          key={i}
          d={i ? "M102 184h52m6 0h38m7 0h36" : "M108 178h123"}
          strokeWidth="3"
          strokeDasharray="5 5"
        />
      ))}
      <path d="M301 155h16q19 16-2 32h-13q-20-16-1-32Z" fill={paper} />
      <path d="M310 156v9" />
      <path d="M60 146c25-13 29 20 0 18" fill="none" strokeWidth="6" />
      <path d="M24 139h43l-3 37q-13 11-36 0z" fill={orange} />
      <ellipse cx="45.5" cy="139" rx="21.5" ry="5" fill={ink} />
      <path d="M41 125c9-12-15-11-7-25m20 25c10-8-7-12 0-18" fill="none" />
      <path d="m258 36 10-19m5 27 18-10m-12 22 16 1" strokeWidth="3" />
    </>
  );
}
function Markup() {
  return (
    <>
      <g transform="rotate(-9 170 110)">
        <rect x="86" y="33" width="176" height="146" rx="6" fill={orange} />
        <rect x="71" y="41" width="176" height="146" rx="6" fill={paper} />
        <path d="M71 65h175" />
        {[85, 96, 107].map((cx) => (
          <circle key={cx} cx={cx} cy="53" r="3" fill={ink} />
        ))}
        <path
          d="m122 94-25 20 25 20m56-40 25 20-25 20m-16-48-24 57"
          fill="none"
          strokeWidth="10"
        />
        <path d="M94 161h68m11 0h21" stroke={orange} strokeWidth="6" />
      </g>
      <path d="m221 111 74 39-34 8 16 30-17 9-16-31-22 24Z" fill={yellow} />
      <path
        d="m222 87 3-16m18 25 14-16m-49 15-13-13"
        fill="none"
        strokeWidth="3"
      />
    </>
  );
}
function Palette() {
  return (
    <>
      {(
        [
          [-50, blue],
          [-29, "#9f91de"],
          [-7, orange],
          [15, yellow],
        ] as const
      ).map(([angle, color]) => (
        <g key={angle} transform={`rotate(${angle} 191 170)`}>
          <rect x="166" y="23" width="56" height="174" rx="7" fill={paper} />
          <rect x="172" y="29" width="44" height="45" rx="2" fill={color} />
          <rect
            x="172"
            y="80"
            width="44"
            height="31"
            fill={color}
            fillOpacity=".6"
          />
          <path d="M174 125h38m-38 9h27" fill="none" />
          <circle cx="191" cy="171" r="7" fill={ink} />
        </g>
      ))}
      <g transform="rotate(32 267 117)">
        <path d="M256 75h23l-5 91-8 22-9-22Z" fill={blue} />
        <path d="M255 69h25v20h-25z" fill={paper} />
        <path d="M255 69c-16-22 7-25 8-44 23 19 24 35 17 44Z" fill={orange} />
      </g>
    </>
  );
}
function ScriptKeys() {
  return (
    <g transform="rotate(-9 180 110)">
      {[0, 1].map((i) => (
        <g key={i} transform={`translate(${76 + i * 98} ${i ? 78 : 55})`}>
          <path
            d="M0 15h86l7 75-8 11H-3l-6-11Z"
            fill={i ? "#ee913c" : "#97a7bb"}
          />
          <rect
            x="0"
            y="0"
            width="85"
            height="79"
            rx="11"
            fill={i ? yellow : paper}
          />
          <path d="M-7 90h98" />
          <text
            textAnchor="middle"
            x="43"
            y="56"
            fill={ink}
            stroke="none"
            fontSize="46"
            fontWeight="700"
          >
            {i ? "S" : "J"}
          </text>
        </g>
      ))}
      <path d="m253 16-42 36h22l-10 24 46-37h-22Z" fill={orange} />
      <path d="m60 41-9-15m-4 29-20-5m35 19H42" fill="none" strokeWidth="3" />
    </g>
  );
}
export function CourseArt({ course }: { course: CourseSummary }) {
  const type = subject(course);
  return (
    <div className={"study-art art-" + type} aria-hidden="true">
      <svg
        viewBox="0 0 350 218"
        fill="none"
        stroke={ink}
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <ellipse
          cx="175"
          cy="189"
          rx="147"
          ry="12"
          fill={ink}
          opacity=".11"
          stroke="none"
        />
        {type === "css" ? (
          <Palette />
        ) : type === "html" ? (
          <Markup />
        ) : type === "javascript" ? (
          <ScriptKeys />
        ) : (
          <Computer />
        )}
      </svg>
    </div>
  );
}
