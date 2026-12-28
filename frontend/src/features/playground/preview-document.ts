export const webLanguages = ["html", "css", "javascript"] as const;
export type WebLanguage = (typeof webLanguages)[number];
export type WebSource = Record<WebLanguage, string>;

export const WEB_SOURCE_LIMIT = 20_000;

export const webExample: WebSource = {
  html: '<h1>Xin chào, Web!</h1>\n<p>Hãy sửa ví dụ rồi bấm Chạy thử.</p>\n<button id="greet">Đổi lời chào</button>',
  css: "body { padding: 10% 5%; background: #f1fbfa; }\nh1 { color: #0e766e; }\nbutton {\n  padding: 12px 20px;\n  border: none;\n  border-radius: 8px;\n  color: white;\n  background: #0e766e;\n  cursor: pointer;\n}",
  javascript:
    'document.querySelector("#greet").addEventListener("click", () => {\n  document.querySelector("h1").textContent = "Mình vừa viết JavaScript!";\n});',
};

export function isWebSourceChanged(
  current: WebSource,
  initial: WebSource,
): boolean {
  return webLanguages.some(
    (language) => current[language] !== initial[language],
  );
}

export function previewDocument(source: WebSource) {
  // Keep the sample data inside the bootstrap script and render it in the sandbox.
  const serialized = JSON.stringify(source).replace(/</g, "\\u003c");
  return `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
  <style>body { margin: 24px; color: #132339; font: 16px/1.5 system-ui, sans-serif; overflow-wrap: anywhere; }</style>
</head>
<body>
  <div id="preview"></div>
  <script>
    (() => {
      const inputs = ${serialized};
      // Keep learner output in the opaque-origin preview, never in the parent page.
      const output = document.createElement("pre");
      output.setAttribute("aria-label", "Console");
      output.style.cssText = "white-space:pre-wrap;background:#122044;color:#dcfce7;padding:14px;max-height:180px;overflow:auto;border-radius:8px";
      let count = 0;
      for (const method of ["log","warn","error","info"]) {
        const original = console[method].bind(console);
        console[method] = (...args) => {
          if (count++ >= 60) return;
          original(...args);
          if (!output.isConnected) document.body.append(output);
          const line = args.slice(0,10).map(value => {
            try { return String(value).slice(0,500); } catch { return "?"; }
          }).join(" ");
          output.append(document.createTextNode(method + " › " + line + "\\n"));
          output.scrollTop = output.scrollHeight;
        };
      }
      function showError(message) {
        if (count++ >= 60) return;
        const error = document.createElement("pre");
        error.setAttribute("role", "alert");
        error.style.whiteSpace = "pre-wrap";
        error.style.color = "#b42330";
        error.textContent = "Lỗi JavaScript: " + message;
        document.body.append(error);
      }
      window.addEventListener("error", event => showError(event.message));
      window.addEventListener("unhandledrejection", event => showError(String(event.reason)));
      const style = document.createElement("style");
      style.textContent = inputs.css;
      document.head.append(style);
      // Simulate local submit events for lessons. Keep allow-forms disabled:
      // the preview can validate and render, but never navigate or send a form.
      document.addEventListener("click", event => {
        const button = event.target.closest?.("button,input");
        if (event.defaultPrevented || button?.type !== "submit" || !button.form) return;
        event.preventDefault();
        const form = button.form;
        if (!form.noValidate && !button.formNoValidate && !form.reportValidity()) return;
        form.dispatchEvent(new SubmitEvent("submit", {bubbles:true, cancelable:true, submitter:button}));
      });
      document.querySelector("#preview").innerHTML = inputs.html;
      const script = document.createElement("script");
      script.textContent = inputs.javascript;
      document.body.append(script);
    })();
  </script>
</body>
</html>`;
}
