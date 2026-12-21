# Architecture

```mermaid
flowchart LR
    Browser[React calculator] -->|optional description| Intake[Node intake]
    Intake -->|reserved request| AI[OpenAI]
    AI -->|strict JSON| Review[Zod and editable review]
    Review --> Browser
    Browser -->|structured workloads| Engine[Deterministic TypeScript engine]
    Engine --> Reports[(Public snapshots)]
    Reports --> Links[Report HTML and PNG previews]
    Browser -->|private details and report ID| Leads[Contact endpoint]
    Leads --> Contacts[(Private contacts)]
    Leads --> Mail[Resend]
    Intake --> Limits[(Atomic PostgreSQL quotas)]
    Leads --> Limits
```

React and Vite keep a multi-line form responsive while a small Express service handles persistence, metadata and third-party secrets. TypeScript shares the price model, schema and deterministic math. A single PostgreSQL pool manages three logical stores. A successful save persists the server's own calculation. Public routes only read the snapshot. The browser stores editable lines and up to 50 recent links. AI descriptions stay out of application storage.

## Flow and cost controls

AI intake accepts 10–2,000 characters and returns up to ten editable jobs. A strict JSON schema, Zod validation, a 12-second abort and no retries bound the request. A refusal, malformed response, missing key or budget exhaustion returns the visitor to manual entry. Inferred fields are marked and the new estimate is withheld until confirmation.

All instances share database counters. A single conditional upsert reserves each slot before dispatch. Limits per IP per fixed UTC hour are 8 extractions, 5 contact attempts, 60 report writes and 240 preview renders. Email addresses also have three attempts per UTC day. Request bodies are limited to 16 KiB. Hashes used for quota keys are pseudonymous. Expired buckets are swept hourly.

A dedicated GPT-6 Luna key permits 400 attempts per UTC day across all users, including failed calls. Reserve $0.01 per attempt, or $4 total. At the [recorded rates](PRICING_SOURCES.md), even 20,000 input tokens billed at $0.125/M and the hard 2,400 output limit at $0.50/M give $0.0037 per attempt. Input is bounded by the user text, tested prompt/schema byte budget and API framing. No tools, follow-up conversation or automatic retries. Recompute before changing prices, limits or model. A shared key used outside this service would invalidate the cap. A database outage prevents outbound calls. Users can still see the local monthly estimate.

## Calculation

The baseline assumes standard synchronous text rates. Compare a full switch against keeping the incumbent. For balanced jobs also try 30% easy calls on an economy model, preserving a majority on the incumbent as a cautious test scenario. Whole-request counts round down. Reject plans that increase list spend and only accept a switch that lowers the effective cost. If the starting model misses the target and no affordable replacement qualifies, flag the mismatch.

Price batch calls separately before caching the remaining traffic. Assume one cold fill per ten real-time calls, rounded up. Subtract write premiums and floor the benefit at zero. Show the cheapest three qualifying full-volume options. Only one winning plan contributes to savings. A hypothetical committed capacity agreement reduces the remaining bill by 20%. Calculate before rounding currency for display.

## At 10,000 reports a day

Keep snapshot reads indexed by UUID, measure peak creation rates and tune pool size before adding replicas. Cache immutable preview images at the CDN. Move email to a transactional outbox with idempotency, retry limits and delivery webhooks. Split schema migration privileges from the runtime role. Partition old reports by retention date, monitor quota contention and run restore drills. Keep the shared AI budget until real conversion data justifies changing it.
