#!/usr/bin/env node
/**
 * Read-only SEO audit for the public AuraBoost pages.
 *
 * Usage:
 *   node scripts/seo-audit.mjs
 *   node scripts/seo-audit.mjs --base http://127.0.0.1:3100 --canonical https://auraboost.online
 *
 * It checks status codes, titles, descriptions, canonicals, H1 count, robots
 * meta, JSON-LD, sitemap URLs, robots.txt, internal links and key public files.
 */
const args = process.argv.slice(2);
const valueFor = (name, fallback) => {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};

const BASE = valueFor("--base", "https://auraboost.online").replace(/\/+$/, "");
const CANONICAL = valueFor("--canonical", "https://auraboost.online").replace(/\/+$/, "");

const failures = [];
const warnings = [];
const titles = new Map();
const descriptions = new Map();
const internalLinks = new Set();

function fail(message) {
  failures.push(message);
}

function warn(message) {
  warnings.push(message);
}

function decodeHtml(value) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">");
}

function firstMatch(html, pattern) {
  const match = html.match(pattern);
  return match ? decodeHtml(match[1].trim()) : "";
}

function allMatches(html, pattern) {
  return [...html.matchAll(pattern)].map((match) => match[1].trim());
}

function pathOf(url) {
  const parsed = new URL(url, CANONICAL);
  return parsed.pathname === "/" ? "/" : parsed.pathname.replace(/\/+$/, "");
}

async function fetchText(url, options = {}) {
  const response = await fetch(url, {
    redirect: "follow",
    headers: { "User-Agent": "AuraBoost-SEO-Audit/1.0" },
    ...options,
  });
  return { response, text: await response.text() };
}

async function auditPublicPage(url) {
  const path = pathOf(url);
  const localUrl = `${BASE}${path}`;
  let page;
  try {
    page = await fetchText(localUrl);
  } catch (error) {
    fail(`${path}: request failed (${error.message})`);
    return;
  }

  const { response, text: html } = page;
  if (response.status !== 200) {
    fail(`${path}: HTTP ${response.status}`);
    return;
  }

  const title = firstMatch(html, /<title>([\s\S]*?)<\/title>/i);
  const description =
    firstMatch(html, /<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) ||
    firstMatch(html, /<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
  const canonical = firstMatch(html, /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']*)["']/i);
  const robots = firstMatch(html, /<meta[^>]+name=["']robots["'][^>]+content=["']([^"']*)["']/i);
  const h1Count = (html.match(/<h1[\s>]/gi) ?? []).length;

  if (!title) fail(`${path}: missing title`);
  if (title) {
    if (titles.has(title)) fail(`${path}: duplicate title with ${titles.get(title)}`);
    titles.set(title, path);
    if (title.length > 65) warn(`${path}: title is ${title.length} characters`);
  }

  if (!description) fail(`${path}: missing meta description`);
  if (description) {
    if (descriptions.has(description)) {
      fail(`${path}: duplicate description with ${descriptions.get(description)}`);
    }
    descriptions.set(description, path);
    if (description.length < 70 || description.length > 170) {
      warn(`${path}: description is ${description.length} characters`);
    }
  }

  if (!canonical) fail(`${path}: missing canonical`);
  if (canonical && canonical !== url) fail(`${path}: canonical is ${canonical}, expected ${url}`);
  if (!robots.toLowerCase().includes("index") || !robots.toLowerCase().includes("follow")) {
    fail(`${path}: robots meta is "${robots}"`);
  }
  if (h1Count !== 1) fail(`${path}: found ${h1Count} H1 elements`);

  const ldJsonBlocks = allMatches(
    html,
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  );
  if (ldJsonBlocks.length === 0) fail(`${path}: no JSON-LD block`);
  for (const block of ldJsonBlocks) {
    try {
      const parsed = JSON.parse(decodeHtml(block));
      if (!parsed || typeof parsed !== "object") fail(`${path}: JSON-LD is not an object`);
    } catch (error) {
      fail(`${path}: JSON-LD parse error (${error.message})`);
    }
  }

  if (html.includes("www.auraboost.online"))
    fail(`${path}: page still contains www canonical host`);
  if (html.includes("auraboost.onrender.com")) fail(`${path}: page contains old Render hostname`);

  for (const href of allMatches(html, /href=["']([^"']+)["']/gi)) {
    if (!href.startsWith("/") && !href.startsWith(CANONICAL)) continue;
    if (href.startsWith("//")) continue;
    const resolved = new URL(href, CANONICAL);
    if (resolved.host !== new URL(CANONICAL).host) continue;
    const linkPath = resolved.pathname;
    if (/\.(css|js|png|jpe?g|webp|svg|ico|xml|txt|webmanifest)$/i.test(linkPath)) continue;
    if (linkPath.startsWith("/api/")) continue;
    internalLinks.add(linkPath);
  }
}

async function checkInternalLinks() {
  for (const path of [...internalLinks].sort()) {
    try {
      const response = await fetch(`${BASE}${path}`, {
        redirect: "follow",
        headers: { "User-Agent": "AuraBoost-SEO-Audit/1.0" },
      });
      if (response.status >= 400) fail(`internal link ${path}: HTTP ${response.status}`);
    } catch (error) {
      fail(`internal link ${path}: request failed (${error.message})`);
    }
  }
}

async function main() {
  console.log(`SEO audit: base=${BASE} canonical=${CANONICAL}`);

  const sitemapResult = await fetchText(`${BASE}/sitemap.xml`);
  if (sitemapResult.response.status !== 200) {
    fail(`sitemap.xml: HTTP ${sitemapResult.response.status}`);
  }
  const sitemapUrls = allMatches(sitemapResult.text, /<loc>\s*([^<]+?)\s*<\/loc>/gi);
  if (sitemapUrls.length === 0) fail("sitemap.xml: no URLs found");
  if (new Set(sitemapUrls).size !== sitemapUrls.length) fail("sitemap.xml: duplicate URLs");

  const seenPaths = new Set();
  for (const url of sitemapUrls) {
    const path = pathOf(url);
    if (seenPaths.has(path)) fail(`sitemap.xml: duplicate path ${path}`);
    seenPaths.add(path);
    if (!url.startsWith(`${CANONICAL}/`)) fail(`sitemap.xml: URL outside canonical host: ${url}`);
    await auditPublicPage(url);
  }

  await checkInternalLinks();

  const robotsResult = await fetchText(`${BASE}/robots.txt`);
  if (robotsResult.response.status !== 200) {
    fail(`robots.txt: HTTP ${robotsResult.response.status}`);
  }
  if (!robotsResult.text.includes(`Sitemap: ${CANONICAL}/sitemap.xml`)) {
    fail("robots.txt: does not name the canonical sitemap URL");
  }
  if (!/User-agent:\s*Googlebot/i.test(robotsResult.text)) {
    warn("robots.txt: no explicit Googlebot group");
  }

  const publicFiles = [
    "/llms.txt",
    "/og-image.png",
    "/favicon.ico",
    "/googlevurNE0Y2TmzbYapApiOYelDs1GZQQVoJ7W5gYZjf4g0.html",
    "/da21d40d45a0b61b394a32154710bdfd.txt",
  ];
  for (const file of publicFiles) {
    try {
      const response = await fetch(`${BASE}${file}`, {
        redirect: "follow",
        headers: { "User-Agent": "AuraBoost-SEO-Audit/1.0" },
      });
      if (response.status !== 200) fail(`${file}: HTTP ${response.status}`);
    } catch (error) {
      fail(`${file}: request failed (${error.message})`);
    }
  }

  console.log(`Sitemap URLs checked: ${sitemapUrls.length}`);
  console.log(`Unique internal links checked: ${internalLinks.size}`);
  console.log(`Titles: ${titles.size} unique; descriptions: ${descriptions.size} unique`);
  for (const message of warnings) console.log(`WARN ${message}`);
  for (const message of failures) console.log(`FAIL ${message}`);
  console.log(failures.length === 0 ? "RESULT: PASS" : `RESULT: FAIL (${failures.length})`);
  if (failures.length > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.stack || error.message);
  process.exitCode = 1;
});
