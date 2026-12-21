import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { useRef, useState } from "react";
import {
  Bookmark,
  Menu,
  Code2,
  Moon,
  Sun,
  Search,
  CircleHelp,
  Layers,
  SlidersHorizontal,
  X,
  ArrowUpRight,
} from "lucide-react";
import { Calculator } from "./Calculator";
import { Results } from "./Results";
import { catalog, checked, sources } from "./catalog";
import { read, store } from "./api";
import { Saved } from "./Account";
import { Widget, Embed } from "./Widget";
import "./app.css";
import "./theme.css";
import "./motion.css";
const path = location.pathname;
function Pricing() {
  const [search, filter] = useState("");
  const rows = catalog.filter((m) =>
    (m.provider + " " + m.name)
      .toLowerCase()
      .includes(search.toLowerCase().trim()),
  );
  return (
    <>
      <div className="intro">
        <h1>Model pricing</h1>
        <label className="search">
          <Search size={17} />
          <input
            aria-label="Search pricing"
            placeholder="Search models or providers"
            value={search}
            onChange={(e) => filter(e.target.value)}
          />
        </label>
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
            {!rows.length && (
              <tr>
                <td colSpan={7}>No matching models.</td>
              </tr>
            )}
            {rows.map((m) => (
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
        USD per million tokens · Checked {checked}. DeepSeek peak hours are
        01:00–04:00 and 06:00–10:00 UTC on weekdays outside Chinese public
        holidays. Use separate lines for both windows. A dash means no discount
        modeled.
      </p>
    </>
  );
}
const widget = path === "/widget";
const initial = widget
  ? new URLSearchParams(location.search).get("theme")
  : read("theme", "dark");
document.documentElement.dataset.theme = initial === "light" ? "light" : "dark";
// Respond to the current input method, including inside portaled menus.
document.addEventListener(
  "keydown",
  () => {
    if (!document.documentElement.hasAttribute("data-keyboard"))
      document.documentElement.dataset.keyboard = "";
  },
  true,
);
document.addEventListener(
  "pointerdown",
  () => {
    delete document.documentElement.dataset.keyboard;
  },
  true,
);
window.addEventListener("pageswap", (event) => {
  if (document.documentElement.hasAttribute("data-keyboard"))
    event.viewTransition?.skipTransition();
});
function App() {
  const dialog = useRef<HTMLDialogElement>(null);
  const drawer = useRef<HTMLDialogElement>(null);
  const [theme, set] = useState(document.documentElement.dataset.theme);
  const links = [
    ["/", SlidersHorizontal, "Optimizer"],
    ["/pricing", Layers, "Model pricing"],
    ["/saved", Bookmark, "Saved reports"],
    ["/embed", Code2, "Embed widget"],
  ] as const;
  const navigation = (
    <>
      <a href="/" className="brand" aria-label="Meterline" title="Meterline">
        <img src="/mark.svg" width="36" height="28" alt="" />
        Meterline
      </a>
      <nav>
        {links.map(([href, Icon, title]) => (
          <a
            key={href}
            title={title}
            aria-label={title}
            href={href}
            aria-current={
              path === href || (href === "/" && path.startsWith("/r/"))
                ? "page"
                : undefined
            }
          >
            <span className="nav-marker" aria-hidden="true" />
            <Icon />
            {title}
          </a>
        ))}
        <button
          title="Help"
          aria-label="Help"
          onClick={() => {
            drawer.current?.close();
            dialog.current?.showModal();
          }}
        >
          <CircleHelp />
          Help
        </button>
      </nav>
      <div className="theme">
        {(["light", "dark"] as const).map((t) => (
          <button
            key={t}
            title={t === "light" ? "Light" : "Dark"}
            aria-label={t === "light" ? "Light" : "Dark"}
            aria-pressed={theme === t}
            onClick={(event) => {
              if (theme === t) return;
              store("theme", t);
              const apply = () => {
                document.documentElement.dataset.theme = t;
                set(t);
              };
              if (event.detail && document.startViewTransition)
                document.startViewTransition(() => flushSync(apply));
              else apply();
            }}
          >
            {t === "light" ? <Sun /> : <Moon />}
            {t === "light" ? "Light" : "Dark"}
          </button>
        ))}
      </div>
    </>
  );
  if (widget) return <Widget />;
  return (
    <>
      <div className="sidebar">{navigation}</div>
      <button
        className="hamburger"
        aria-label="Open navigation"
        onClick={() => drawer.current?.showModal()}
      >
        <Menu />
      </button>
      <dialog className="drawer" ref={drawer} aria-label="Navigation">
        <button
          className="close"
          aria-label="Close navigation"
          onClick={() => drawer.current?.close()}
        >
          <X />
        </button>
        {navigation}
      </dialog>
      <dialog ref={dialog} aria-label="Optimizer help" className="panel padded">
        <div className="row">
          <h2>Using Meterline</h2>
          <button aria-label="Close" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>

        <p>
          Replace the sample counts with monthly calls and average tokens from
          your provider’s usage log. Add a separate workload for each distinct
          job.
        </p>

        <p>
          We estimate standard text charges before taxes or existing discounts.
          Quality tiers are judgments. Test on representative inputs before
          switching.
        </p>

        <p>
          Your draft stays in this browser. Optimizing stores a public snapshot.
          Anyone with the link can see your volumes, models and savings. Email
          and company details stay private. Descriptions go to the configured AI
          service only when you request extraction.
        </p>
      </dialog>
      <main className="wrap">
        {path === "/embed" ? (
          <Embed />
        ) : path === "/pricing" ? (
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
// Let the browser capture a populated destination for page transitions.
const root = createRoot(document.getElementById("root")!);
flushSync(() => root.render(<App />));
