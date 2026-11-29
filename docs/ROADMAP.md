# LinkedOut — Improvement roadmap

**Last updated:** 2026-11-29
**Guiding principle:** trust before reach. The product's asset is credibility, not feature count.

> This file is the implementation tracker. Items move from `[ ]` to `[x]` only when
> deployed and verified. Blocked items say so explicitly.

---

## Phase 0 — Trust & safety (in progress)

### 1. Score threshold — `[x]`

**Problem:** a single tagged story produced a 50/100 "toxicity index" during testing. That is an anecdote wearing a number.

**Acceptance:**
- No company page or directory card shows an index below **3 approved reports**.
- Below the threshold the UI says "not enough data" and shows the report count.
- The API returns `sufficient: false` and a zero index below the threshold.
- Unit tests cover the threshold helper.

### 2. Canonical company identities — `[x]`

Backend complete: aliases, dedupe on submit, admin merge and backfill. Admin UI is a follow-up tracked in Phase 1.

**Problem:** free-text company names split one employer into "Acme", "Acme Inc." and "ACME Ltd", each with its own score. Aggregation is meaningless without canonical entities.

**Acceptance:**
- Companies have aliases; `companies.ensure` matches against names and aliases.
- An admin `companies.merge` action moves stories, preserves counters and deletes the duplicate.
- Two differently spelled submissions for the same employer resolve to one company.
- Admin UI for merge is a follow-up item; CLI is acceptable for the first version.

### 3. Right to reply — `[x]`

Manual verification via the takedown flow: company submits a response on the story, admin verifies the requester is authorised, then publishes it. Domain email verification deferred — see note below.

**Problem:** an anonymous allegation with no company response is structurally unfair and is the largest legal/reputational exposure.

**Acceptance:**
- A company can submit a short factual response through the takedown flow.
- Response is shown publicly beside the story and adds a "disputed / response added" state.
- Only responses from admin-verified company representatives are published.
- Every response and resolution writes an audit entry.

**Decision made:** manual verification via the existing takedown flow. Domain email verification was considered and deferred: roughly 1–2 days of work plus an email provider, DNS/DKIM, a one-time-code flow, new secrets, tests and a privacy-policy update — and it introduces PII processing into a no-PII product. Revisit only if companies actually want to reply at volume.

### 4. Legal review — `[ ]` **BLOCKED — external**

**Acceptance:**
- Lawyer in the operating jurisdiction reviews ToS, privacy policy and takedown process.
- DPA terms reviewed for Convex, PostHog and Cloudflare.
- Published takedown response SLA.

This is a launch gate, not a feature. Nothing in Phase 2/3 should be marketed until it is done.

### 5. Moderation quality — `[ ]`

**Acceptance:**
- Measure false-positive/negative rate of the rule classifier on a labelled sample.
- Add AI classification behind the existing `Moderator` contract only when volume justifies it.
- High-risk categories always go to the human queue.

---

## Phase 1 — Signal quality

- [x] Admin UI for company merge and alias management (in `/review`)
- [x] Split fact-based vs subjective grievances in the score (credibility-tagged weights and breakdown)
- [x] Add a confidence interval / consistency signal to company pages (margin, concentration, last report date)
- [x] Surface the takedown and audit trail in `/review`
- [x] Cluster duplicate reports of the same incident instead of double-counting (manual admin marking)
- [x] Let readers see *when* a signal changed, not just the current number (score snapshots + sparkline)

---

## Phase 2 — Distribution & retention

- [x] **In-app watchlist** ("watch this company") — no email, no identity, stored locally
- [x] "Request a company" / useful empty state so the site doesn't look dead
- [x] Campaign page with prompt-prefilled submission links (see `docs/SEEDING.md`)
- [ ] Focus wedge: seed one ecosystem with 30–50 real stories before going broad
- [x] Shareable company scorecards with social preview images (dynamic PNG + crawler meta tags)
- [ ] Email alerts — **opt-in only**, double opt-in, unsubscribe, PII disclosure; after legal review

### Watchlist decision

Not in Phase 0. Two reasons:

1. Alerts amplify whatever signal exists. Sending "new story about Acme" before the score is trustworthy spreads noise faster than value.
2. Email introduces PII into a product whose promise is "we don't know who you are." That needs explicit opt-in, a separate data policy, unsubscribe handling and a provider — it is a small product of its own.

The first version should be **in-app only**: a locally stored list of watched companies with a "Following" page. It gives repeat-visit value without collecting anything. Email alerts come later, after Phase 0 and with clear separation between anonymous submitters and opted-in readers.

---

## Phase 3 — Scale

- [ ] Verified ex-employee token (proof without public identity — defer true ZKP)
- [ ] Semantic search via Convex vector index
- [ ] Mobile PWA / push notifications
- [ ] Public anonymized API for job boards and HR tools

---

## Explicitly not doing now

- Zero-knowledge proofs or blockchain
- Native mobile app
- Public comment threads
- LLM moderation for its own sake
- Vector search before there is enough content to search

## Success measures

- Number of companies with ≥3 approved reports
- Median time from submission to moderation decision
- Repeat-visitor rate and watchlist adoption (Phase 2)
- Number of takedown requests resolved with a published response
