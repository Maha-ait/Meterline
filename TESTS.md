# Automated verification

Install Node 24.11 or later and run `npm ci`. The unit suite uses Node and tsx. The browser suite uses Playwright with installed Chrome locally and Chromium in CI. These commands run all 28 cases.

```sh
npm run lint
npm run typecheck
npm test
docker compose up -d db --wait
npm run build
npm run e2e
```

Playwright starts the built service on port 3098 and uses an isolated PostgreSQL schema. The default database is the local Compose instance on port 5447. Set `TEST_DATABASE_URL` for a dedicated test database elsewhere. The harness disables live model calls, intercepts outgoing mail and removes the schema on completion. Use the [release guide](DEPLOYMENT.md) to check real delivery separately.

| # | Source file | Behavior checked | Run |
|---|---|---|---|
| 1 | [tests/engine.test.ts](tests/engine.test.ts) | Input and output list price | `npm test` |
| 2 | [tests/engine.test.ts](tests/engine.test.ts) | Prefix below threshold earns nothing | `npm test` |
| 3 | [tests/engine.test.ts](tests/engine.test.ts) | Cache blocks round down for Mistral and DeepSeek | `npm test` |
| 4 | [tests/engine.test.ts](tests/engine.test.ts) | Cache accounts for cold writes | `npm test` |
| 5 | [tests/engine.test.ts](tests/engine.test.ts) | Batch traffic cannot also earn caching | `npm test` |
| 6 | [tests/engine.test.ts](tests/engine.test.ts) | Routing retains 70% of the original model when it wins | `npm test` |
| 7 | [tests/engine.test.ts](tests/engine.test.ts) | Frontier forbids routing | `npm test` |
| 8 | [tests/engine.test.ts](tests/engine.test.ts) | Higher list price can win after discounts without inflating savings | `npm test` |
| 9 | [tests/engine.test.ts](tests/engine.test.ts) | Commitment applies to remaining cost | `npm test` |
| 10 | [tests/engine.test.ts](tests/engine.test.ts) | All combinations conserve cost without double counting | `npm test` |
| 11 | [tests/engine.test.ts](tests/engine.test.ts) | Invalid and identifying fields are rejected | `npm test` |
| 12 | [tests/imports.test.ts](tests/imports.test.ts) | OpenAI aggregation uses weighted totals | `npm test` |
| 13 | [tests/imports.test.ts](tests/imports.test.ts) | Anthropic cache creation is counted only once | `npm test` |
| 14 | [tests/imports.test.ts](tests/imports.test.ts) | Unknown models and invalid CSV counts are refused | `npm test` |
| 15 | [tests/imports.test.ts](tests/imports.test.ts) | Fallback estimates are editable and marked | `npm test` |
| 16 | [tests/imports.test.ts](tests/imports.test.ts) | Positive sub-cent costs are distinguishable from zero | `npm test` |
| 17 | [tests/intake.test.ts](tests/intake.test.ts) | Local facts keep token counts together and flag ambiguous nightly volume | `npm test` |
| 18 | [tests/intake.test.ts](tests/intake.test.ts) | Structured values retain inferred markers | `npm test` |
| 19 | [tests/intake.test.ts](tests/intake.test.ts) | Malformed and incomplete responses fail closed | `npm test` |
| 20 | [tests/intake.test.ts](tests/intake.test.ts) | Invalid model, markers, counts or extra properties fail | `npm test` |
| 21 | [tests/intake.test.ts](tests/intake.test.ts) | Prompt and schema leave room in the intake budget | `npm test` |
| 22 | [tests/navigation.spec.ts](tests/navigation.spec.ts) | Themes, keyboard dropdown, CSV review and undo | `npm run e2e` |
| 23 | [tests/navigation.spec.ts](tests/navigation.spec.ts) | Navigation drawer, pricing search and widget preview | `npm run e2e` |
| 24 | [tests/report.spec.ts](tests/report.spec.ts) | Calculator, retention, public report, preview and contact privacy. Includes guest delivery without a session, forced subscription rejection, code replay rejection, account saving and alert opt-out. | `npm run e2e` |
| 25 | [tests/report.spec.ts](tests/report.spec.ts) | Mobile form, invalid input and AI fallback | `npm run e2e` |
| 26 | [tests/report.spec.ts](tests/report.spec.ts) | Mock extraction needs confirmation | `npm run e2e` |
| 27 | [tests/report.spec.ts](tests/report.spec.ts) | Server rejects extra fields and bounds intake | `npm run e2e` |
| 28 | [tests/report.spec.ts](tests/report.spec.ts) | Concurrent intake requests respect the shared IP quota | `npm run e2e` |
