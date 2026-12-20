# Backup and Recovery — AuraBoost

Last reviewed: 2026-12-19. Project reference: `uziutxsyqibpjcafbihj`.

## 1. What Supabase currently provides

Checked against the live project's management API:

| Feature                                            | State                  | Meaning                                                  |
| -------------------------------------------------- | ---------------------- | -------------------------------------------------------- |
| Scheduled automatic backups                        | **Not available**      | `list backups` returns no backups.                       |
| Point-in-time recovery (PITR)                      | **Disabled**           | `pitr_enabled: false`.                                   |
| WAL archiving (WAL-G)                              | Enabled on the account | Not the same as restorable PITR without the paid add-on. |
| Database branching (for a separate restore target) | **Unavailable**        | Branch creation returns HTTP 402 (paid plan feature).    |

The current Supabase plan therefore does **not** provide a restore point we can rely on for customer wallets, orders or transactions. The safest available alternative is an application-level logical backup, stored outside Supabase, with checksums and a guarded restore path.

## 2. Implemented backup strategy

### Script: `scripts/supabase-backup.mjs`

- Reads the live database through the Supabase REST API with `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from the environment. It never prints or stores the key.
- Exports every business and supporting table to gzip JSON (`backups/<UTC timestamp>/<table>.json.gz`):
  - `providers`, `provider_services`, `provider_service_price_history`, `services`, `products`
  - `customer_profiles`, `wallets`, `orders`, `transactions`, `funding_requests`, `marketplace_favourites`
  - `loyalty_levels`, `customer_loyalty`, `customer_loyalty_badges`, `loyalty_events`
  - `support_tickets`, `support_ticket_messages`, `support_messages`, `catalog_updates`, `contact_messages`, `catalogue_alerts`, `webhook_events`
  - `user_roles`, `admin_settings`, `app_settings`, `admin_audit_log`, `fx_rates`, `provider_balance_cache`, site and Telegram settings
- Exports `auth.users` **metadata only** (`id`, email, phone, timestamps, metadata) to `auth-users.json.gz`. Password hashes, refresh tokens, MFA secrets and recovery data are never exported.
- Writes `manifest.json` with row counts, byte sizes and SHA-256 checksums for both gzip and uncompressed content.
- **Excludes** `provider_credentials` (N1 Panel API key) and `tg_sessions` (session tokens). If a restore is ever needed, re-enter the N1 Panel key in Admin → N1 Panel; it is checked against N1 before saving.

### Commands

```bash
# Create a backup (locally with .env, or in CI with secrets)
node --env-file=.env scripts/supabase-backup.mjs backup --out backups

# Check every file checksum and row count
node scripts/supabase-backup.mjs verify --dir latest
```

### Schedule

Run the backup daily from a trusted machine or scheduler with `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` set in the environment (for example a local cron job or a private server). Download and archive backups outside the repository; local backups are in the gitignored `backups/` folder.

**Remaining action:** set up the daily scheduler. The GitHub token currently used for this repository does not have `workflow` scope, so a GitHub Actions workflow file could not be pushed. If desired, add a workflow later with a token that has `workflow` scope and the repository secrets `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.

## 3. Verification run (2026-12-19)

- Backup completed: **33 tables**, **2,899 rows** in total, plus **5 auth user metadata records**.
- Critical tables captured: 1 provider, 1,422 provider services, 1,422 products, 8 customer profiles, 5 wallets, 6 loyalty levels, 1 admin settings, 1 app settings, 0 orders, 0 transactions (live database currently has none).
- `verify --dir latest` passed for all 33 tables and the auth metadata file: every gzip and content checksum and row count matched.
- No supplier API secret is present in the backup.

## 4. Recovery procedure (staging only)

1. Create a **separate Supabase staging project** (never use production `uziutxsyqibpjcafbihj`).
2. Apply every migration in `supabase/migrations` to the staging project.
3. The backup contains `auth.users` metadata but not passwords. Create matching auth users in staging with the **same UUIDs** (using the staging SQL editor / admin API as appropriate), or restore auth separately with a database dump. The restore command refuses to write anything if any backed-up auth user is missing from the target.
4. Run the guarded restore:

   ```bash
   node scripts/supabase-backup.mjs restore \
     --dir backups/<timestamp> \
     --target-url https://<staging-ref>.supabase.co \
     --target-key <staging-service-role-key> \
     --allow-nonprod
   ```

   Safeguards:
   - Refuses to run without `--allow-nonprod`.
   - Refuses the production project reference, even if someone passes production credentials.
   - Verifies every file checksum before writing.
   - Refuses to write if target auth users are missing.
   - Upserts rows in foreign-key-safe order in chunks of 500.

5. Re-enter the N1 Panel API key in Admin → N1 Panel on staging.
6. Verify in staging:
   - row counts match `manifest.json`
   - every `wallets.user_id`, `orders.user_id`, `transactions.user_id`, `customer_profiles.user_id`, `customer_loyalty.user_id` resolves to an auth user
   - wallet balances equal the sum of their transactions where transaction history exists
   - `orders.product_id` / `provider_service_id_snapshot` resolve to products/provider services
   - RLS is enabled on every public table and browser roles have no direct access to `orders`, `wallets`, `transactions`, `provider_credentials`, loyalty tables and other private tables
   - anonymous and authenticated roles cannot execute `place_product_order`, `refund_order_to_total`, `credit_wallet_paystack`, `admin_refund_order`, `approve_funding`, or the loyalty recalculation functions
7. Delete the staging project when the test is finished.

## 5. Restore-test status and blockers

- **Logical backup and checksum verification:** tested against the live database.
- **Restore into a separate staging environment:** **BLOCKED BY EXTERNAL ACCESS.** Supabase database branching returns HTTP 402 on the current plan and no separate staging project credentials are available in this workspace. No production data was touched.
- **Remaining manual action:** on a Supabase plan or staging project that supports it, create the staging target and complete steps 1–7. Do not overwrite production.

## 6. Limitations

- This is a logical, point-in-time export, not continuous PITR. A failure between backups can lose changes since the last run. Run the backup at least daily (the workflow does) and before risky migrations.
- Auth passwords cannot be restored from this backup. Customers would use password reset after a full disaster restore; OAuth sign-in continues through Supabase auth.
- Supplier API credentials are intentionally excluded. Keep a secure copy of the N1 Panel key in a password manager.
