import { writeFileSync } from "node:fs";
import { catalog, checked, sources, tasks } from "../src/catalog.ts";
import { instructions, format } from "../server/intake.ts";
const links = {
  OpenAI: "https://developers.openai.com/api/docs/guides/model-selection",
  Anthropic: "https://platform.claude.com/docs/en/about-claude/pricing",
  Google:
    "https://docs.cloud.google.com/gemini/platform/models/guides/gemini-4-neon",
  DeepSeek: "https://api-docs.deepseek.com/quick_start/pricing/",
  Together: "https://docs.together.ai/docs/changelog",
  Mistral: "https://docs.mistral.ai/inference/pricing?currency=usd",
};
let pricing =
  "# Pricing sources\n\nStandard USD per million text tokens. Batch percentages represent discounts. A dash means no benefit modeled. Cache fills at input cost unless a premium write is listed.\n";
let tiers =
  "# Model tiers\n\nThe numbers below are engineering judgments for screening candidates. Provider descriptions establish model positioning and availability. They do not validate equivalent quality. A 1 indicates economy, 2 balanced and 3 frontier. The quality filter uses these as minimums.\n\n| Model | " +
  tasks.join(" | ") +
  " |\n|---|" +
  tasks.map(() => "---|").join("") +
  "\n";
for (const [provider, source] of Object.entries(sources)) {
  pricing += "\n## " + provider + "\n\n";
  for (const m of catalog.filter((m) => m.provider === provider)) {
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
      : links[m.provider];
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
- DeepSeek lists two direct model families. Split peak and off-peak traffic into separate lines. Peak runs 01:00–04:00 and 06:00–10:00 UTC on weekdays except Chinese public holidays. Only recommend off-peak if the original line uses it.
- Google uses global standard and half-price deferred processing estimates. Assume automatic cache reuse and no separate storage fee. For Google and Together use planning thresholds of 4,096 tokens for Gemini 4 and 1,024 otherwise. Where the provider lists no separate write tariff, the first call pays standard input. Confirm cache eligibility, retention, batch support and model access before buying.
- Excludes tools, media, reserved deals, regional premiums, credits, storage, retries and taxes. Treat repeated-prefix hit rates as scenarios. Meterline’s optional 20% is fictional and excluded from headline savings. Refresh the catalog and rerun npm run reference when prices change.
`,
);
writeFileSync(
  "MODEL_TIERS.md",
  tiers +
    `
## Judgment behind the table

- OpenAI positions Astra and Sol for demanding workflows. Terra gets extra credit on bounded classification. Luna is a candidate for tightly specified labels.
- Anthropic’s premium reasoning and agentic lines anchor the top. Sonnet gets the top rating on extraction, summarization and grounded answers. Haiku gets balanced only for bounded labels.
- For Google, use planning and orchestration as the dividing line between the larger Gemini 4 models and Hydrogen. Flash-Lite is a candidate for extraction. The newer version also gets a summarization trial.
- [Mistral’s preview notes](https://docs.mistral.ai/resources/release-notes/2026-12-17-mistral-5-nano-and-flash-public-preview) support testing Flash on tool use and Nano on narrower work. Large gets an extraction uplift. Start the 3B model with routine cases and measure exceptions.
- DeepSeek Pro gets a provisional coding uplift. Flash starts one tier lower on complex software work. Pricing windows have no impact on quality.
- Together serves open weights. Kimi is a candidate for complex coding, GLM Flash for ordinary multi-step work and Qwen 9B for bounded extraction. The [serverless catalog](https://www.together.ai/pricing) supports availability and size comparisons. These rankings have the least direct evidence.
- These are hypotheses. Compare a stratified sample against the incumbent, measuring extraction accuracy, factuality, code tests, retrieval citations, escalation and latency. Reject a cheaper candidate that misses the product’s error budget. For routing, validate an easy-case detector before moving even 30% of traffic.
`,
);
writeFileSync(
  "PROMPTS.md",
  "# Workload intake\n\n## Instructions\n\n" +
    instructions +
    "\n\n## User input\n\nThe trimmed description is sent verbatim to GPT-6 Luna when configured. The fallback uses Ollama with the same instructions and JSON schema, thinking off and temperature zero. Spot-checks pass the exact test prompt to each model without additional instructions. No previous messages, tools or examples are attached.\n\n## Output format\n\n```json\n" +
    JSON.stringify(format, null, 2) +
    "\n```\n\n## Design and validation\n\nThe model name identifies the provider uniquely. Integer limits, enumerations and strict objects are enforced again in Zod. The prompt distinguishes monthly counts from per-call values and marks every guess for review. A malformed document, unsupported model or invented price fails validation. These failure cases were simulated locally. Local Qwen 3 8B correctly extracted GPT-6.2 Sol, 40,000 support chats, 1,300 input tokens and 250 output tokens from a synthetic example.\n",
);
