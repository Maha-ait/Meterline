import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ChartNoAxesColumnIncreasing,
  FileSpreadsheet,
  ArrowRight,
  Layers,
  LockKeyhole,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { example, money, spend, workloads, type Line } from "./engine";
import { api, read, remember, store, type Snapshot } from "./api";
import { quickParse, importUsage } from "./imports";
import { Workload, type Draft } from "./Workload";
const clean = (lines: Draft[]) =>
  lines.map((l) => {
    const copy = { ...l };
    delete copy.inferred;
    return copy;
  });
function Estimate({
  lines,
  disabled,
  run,
  busy,
  error,
}: {
  lines: Line[];
  disabled: boolean;
  run: () => void;
  busy: boolean;
  error: string;
}) {
  const sums = lines.reduce(
    (a, l) => {
      const s = spend(l);
      return {
        i: a.i + s.input,
        o: a.o + s.output,
        t: a.t + l.requests * (l.input + l.output),
      };
    },
    { i: 0, o: 0, t: 0 },
  );
  const total = sums.i + sums.o;
  const fraction = (sums.i / total) * 100 || 0;
  return (
    <aside>
      <section className="panel summary">
        <h2>
          <ChartNoAxesColumnIncreasing />
          Monthly estimate
        </h2>
        <p>Current spend</p>
        <div className={"amount " + (total >= 100000 ? "large" : "")}>
          {money(total)} <span>/mo</span>
        </div>
        <div className="donut">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <defs>
              <linearGradient id="blue" x2="1" y2="1">
                <stop stopColor="#99bbff" />
                <stop offset="1" stopColor="#527cff" />
              </linearGradient>
              <linearGradient id="purple" x2="1" y2="1">
                <stop stopColor="#cb9cff" />
                <stop offset="1" stopColor="#8b55fa" />
              </linearGradient>
            </defs>
            <circle
              cx="50"
              cy="50"
              r="42"
              stroke={total ? "url(#purple)" : "var(--track)"}
            />
            {total > 0 && (
              <circle
                cx="50"
                cy="50"
                r="42"
                pathLength="100"
                stroke="url(#blue)"
                strokeDasharray={fraction + " 100"}
                transform="translate(100 0) scale(-1 1) rotate(-90 50 50)"
              />
            )}
            {total > 0 &&
              [0, fraction].map((v, i) => (
                <path
                  key={i}
                  d="M50 0V16"
                  stroke="var(--panel)"
                  strokeWidth="1"
                  transform={"rotate(" + v * -3.6 + " 50 50)"}
                />
              ))}
          </svg>
          <div>
            {sums.t.toLocaleString("en-US", {
              notation: "compact",
              maximumFractionDigits: 1,
            })}
            <span>tokens</span>
          </div>
        </div>
        <div className="row legend">
          Input tokens <b>{money(sums.i)}</b>
        </div>
        <div className="row legend output">
          Output tokens <b>{money(sums.o)}</b>
        </div>
        <div className="submit">
          <button className="primary" disabled={disabled || busy} onClick={run}>
            {busy ? "Optimizing…" : "Optimize costs"}
            <ArrowRight />
          </button>
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </section>
      <p className="security">
        <LockKeyhole size={15} />
        No sign-up required
      </p>
      <p className="privacy">
        Optimizing creates a public link with your models, volumes and
        estimates.
      </p>
    </aside>
  );
}
function useInputMode() {
  const [mode, setMode] = useState("manual");
  const tabs = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const previousHeight = useRef(0);

  useLayoutEffect(() => {
    const bar = tabs.current!;
    const selected = bar.querySelector<HTMLElement>('[aria-pressed="true"]')!;
    const marker = bar.querySelector<HTMLElement>(".tab-marker")!;
    const align = () => {
      marker.style.transform = `translateX(${selected.offsetLeft}px) scaleX(${selected.offsetWidth / bar.clientWidth})`;
    };
    align();
    const observer = new ResizeObserver(align);
    observer.observe(bar);
    for (const button of bar.querySelectorAll("button"))
      observer.observe(button);

    const body = panel.current!;
    const from = previousHeight.current;
    const to = body.offsetHeight;
    const animation =
      from &&
      from !== to &&
      !document.documentElement.hasAttribute("data-keyboard") &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
        ? body.animate(
            [
              { height: from + "px", overflow: "clip" },
              { height: to + "px", overflow: "clip" },
            ],
            {
              duration: 200,
              easing: getComputedStyle(body)
                .getPropertyValue("--ease-out")
                .trim(),
            },
          )
        : undefined;
    return () => {
      observer.disconnect();
      animation?.cancel();
    };
  }, [mode]);

  function modeSet(next: string) {
    if (mode === next) return;
    previousHeight.current = panel.current!.offsetHeight;
    setMode(next);
  }
  return { mode, modeSet, tabs, panel };
}

export function Calculator() {
  const [lines, set] = useState<Draft[]>(() => {
    const l = read<Draft[]>("lines", [example]);
    return Array.isArray(l) && workloads.safeParse(clean(l)).success
      ? l
      : [example];
  });
  const [review, setReview] = useState(() => read("review", false));
  const { mode, modeSet, tabs, panel } = useInputMode();
  const ai = mode === "ai";
  const toggle = (v: boolean) => modeSet(v ? "ai" : "manual");
  const [csvError, csvFail] = useState("");
  const [undo, backup] = useState<{ lines: Draft[]; review: boolean } | null>(
    null,
  );
  function replace(next: Draft[], note: string) {
    if (!next.length) {
      show("Enter a workload manually.");
      toggle(false);
      return;
    }
    backup({ lines, review });
    set(next);
    setReview(true);
    show(note);
    fail("");
    toggle(false);
  }
  async function upload(file: File) {
    csvFail("");
    try {
      replace(
        await importUsage(file),
        "CSV imported. Check the average tokens and task settings.",
      );
    } catch (e) {
      csvFail((e as Error).message);
    }
  }
  const [text, describe] = useState("");
  const reviewNote = (note: string) =>
    /\bnightly\b/i.test(text)
      ? note +
        " Check the nightly job’s volume. Enter the total for a month, multiplying a per-night count by 30."
      : note;
  const [busy, wait] = useState(false);
  const [message, show] = useState("");
  const [error, fail] = useState("");
  useEffect(() => {
    store("lines", lines);
    store("review", review);
  }, [lines, review]);
  const valid = workloads.safeParse(clean(lines)).success;
  function reset(sample: boolean) {
    backup({ lines, review });
    set(
      sample
        ? [
            { ...example, requests: 450000 },
            {
              ...example,
              model: "Claude Sonnet 5.5",
              requests: 200000,
              input: 800,
              output: 40,
              task: "Classification / extraction",
              batch: 100,
              quality: "Cheapest that works",
            },
          ]
        : [example],
    );
    toggle(false);
    setReview(false);
    fail("");
    show("");
    describe("");
  }
  const pendingRequest = useRef(0);
  async function parse() {
    const request = ++pendingRequest.current;
    wait(true);
    show("");
    try {
      const result = await api<{ lines: Draft[]; source?: string }>("intake", {
        text,
      });
      if (request !== pendingRequest.current) return;
      replace(
        result.lines,
        reviewNote(
          result.source ? "Extracted with " + result.source + "." : "",
        ),
      );
    } catch (e) {
      if (request !== pendingRequest.current) return;
      replace(
        quickParse(text),
        reviewNote(
          (e as Error).message +
            " A basic text parser filled the fields. Check them manually.",
        ),
      );
    } finally {
      if (request === pendingRequest.current) {
        toggle(false);
        wait(false);
      }
    }
  }
  async function run() {
    wait(true);
    fail("");
    try {
      const data = await api<Snapshot>("reports", clean(lines));
      remember(data);
      location.assign("/r/" + data.id);
    } catch (e) {
      fail((e as Error).message);
      wait(false);
    }
  }
  return (
    <>
      <div className="intro">
        <div>
          <h1>LLM cost optimizer</h1>
        </div>
        <div className="actions">
          <button disabled={busy} onClick={() => reset(false)}>
            <RotateCcw />
            Reset
          </button>
          <button
            disabled={busy}
            className="outline"
            onClick={() => reset(true)}
          >
            <Layers />
            Load example
          </button>
        </div>
      </div>
      <div className="dashboard">
        <div className="panel form">
          <div className="tabs" ref={tabs}>
            <button
              disabled={busy}
              aria-pressed={mode === "manual"}
              onClick={() => toggle(false)}
            >
              <SlidersHorizontal />
              Manual input
            </button>
            <button
              disabled={busy}
              aria-pressed={ai}
              onClick={() => {
                toggle(true);
                show("");
              }}
            >
              <Sparkles />
              Describe with AI
            </button>
            <button
              disabled={busy}
              aria-pressed={mode === "csv"}
              onClick={() => modeSet("csv")}
            >
              <FileSpreadsheet />
              Import CSV
            </button>
            <span className="tab-marker" aria-hidden="true" />
          </div>
          <div ref={panel} className="mode-panel">
            {undo && (
              <div className="undo">
                <button
                  disabled={busy}
                  onClick={() => {
                    set(undo.lines);
                    setReview(undo.review);
                    backup(null);
                    toggle(false);
                    show("");
                  }}
                >
                  Undo replacement
                </button>
              </div>
            )}
            {mode === "csv" ? (
              <section className="intake" key="csv">
                <label className="upload">
                  <FileSpreadsheet /> Select a usage CSV
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void upload(file);
                      e.target.value = "";
                    }}
                  />
                </label>
                <p>
                  Use one month of OpenAI or Anthropic usage with model, request
                  count and total input and output tokens. Files up to 2 MB are
                  processed in your browser.
                </p>
                <a href="/usage-example.csv" download>
                  Download sample CSV
                </a>
                {csvError && (
                  <p className="error" role="alert">
                    {csvError}
                  </p>
                )}
              </section>
            ) : ai ? (
              <section className="intake" key="ai">
                <p>
                  Include your model, monthly requests and what each task does.
                  Leave out personal or confidential information.
                </p>
                <textarea
                  name="description"
                  disabled={busy}
                  aria-label="Description"
                  maxLength={2000}
                  placeholder="We use GPT-6.2 Sol for 40,000 support chats per month with a long system prompt…"
                  value={text}
                  onChange={(e) => describe(e.target.value)}
                />
                <p>
                  Sent to the configured AI service. Review the new workloads
                  before calculating.
                </p>
                <button
                  className="primary"
                  disabled={busy || text.trim().length < 10}
                  onClick={parse}
                >
                  {busy ? "Reading your workload…" : "Extract workloads"}
                  <ArrowRight />
                </button>
                <button
                  disabled={text.trim().length < 10}
                  onClick={() => {
                    pendingRequest.current++;
                    wait(false);
                    replace(
                      quickParse(text),
                      reviewNote(
                        "Basic parser used. Check all values manually.",
                      ),
                    );
                  }}
                >
                  {busy ? "Use quick parse now" : "Quick parse without AI"}
                </button>
                {busy && (
                  <p role="status">A local model can take up to 90 seconds.</p>
                )}
              </section>
            ) : (
              <>
                {message && (
                  <p role="alert" className="notice">
                    {message}
                  </p>
                )}
                {review && (
                  <p className="notice">
                    Review the extracted values. Estimates are marked
                    “Inferred”.
                  </p>
                )}
                <fieldset disabled={busy}>
                  {lines.map((line, i) => (
                    <Workload
                      key={i}
                      line={line}
                      index={i}
                      edit={(l) => set(lines.map((v, j) => (i === j ? l : v)))}
                      duplicate={
                        lines.length < 10
                          ? () => set([...lines, line])
                          : undefined
                      }
                      remove={
                        lines.length > 1
                          ? () => set(lines.filter((_, j) => i !== j))
                          : undefined
                      }
                    />
                  ))}
                  <button
                    className="add"
                    disabled={lines.length >= 10}
                    onClick={() => set([...lines, example])}
                  >
                    <Plus />
                    {lines.length >= 10 ? "10 workload limit" : "Add workload"}
                  </button>
                </fieldset>
              </>
            )}
          </div>
        </div>
        {review ? (
          <aside className="panel intake">
            <h2>Check your inputs</h2>
            <p>
              Confirm the model, traffic and token counts for each job to see
              your monthly estimate.
            </p>
            <button
              className="primary"
              disabled={mode !== "manual" || !valid}
              onClick={() => setReview(false)}
            >
              Confirm workloads
            </button>
          </aside>
        ) : (
          <Estimate
            lines={lines}
            disabled={!valid || mode !== "manual"}
            run={run}
            busy={busy && !ai}
            error={error}
          />
        )}
      </div>
    </>
  );
}
