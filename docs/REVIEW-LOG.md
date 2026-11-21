# REVIEW LOG: reviews of one agent's work by the other, and requests for approval

Rule: the reviewer does NOT fix the other agent's work. It reports here and waits for the owner. "Verified" means: tested by the reviewer, leave exactly as is.

---
## R-001 · 2026-11-06 · Reviewer: Agent A · Subject: Agent B's database, timer and Render work
**Scope reviewed:** migration `09_customer_privacy_reliability_and_timers`, the Vault secrets (names only), `run_site_hook`, the 5 cron jobs, Render service and deploys and logs, Supabase security advisor.
**NOT reviewed (not available to Agent A):** Agent B's code (website files) and any notes or tests Agent B ran itself. **No change was made to any of Agent B's work.**

### Verified: leave exactly as is
| # | What | How checked | Result |
|---|---|---|---|
| V-1 | New `place_product_order` rules: link 5-500 chars and trimmed; service types needing extra input are refused; zero-price orders refused | `tests/sql/db-regression.sql` (rolled back) | All behave as intended. The failed orders did not charge the wallet. |
| V-2 | Agent A's rules still work with it: markup tiers (₦4,999 → 5,998.80, ₦5,000 → 5,650.00), N1Panel dollar pricing and real cost, repeatable refunds | same test | Unchanged and correct. |
| V-3 | Orders locked from browsers (`REVOKE ALL` on `orders`) | same test, as a logged-in customer | Refused, as designed. Own profile status/name still readable; admin notes and products still blocked. |
| V-4 | Timer design: Vault secrets, `run_site_hook` (security definer, fixed search path, address whitelist, not runnable by customers or visitors) | read the function; tried a bad address and a path trick; checked who can run it | Good. This is safer than Agent A's earlier template, which put the password inside the cron command. Agent A's doc was updated to match it. |
| V-5 | Cron jobs exist and fire: orders `*/5`, balances `*/30`, catalog `0 3`, services `30 3`, fx rate `0 5` (UTC) | `cron.job`, run history, Render logs | Each call reaches the website. The first ~92 order-job runs failed only because the Vault secrets did not exist yet (now created). |
| V-6 | Security advisor | Supabase advisor | One warning only (leaked-password protection is an Auth setting). No database warnings. |

### Findings: need a decision. Nothing below has been changed.
| # | Severity | Finding | Why it matters | Proposed fix | Status |
|---|---|---|---|---|---|
| F-1 | High (blocker) | Agent B's website code is not visible to Agent A. | Migration 09 removed all browser access to orders. Agent A's baseline code still reads orders in the browser, so with this database the customer Orders page and Dashboard would fail. The new columns (`needs_review`, `customer_message`, `submit_attempted_at`) have no database logic; the behaviour must be in Agent B's code. | Owner sends Agent B's latest ZIP and notes. Agent A diffs it against the baseline and reports. | AWAITING OWNER (T-01) |
| F-2 | Medium | No evidence of an end-to-end order test. The database has 0 orders, 0 transactions, 0 products. | Agent B's "testing" left no trace. We cannot tell what was actually tested. | Agent B lists what it tested and how. Agent A has now tested the database layer only. A full flow test needs the deployed site + supplier keys. | AWAITING OWNER |
| F-3 | Medium | Blocked service types are enforced only when someone checks out. | Customers would see products they can never buy and get "not available" after choosing. | Skip or hide those types when the catalog is filled and listed (T-17). Needs to see Agent B's catalog code. | AWAITING OWNER |
| F-4 | Medium | The 5-minute timer calls the live site, which still runs the OLD code and has no `SUPABASE_SERVICE_ROLE_KEY`: every call errors. The timer also keeps the free service awake all month (uses nearly all 750 free hours). A job status of "succeeded" only means the database sent the request, not that the site accepted it. | Log noise now; wasted free hours. Also: do NOT add the service key to Render while the OLD code runs. The old code's timer endpoints have no password. | Either pause the 5-minute job until the new code is live, or accept it. Decide (T-16). After deploy, check for HTTP 200 (not 401/500) in `net._http_response`. | AWAITING OWNER (T-16) |
| F-5 | Low | Cannot confirm that Render's `CRON_SECRET` equals Vault `cron_secret` (neither value is readable by Agent A). | A mismatch gives 401 on every call. | Check after deploy: the response should be 200. | OPEN |
| F-6 | Low (process) | Migration 09 is applied but its SQL is not saved in the repo. | The database cannot be rebuilt from the repo; the other agent cannot see exactly what changed. | Agent B saves it as `supabase/hardening/05_agentB_*.sql` (T-15). | OPEN |

### Process incident (Agent A's own)
Agent A created a test cron job to prove the timers work and forgot it for hours (468 harmless GET calls to the homepage; kept the free service awake). It was removed. Rule added: COLLAB.md section 5, point 5.
