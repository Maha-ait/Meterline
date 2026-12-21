# Deployment runbook

The repository builds a single HTTP service. A managed PostgreSQL database is the only required external state. The Compose file and its local password are for loopback development only.

## Prepare

1. Select a green main commit in [Actions](https://github.com/Maha-ait/Meterline/actions). Build the Dockerfile from the repository root on a container host. Record the image digest. Disable automatic deploys until you are ready for a public release.
2. Create a dedicated database and role with table and index creation rights in its application schema. Require verified TLS outside the private network, enable backups and test restore. Set DATABASE_URL through the secret manager. Do not expose the database to the public internet.
3. Assign an HTTPS domain and set PUBLIC_URL to the origin without a path. Route to PORT (default 3000). Use GET /healthz for readiness. Configure a single canonical proxy path that strips caller-supplied forwarding headers. Only then set TRUST_PROXY_HOPS to the verified count. Block direct backend ingress and rate-limit requests at the edge.
4. Configure the optional secrets in [README.md](README.md). Use a dedicated intake project/key and verify current Luna pricing against the reservation. Confirm Resend domain verification and sender. Configure BOOKING_URL or arrange follow-up for contacts with wants_call. Leave LOCAL_MAIL_URL unset. Use an internal Ollama service only when you control the host. Explicitly remove example localhost URLs from production. On startup and every 15 minutes, the application checks up to 100 subscribed reports against the bundled catalog. Publish reviewed price changes through a new build. Check for provider policy dates, including Google cache write charges due January 12, 2027. This requires an always-on instance. Define access, deletion and retention rules for stored contact data before collecting real leads.
5. Check published rates, provider availability, cache thresholds, batch eligibility and model quality on representative traffic. App estimates cannot predict production answer quality.

## Release and verify

Start one instance. Startup runs the idempotent schema bootstrap under a database lock. Each replica uses up to eight database connections. Keep database capacity above the total plus administrative headroom. On the staging host check the following before routing live traffic.

- Verify /healthz returns HTTP 200. Create a report, reopen its URL in a clean session and confirm the /preview/{id}.png image and social tags use the correct HTTPS origin.
- Exercise real structured extraction, confirm the review screen, then test manual fallback with the key disabled. Verify source IP isolation on the actual proxy topology.
- Verify sign-in, sign-out and price alert opt-out. Verify guest delivery without a session and send a signed-in copy to an authorized test inbox. Check delivery, links, private storage, contact preferences and failure messaging. Clean up test records.
- Run mobile Lighthouse on the final URL and record performance, accessibility and best practices. Check keyboard navigation and a narrow phone. Confirm logs exclude request bodies and secret headers.
- Monitor health failures, HTTP 429 and 5xx counts, daily intake usage, provider charges, email acceptance, database saturation and storage growth. Configure alerts at the host. Set lifecycle policies for public snapshots and backups.

## Rollback

Route to the prior image digest and repeat readiness and report checks. The initial schema is additive. Use backward-compatible migrations for later releases and keep a verified backup before schema changes. Disable intake or email by removing the corresponding secret and restarting. Rotate any exposed credential at its provider.
