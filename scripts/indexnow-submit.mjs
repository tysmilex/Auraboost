#!/usr/bin/env node
/**
 * Submit every URL in the live AuraBoost sitemap to IndexNow.
 * Run this after Bing Webmaster Tools verification is done.
 *
 * Preview the payload without sending it:
 *   node scripts/indexnow-submit.mjs --dry-run
 */
const SITE_URL = "https://www.auraboost.online";
const HOST = "www.auraboost.online";
const KEY = "da21d40d45a0b61b394a32154710bdfd";
const KEY_LOCATION = `${SITE_URL}/${KEY}.txt`;
const SITEMAP_URL = `${SITE_URL}/sitemap.xml`;
const ENDPOINT = "https://api.indexnow.org/indexnow";

const dryRun = process.argv.includes("--dry-run");

async function main() {
  const sitemapResponse = await fetch(SITEMAP_URL, {
    headers: { "User-Agent": "AuraBoost-IndexNow/1.0" },
  });
  if (!sitemapResponse.ok) {
    throw new Error(`Could not read the sitemap: HTTP ${sitemapResponse.status}`);
  }

  const xml = await sitemapResponse.text();
  const urlList = [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)]
    .map((match) => match[1].trim())
    .filter((url) => {
      try {
        return new URL(url).host === HOST;
      } catch {
        return false;
      }
    });

  if (urlList.length === 0) {
    throw new Error("No AuraBoost URLs were found in the sitemap.");
  }

  const payload = {
    host: HOST,
    key: KEY,
    keyLocation: KEY_LOCATION,
    urlList,
  };

  if (dryRun) {
    console.log(`Dry run: ${urlList.length} URLs are ready for ${HOST}. Nothing was sent.`);
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "User-Agent": "AuraBoost-IndexNow/1.0",
    },
    body: JSON.stringify(payload),
  });

  console.log(
    `Submitted ${urlList.length} URLs. IndexNow response: HTTP ${response.status} ${response.statusText}`,
  );

  if (!response.ok) {
    const body = await response.text();
    if (body) console.error(body);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
