import { useEffect, useState } from "react";
import { Link2, Pencil } from "lucide-react";
import { api, store, type Snapshot } from "./api";
import { tiers } from "./catalog";
import { money, type Report } from "./engine";
import { Contact } from "./Account";
function Breakdown({ r, i }: { r: Report["rows"][number]; i: number }) {
  const { line: l, chosen: m } = r;
  const route = r.routed ?? r.levers.Routing > 0;
  const same = m.name === l.model;
  return (
    <section className="panel padded">
      <div className="row">
        <h2>
          {i + 1}. {l.task}
        </h2>
        <b className="accent">{money(r.current - r.cost)} saved/mo</b>
      </div>
      <div className="change">
        {l.model} ({money(r.current)}) →{" "}
        {route ? "30% to " : same ? "Keep " : ""}
        {m.name} ({money(r.cost)})
      </div>
      <p>
        {r.below
          ? "The current model falls below your target and no qualifying switch saves money."
          : route
            ? "Keep 70% on the current model and test routing simpler requests to the lower-cost model."
            : same
              ? "No qualifying switch beats this model within your current budget."
              : "This model meets the estimated task tier at the lowest qualifying monthly cost within budget."}
      </p>
      {r.premium > 0 && (
        <p className="fine">
          The list price rises by {money(r.premium)}. The batch and cache
          savings shown below are net of that increase.
        </p>
      )}
      <details>
        <summary>Workload details</summary>
        <p>
          {l.requests.toLocaleString("en-US")}{" "}
          {l.requests === 1 ? "request" : "requests"}/mo ·{" "}
          {l.input.toLocaleString("en-US")} in /{" "}
          {l.output.toLocaleString("en-US")} out · {l.quality}
        </p>
        <p className="fine">
          {l.prefix}% repeated prefix · {l.batch}% batch eligible ·{" "}
          {money(r.levers.Caching)} cache savings · {money(r.levers.Batch)}{" "}
          batch savings
        </p>
        <p className="fine">
          A 20% commitment on this line would save another {money(r.cost * 0.2)}
          /mo.
        </p>
        {!same && r.retained && (
          <p className="fine">
            Keeping {l.model} would cost {money(r.retained.cost)}/mo after{" "}
            {money(r.retained.batch)} in batch and {money(r.retained.cache)} in
            cache savings.
          </p>
        )}
        {!route && r.alternative && (
          <p className="fine">
            Routing 30% to {r.alternative.name} instead would cost{" "}
            {money(r.alternative.cost)}/mo.
          </p>
        )}
      </details>
      {r.options.map((o) => (
        <div className="option" key={o.model.name}>
          <div>
            <b>{o.model.name}</b>
            <p>
              {o.model.provider} · {tiers[o.tier - 1]} ·{" "}
              {o.tier === 1
                ? "Test unusual inputs"
                : o.tier === 2
                  ? "Check complex cases"
                  : "Higher reasoning headroom"}
              {!o.model.batch ? " · No batch discount" : ""}
            </p>
          </div>
          <strong>{money(o.cost)}</strong>
        </div>
      ))}
    </section>
  );
}
function Savings({ s }: { s: Report }) {
  const keys = ["Switch", "Routing", "Batch", "Caching"] as const;
  return (
    <section className="panel padded">
      <h2>Monthly savings</h2>
      {keys.map((k) => {
        const amount = s.rows.reduce((n, r) => n + r.levers[k], 0);
        return (
          <div className="bar" key={k}>
            <div className="row">
              {k}
              <b>{money(amount)}</b>
            </div>
            <div>
              <div
                style={{
                  width: (s.savings ? (100 * amount) / s.savings : 0) + "%",
                }}
              />
            </div>
          </div>
        );
      })}
      <p>
        Meterline’s assumed 20% commitment discount could save another{" "}
        <b>{money(s.commitment)}/mo</b>, bringing spend to{" "}
        {money(s.cost - s.commitment)}.
      </p>
      <details>
        <summary>How savings are calculated</summary>
        <p>
          Starting from uncached list prices, we compare switching with routing.
          For balanced tasks we test 30% easy traffic as a pilot, keeping the
          majority on your existing model. Validate quality on real examples.
        </p>
        <p>
          We batch eligible calls first and only cache the remaining calls to
          avoid counting the same traffic twice. We assume one write per ten
          calls when the prefix meets the model minimum. Existing discounts
          reduce actual savings.
        </p>
      </details>
    </section>
  );
}
export function Results() {
  const [data, load] = useState<Snapshot | undefined>(() => {
    const initial = document.getElementById("initial-report")?.textContent;
    return initial ? JSON.parse(initial) : undefined;
  });
  const [error, fail] = useState("");
  const [copy, label] = useState("Copy link");
  useEffect(() => {
    if (data) return;
    api<Snapshot>("reports/" + location.pathname.split("/")[2])
      .then(load)
      .catch((e) => fail(e.message));
  }, [data]);
  if (!data) return <p role="status">{error || "Loading report…"}</p>;
  const s = data.snapshot;
  function edit() {
    store(
      "lines",
      s.rows.map((r) => r.line),
    );
    store("review", false);
    location.assign("/");
  }
  return (
    <>
      <div className="intro">
        <div>
          <h1>Cost report</h1>
        </div>
        <div className="actions">
          <button onClick={edit}>
            <Pencil />
            Edit workloads
          </button>
          <button
            className="outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(location.href);
                label("Link copied");
              } catch {
                label("Copy URL from address bar");
              }
            }}
          >
            <Link2 />
            {copy}
          </button>
        </div>
      </div>
      <section className="panel metrics">
        {[
          ["Current / month", s.current],
          ["Optimized / month", s.cost],
          ["Monthly savings", s.savings],
          ["Annual savings", s.savings * 12],
        ].map(([name, value]) => (
          <div key={name}>
            {name}
            <strong>{money(+value)}</strong>
          </div>
        ))}
      </section>
      <div className="dashboard">
        <div className="stack">
          {s.rows.map((r, i) => (
            <Breakdown key={i} r={r} i={i} />
          ))}
        </div>
        <div className="stack">
          <Contact data={data} />
          <Savings s={s} />
        </div>
      </div>
    </>
  );
}
