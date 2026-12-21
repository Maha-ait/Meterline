import { catalog, tasks, qualities } from "./catalog.ts";
import { example, workloads, type Line } from "./engine.ts";
const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, "");
const match = (name: string) =>
  catalog.find(
    (m) =>
      norm(m.name) === norm(name) ||
      norm(m.name) === norm(name.replace(/-\d{8}$|-\d{4}-\d{2}-\d{2}$/, "")),
  );
export function csvLines(rows: Record<string, string>[]) {
  const totals = new Map<string, number[]>();
  for (const [index, row] of rows.entries()) {
    const get = (...keys: string[]) =>
      keys.map((k) => row[k]?.trim()).find(Boolean);
    const count = (...keys: string[]) => {
      const value = get(...keys)?.replaceAll(",", "");
      if (!value || !/^\d+$/.test(value) || !Number.isSafeInteger(+value))
        throw Error(
          "Missing or invalid " + keys[0] + " on row " + (index + 2) + ".",
        );
      return +value;
    };
    const model = match(get("model", "modelname", "snapshot", "modelid") || "");
    if (!model)
      throw Error(
        "Unrecognized model on row " +
          (index + 2) +
          ". Use a model from Model pricing.",
      );
    const numbers = totals.get(model.name) ?? [0, 0, 0];
    numbers[0] += count(
      "nummodelrequests",
      "requests",
      "requestcount",
      "numrequests",
      "messagerequestcount",
      "ncalls",
    );
    numbers[1] += count(
      "inputtokens",
      "prompttokens",
      "ncontexttokens",
      "uncachedinputtokens",
    );
    if (
      row.uncachedinputtokens !== undefined &&
      row.inputtokens === undefined
    ) {
      const creation = row.cachecreationinputtokens
        ? ["cachecreationinputtokens"]
        : ["cachecreation5minputtokens", "cachecreation1hinputtokens"];
      for (const field of ["cachereadinputtokens", ...creation])
        if (row[field]) numbers[1] += count(field);
    }
    numbers[2] += count("outputtokens", "completiontokens", "ngeneratedtokens");
    totals.set(model.name, numbers);
  }
  const parsed = workloads.safeParse(
    [...totals].map(([model, [requests, input, output]]) => ({
      ...example,
      model,
      requests,
      input: Math.max(1, Math.round(input / requests)),
      output: Math.max(1, Math.round(output / requests)),
      prefix: 0,
      batch: 0,
    })),
  );
  if (!parsed.success || [...totals.values()].some((a) => a.some((n) => !n)))
    throw Error(
      "Use 1–10 models with positive request and token totals within the calculator limits.",
    );
  return parsed.data.map((line) => ({
    ...line,
    inferred: ["task", "quality", "prefix", "batch"] as (keyof Line)[],
  }));
}
export async function importUsage(file: File) {
  if (!file.size || file.size > 2_000_000)
    throw Error("Choose a non-empty CSV up to 2 MB.");
  const papa = await import("papaparse");
  const parsed = papa.default.parse<Record<string, string>>(await file.text(), {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: norm,
  });
  if (parsed.errors.length)
    throw Error("Check the CSV columns and quotes on each row.");
  return csvLines(parsed.data);
}
export function quickParse(input: string) {
  return workloadHints(input).map(({ draft }) => draft);
}
export function workloadHints(input: string) {
  const parts = input
    .split(
      /\n|;|\band (?:a |another )?(?=(?:nightly|daily|weekly|we\b|\d[\d,.]*[km]?\s+(?:monthly |daily )?(?:chats|requests|tickets|calls|messages)))/i,
    )
    .filter((s) => s.trim());
  return parts.slice(0, 10).map((text) => {
    const model =
      catalog.find((m) => norm(text).includes(norm(m.name))) ??
      catalog.find((m) =>
        text.toLowerCase().includes(m.provider.toLowerCase()),
      );
    const job = [
      /chat|support|bot/i,
      /classif|extract|tag/i,
      /summari/i,
      /code|coding/i,
      /rag|q&a|retriev/i,
      /agent|multi.step/i,
    ].findIndex((r) => r.test(text));
    const quality = /frontier/i.test(text)
      ? qualities[2]
      : /cheapest|economy/i.test(text)
        ? qualities[0]
        : /balanced|good enough/i.test(text)
          ? qualities[1]
          : undefined;
    const inferred: (keyof Line)[] = quality ? [] : ["quality"];
    if (!model || !norm(text).includes(norm(model.name)))
      inferred.push("model");
    if (job === -1) inferred.push("task");
    function field(k: keyof Line, pattern: RegExp, fallback: number) {
      const found = text.replaceAll(",", "").match(pattern);
      if (!found) {
        inferred.push(k);
        return fallback;
      }
      return Math.round(
        Number(found[1]) *
          (found[2]?.toLowerCase() === "k"
            ? 1000
            : found[2]?.toLowerCase() === "m"
              ? 1e6
              : 1),
      );
    }
    let requests = field(
      "requests",
      /(\d+(?:\.\d+)?)\s*([km])?\s*(?:monthly |daily |weekly )?(?:support |API |customer )?(?:requests?|calls?|chats?|tickets?|messages?|per month|\/mo)/i,
      1000,
    );
    const hasCount = !inferred.includes("requests");
    const monthly = /per month|monthly|\/mo|a month/i.test(text);
    if (
      !monthly &&
      /per day|daily|\/day|per night|each night|every night|weekly|per week|\/week|nightly/i.test(
        text,
      )
    ) {
      if (
        hasCount &&
        (!/nightly (?:job|task|process)/i.test(text) ||
          /per night|each night|every night/i.test(text))
      )
        requests = Math.round(requests * (/week/i.test(text) ? 30 / 7 : 30));
      if (!inferred.includes("requests")) inferred.push("requests");
    }
    const draft = {
      ...example,
      model: model?.name ?? example.model,
      quality: quality ?? example.quality,
      requests,
      task: tasks[Math.max(job, 0)],
      input: field(
        "input",
        /(\d+(?:\.\d+)?)\s*([km])?\s*(?:input|prompt|in\b)/i,
        job === 1 ? 300 : 1500,
      ),
      output: field(
        "output",
        /(\d+(?:\.\d+)?)\s*([km])?\s*(?:output|completion|response|out\b)/i,
        job === 1 ? 10 : 500,
      ),
      prefix: Math.min(
        100,
        field("prefix", /(\d+)\s*%\s*(?:repeat|prefix|cache)/i, 0),
      ),
      batch: Math.min(
        100,
        field("batch", /(\d+)\s*%\s*(?:batch|can wait)/i, 0),
      ),
      inferred,
    };
    return { draft, hasCount };
  });
}
