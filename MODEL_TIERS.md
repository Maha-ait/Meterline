# Model tiers

The numbers below are engineering judgments for screening candidates. Provider descriptions establish model positioning and availability. They do not validate equivalent quality. A 1 indicates economy, 2 balanced and 3 frontier. The quality filter uses these as minimums.

| Model | Chat assistant | Classification / extraction | Summarization | Code generation | RAG / Q&A | Agentic / multi-step |
|---|---|---|---|---|---|---|
| [OpenAI GPT-6.3 Astra](https://developers.openai.com/api/docs/guides/model-selection) | 3 | 3 | 3 | 3 | 3 | 3 |
| [OpenAI GPT-6.2 Sol](https://developers.openai.com/api/docs/guides/model-selection) | 3 | 3 | 3 | 3 | 3 | 3 |
| [OpenAI GPT-6.1 Terra](https://developers.openai.com/api/docs/guides/model-selection) | 2 | 3 | 2 | 2 | 2 | 2 |
| [OpenAI GPT-6 Luna](https://developers.openai.com/api/docs/guides/model-selection) | 1 | 2 | 1 | 1 | 1 | 1 |
| [Anthropic Claude Fable 5.2](https://platform.claude.com/docs/en/about-claude/pricing) | 3 | 3 | 3 | 3 | 3 | 3 |
| [Anthropic Claude Opus 5.5](https://platform.claude.com/docs/en/about-claude/pricing) | 3 | 3 | 3 | 3 | 3 | 3 |
| [Anthropic Claude Sonnet 5.5](https://platform.claude.com/docs/en/about-claude/pricing) | 2 | 3 | 3 | 2 | 3 | 2 |
| [Anthropic Claude Haiku 5.5](https://platform.claude.com/docs/en/about-claude/pricing) | 1 | 2 | 1 | 1 | 1 | 1 |
| [Google Gemini 4 Argon](https://docs.cloud.google.com/gemini/platform/models/guides/gemini-4-neon) | 3 | 3 | 3 | 3 | 3 | 3 |
| [Google Gemini 4 Neon](https://docs.cloud.google.com/gemini/platform/models/guides/gemini-4-neon) | 3 | 3 | 3 | 3 | 3 | 3 |
| [Google Gemini 4 Hydrogen](https://docs.cloud.google.com/gemini/platform/models/guides/gemini-4-neon) | 2 | 3 | 2 | 2 | 2 | 2 |
| [Google Gemini 3.5 Flash-Lite](https://docs.cloud.google.com/gemini/platform/models/guides/gemini-3-5-flash-lite) | 1 | 2 | 2 | 1 | 1 | 1 |
| [Google Gemini 3.1 Flash-Lite](https://docs.cloud.google.com/gemini/platform/models/guides/gemini-3-5-flash-lite) | 1 | 2 | 1 | 1 | 1 | 1 |
| [Mistral Mistral Large 4](https://docs.mistral.ai/inference/pricing?currency=usd) | 2 | 3 | 2 | 2 | 2 | 2 |
| [Mistral Mistral 5 Flash](https://docs.mistral.ai/inference/pricing?currency=usd) | 2 | 2 | 2 | 2 | 2 | 2 |
| [Mistral Mistral 5 Nano](https://docs.mistral.ai/inference/pricing?currency=usd) | 1 | 2 | 2 | 1 | 1 | 1 |
| [Mistral Ministral 3 (3B)](https://docs.mistral.ai/inference/pricing?currency=usd) | 1 | 1 | 1 | 1 | 1 | 1 |
| [DeepSeek V4 Pro · peak](https://api-docs.deepseek.com/quick_start/pricing/) | 2 | 3 | 2 | 3 | 2 | 2 |
| [DeepSeek V4.1 Flash · peak](https://api-docs.deepseek.com/quick_start/pricing/) | 2 | 2 | 2 | 1 | 2 | 2 |
| [DeepSeek V4 Pro · off-peak](https://api-docs.deepseek.com/quick_start/pricing/) | 2 | 3 | 2 | 3 | 2 | 2 |
| [DeepSeek V4.1 Flash · off-peak](https://api-docs.deepseek.com/quick_start/pricing/) | 2 | 2 | 2 | 1 | 2 | 2 |
| [Together Kimi K3](https://docs.together.ai/docs/changelog) | 2 | 3 | 2 | 3 | 2 | 2 |
| [Together GLM-5.3 Flash](https://docs.together.ai/docs/changelog) | 2 | 2 | 2 | 1 | 2 | 2 |
| [Together Qwen3.5 9B](https://docs.together.ai/docs/changelog) | 1 | 2 | 1 | 1 | 1 | 1 |

## Judgment behind the table

- OpenAI positions Astra and Sol for demanding workflows. Terra gets extra credit on bounded classification. Luna is a candidate for tightly specified labels.
- Anthropic’s premium reasoning and agentic lines anchor the top. Sonnet gets the top rating on extraction, summarization and grounded answers. Haiku gets balanced only for bounded labels.
- For Google, use planning and orchestration as the dividing line between the larger Gemini 4 models and Hydrogen. Flash-Lite is a candidate for extraction. The newer version also gets a summarization trial.
- [Mistral’s preview notes](https://docs.mistral.ai/resources/release-notes/2026-12-17-mistral-5-nano-and-flash-public-preview) support testing Flash on tool use and Nano on narrower work. Large gets an extraction uplift. Start the 3B model with routine cases and measure exceptions.
- DeepSeek Pro gets a provisional coding uplift. Flash starts one tier lower on complex software work. Pricing windows have no impact on quality.
- Together serves open weights. Kimi is a candidate for complex coding, GLM Flash for ordinary multi-step work and Qwen 9B for bounded extraction. The [serverless catalog](https://www.together.ai/pricing) supports availability and size comparisons. These rankings have the least direct evidence.
- These are hypotheses. Compare a stratified sample against the incumbent, measuring extraction accuracy, factuality, code tests, retrieval citations, escalation and latency. Reject a cheaper candidate that misses the product’s error budget. For routing, validate an easy-case detector before moving even 30% of traffic.
