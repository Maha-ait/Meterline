import { useEffect, useState } from "react";
import {
  Activity,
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
          <Activity />
          Monthly estimate
        </h2>
        <p>Current spend</p>
        <div className={"amount " + (total >= 100000 ? "large" : "")}>
          {money(total)} <span>/mo</span>
        </div>
        <div className="donut">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle
              cx="50"
              cy="50"
              r="42"
              stroke={total ? "#d8c4ff" : "#393840"}
            />
            {total > 0 && (
              <circle
                cx="50"
                cy="50"
                r="42"
                pathLength="100"
                stroke="var(--violet)"
                strokeDasharray={fraction + " 100"}
                transform="rotate(-90 50 50)"
              />
            )}
            {total > 0 &&
              [0, fraction].map((v, i) => (
                <path
                  key={i}
                  d="M50 0V16"
                  stroke="#121212"
                  strokeWidth="1"
                  transform={"rotate(" + v * 3.6 + " 50 50)"}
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
export function Calculator() {
  const [lines, set] = useState<Draft[]>(() => {
    const l = read<Draft[]>("lines", [example]);
    return Array.isArray(l) && workloads.safeParse(clean(l)).success
      ? l
      : [example];
  });
  const [review, setReview] = useState(() => read("review", false));
  const [ai, toggle] = useState(false);
  const [text, describe] = useState("");
  const [busy, wait] = useState(false);
  const [message, show] = useState("");
  const [error, fail] = useState("");
  useEffect(() => {
    store("lines", lines);
    store("review", review);
  }, [lines, review]);
  const valid = workloads.safeParse(clean(lines)).success;
  function reset(sample: boolean) {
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
  async function parse() {
    wait(true);
    show("");
    try {
      const result = await api<{ lines: Draft[] }>("intake", { text });
      set(result.lines);
      setReview(true);
      fail("");
    } catch (e) {
      show((e as Error).message + " Enter your workload manually below.");
    } finally {
      toggle(false);
      wait(false);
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
          <p>Compare models and find savings across your AI workloads.</p>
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
          <div className="tabs">
            <button
              disabled={busy}
              aria-pressed={!ai}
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
          </div>
          {ai ? (
            <section className="intake">
              <h2>Describe your workload</h2>
              <p>
                Include your model, monthly requests and what each task does.
                Leave out personal or confidential information.
              </p>
              <textarea
                name="description"
                aria-label="Description"
                maxLength={2000}
                placeholder="We use GPT-6.2 Sol for 40,000 support chats per month with a long system prompt…"
                value={text}
                onChange={(e) => describe(e.target.value)}
              />
              <p>
                Sent to OpenAI for extraction. Review the new workloads before
                calculating.
              </p>
              <button
                className="primary"
                disabled={busy || text.trim().length < 10}
                onClick={parse}
              >
                {busy ? "Reading…" : "Extract workloads"}
                <ArrowRight />
              </button>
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
                  Review the extracted values. Estimates are marked “Inferred”.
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
        {review ? (
          <aside className="panel intake">
            <h2>Check your inputs</h2>
            <p>
              Confirm the model, traffic and token counts for each job to see
              your monthly estimate.
            </p>
            <button
              className="primary"
              disabled={ai || !valid}
              onClick={() => setReview(false)}
            >
              Confirm workloads
            </button>
          </aside>
        ) : (
          <Estimate
            lines={lines}
            disabled={!valid || ai}
            run={run}
            busy={busy && !ai}
            error={error}
          />
        )}
      </div>
    </>
  );
}
