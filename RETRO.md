# Meterline retrospective

These answers describe the implementation record and the product decisions made during the project. Codex drafted the retrospective and proposed the ratings from the available evidence at the applicant’s request.

## 1. The hardest bug

The report preview looked fine on the development machine. In the Docker image it had the right background and logo, but the savings figure was missing. That was easy to overlook because the endpoint returned a successful response and the browser could decode the PNG. Someone sharing a link would have lost the main reason to open it.

The first question was whether the problem lay in the calculation, the image template or the environment. The report page still showed the right number. Comparing the local preview with the container output narrowed the issue to rendering. The container had font files installed, yet automatic discovery gave the renderer no usable text bounds. Passing the DejaVu paths directly produced a visible figure in an isolated render. The server now supplies those paths when present.

The most useful change was to the acceptance check. It decodes the image, draws it onto a canvas and looks for colored pixels where the savings amount should appear. That catches an empty text region. A visual check is still useful because a wrong amount or a clipped digit could also put pixels in that region.

## 2. A decision reversed

The first recommendation rule rejected a replacement whenever its undiscounted price exceeded the current model’s list price. It seemed prudent to avoid relying on discounts that a team might fail to achieve. The shortlist, however, ranked by the final bill. A user could see a cheaper eligible option directly beneath the recommendation without any explanation.

One classification workload exposed the conflict. It used GPT-6.1 Terra for 100,000 monthly calls, 1,024 input tokens, 20 output tokens, a fully repeated prefix and half the calls eligible for batch. The recommendation was Mistral Large 4 at $27.88. DeepSeek V4 Pro at peak rates appeared first at $25.49. The reason was its $143.09 list bill against Terra’s $112.40.

The revised rule uses the effective bill for both decisions and keeps the original model on a tie. A higher list price still matters. The report shows the premium and subtracts it proportionally from the batch and cache contributions. A regression case checks the winner, the premium and the total. Before switching, a team should repeat the calculation with a smaller cacheable prefix to see how much the answer depends on reuse.

## 3. How the prompt changed

The first local implementation asked the model for a full record including the names of all inferred fields. The assignment’s support and ticket example returned a service error once. A retry succeeded but took about 56 seconds. Reducing the amount of generated text seemed like the obvious fix.

An early shorter prompt told the model to omit missing fields. The input “GPT-6.2 Sol for 40,000 monthly support chats, 1300 input tokens and 250 output tokens per request” then produced three classification jobs. It had interpreted each number as a separate workload. All three records could have passed ordinary numeric bounds. The failure showed why the structure of the input matters as much as the structure of the JSON.

The current local prompt includes an example that keeps the three numbers in one record. It asks for a task and three nullable numeric fields. Application code checks the number of jobs when it can identify explicit volumes, favors labeled values and marks estimates for review. The same example returned one support job with the right counts in about 12 seconds. A second run handled the two jobs in about 23 seconds. A nightly schedule still leaves the number of tickets per run ambiguous, so the review now calls that out.

## 4. Use of AI tools

OpenAI Codex wrote much of the TypeScript, the tests, the Docker configuration and the documentation drafts. Image generation provided an early design reference. The Impeccable and Animate skills informed layout and motion decisions. The applicant specified the professional direction, requested the sidebar and themes, removed explanatory headings and later removed the live model comparison. The last decision also removed a second paid inference path.

An incorrect expected value in a generated test illustrates the limits of that assistance. The proposed routing test assigned $10.50 to 30,000 easy calls. Each call had 1,500 input and 500 output tokens, both priced at $0.10 per million. Multiplying 30,000 by 2,000 gives 60 million tokens, which cost $6. The corrected assertion checks the retained 70% of the original bill plus that $6.

The product uses a model to interpret prose. TypeScript calculates the bill, and the server recomputes every saved report from validated inputs. Provider pages supply pricing evidence. Model grades remain judgments that need real evaluation. AI also helped frame interview questions and acquisition assumptions. There are no claimed customer quotes or measured conversion rates because no customer interviews have taken place.

## 5. Assessment of the work

These scores reflect the current submission and the work that can be inspected.

- **Discipline — 4/10.** The brief was shared on December 16 and the notification arrived on December 21, leaving two actual commit dates and a clear shortfall against the requested five days despite a documented sequence of changes.
- **Code quality — 8/10.** Shared types, strict validation and tests for conservation of savings and private contact data make the main behavior inspectable, although the server’s account and delivery logic would benefit from smaller modules as it grows.
- **Design sense — 8/10.** The review led to a quieter report, visible sub-cent amounts, keyboard controls and a mobile drawer, while the model option descriptions could still explain task-specific compromises more clearly.
- **Problem solving — 8/10.** Reproducing the missing preview text, the inconsistent recommendation and the failed extraction led to concrete checks that cover the failure modes instead of relying on a successful response alone.
- **Product thinking — 6/10.** Guest delivery and honest low-savings guidance reduce friction for a first visit, but the choice of target customer, trust in the results and willingness to book calls still need evidence from real API buyers.
