/* global document, URL */
(() => {
  const script = document.currentScript;
  if (!script) return;
  const url = new URL("/widget", script.src);
  url.searchParams.set(
    "theme",
    script.dataset.theme === "light" ? "light" : "dark",
  );
  const frame = document.createElement("iframe");
  frame.title = "Meterline LLM cost calculator";
  frame.src = url.href;
  frame.loading = "lazy";
  frame.style.cssText =
    "display:block;width:100%;max-width:540px;height:540px;border:0;border-radius:16px";
  script.after(frame);
})();
