import s from "./landing.module.css";

// Coordinates follow the illustrated monitor in meadow.png. The scene wrapper
// crops the image and this overlay together at narrower widths.
export function WelcomeScreen({
  action = "greet",
}: {
  action?: "greet" | "stars" | "meow";
}) {
  const [value, repeat] =
    action === "greet"
      ? (["Chào bạn!", 1] as const)
      : action === "stars"
        ? (["★", 5] as const)
        : (["Meo! ", 2] as const);
  return (
    <svg
      className={s.welcome}
      data-action={action}
      viewBox="0 0 1440 514"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <g className={s.terminal} transform="translate(0 79)">
        <path
          d="M1004 106 L1150 89 Q1164 88 1161 103 L1146 239 Q1144 253 1132 253 L983 249 Q970 249 974 235 L994 117 Q996 107 1004 106Z"
          fill="#142b60"
        />
        <g
          transform="translate(1005 151) skewY(-4) skewX(-8)"
          fontFamily="var(--font-mono)"
          fontSize="12.8"
        >
          <text className={s.command} fill="#85efff">
            print<tspan fill="white">(</tspan>
            <tspan fill="#ffd576">&quot;{value}&quot;</tspan>
            {repeat > 1 && <tspan fill="#ffacdf"> * {repeat}</tspan>}
            <tspan fill="white">)</tspan>
          </text>
          <text className={s.output} y="39" fill="#9affdd" fontSize="20">
            {value.repeat(repeat)}
          </text>
          <path
            className={s.cursor}
            d="M0 59l7 6-7 6 M12 71h10"
            stroke="#70ebe4"
            strokeWidth="3"
            fill="none"
          />
        </g>
      </g>
      {action === "greet" && (
        <g transform="translate(891 253) rotate(-9)">
          <g className={s.heart} shapeRendering="crispEdges">
            <path
              fill="#fff"
              d="M0 4h4V0h10v4h5V0h10v4h4v12h-4v4h-4v4h-4v4h-9v-4H8v-4H4v-4H0Z"
            />
            <path
              fill="#ed435c"
              d="M3 6h4V3h5v3h3v3h3V6h3V3h5v3h4v8h-4v4h-4v4h-4v3h-3v-3h-4v-4H7v-4H3Z"
            />
            <path fill="#ffbec8" d="M7 7h5v3H9v3H7Z" />
          </g>
        </g>
      )}
      <g fill="white" className={s.glints}>
        <path d="M745 72h5v9h9v5h-9v9h-5v-9h-9v-5h9Z" />
        <path d="M824 119h4v6h6v4h-6v6h-4v-6h-6v-4h6Z" />
        <path d="M1219 263h5v9h9v5h-9v9h-5v-9h-9v-5h9Z" />
      </g>
    </svg>
  );
}
