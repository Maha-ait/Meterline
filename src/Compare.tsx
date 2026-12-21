import { useState } from "react";
import { Columns2 } from "lucide-react";
import { api } from "./api";
import type { Report } from "./engine";
type Answer = { name: string; text?: string; error?: string };
export function Compare({
  row,
  index,
}: {
  row: Report["rows"][number];
  index: number;
}) {
  const [prompt, set] = useState("");
  const [answers, update] = useState<Answer[]>([]);
  const [error, fail] = useState("");
  const [pending, wait] = useState(false);
  async function run() {
    wait(true);
    fail("");
    update([]);
    try {
      update(
        (
          await api<{ answers: Answer[] }>("compare", {
            prompt,
            index,
            id: location.pathname.split("/")[2],
          })
        ).answers,
      );
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <details className="compare">
      <summary>Live spot-check</summary>
      <label>
        Test prompt
        <textarea
          name="prompt"
          value={prompt}
          maxLength={600}
          placeholder="Paste a short, non-sensitive prompt"
          onChange={(e) => {
            set(e.target.value);
            update([]);
          }}
        />
      </label>
      <p className="fine">
        Sends this prompt through OpenRouter to {row.original.name} and{" "}
        {row.chosen.name}. Answers stay out of the public report.
      </p>
      <button
        className="outline"
        disabled={pending || !prompt.trim()}
        onClick={run}
      >
        <Columns2 />
        {pending ? "Comparing…" : "Compare answers"}
      </button>
      {error && <p role="alert">{error}</p>}
      <div className="fields">
        {answers.map((a) => (
          <div key={a.name}>
            <b>{a.name}</b>
            <p>{a.text || a.error}</p>
          </div>
        ))}
      </div>
    </details>
  );
}
