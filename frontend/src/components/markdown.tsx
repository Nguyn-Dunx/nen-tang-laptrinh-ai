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
