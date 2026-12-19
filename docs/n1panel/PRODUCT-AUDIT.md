# N1 Panel product audit and UI fix

Date: 11 December 2026. Project: AuraBoost.

## Method

Both supplier sources were read on the same day:

1. **Supplier website, signed in** with the owner's account: the order page object
   `window.modules.siteOrder.services` holds 1,421 services with the HTML description,
   `min`, `max` and `average_time`. Raw copy: `docs/n1panel/account-services.json`.
2. **Supplier API v2** (`action=services`, key stored in the server-only `provider_credentials` table): 1,421 services with
   `service`, `name`, `rate`, `min`, `max`, `dripfeed`, `refill`, `cancel`, `category`.
3. **AuraBoost database**: `products` and `provider_services` for provider `n1panel`.

Every service was matched on its numeric ID, one to one. No name matching and no guess.

## Result: mapping

- Website IDs = API IDs = 1,421. No missing, no extra.
- AuraBoost `products`: 1,422 rows, 1,421 active, each with one
  `provider_services` row. `provider_service_id` equals the supplier ID for all rows.
- Product name, category and platform equal the supplier values for all 1,421 rows
  (0 differences).

## Result: order limits

- `provider_services.min_order` / `max_order` equal the API for 1,420 services.
- ID 3345: website `min 5`, API `min 10`. AuraBoost now uses **10**, the stricter of
  the two, so an order cannot be sent below the API limit. `max` is 500,000 on both.
- Both sources agree on `max` for all 1,421 services.

## Result: descriptions and guarantee

Before this audit, all 1,421 products had an empty description and an empty
`refill_status`. The page showed "Not specified by supplier".

Now each product stores the supplier's own facts, short and label based:

```
Start: 0 - 30 Min
Speed: 100k Day
Quality: Mix Accounts with avatars (Good Quality)
Drop: 3 Days non Drop after that random
```

- Description written: **1,088** services (the supplier gives a description for 1,253;
  165 of those describe only fields already present in the service name, so nothing is lost).
- No description: **333** services. The page then shows no fact card instead of a
  "not specified" line.
- Guarantee stored in `products.refill_status`, taken from the website's
  `Guarantee:` line and normalised: `No`, `3 days`, `7 days`, `30 days`, `60 days`,
  `90 days`, `180 days`, `365 days`, `Lifetime`, and a few free-text values
  (`Refill 6 Months`).
- **837 No**, **584 with a guarantee**.

### Two supplier sources disagree

The website states a guarantee for 584 services. The API `refill` flag is true for
only 30. 25 overlap. The website is the product page the customer reads, so AuraBoost
now shows the website value and the "With guarantee" filter uses it. Refills are still
requested through the supplier's ticket system, not automatically.

Five services (for example 3615 to 3618) have API `refill: true` but a website
description that says `Guarantee: No`. AuraBoost shows **No**, because the supplier's
own service page says No.

## Result: order types

121 active products are not `Default` type (96 subscriptions, 19 custom comments,
3 web traffic, 3 mentions). The order form only supports link + quantity, so these
products do not appear in the catalogue. They stay active in the database for a later
form update. This is unchanged by this audit.

## UI changes

- **Categories**: the dropdown is replaced by a chip row. Every category is visible,
  the selected chip uses the brand colour with a ring, the other chips keep normal
  text contrast on a light background.
- **Service ID**: shown as a bordered badge with strong text colour in the order panel
  and in the service list.
- **Payment block**: only "Total to pay" and the single amount remain. The Naira
  duplicate, the wallet-balance duplicate and the per-1,000 Naira equation are removed.
- **Refund note**: kept, shortened to "If the order is rejected, the full amount
  returns to your wallet."
- **Quantity**: `Min` and `Max` badges next to the label, and a plain sentence under
  the input. The server check is unchanged.
- **Empty facts**: a missing Start, Speed, Quality, Drop or Average delivery card is
  hidden. "Not specified by supplier" no longer appears.

## What could not be verified

- No order was placed. The supplier balance is $0.0013470, so every submit stops at
  "Not enough funds on balance". The success path is untested.
- The signed-in screens were not viewed in a browser here: this workspace has no
  Supabase environment values, so login cannot complete. The build and typecheck pass
  and the dev server starts.
- Favourites, tickets and the Child Panel were not submitted.
