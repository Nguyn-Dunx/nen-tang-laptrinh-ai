import ReactMarkdown from "react-markdown";
import { memo } from "react";
import { LessonCode } from "@/features/courses/lesson-code";
import remarkGfm from "remark-gfm";
import { WebCodeExample } from "@/features/playground/web-playground";
import type { WebLanguage } from "@/features/playground/preview-document";

const webCodeClasses = new Map<string, WebLanguage>([
  ["language-html", "html"],
  ["language-css", "css"],
  ["language-js", "javascript"],
  ["language-javascript", "javascript"],
]);

export const Markdown = memo(function Markdown({
  children,
  allowImages = true,
  tryWebExamples = false,
}: {
  children: string;
  allowImages?: boolean;
  tryWebExamples?: boolean;
}) {
  return (
    <div className="markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        disallowedElements={allowImages ? undefined : ["img"]}
        components={{
          h1: ({ children }) => <h2>{children}</h2>,
          h3: ({ children }) => (
            <h3
              id={
                tryWebExamples && children === "Tình huống"
                  ? "tinh-huong"
                  : undefined
              }
            >
              {children}
            </h3>
          ),
          pre: ({ children, node }) => {
            if (!tryWebExamples) return <pre>{children}</pre>;
            const code = node?.children.find(
              (child) => child.type === "element",
            );
            if (code?.tagName !== "code") return <pre>{children}</pre>;
            const classes = code.properties.className;
            const language = Array.isArray(classes)
              ? classes
                  .map((item) => webCodeClasses.get(String(item)))
                  .find(Boolean)
              : undefined;
            const text = code.children
              .map((item) => (item.type === "text" ? item.value : ""))
              .join("");
            if (Array.isArray(classes) && classes.includes("language-flow")) {
              const steps = text
                .trim()
                .split("\n")
                .map((s) => s.trim());
              if (
                steps.length >= 2 &&
                steps.length <= 8 &&
                steps.every((step) => step.length > 0 && step.length <= 28)
              ) {
                return (
                  <figure style={{ margin: "1.25rem 0", overflowX: "auto" }}>
                    <svg
                      role="img"
                      aria-label={steps.join(" → ")}
                      width="100%"
                      style={{ minWidth: 240 }}
                      height={steps.length * 65 - 20}
                      viewBox={`0 0 320 ${steps.length * 65 - 20}`}
                    >
                      {steps.map((step, i) => (
                        <g key={i} transform={`translate(0 ${i * 65})`}>
                          {i > 0 && (
                            <path
                              d="M160 -20 V-3 M154 -9 L160 -3 L166 -9"
                              fill="none"
                              stroke="#406697"
                              strokeWidth="2"
                            />
                          )}
                          <rect
                            x="1"
                            y="1"
                            width="318"
                            height="42"
                            rx="8"
                            fill={
                              i === steps.length - 1 ? "#d9f4e5" : "#e8f1ff"
                            }
                            stroke="#7496b8"
                          />
                          <text
                            x="160"
                            y="27"
                            textAnchor="middle"
                            fontSize="14"
                            fill="#123153"
                          >
                            {step}
                          </text>
                        </g>
                      ))}
                    </svg>
                  </figure>
                );
              }
            }
            return (
              <>
                <LessonCode
                  text={text.replace(/\n$/, "")}
                  language={
                    language ??
                    (Array.isArray(classes)
                      ? String(classes[0] ?? "").replace(/^language-/, "")
                      : "")
                  }
                />
                {language && text && (
                  <WebCodeExample
                    code={text}
                    language={language}
                    block={node?.position?.start.offset ?? 0}
                  />
                )}
              </>
            );
          },
          a: ({ children, href }) => {
            const external =
              href?.startsWith("https://") || href?.startsWith("http://");
            return (
              <a
                href={href}
                target={external ? "_blank" : undefined}
                rel={external ? "noopener noreferrer" : undefined}
              >
                {children}
              </a>
            );
          },
          table: ({ children }) => (
            <div className="table-scroll">
              <table>{children}</table>
            </div>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
});
