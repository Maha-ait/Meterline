# Retrospective notes

These are implementation notes from the Codex session. The applicant’s personal retrospective and self-assessment remain open.

## Hardest bug observed

The production image returned a valid PNG with the background and logo but no savings figure. Local Windows rendering worked. Inspecting the actual Docker response revealed the gap. The fonts were installed, but automatic discovery returned no text bounds. Passing the DejaVu font files explicitly fixed the isolated rendering experiment. The browser suite now samples the savings region for colored pixels.

## Decision revisited

The first calculator report emphasized the winning plan. Reviewing the output showed that a reader could not easily see what keeping the incumbent would cost. The report now exposes that scenario separately, including its own batch and cache benefits. Those benefits do not enter the winning switch twice.

## Prompt evolution

The initial extraction prompt and exact schema are recorded in PROMPTS.md. Malformed and incomplete responses were tested as fixtures. A real prompt iteration and before-and-after example still require a live provider test.

## AI assistance

OpenAI Codex wrote the implementation, tests, documentation drafts and product hypotheses. Image generation supplied a design concept. Impeccable informed the interface review. The first generated routing test assumed $10.50 for 30,000 easy calls. At 2,000 tokens per call and $0.10 per million, that portion actually costs $6.00. The assertion was corrected. Pricing, quality tiers and business assumptions warrant independent review.

## Self-assessment

To be completed by the applicant after the work period. Rate discipline, code quality, design sense, problem solving and product thinking with a concrete example for each.
