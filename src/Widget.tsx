import { useState } from "react";
import { ArrowUpRight, Copy } from "lucide-react";
import { example, money, analyze, lineSchema } from "./engine";
import { Choice } from "./Select";
import { catalog } from "./catalog";
export function Widget() {
  const [line, set] = useState(example);
  const result = lineSchema.safeParse(line).success ? analyze(line) : null;
  return (
    <section className="panel padded widget">
      <a href="/" className="brand" target="_blank" rel="noreferrer">
        <img src="/mark.svg" width="30" height="24" alt="" />
        Meterline
      </a>
      <label>
        Model
        <Choice
          label="Model"
          options={catalog.map((m) => m.name)}
          value={line.model}
          onChange={(model) => set({ ...line, model })}
        />
      </label>
      <label>
        Requests / month
        <input
          name="requests"
          type="number"
          min={1}
          value={line.requests || ""}
          onChange={(e) => set({ ...line, requests: +e.target.value })}
        />
      </label>
      <div className="fields">
        {(["input", "output"] as const).map((k) => (
          <label key={k}>
            {k === "input" ? "Input" : "Output"} tokens
            <input
              name={k}
              type="number"
              min={1}
              value={line[k] || ""}
              onChange={(e) => set({ ...line, [k]: +e.target.value })}
            />
          </label>
        ))}
      </div>
      <div className="row">
        Monthly cost <strong>{result ? money(result.current) : "—"}</strong>
      </div>
      <div className="row">
        Possible savings{" "}
        <strong className="accent">
          {result ? money(result.current - result.cost) : "—"}
        </strong>
      </div>
      <small>Balanced chat · 40% repeated · 20% batch</small>
      <a className="primary outline" target="_blank" rel="noreferrer" href="/">
        Full optimizer <ArrowUpRight />
      </a>
    </section>
  );
}
export function Embed() {
  const [theme, set] = useState("dark");
  const [copied, copy] = useState(false);
  const snippet =
    '<script async src="' +
    location.origin +
    '/embed.js" data-theme="' +
    theme +
    '"></script>';
  return (
    <>
      <div className="intro">
        <h1>Embed widget</h1>
      </div>
      <div className="dashboard">
        <section className="panel padded stack">
          <label>
            Widget theme
            <Choice
              label="Widget theme"
              options={["Dark", "Light"]}
              value={theme === "dark" ? "Dark" : "Light"}
              onChange={(v) => {
                set(v.toLowerCase());
                copy(false);
              }}
            />
          </label>
          <label>
            HTML snippet
            <textarea
              readOnly
              value={snippet}
              onFocus={(e) => e.target.select()}
            />
          </label>
          <button
            className="primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(snippet);
                copy(true);
              } catch {
                document.querySelector("textarea")?.select();
              }
            }}
          >
            <Copy />
            {copied ? "Copied" : "Copy snippet"}
          </button>
          {location.hostname === "localhost" && (
            <p className="fine">
              This preview uses localhost. Copy the live snippet after
              deployment.
            </p>
          )}
        </section>
        <iframe title="Widget preview" src={"/widget?theme=" + theme} />
      </div>
    </>
  );
}
