import { createRoot } from "react-dom/client";
import { useRef, useState } from "react";
import {
  Bookmark,
  CircleHelp,
  Layers,
  SlidersHorizontal,
  X,
  ArrowUpRight,
} from "lucide-react";
import { Calculator } from "./Calculator";
import { Results } from "./Results";
import { catalog, checked, sources } from "./catalog";
import { historyList, store } from "./api";
import { money } from "./engine";
import "./app.css";
const path = location.pathname;
function Pricing() {
  return (
    <>
      <div className="intro">
        <div>
          <h1>Model pricing</h1>
          <p>
            USD per million text tokens · Checked {checked} · Select a provider
            for its source.
          </p>
        </div>
      </div>
      <div className="panel table">
        <table>
          <thead>
            <tr>
              {[
                "Provider",
                "Model",
                "Input",
                "Output",
                "Cache read",
                "Cache write",
                "Batch",
              ].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {catalog.map((m) => (
              <tr key={m.name}>
                <td>
                  <a
                    href={sources[m.provider]}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {m.provider}
                    <ArrowUpRight size={13} />
                  </a>
                </td>
                <td>{m.name}</td>
                {[
                  m.input,
                  m.output,
                  m.read,
                  m.read === null ? null : m.write,
                ].map((r, i) => (
                  <td key={i}>{r === null ? "—" : "$" + r}</td>
                ))}
                <td>{m.batch ? "50% off" : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        DeepSeek peak hours are 01:00–04:00 and 06:00–10:00 UTC on weekdays
        outside Chinese public holidays. Use separate lines for both windows. A
        dash means no discount modeled.
      </p>
    </>
  );
}
function Saved() {
  const [items, set] = useState(historyList);
  return (
    <>
      <div className="intro">
        <div>
          <h1>Saved reports</h1>
          <p>
            The latest 50 reports created in this browser. Clearing history
            leaves public links active.
          </p>
        </div>
        {items.length > 0 && (
          <button
            className="outline"
            onClick={() => {
              store("reports", []);
              set([]);
            }}
          >
            Clear history
          </button>
        )}
      </div>
      <section className="panel padded">
        {items.length ? (
          items.map((r) => (
            <a key={r.id} className="option" href={"/r/" + r.id}>
              {r.date} · {money(r.savings)}/mo in potential savings{" "}
              <ArrowUpRight />
            </a>
          ))
        ) : (
          <>
            <h2>No reports yet</h2>
            <p>Optimize a workload to save your first report here.</p>
            <a className="outline" href="/">
              Open optimizer
            </a>
          </>
        )}
      </section>
    </>
  );
}
function App() {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <header>
        <div className="wrap row">
          <a href="/" className="brand">
            <img src="/mark.svg" width="36" height="28" alt="" />
            Meterline
          </a>
          <nav>
            {(
              [
                ["/", SlidersHorizontal, "Optimizer"],
                ["/pricing", Layers, "Model pricing"],
                ["/saved", Bookmark, "Saved reports"],
              ] as const
            ).map(([href, Icon, title]) => (
              <a
                key={href}
                href={href}
                aria-current={path === href ? "page" : undefined}
              >
                <Icon />
                {title}
              </a>
            ))}
          </nav>
          <button
            className="help"
            aria-label="Help"
            onClick={() => dialog.current?.showModal()}
          >
            <CircleHelp />
          </button>
        </div>
      </header>
      <dialog ref={dialog} aria-label="Optimizer help" className="panel padded">
        <div className="row">
          <h2>Using Meterline</h2>
          <button aria-label="Close" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        <h3>Where do I start?</h3>
        <p>
          Replace the sample counts with monthly calls and average tokens from
          your provider’s usage log. Add a separate workload for each distinct
          job.
        </p>
        <h3>How accurate is this?</h3>
        <p>
          We estimate standard text charges before taxes or existing discounts.
          Quality tiers are judgments. Test on representative inputs before
          switching.
        </p>
        <h3>Is my data stored?</h3>
        <p>
          Your draft stays in this browser. Optimizing stores a public snapshot.
          Anyone with the link can see your volumes, models and savings. Email
          and company details stay private. AI descriptions go to OpenAI only
          when you request extraction.
        </p>
      </dialog>
      <main className="wrap">
        {path === "/pricing" ? (
          <Pricing />
        ) : path === "/saved" ? (
          <Saved />
        ) : path.startsWith("/r/") ? (
          <Results />
        ) : (
          <Calculator />
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
