# Verification

Use Node 24.11+ and npm ci. Run npm test for the following cases.

| File | Automated cases |
|---|---|
| tests/engine.test.ts | Input/output spend, short prefix exclusion, 64-token rounding, cold writes, batch/cache separation, 70/30 routing, frontier constraint, commitment on the remainder, conservation across all model/task/quality combinations, invalid or identifying inputs |
| tests/imports.test.ts | OpenAI weighted aggregation, Anthropic cache totals, invalid rows, inferred fallback fields and sub-cent values |
| tests/intake.test.ts | Valid inferred fields, malformed or incomplete responses, invented model/marker/count/field rejection, prompt and input bounds |

Run docker compose up -d db --wait, npm run build and npm run e2e. Local tests use installed Chrome. CI installs Chromium. Playwright starts a separate test server on port 3098 with live keys disabled and a temporary PostgreSQL schema. TEST_DATABASE_URL can point to a dedicated test database. It defaults to the local Compose database. Never use a production database.

| File | Browser and integration cases |
|---|---|
| tests/navigation.spec.ts | Keyboard selection, theme persistence, CSV review and undo, navigation drawer, pricing search and interactive widget preview |
| tests/report.spec.ts | Desktop edit, reload and duplicate/remove, multi-line example, public report, PNG, verification, replay rejection, private contact separation, side-by-side replies, alerts, saved report and pricing navigation |
| tests/report.spec.ts | Mobile AI fallback, invalid input, reset, report and overflow |
| tests/report.spec.ts | Mock AI extraction waits for explicit review |
| tests/report.spec.ts | Server rejects private fields in report inputs and oversized descriptions |
| tests/report.spec.ts | Nine simultaneous requests from a dedicated test IP admit eight and rate-limit one |

The suite intercepts outbound provider calls in the isolated test process. It checks the verification code using a temporary test mailbox. It does not check external delivery or live LLM accuracy. Use the [release checklist](DEPLOYMENT.md) for those. Set CAPTURE=1 when running Playwright to refresh screenshots. Run npm run lint and npm run typecheck for static checks.
