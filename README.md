# Meterline · LLM cost optimizer

[![Meterline CI](https://github.com/Maha-ait/Meterline/actions/workflows/ci.yml/badge.svg)](https://github.com/Maha-ait/Meterline/actions/workflows/ci.yml)

Meterline helps engineers and founders compare the cost of running several LLM workloads. Start with usage numbers or a plain-language description, review the assumptions and share an estimate of what switching models, routing, caching or batching could save.

[Watch the local demo](docs/demo.webm) · [Mobile layout](docs/mobile.png) · [Deployment guide](DEPLOYMENT.md)

Live deployment is pending. The demo uses sample workloads and a local PostgreSQL database.

![Workload editor and monthly estimate](docs/optimizer.png)
![Savings report and model comparisons](docs/report.png)
![Provider price comparison](docs/pricing.png)

## Quick start

With Docker Compose installed, clone the repository and run these commands in PowerShell.

```powershell
Copy-Item .env.example .env
docker compose --profile app up --build -d --wait
```

Open [localhost:3000](http://localhost:3000). With no Resend key, verification codes and messages stay in the [local Mailpit inbox](http://localhost:8025). Anyone with local inbox access can see these test messages. Use dummy addresses and keep the local database isolated from production. The app and database bind to loopback. The named volume persists between runs. Stop with `docker compose --profile app down`.

For local development, use Node 24.11+ with the same .env and start the database and test inbox. Stop the containerized app first if it is using port 3000.

```sh
docker compose stop app
docker compose up -d db inbox --wait
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173). For production behavior including link previews, run `npm run build` followed by `npm start` on port 3000 instead of the dev server.

## Configuration

| Variable | Purpose |
|---|---|
| DATABASE_URL | PostgreSQL connection string. Compose overrides this for the app container. |
| PUBLIC_URL | Canonical origin for previews and email links. Use the final HTTPS origin in production. |
| PORT | Node listen port, default 3000. |
| TRUST_PROXY_HOPS | Defaults to 0. Set only for a verified, fixed proxy path. |
| OPENAI_API_KEY | Dedicated server key for optional AI extraction. Manual entry works without it. |
| RESEND_API_KEY and MAIL_FROM | Enable transactional email with a verified sender. Required for production sign-in, report links and alerts. |
| OLLAMA_URL, OLLAMA_MODEL | Optional Ollama chat endpoint base URL and locally installed model. Compose uses host.docker.internal on port 11434 and qwen3:8b. Override the Compose endpoint with OLLAMA_DOCKER_URL. |
| OPENROUTER_API_KEY | Dedicated key for live model comparisons. Configure a daily spending limit. |
| LOCAL_MAIL_URL | Local development inbox only. Never expose this service publicly. |
| BOOKING_URL | Optional HTTPS scheduler link. Without it, large savers can request contact. |

Keep secrets in the host's environment. Never put real keys in a build argument or client variable. Deploy the Dockerfile with managed PostgreSQL following [DEPLOYMENT.md](DEPLOYMENT.md). There is no automatic production release.

## Decisions

1. A React form gives immediate feedback while typing. One Node server also renders report metadata for crawlers.
2. An immutable snapshot preserves the original rates when prices change. Reopen and edit a report for a new estimate.
3. Separate public workload and private contact tables reduce the data exposed by a shared URL. Anyone with a report link can see the estimates.
4. AI helps extract workloads and compare sample responses. A deterministic pricing engine calculates costs from reviewed inputs, model rates and explicit quality assumptions.
5. The headline excludes commitment savings. Teams can evaluate a contract separately after checking quality.

## Using the app

- Enter workloads manually, extract a description or import one month of usage. The [sample CSV](public/usage-example.csv) shows model IDs, request counts and total tokens. OpenAI and Anthropic columns are normalized in your browser and grouped by model. Review the averages and inferred fields before calculating.
- If the AI provider is unavailable, try the built-in quick parser. It recognizes common counts and task keywords. You can switch to it while waiting for a local model.
- Optimize to see a public report. Sign in with an email code to save it across devices or subscribe to price changes. Manage alerts from Saved reports. Local history is separate and stays on the device until cleared.
- Expand Live spot-check on a recommended switch. A single non-sensitive prompt is sent to the two models via OpenRouter. Answers remain outside the public report.
- Open Embed widget, pick a theme and copy the generated script from the deployed site. The embedded calculator runs locally without accessing accounts.

## Maintenance

Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` and `npm run e2e`. See [TESTS.md](TESTS.md) for prerequisites. Update [the catalog](src/catalog.ts), check each provider and run `npm run reference` to refresh [prices](PRICING_SOURCES.md), [tiers](MODEL_TIERS.md) and [prompts](PROMPTS.md). Update the explanatory text in the generator. Review the diff before committing.

[Architecture](ARCHITECTURE.md) · [Acquisition](GTM.md) · [Economics](UNIT_ECONOMICS.md) · [Metrics](METRICS.md) · [Landing copy](LANDING_COPY.md)

Provider marks come from [Lobe Icons](https://github.com/lobehub/lobe-icons). They identify API vendors and imply no endorsement.
