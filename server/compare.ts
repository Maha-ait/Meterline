import { z } from "zod";
import type { RequestHandler } from "express";
import { find, reserve } from "./db.ts";
import type { Model } from "../src/catalog.ts";
const input = z.strictObject({
  id: z.uuid(),
  index: z.int().min(0).max(9),
  prompt: z.string().trim().min(1).max(600),
});
export function modelId(m: Model) {
  const slug = m.name.toLowerCase().replaceAll(" ", "-");
  switch (m.provider) {
    case "OpenAI":
      return "openai/" + slug;
    case "Google":
      return "google/" + slug;
    case "Anthropic":
      return "anthropic/" + slug;
    case "DeepSeek":
      return m.name.includes("Pro")
        ? "deepseek/deepseek-v4-pro"
        : "deepseek/deepseek-v4.1-flash-1214";
    case "Mistral":
      return (
        "mistralai/" +
        (m.name.startsWith("Ministral")
          ? "ministral-3b-2512"
          : m.name === "Mistral Large 4"
            ? "mistral-large-4-0"
            : slug)
      );
    case "Together":
      return (
        (m.name.startsWith("GLM")
          ? "z-ai/"
          : m.name.startsWith("Kimi")
            ? "moonshotai/"
            : "qwen/") + slug
      );
  }
}
async function answer(model: Model, prompt: string, key: string) {
  const id = modelId(model);
  try {
    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + key,
        },
        signal: AbortSignal.timeout(26000),
        body: JSON.stringify({
          model: id,
          messages: [{ role: "user", content: prompt }],
          max_tokens: 256,
          provider: { max_price: { prompt: 10, completion: 50, request: 0 } },
        }),
      },
    );
    if (!response.ok) throw Error();
    const result = await response.json();
    const text = z
      .string()
      .trim()
      .min(1)
      .parse(result.choices[0].message.content);
    return { name: model.name, text };
  } catch {
    return {
      name: model.name,
      error: "No answer returned within the price and time limits.",
    };
  }
}
export const compare: RequestHandler = async (req, res) => {
  const parsed = input.safeParse(req.body);
  if (!parsed.success)
    return res
      .status(400)
      .json({ error: "Use a prompt of 1 to 600 characters." });
  const { id, index, prompt } = parsed.data;
  const row = (await find(id))?.rows[index];
  if (!row || row.chosen.name === row.original.name)
    return res
      .status(400)
      .json({ error: "Select a report with a model change." });
  const key = process.env.OPENROUTER_API_KEY;
  if (!key)
    return res.status(503).json({
      error:
        "Live comparisons require an OpenRouter key on the server. Your prompt was not sent to a model.",
    });
  if (!(await reserve("pair", "all", 8, 86400)))
    return res.status(429).json({ error: "Daily comparison limit reached." });
  res.json({
    answers: await Promise.all([
      answer(row.original, prompt, key),
      answer(row.chosen, prompt, key),
    ]),
  });
};
