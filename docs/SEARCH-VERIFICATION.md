# Verify AuraBoost in Google Search Console and Bing Webmaster Tools

Last checked: 18 December 2026.

This guide gives the exact steps to verify ownership of the live AuraBoost site and submit the sitemap. You must sign in to Google Search Console and Bing Webmaster Tools yourself. No one can do those account steps for you.

## What is ready on the live site

| Item | Value | State |
|---|---|---|
| Official site | `https://auraboost.online/` | Apex host after the Render domain redirect is switched |
| Old hosts | `www.auraboost.online` and `auraboost.onrender.com` | 301 to the apex host, path kept |
| Sitemap | `https://auraboost.online/sitemap.xml` | Live, 28 public URLs |
| Robots file | `https://auraboost.online/robots.txt` | Live, points to the sitemap |
| Google HTML file | `https://auraboost.online/googlevurNE0Y2TmzbYapApiOYelDs1GZQQVoJ7W5gYZjf4g0.html` | In `public/`, served from the apex root after deploy |
| IndexNow key | `da21d40d45a0b61b394a32154710bdfd` | In `public/`, served from the apex root after deploy |
| Google DNS TXT record | `google-site-verification=vurNE0Y2TmzbYapApiOYelDs1GZQQVoJ7W5gYZjf4g0` | Already in DNS for `auraboost.online` at Spaceship |
| Bing XML file | `BingSiteAuth.xml` | Not added. Bing makes a unique code inside your account. Use the Google import route below, which needs no Bing file. |

Keep the Google file in place. Google checks it from time to time. If the file is removed, verification can expire.

The Google HTML file must open at the exact address above, return HTTP 200, and show only this line:

```text
google-site-verification: googlevurNE0Y2TmzbYapApiOYelDs1GZQQVoJ7W5gYZjf4g0.html
```

## Part 1: Google Search Console

### 1. Add the property

1. Open <https://search.google.com/search-console/>.
2. Sign in with the Google account that should own AuraBoost.
3. Click **Add property**.
4. Use the **Domain** box. Enter `auraboost.online` (no `https://`, no `www`, no slash). Click **Continue**.
   - A Domain property covers `auraboost.online`, `auraboost.online`, HTTP and HTTPS in one property.
   - If you only want the exact website address, use the **URL prefix** box with `https://auraboost.online/` instead. Then follow the HTML file option in step 2.

### 2. Verify ownership

#### Option A: DNS record (for the Domain property)

1. Search Console shows a **TXT** record value that starts with `google-site-verification=`.
2. The DNS for `auraboost.online` already has this record:

   ```text
   Host: @
   Type: TXT
   Value: google-site-verification=vurNE0Y2TmzbYapApiOYelDs1GZQQVoJ7W5gYZjf4g0
   ```

3. If the value in Search Console is the same, click **Verify**.
4. If Search Console shows a different value, keep the Search Console window open and add its value at Spaceship:
   1. Sign in at <https://www.spaceship.com/>.
   2. Open **Advanced DNS** for `auraboost.online`.
   3. Click **Add record**, then choose **TXT**.
   4. Set **Host** to `@`.
   5. Paste the full value from Search Console into **Value**.
   6. Keep the default TTL and click **Add**. Do not delete other TXT records.
   7. Wait a few minutes, then click **Verify** in Search Console. DNS can take up to 2–3 days to spread, but it is often much faster.

#### Option B: HTML file (for a URL-prefix property)

Use this only if you added the property `https://auraboost.online/`.

1. In the verification window, open **HTML file**.
2. Check the file name shown by Search Console. The deployed file matches this name:

   `googlevurNE0Y2TmzbYapApiOYelDs1GZQQVoJ7W5gYZjf4g0.html`

3. If the names match, click **Verify**.
4. If Search Console shows a different file name, Google generated a new token for your account. The deployed file will not work for that token. Ask your developer or coding agent to add the new file from Search Console to `public/` and deploy it, or use the DNS record option instead.
5. To check the deployed file, open its full URL in a private browser window. It must show the single verification line above, with no redirect and no login.

### 3. Submit the sitemap

1. In Search Console, select the verified property.
2. Open **Sitemaps** in the left menu.
3. Under **Add a new sitemap**, enter the full address:

   ```text
   https://auraboost.online/sitemap.xml
   ```

   If the box already shows `https://auraboost.online/` as a fixed prefix, enter only `sitemap.xml`.
4. Click **Submit**.
5. Refresh the page after a few minutes. The sitemap should show **Success** and **28** discovered pages.

**Success** means Google fetched and read the sitemap. It does not mean Google has indexed or ranked those pages. Indexing happens later and can take days or weeks.

## Part 2: Bing Webmaster Tools

### Route A: Import from Google Search Console (recommended, no Bing file needed)

Do this after Part 1 succeeds.

1. Open <https://www.bing.com/webmasters/>.
2. Sign in with a Microsoft, Google or Facebook account. Using the same Google account as Search Console is simplest.
3. Go to **My Sites**, then click **Import** (or choose **Import from Google Search Console** on the add-site screen).
4. Sign in to Google when asked. Select the Google account that owns the verified AuraBoost property.
5. Click **Allow**. Bing will read your verified site list and sitemaps.
6. Select the AuraBoost property and click **Import**. Bing says imported sites are added and verified automatically. The import can also bring the sitemap across.
7. Check the sitemap:
   1. Select the AuraBoost site.
   2. Open **Sitemaps** in the left menu.
   3. If `https://auraboost.online/sitemap.xml` is not listed, click **Submit sitemaps**, enter the full address, and submit it.
   4. If it is listed, check its status and URL count. Use the one-click resubmit button if you want Bing to fetch it again.

Bing says reports can take about 48 hours to fill after a site is added.

### Route B: Manual verification with an XML file

Use this only if Route A does not work for you.

1. Open <https://www.bing.com/webmasters/>, go to **My Sites**, and add the site manually with `https://auraboost.online/`.
2. Choose **XML file authentication**.
3. Download `BingSiteAuth.xml` from Bing. It contains a Bing code in this form:

   ```xml
   <?xml version="1.0"?>
   <users>
     <user>YOUR_BING_CODE</user>
   </users>
   ```

4. The code is made inside your Bing account. It is not the Google token. Give the code (or the downloaded file) to your developer or coding agent. They must place the file at `public/BingSiteAuth.xml` and deploy it.
5. After deploy, open `https://auraboost.online/BingSiteAuth.xml` in a private browser window. It must return the XML file with HTTP 200 and no redirect.
6. Return to Bing and click **Verify**.

Bing also offers a meta tag and a DNS CNAME record on the same screen. Each needs a Bing-generated value from your account.

### Submit the sitemap in Bing (Route B)

1. Select the verified site.
2. Open **Sitemaps**.
3. Click **Submit sitemaps**.
4. Enter `https://auraboost.online/sitemap.xml` and submit it.
5. Check that the status shows the sitemap was processed and shows 28 URLs.

## Part 3: IndexNow (after Bing verification)

IndexNow is a way to tell Bing and other search engines that URLs are new or changed. The key file is live at:

```text
https://auraboost.online/da21d40d45a0b61b394a32154710bdfd.txt
```

It contains only the key:

```text
da21d40d45a0b61b394a32154710bdfd
```

Do this step only after Bing verification is done.

### Submit all sitemap URLs

Open a terminal in the project folder and run:

```bash
node scripts/indexnow-submit.mjs
```

The script reads the live sitemap and sends all 28 URLs in one request to `https://api.indexnow.org/indexnow`. It uses `auraboost.online` as the host and includes the key file address.

Expected result:

| Response | Meaning |
|---|---|
| `HTTP 200` | The request was received. |
| `HTTP 202` | The request was received. The key check is still pending. |
| `HTTP 400` | The request format is wrong. |
| `HTTP 403` | The key file is missing or does not match the key. |
| `HTTP 422` | A URL does not belong to the host, or the key format is wrong. |
| `HTTP 429` | Too many requests. Wait before you try again. |

To check the request without sending it, run:

```bash
node scripts/indexnow-submit.mjs --dry-run
```

A successful response means the search engine received the URLs. It does not mean the pages are indexed. Submit URLs only when they are new or changed. Do not send the same unchanged list many times.

### Submit one URL from a browser

To send one URL, open this address in a browser:

```text
https://api.indexnow.org/indexnow?url=https%3A%2F%2Fauraboost.online%2F&key=da21d40d45a0b61b394a32154710bdfd
```

The page should show HTTP 200 or 202.

## What is still manual

- Signing in to Google Search Console and Bing Webmaster Tools.
- Clicking **Verify** in each account.
- Adding a new Spaceship DNS record only if Google shows a different token.
- Submitting the sitemap in each account.
- Sending the Bing code if you choose manual XML verification.
- Running the IndexNow submit command after Bing verification.

After verification, watch the Page indexing report in Google and the Site Explorer in Bing. Sitemap submission is a request to crawl. It is not a guarantee of indexing or ranking.

## Official help pages

- Google verification methods: <https://support.google.com/webmasters/answer/9008080>
- Google sitemaps report: <https://support.google.com/webmasters/answer/7451001>
- Bing add and verify site: <https://www.bing.com/webmasters/help/add-and-verify-site-12184f8b>
- Bing sitemaps: <https://www.bing.com/webmasters/help/sitemaps-3b5cf6ed>
- IndexNow documentation: <https://www.indexnow.org/documentation>
