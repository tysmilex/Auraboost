# How the agents work together (read this at the start of EVERY session)

**Last updated:** 2026-11-06 · **Owner of the rules:** the project owner (Toyo). Agents may propose changes to this file; only the owner approves them.

The owner is the only link between the agents. Agents cannot see each other's chats, so **everything they need to know must be in the files**, not in anyone's memory.

## 1. The five shared files
| File | What it is | Who updates it |
|---|---|---|
| `docs/COLLAB.md` | These rules | Owner approves changes |
| `docs/HANDOFF.md` | The truth about the project: what it is, where things live, rules, what is done | Whoever finishes a session |
| `docs/TASKS.md` | The task board: every task, who owns it, its status, who reviews it, what needs approval | Every agent, every session |
| `docs/REVIEW-LOG.md` | Reviews of one agent's work by the other, and every request for approval | The reviewing agent |
| `docs/handoffs/YYYY-MM-DD-agentX.md` | A short note at the end of each session (what changed, what's next) | The agent who worked |

## 2. Agents and lanes (who owns what)
Each area has ONE owner. Only the owner changes it. The other agent may *review* it, never silently edit it.
| Lane | Owner | Reviewer |
|---|---|---|
| **A1. Accounts and access:** sign-up, login (username or email), email code (OTP) and redirects, removing Google, profile and Account page, `customer_profiles` | Agent A | Agent B |
| **A2. Pricing and dollar rate:** markup tiers, `customer_price_per_1k`, daily rate job, admin pricing screen | Agent A (finished, **frozen**) | Agent B |
| **A3. Documents and packaging:** HANDOFF, TASKS, final ZIP and upload parts | Agent A | Agent B |
| **B1. Order pipeline and reliability:** sending orders to suppliers, stuck-order handling (`needs_review`, `customer_message`), status sync, `place_product_order` rules | Agent B | Agent A |
| **B2. Catalog and suppliers:** catalog fill, products, supplier APIs, supplier keys | Agent B | Agent A |
| **B3. Timers and hosting:** cron jobs, Vault secrets, Render settings, environment variables, deploys, uptime monitor | Agent B | Agent A |
| **Owner only:** payment gateway choice, admin password, content (support channel, Terms/Privacy, homepage promises, brand name), plans and costs, going live | the owner | n/a |

If a task fits two lanes, split it so each part has one owner, and write who does which part in TASKS.md.

## 3. Task life cycle (statuses in TASKS.md)
`TODO` → `CLAIMED` (owner named, date) → `IN PROGRESS` → `READY FOR REVIEW` → `REVIEWED` → (`APPROVED` by the owner, if Red) → `DONE`.
Also: `BLOCKED` (say by what) and `WAITING FOR OWNER`.
Never start a task that is `CLAIMED` by the other agent. Never mark your own work `DONE`; the other agent's review does that.

## 4. Change classes: what needs whose approval
**GREEN: do it, log it.** Inside your own lane; no database structure, permission, money, login-setting or secret changes; tests pass.
**YELLOW: the other agent must review before it is merged.** Touches the other lane's files, or shared files (`package.json`, `vite.config.ts`, `src/routes/__root.tsx`, `docs/`). Post a Change Note in TASKS.md. The owner is told, but need not approve.
**RED: STOP. Ask the owner first, with the problem and your proposed fix, and wait for a clear "yes".**
- Changing, rewriting or removing anything the other agent finished and verified (even if you think it is poor). Report it in REVIEW-LOG.md first.
- Any database change: tables, columns, functions, grants, policies, migrations, data deletion.
- Money rules: prices, markups, refunds, wallet, Paystack/gateway.
- Anything about secrets, keys, environment variables, Render settings or deploys, Supabase Auth settings.
- Costs and plans. Customer-facing promises and wording. Deleting users or data. Going live. The admin password.

## 5. Rules for the database and hosting (shared, so one agent can break it for both)
1. **State check first.** Before ANY database or Render change run `docs/db-state-check.sql` (and list migrations, cron jobs and Render deploys). If something changed that TASKS.md does not explain, stop and tell the owner.
2. **One infrastructure change at a time.** Before you change the database or Render, write `INFRA LOCK: Agent X, <reason>, <date/time>` at the top of TASKS.md. Remove it when you finish. Do not change infrastructure while the other agent's lock is there.
3. **Every database change = a migration + a saved file** `supabase/hardening/NN_agentX_name.sql`, then run the Supabase security advisor and `tests/sql/db-regression.sql`.
4. **New SQL functions:** always `REVOKE ALL ... FROM PUBLIC, anon, authenticated` and grant to `service_role` only (Supabase gives everyone access by default).
5. **Test things must be cleaned up in the same session** (test users, test cron jobs, test rows) and listed in the handoff note. Remember time passes between messages; a forgotten timer keeps running. Check `select now()` for the real date.
6. **Secrets never go in chat, files or Git.** Names only. Values live in Render, Supabase Vault or the owner's head.

## 6. How to review the other agent's work
1. Read its handoff note and the TASKS.md entry. 2. Look at the actual change (diff/patch or database state), not the summary. 3. Run the tests: `npm test`, `npx tsc --noEmit -p tsconfig.json`, `npm run build`, and `tests/sql/db-regression.sql`. 4. Try to break it (wrong input, other user, empty data). 5. If it works: write "Verified, leave as is" in REVIEW-LOG.md and change nothing. 6. If it does not: write the problem, why it matters, the proposed fix, and set `AWAITING OWNER APPROVAL`. **Do not fix it yourself.**

## 7. Merging code from two agents (no GitHub access for agents)
- There is ONE baseline: the latest ZIP the owner has approved (named in TASKS.md, "Current baseline").
- Each agent starts from the baseline and delivers: (a) a full ZIP, (b) a `.patch` of its changes against the baseline, (c) a one-page handoff note.
- The owner gives both patches to ONE agent (the merger, named in TASKS.md), who applies them in order, reports any conflict, and produces the new baseline for approval.
- Lanes keep conflicts rare. If a file is touched by both agents, that is a YELLOW change and needs review.
- Later, once there is a GitHub repo, each agent works on its own branch and the other reviews before the owner merges.

## 8. Copy-and-paste prompts for the owner
**Start of a session (paste with the 5 shared files and the latest ZIP):**
> You are Agent [A/B] on the Boost Camp project. Read docs/COLLAB.md, docs/HANDOFF.md, docs/TASKS.md and docs/REVIEW-LOG.md first. Run the state check. Tell me what has changed since your last session and what you plan to do. Only work on tasks you own or that I assign. For anything YELLOW or RED, stop and ask me. Do not change anything the other agent finished.

**End of a session:**
> Before we finish: update TASKS.md (statuses, release your claims), add a handoff note in docs/handoffs/, list every file and database object you changed, run the tests, remove anything temporary you created, give me the latest ZIP and patch, and list everything waiting for my approval.

## 9. Handoff note template (docs/handoffs/YYYY-MM-DD-agentX.md)
```
Agent: A/B   Date (from the database clock):   Session goal:
Done: (task ids, what changed, files, database changes + migration names)
Tests run and results: (commands + pass/fail; say what was NOT tested)
Verified in the other agent's work: (what, how)
Temporary things created and removed:
Waiting for owner approval: (list)
Next steps / what the other agent should know:
```

## 10. FREEZE LIST: working and verified. Do not touch without the owner's approval
- Pricing rules and their two copies: SQL `customer_price_per_1k()` and `src/lib/pricing.ts`; the daily dollar-rate job.
- Refund functions (`refund_order_to_total`, `admin_refund_order`); wallet functions.
- Order locking (browsers cannot read `orders`; the database privacy grants in `supabase/hardening/04` and migration 09).
- `place_product_order` rules (link limit, blocked service types, zero-price guard, true Naira cost).
- The timer design (Vault secrets `site_url` + `cron_secret`, `run_site_hook`, the 5 cron jobs).
- Protection of the `/api/public/hooks/*` endpoints and the Paystack signature check.
- The admin role assignment.
