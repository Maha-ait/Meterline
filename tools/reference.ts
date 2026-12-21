import { writeFileSync } from "node:fs";
import { catalog, checked, sources, tasks } from "../src/catalog.ts";
import {
  instructions,
  format,
  localInstructions,
  localSchema,
} from "../server/intake.ts";
const links = {
  OpenAI: "https://developers.openai.com/api/docs/guides/model-selection",
  Anthropic: "https://platform.claude.com/docs/en/about-claude/pricing",
  Google: "https://docs.cloud.google.com/gemini/platform/models/google-models",
  DeepSeek: "https://api-docs.deepseek.com/updates/",
  Mistral:
    "https://docs.mistral.ai/resources/release-notes/2026-12-17-mistral-5-nano-and-flash-public-preview",
};
const cards: Record<string, string> = {
  "Kimi K3.1 Pro": "https://huggingface.co/moonshotai/Kimi-K3.1-Pro",
  "Kimi K3": "https://huggingface.co/moonshotai/Kimi-K3",
  "Qwen3.5 9B": "https://huggingface.co/Qwen/Qwen3.5-9B",
  "GLM-5.3 Flash": "https://huggingface.co/zai-org/GLM-5.3-Flash",
  "Ministral 3 (3B)": "https://docs.mistral.ai/models/ministral-3-3b-25-12",
  "Mistral Large 4": "https://docs.mistral.ai/models/mistral-large-4-0",
  "Gemini 4 Carbon":
    "https://docs.cloud.google.com/gemini/platform/models/gemini/4-carbon",
  "Gemini Helium":
    "https://docs.cloud.google.com/gemini/platform/models/guides/gemini-helium",
};
let pricing =
  "# Pricing sources\n\nStandard USD per million text tokens. Batch percentages represent discounts. A dash means no benefit modeled. Cache fills at input cost unless a premium write is listed.\n";
let tiers =
  "# Model tiers\n\nThe numbers below are engineering judgments for screening candidates. Provider descriptions establish model positioning and availability. They do not validate equivalent quality. A 1 indicates economy, 2 balanced and 3 frontier. The quality filter uses these as minimums.\n\n| Model | " +
  tasks.join(" | ") +
  " |\n|---|" +
  tasks.map(() => "---|").join("") +
  "\n";
for (const provider of Object.keys(sources)) {
  pricing += "\n## " + provider + "\n\n";
  for (const m of catalog.filter((m) => m.provider === provider)) {
    const source = m.source;
    pricing +=
      "- " +
      m.name +
      ": input $" +
      m.input +
      " / output $" +
      m.output +
      " per 1M tokens — " +
      source +
      " — checked " +
      checked +
      "\n";
    pricing +=
      "  - Prompt caching: " +
      (m.read === null
        ? "—"
        : "write $" + m.write + " / read $" + m.read + " per 1M tokens") +
      ". Batch " +
      (m.batch ? "50%" : "—") +
      " — " +
      source +
      " — checked " +
      checked +
      "\n";
    const ref = m.name.includes("Flash-Lite")
      ? "https://docs.cloud.google.com/gemini/platform/models/guides/gemini-3-5-flash-lite"
      : (cards[m.name] ??
        (m.provider === "Together" ? undefined : links[m.provider]));
    if (!ref) throw Error("Missing capability source for " + m.name);
    tiers +=
      "| [" +
      provider +
      " " +
      m.name +
      "](" +
      ref +
      ") | " +
      [...m.grades].join(" | ") +
      " |\n";
  }
}
writeFileSync(
  "PRICING_SOURCES.md",
  pricing +
    `
## Scope

- [OpenAI caching](https://developers.openai.com/api/docs/guides/prompt-caching) uses 30-minute writes and a 1,024-token threshold. [Anthropic caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) uses five-minute writes and 512 tokens. Inputs are capped at 100,000, outputs at 16,000. Use the short, global text rates.
- [Mistral batch](https://docs.mistral.ai/inference/batch-processing) and [cache rules](https://docs.mistral.ai/inference/conversations/advanced/prompt-caching) apply to supported models. Cacheable prefixes round down to 64-token blocks for Mistral and [DeepSeek](https://api-docs.deepseek.com/news/news0802/).
- DeepSeek lists two direct model families. The third, V3.2, uses Amazon Bedrock Standard on demand in US East (N. Virginia or Ohio) and US West (Oregon). It has its own tariff and no assumed batch or cache discount. Split peak and off-peak traffic into separate lines. Peak runs 01:00–04:00 and 06:00–10:00 UTC on weekdays except Chinese public holidays. Only recommend off-peak if the original line uses it.
- Google uses global standard and batch rates. Batch is distinct from the Deferred tier, which excludes Hydrogen. The published Gemini Neon, Hydrogen and Helium write premiums take effect on January 12, 2027. Until then charge the first pass at input rates. Assume automatic cache reuse and no separate storage fee. For Google and Together use planning thresholds of 4,096 tokens for Gemini 4 and Helium and 1,024 otherwise. Where the provider lists no separate write tariff, the first call pays standard input. Confirm cache eligibility, retention, batch support and model access before buying.
- Excludes tools, media, reserved deals, regional premiums, credits, storage, retries and taxes. Treat repeated-prefix hit rates as scenarios. Meterline’s optional 20% is fictional and excluded from headline savings. Refresh the catalog and rerun npm run reference when prices change.
`,
);
writeFileSync(
  "MODEL_TIERS.md",
  tiers +
    `
## Judgment behind the table

Each model name links to its provider description, release evidence or model card. Read each grade as the maximum workload class to trial. The sources do not publish this six-column scale. For chat and summaries the main risks are instruction following and omissions. Classification has a bounded output, so several compact models receive a higher grade there. RAG needs grounded answers and citation checks. Code requires passing tests, and agents need reliable tool sequences. The evidence for one of those tasks does not establish equal performance on the others.

- Astra anchors the top tier on demanding code and research. Sol is a generalist for writing, code and multistep work. Treating it as frontier across tasks is an optimistic assumption. Terra gets extra credit on bounded classification. Luna is a candidate for tightly specified labels.
- Anthropic’s premium reasoning and agentic lines anchor the top. Sonnet gets the top rating on extraction, summarization and grounded answers. Haiku gets balanced only for bounded labels.
- Google explicitly positions Carbon and Argon for complex work. Neon supports multi-step reasoning. Helium and Hydrogen target everyday workloads, so use balanced except for constrained extraction. Flash-Lite is a candidate for extraction. The newer version also gets a summarization trial.
- [Mistral’s preview notes](https://docs.mistral.ai/resources/release-notes/2026-12-17-mistral-5-nano-and-flash-public-preview) support testing Flash on tool use and Nano on narrower work. Large gets an extraction uplift. Start the 3B model with routine cases and measure exceptions.
- DeepSeek Pro gets a provisional coding uplift. The provider reports stronger agent performance for Flash 1214. Its coding grade is a conservative pilot assumption pending repository-specific evaluation. V3.2 supports reasoning and tools, so start at balanced across tasks. Pricing windows have no impact on quality.
- Together serves open weights. Kimi K3 and K3.1 Pro are coding candidates based on their published agent evaluations. The Pro card supports a trial on longer flows. GLM Flash is a balanced candidate for tool use and multimodal reasoning. Test its code on simpler changes first. The smaller Qwen 9B is a candidate for bounded extraction. The [serverless catalog](https://www.together.ai/pricing) supports availability and size comparisons. These rankings have the least direct evidence.
- These are hypotheses. Compare a stratified sample against the incumbent, measuring extraction accuracy, factuality, code tests, retrieval citations, escalation and latency. Reject a cheaper candidate that misses the product’s error budget. For routing, validate an easy-case detector before moving even 30% of traffic.
`,
);
writeFileSync(
  "PROMPTS.md",
  "# Workload intake\n\n## Instructions\n\n" +
    instructions +
    "\n\n## User input\n\nThe trimmed description is sent verbatim to GPT-6 Luna when configured. Ollama uses the compact contract below with thinking off and temperature zero. No chat history or tools are sent. The local instructions include a single worked example.\n\n## Output format\n\n```json\n" +
    JSON.stringify(format, null, 2) +
    "\n```\n\n## Local Ollama instructions\n\n" +
    localInstructions +
    "\n\n## Local output schema\n\n```json\n" +
    JSON.stringify(localSchema, null, 2) +
    "\n```\n\n" +
    `## Design and validation

The hosted model returns full lines with inferred markers. Both services receive only the trimmed user text and their respective instructions and schema. On a CPU, the local model spends much of its time generating tokens. Its smaller contract separates jobs and extracts tasks, volume and token counts. The application recognizes catalog names and percentages, prefers clearly labeled numbers, converts explicit daily volumes to a 30-day estimate and marks defaults and uncertain values. Missing model names fall back to GPT-6.2 Sol. The full line schema is checked again before review. Invalid output uses an editable, labeled basic parser.

## What failed and what changed

An early local prompt asked the model to omit unknown fields and return only stated facts. It split a single support job with 40,000 monthly chats, 1,300 input tokens and 250 output tokens into three classification jobs. It also assigned 1,000 calls to each of two jobs in the assignment example. Both results were structurally plausible but wrong. The previous full-output prompt sometimes took longer than the 90-second timeout.

The revised prompt includes a one-job example, makes missing numbers nullable and asks for one record per job. The local run returned one chat job with 40,000 calls, 1,300 input and 250 output in about 12 seconds. The support-and-tagging example completed in about 23 seconds with 40,000 and 200,000 calls. The latter count is ambiguous because the job runs nightly. The review marks the volume for confirmation. These are two local observations, not latency guarantees.
`,
);
