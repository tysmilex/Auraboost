# N1 Panel import status

Imported on 9 December 2026 from the live N1 Panel API.

- Services imported: **1,422**
- Platforms: **13**
- Categories: **120**
- Published to customers: **0** (waiting for review)
- Provider currency: USD, markup 15%, dollar rate in use: 1 USD = 1,344.4702 NGN
- N1 Panel account balance at import: 0.0013470 USD
- API key: stored server-side in `provider_credentials`; never in the browser or the repository

The import is repeatable. Running it again updates prices and new services and never duplicates a row.

Example price, checked in the database after import:

| N1 service | Provider price / 1,000 | AuraBoost price / 1,000 USD | AuraBoost price / 1,000 NGN |
|---|---:|---:|---:|
| 31 Instagram Likes | 0.1920 | 0.2400 | 322.67 |
| 49 Instagram Likes | 0.7920 | 0.9900 | 1,331.03 |
| 94 Instagram Followers | 4.1418 | 5.1773 | 6,960.66 |

## What is left

1. An administrator opens **Admin -> N1 Panel**, reviews services and uses **Approve**, **Enable**, **Publish**.
   Publishing is the only step that creates a customer product, and it creates one product per service.
2. Full catalogue file: **Admin -> N1 Orders -> Export catalogue**.

Reported balance, connection test, last import time and every price are stored in `providers` and
`provider_services`, so the pages load the real values.
