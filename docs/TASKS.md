# TASK BOARD (update every session; see docs/COLLAB.md)

**Last updated:** 2026-11-06 (database clock) by Agent A
**INFRA LOCK:** none (Agent A removed its test timer; nothing else is locked)
**Current baseline:** `boostcamp-render-ready.zip` (Agent A, 2026-11-03). **Agent B's newer code is NOT merged yet. See T-01.**
**Merger (applies both agents' patches):** Agent A, once T-01 has what it needs.
**Agents:** Agent A = first agent (migration 01-08, pricing, privacy, security, documents). Agent B = second agent (migration 09, timers, order-pipeline reliability).

Statuses: TODO · CLAIMED · IN PROGRESS · READY FOR REVIEW · REVIEWED · DONE · BLOCKED · WAITING FOR OWNER
Class: G = green, Y = yellow (other agent reviews), R = red (owner approves first)

| ID | Task | Owner | Reviewer | Status | Class | Notes / what blocks it |
|---|---|---|---|---|---|---|
| T-01 | **Merge baseline:** get Agent B's latest code ZIP + notes; compare with the baseline; report conflicts; produce baseline v2 | A | B | WAITING FOR OWNER | R | Owner must send Agent B's ZIP (or GitHub "Download ZIP") and B's notes. Until then no new code work starts. |
| T-02 | Review Agent B's database + timer + Render work | A | n/a | DONE (database/infra) | G | See REVIEW-LOG R-001. **Code review pending T-01.** |
| T-03 | **Fill the product catalog** (owner plan #3) | B | A | DONE | R | N1 Panel is the active supplier. 1,421 published services are live. The N1 API key is stored in `provider_credentials` and managed from Admin → N1 Panel; no supplier env var is required. |
| T-04 | **Timers** (owner plan #4) | B | A | IN PROGRESS | R | Database side verified working (5 jobs, Vault secrets present, calls reach the site). Site side fails ("Missing SUPABASE_SERVICE_ROLE_KEY") because Render runs the OLD code and has no service key. See REVIEW-LOG F-4. |
| T-05 | Order pipeline reliability: stuck orders, `needs_review`, `customer_message`, retries | B | A | READY FOR REVIEW (database only) | R | Database columns + order rules verified. The code that uses them has not been seen by Agent A (needs T-01). |
| T-06 | **Sign-up / login rework** (owner plan #5): username + email + password only; login by username OR email; email code (OTP) + a backup link; always redirect to the dashboard after verifying | A | B | CLAIMED (designed, not started) | R | Holding until T-01, so it builds on the merged code. Touches the database (`customer_profiles`, signup trigger) and Auth, so it is RED: owner approves the design first. |
| T-07 | Remove Google sign-up (owner plan #6) | A | B | TODO | Y | Do with T-06. |
| T-08 | Uptime monitor (third-party checker + alerts) (owner plan #2) | B | A | TODO (later) | R | Owner said "later". Needs the owner's choice of service and any cost. Note: the 5-minute timer currently keeps the free service awake. |
| T-09 | Get code to GitHub and deploy to Render | owner (upload) + B (Render) | A | BLOCKED | R | Agents cannot push to GitHub. Options: owner uploads ZIP parts, or owner gives a short-lived token and an agent pushes from its sandbox (untested). Render builds only from a GitHub repo. Create the new Frankfurt service after. |
| T-10 | Payment gateway (owner plan #7) | owner | n/a | WAITING FOR OWNER | R | Paystack stays for testing only. Owner decides the final gateway later. |
| T-11 | Admin password change (owner plan #8) | owner | n/a | WAITING FOR OWNER (LAST STEP before launch) | R | Current password is exposed in old code. Do not launch before changing it. |
| T-12 | Content decisions: support channel (Tickets), Terms + Privacy pages, homepage promises/numbers, real contact details, brand name, 8 placeholder pages | owner (decide) / A (implement) | B | WAITING FOR OWNER | R | See HANDOFF section 9. |
| T-13 | Supabase Auth settings: Site URL + redirects, "Confirm signup" email template, SMTP sender, leaked-password protection | owner (dashboard) | A gives exact text | WAITING FOR OWNER | R | Depends on T-06. |
| T-14 | Plans: Render paid, Supabase Pro | owner | n/a | WAITING FOR OWNER | R | Before real customers. |
| T-15 | Save migration 09 SQL in the repo as `supabase/hardening/05_agentB_*.sql` | B | A | TODO | G | So the database can be rebuilt from the repo. |
| T-16 | Decide: keep the 5-minute timers running while the live site is old code? (all calls fail; they also keep the free service awake) | owner | n/a | WAITING FOR OWNER | R | REVIEW-LOG F-4. |
| T-17 | Hide blocked service types (comments, mentions, packages, polls...) from the catalog so customers never see items they cannot buy | B | A | TODO (proposal) | R | REVIEW-LOG F-3. Needs B's code to see how products are listed. |

## Waiting for the owner right now
1. Send Agent B's latest code ZIP and B's own notes → unlocks T-01, T-05 review, T-06 start.
2. Approve this lane split (docs/COLLAB.md section 2).
3. T-16 (keep or pause the 5-minute timers), T-09 (token vs upload), and the content decisions in T-12.
