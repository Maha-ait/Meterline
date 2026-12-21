import { ChevronDown, Copy, Info, Trash2 } from "lucide-react";
import {
  lookup,
  catalog,
  qualities,
  sources,
  tasks,
  type Provider,
} from "./catalog";
import type { Line } from "./engine";
import openai from "@lobehub/icons-static-svg/icons/openai.svg";
import claude from "@lobehub/icons-static-svg/icons/anthropic.svg";
import google from "@lobehub/icons-static-svg/icons/gemini.svg";
import together from "@lobehub/icons-static-svg/icons/together.svg";
import mistral from "@lobehub/icons-static-svg/icons/mistral.svg";
import deepseek from "@lobehub/icons-static-svg/icons/deepseek.svg";
const icons: Record<Provider, string> = {
  OpenAI: openai,
  Anthropic: claude,
  Google: google,
  Mistral: mistral,
  DeepSeek: deepseek,
  Together: together,
};
export type Draft = Line & { inferred?: (keyof Line)[] };
const numbers = {
  requests: ["Requests / month", "Total monthly calls, up to 1 billion.", 1e9],
  input: [
    "Input tokens",
    "Average prompt tokens per request, up to 100,000.",
    100000,
  ],
  output: [
    "Output tokens",
    "Average billed output per request, including reasoning, up to 16,000.",
    16000,
  ],
} as const;
const ranges = {
  prefix: [
    "Repeated prefix",
    "Share of input tokens identical at the start of each prompt.",
  ],
  batch: ["Batch eligible", "Share of calls that can wait up to 24 hours."],
};
function Caption({
  name,
  hint,
  value,
}: {
  name: string;
  hint: string;
  value?: string;
}) {
  return (
    <span className="caption">
      {name}
      <span className="hint" tabIndex={0} role="img" aria-label={hint}>
        <Info size={14} />
        <span role="tooltip">{hint}</span>
      </span>
      {value && <strong>{value}</strong>}
    </span>
  );
}
export function Workload({
  line,
  index,
  edit,
  remove,
  duplicate,
}: {
  line: Draft;
  index: number;
  edit: (d: Draft) => void;
  remove?: () => void;
  duplicate?: () => void;
}) {
  const provider = lookup(line.model).provider;
  function update(key: keyof Line, value: string | number) {
    edit({
      ...line,
      [key]: value,
      inferred: line.inferred?.filter((k) => k !== key),
    });
  }
  const inferred = (k: keyof Line) =>
    line.inferred?.includes(k) && <small>Inferred</small>;
  function dropdown(
    key: "provider" | "model" | "task" | "quality",
    name: string,
    hint: string,
    options: readonly string[],
  ) {
    const host = key === "provider";
    return (
      <label>
        <Caption name={name} hint={hint} />
        <span className="select">
          {host && <img src={icons[provider]} width="22" height="22" alt="" />}
          <select
            name={key + "-" + index}
            aria-label={name}
            value={host ? provider : line[key]}
            onChange={(e) =>
              host
                ? update(
                    "model",
                    catalog.find((m) => m.provider === e.target.value)!.name,
                  )
                : update(key, e.target.value)
            }
          >
            {options.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
          <ChevronDown size={17} />
        </span>
        {inferred(host ? "model" : key)}
      </label>
    );
  }
  return (
    <section className="workload">
      <div className="row">
        <h2>Workload {index + 1}</h2>
        <div className="actions">
          <button
            aria-label="Duplicate workload"
            title="Duplicate workload"
            disabled={!duplicate}
            onClick={duplicate}
          >
            <Copy />
          </button>
          <button
            title="Remove workload"
            aria-label="Remove workload"
            disabled={!remove}
            onClick={remove}
          >
            <Trash2 />
          </button>
        </div>
      </div>
      <div className="fields">
        {dropdown(
          "provider",
          "Provider",
          "The API host billing this workload.",
          Object.keys(sources),
        )}
        {dropdown(
          "model",
          "Model",
          provider === "DeepSeek"
            ? "Peak hours are 01–04 and 06–10 UTC on weekdays outside Chinese public holidays."
            : "The model used for this task today.",
          catalog.filter((m) => m.provider === provider).map((m) => m.name),
        )}
      </div>
      <div className="fields three">
        {(Object.keys(numbers) as (keyof typeof numbers)[]).map((k) => {
          const [name, hint, max] = numbers[k];
          return (
            <label key={k}>
              <Caption name={name} hint={hint} />
              <input
                name={k + "-" + index}
                aria-label={name}
                inputMode="numeric"
                value={line[k] ? line[k].toLocaleString("en-US") : ""}
                onFocus={(e) => e.target.select()}
                onChange={(e) => {
                  const v = e.target.value.replaceAll(",", "");
                  if (/^\d{0,12}$/.test(v)) update(k, Number(v));
                }}
              />
              {!line[k] && <small className="error">Enter at least 1.</small>}
              {line[k] > max && (
                <small className="error">
                  Maximum {max.toLocaleString("en-US")}.
                </small>
              )}
              {inferred(k)}
            </label>
          );
        })}
      </div>
      <div className="fields">
        {dropdown(
          "task",
          "Task type",
          "Used to compare model capabilities for this job.",
          tasks,
        )}
        {dropdown(
          "quality",
          "Quality",
          "Balanced allows mid-tier models. Frontier keeps the highest tier for every call.",
          qualities,
        )}
      </div>
      <div className="fields ranges">
        {(Object.keys(ranges) as (keyof typeof ranges)[]).map((k) => (
          <label key={k}>
            <Caption
              name={ranges[k][0]}
              hint={ranges[k][1]}
              value={line[k] + "%"}
            />
            <input
              name={k + "-" + index}
              type="range"
              aria-label={ranges[k][0]}
              aria-valuetext={line[k] + "%"}
              value={line[k]}
              onChange={(e) => update(k, Number(e.target.value))}
              style={{
                background:
                  "linear-gradient(to right,var(--violet) " +
                  line[k] +
                  "%,#49484f " +
                  line[k] +
                  "%)",
              }}
            />
            {inferred(k)}
          </label>
        ))}
      </div>
    </section>
  );
}
