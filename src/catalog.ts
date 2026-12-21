export const checked = "2026-12-21";
export const sources = {
  OpenAI: "https://developers.openai.com/api/docs/pricing",
  Anthropic: "https://platform.claude.com/docs/en/about-claude/pricing",
  Google: "https://cloud.google.com/model-garden/pricing",
  Mistral: "https://docs.mistral.ai/inference/pricing?currency=usd",
  DeepSeek: "https://api-docs.deepseek.com/quick_start/pricing/",
  Together: "https://www.together.ai/pricing",
};
export const tasks = [
  "Chat assistant",
  "Classification / extraction",
  "Summarization",
  "Code generation",
  "RAG / Q&A",
  "Agentic / multi-step",
] as const;
export const qualities = [
  "Cheapest that works",
  "Balanced",
  "Must stay frontier",
] as const;
export const tiers = ["Economy", "Balanced", "Frontier"];
export type Provider = keyof typeof sources;
function model(
  provider: Provider,
  name: string,
  input: number,
  output: number,
  read: number | null,
  grades: string,
  minimum = provider === "Mistral" ? 64 : 1024,
  write = input,
  batch = true,
) {
  return { provider, name, input, output, read, grades, minimum, write, batch };
}
// One grade per task, in tasks order. Rates in USD per million text tokens.
export const catalog = [
  model("OpenAI", "GPT-6.3 Astra", 8, 40, 0.4, "333333", 1024, 10),
  model("OpenAI", "GPT-6.2 Sol", 2, 10, 0.1, "333333", 1024, 2.5),
  model("OpenAI", "GPT-6.1 Terra", 1, 5, 0.05, "232222", 1024, 1.25),
  model("OpenAI", "GPT-6 Luna", 0.1, 0.5, 0.01, "121111", 1024, 0.125),
  model("Anthropic", "Claude Fable 5.2", 8, 40, 0.2, "333333", 512, 10),
  model("Anthropic", "Claude Opus 5.5", 4, 20, 0.2, "333333", 512, 5),
  model("Anthropic", "Claude Sonnet 5.5", 2, 10, 0.1, "233232", 512, 2.5),
  model("Anthropic", "Claude Haiku 5.5", 0.1, 0.5, 0.01, "121111", 512, 0.125),
  model("Google", "Gemini 4 Argon", 4, 20, 0.2, "333333", 4096),
  model("Google", "Gemini 4 Neon", 3, 15, 0.15, "333333", 4096, 3.75),
  model("Google", "Gemini 4 Hydrogen", 1.5, 7.5, 0.075, "232222", 4096, 1.875),
  model("Google", "Gemini 3.5 Flash-Lite", 0.3, 2.5, 0.03, "122111", 1024),
  model("Google", "Gemini 3.1 Flash-Lite", 0.25, 1.5, 0.025, "121111", 1024),
  model("Mistral", "Mistral Large 4", 0.7, 2.1, 0.07, "232222"),
  model("Mistral", "Mistral 5 Flash", 0.21, 0.6, 0.025, "222222"),
  model("Mistral", "Mistral 5 Nano", 0.105, 0.3, 0.0125, "122111"),
  model("Mistral", "Ministral 3 (3B)", 0.1, 0.1, null, "111111"),
  model(
    "DeepSeek",
    "V4 Pro · peak",
    1.32,
    3.96,
    0.044,
    "232322",
    64,
    1.32,
    false,
  ),
  model(
    "DeepSeek",
    "V4.1 Flash · peak",
    0.3,
    1.2,
    0.006,
    "222122",
    64,
    0.3,
    false,
  ),
  model(
    "DeepSeek",
    "V4 Pro · off-peak",
    0.66,
    1.98,
    0.022,
    "232322",
    64,
    0.66,
    false,
  ),
  model(
    "DeepSeek",
    "V4.1 Flash · off-peak",
    0.15,
    0.6,
    0.003,
    "222122",
    64,
    0.15,
    false,
  ),
  model("Together", "Kimi K3", 3, 15, 0.3, "232322", 1024, 3, false),
  model(
    "Together",
    "GLM-5.3 Flash",
    0.15,
    0.5,
    0.03,
    "222122",
    1024,
    0.15,
    false,
  ),
  model(
    "Together",
    "Qwen3.5 9B",
    0.17,
    0.25,
    null,
    "121111",
    1024,
    0.17,
    false,
  ),
];
export type Model = (typeof catalog)[number];
export function lookup(name: string) {
  const found = catalog.find((m) => m.name === name);
  if (!found) throw new Error("Unknown model");
  return found;
}
