import test from "node:test";
import assert from "node:assert/strict";
import { categoryLabel, compareCategories, detectSubcategory, displayPlatform, isTestRecord } from "../src/lib/marketplace/taxonomy.ts";

test("supplier platforms map to the customer platform list", () => {
  assert.equal(displayPlatform("Instagram"), "Instagram");
  assert.equal(displayPlatform("Twitter"), "Twitter / X");
  assert.equal(displayPlatform("Website"), "Website");
  assert.equal(displayPlatform("WhatsApp"), "WhatsApp");
  assert.equal(displayPlatform("Other", "Kick Followers", "Kick followers"), "Kick");
  assert.equal(displayPlatform("Other", "VKontakte", "VK page"), "VKontakte");
  assert.equal(displayPlatform("Other", "New Services - Instagram", "Instagram Views"), "Instagram");
  assert.equal(displayPlatform(null, "New Services - (X) Twitter", "Twitter (X) Views"), "Twitter / X");
  assert.equal(displayPlatform(null), "Other Services");
});

test("the supplier category is kept, not merged into a guessed group", () => {
  assert.equal(detectSubcategory("Instagram", "Instagram Followers [Guaranteed]", "IG Followers 10k"), "Instagram Followers [Guaranteed]");
  assert.equal(detectSubcategory("Instagram", "Instagram Likes [No Refill]", "Likes"), "Instagram Likes [No Refill]");
  assert.notEqual(detectSubcategory("Instagram", "Instagram Followers [Guaranteed]", "Followers"), detectSubcategory("Instagram", "Instagram Followers [No Refill]", "Followers"));
});

test("the NEW marker and decoration are removed from a category", () => {
  assert.equal(categoryLabel("Website", "Worldwide Traffic [Premium] 📌NEW"), "Worldwide Traffic [Premium]");
  assert.equal(categoryLabel("Telegram", "New Services - Telegram Members"), "New Telegram Members");
});

test("a service without a category gets a plain platform fallback", () => {
  assert.equal(detectSubcategory("Instagram", null, "Mystery followers boost"), "Instagram followers");
  assert.equal(detectSubcategory("Instagram", null, "Mystery boost"), "Other Instagram services");
});

test("test rows and symbol-only names are never sold", () => {
  assert.equal(isTestRecord("⏺ TEST [Do not order]", "Test server6:service1954"), true);
  assert.equal(isTestRecord("Instagram Likes", "Followers 🔥🔥"), false);
  assert.equal(isTestRecord("Instagram Likes", "🔥🔥🔥"), true);
});

test("categories are ordered by the usual buying intent", () => {
  assert.ok(compareCategories("Instagram Followers", "Instagram Likes") < 0);
  assert.ok(compareCategories("Instagram Likes", "Instagram Views") < 0);
});
