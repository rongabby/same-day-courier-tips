import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const couriers = [
  ["Comet Couriers", "https://go.18pluscreate.com/courier-comet", "207-649-8656"],
  ["Foxy Delivery Service, Inc.", "https://go.18pluscreate.com/courier-foxy", "(716) 876-3828"],
  ["Rapid Delivery Service", "https://go.18pluscreate.com/sameday", "888-973-4406"],
  ["JR Solutions LLC", "https://go.18pluscreate.com/courier-jr", "(703) 344-4641"],
  ["ArrowMail Courier Service", "https://go.18pluscreate.com/courier-arrowmail", "(704) 385-1773"],
  ["M&amp;C Logistics", "https://go.18pluscreate.com/courier-mc", "(954) 203-2335"],
  ["Stat Medical Courier Services", "https://go.18pluscreate.com/courier-statmed", "(228) 313-0849"],
  ["Silver Streak Couriers LLC", "https://go.18pluscreate.com/courier-silverstreak", "(713) 529-0505"],
  ["Delivery Pros Logistics", "https://go.18pluscreate.com/courier-deliverypros", "918-409-4154"],
  ["Sam your Courier Guy LLC", "https://go.18pluscreate.com/courier-samcourier", "(616) 307-9021"],
  ["Valor Delivery Logistics", "https://go.18pluscreate.com/courier-valor", "612-450-0170"],
  ["Hot Shots, Inc.", "https://go.18pluscreate.com/courier-hotshots", "208-888-3801"],
  ["Shamrock Delivery, Inc.", "https://go.18pluscreate.com/courier-shamrock", "(303) 220-1700"],
  ["No. 1 Courier", "https://go.18pluscreate.com/courier-no1", "(480) 300-4811"],
  ["Seattle Messenger Cooperative", "https://go.18pluscreate.com/courier-seattlecoop", "(206) 250-6349"],
  ["Davis Courier Service", "https://go.18pluscreate.com/courier-davis", "(530) 244-8648"],
];

const privateHosts = [
  "cometcouriers.com",
  "foxydelivery.com",
  "solutionsbyjr.com",
  "arrowmailcourierservice.com",
  "mclogistics.delivery",
  "statmedicalcourierservices.com",
  "statmedicalcourier.com",
  "silverstreakcouriers.com",
  "deliverypronow.com",
  "samyourcourierguyllc.com",
  "valordeliverylogistics.com",
  "hotshotsincdelivery.com",
  "shamrockdelivery.com",
  "no1courier.com",
  "seattlemessengercooperative.com",
  "seamessco.com",
  "daviscourier.com",
];

test("the directory lists 16 couriers with exact tracked links", async () => {
  const html = await readFile(path.join(root, "directory/index.html"), "utf8");
  const script = await readFile(path.join(root, "directory.js"), "utf8");
  const prep = await readFile(path.join(root, "scripts/prepare-output.mjs"), "utf8");

  assert.equal(couriers.length, 16);
  let cursor = 0;
  for (const [name, href, phone] of couriers) {
    const nameAt = html.indexOf(name, cursor);
    assert.ok(nameAt !== -1, name);
    const hrefAt = html.indexOf(`href="${href}"`, nameAt);
    assert.ok(hrefAt !== -1, href);
    const phoneAt = html.indexOf(phone, nameAt);
    assert.ok(phoneAt !== -1 && phoneAt < hrefAt, phone);
    assert.equal((html.match(new RegExp(href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) || []).length, 1);
    cursor = hrefAt;
  }

  const goLinks = html.match(/https:\/\/go\.18pluscreate\.com\/[a-z0-9-]+/g) || [];
  assert.deepEqual(goLinks, couriers.map((courier) => courier[1]));
  assert.match(html, /Back to Same-Day Delivery Tips/);
  assert.match(html, /href="\/"/);
  assert.match(html, /Independent local couriers are featured here to help readers find non-chain same-day delivery/);
  assert.match(html, /Initial listings are unpaid; couriers may later sponsor continued placement to help cover promotion and site costs/);
  assert.doesNotMatch(html, /no paid placements/i);
  assert.doesNotMatch(html, /nobody paid/i);
  assert.match(html, /id="courier-search"/);
  assert.match(html, /id="courier-region"/);
  assert.match(html, /Woman-owned/);
  assert.match(html, /Veteran-owned/);
  assert.match(html, /Minority-owned/);
  assert.match(html, /Family-owned/);
  assert.match(html, /Worker cooperative/);
  assert.match(html, /Local independent/);
  assert.match(html, /400-mile radius/);
  assert.doesNotMatch(html, /@/);
  assert.doesNotMatch(html, /mailto:/i);
  assert.doesNotMatch(html, /click-report|clickreport|clicks\.18pluscreate/i);
  for (const host of privateHosts) {
    assert.equal(html.includes(host), false, host);
  }

  const urls = [...html.matchAll(/https?:\/\/[^"'\s<]+/g)].map((match) => new URL(match[0]));
  const hosts = [...new Set(urls.map((url) => url.host))].sort();
  assert.deepEqual(hosts, ["go.18pluscreate.com", "same-day-courier-tips.vercel.app"]);

  const regions = [...html.matchAll(/<li class="courier-card" data-region="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(regions.length, 16);
  assert.equal(new Set(regions).size, 16);
  for (const region of regions) {
    assert.match(html, new RegExp(`<option value="${region.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}">${region.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</option>`));
  }

  assert.match(script, /#courier-search/);
  assert.match(script, /#courier-region/);
  assert.match(script, /data-region/);
  assert.match(script, /hidden/);
  assert.match(script, /\.courier-card/);
  assert.match(script, /\.area-group/);
  assert.match(prep, /directory\/index\.html/);
  assert.match(prep, /directory\.js/);
});

test("the directory groups listings by existing service areas and jumps to them", async () => {
  const html = await readFile(path.join(root, "directory/index.html"), "utf8");
  const css = await readFile(path.join(root, "style.css"), "utf8");
  const regions = [...html.matchAll(/<li class="courier-card" data-region="([^"]+)"/g)].map((match) => match[1]);

  function areaId(region) {
    return "area-" + region.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  assert.match(html, /<nav class="area-nav" id="service-areas"/);
  assert.equal((html.match(/class="area-button"/g) || []).length, 16);
  assert.equal((html.match(/class="area-group"/g) || []).length, 16);
  assert.equal((html.match(/>Back to areas<\/a>/g) || []).length, 16);
  assert.ok(html.indexOf('id="service-areas"') < html.indexOf('class="disclosure"'));

  for (const region of regions) {
    const id = areaId(region);
    assert.match(html, new RegExp(`<a class="area-button" href="#${id}">${region.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</a>`));
    assert.match(html, new RegExp(`<h2 id="${id}">${region.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</h2>`));
    assert.match(html, new RegExp(`<section class="area-group" data-region="${region.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`));
  }

  assert.match(html, /Independent local couriers are featured here to help readers find non-chain same-day delivery/);
  assert.match(html, /This page is not run by the companies listed/);
  assert.match(html, /If you book with a company I already work with, I may get more work/);
  assert.match(css, /scroll-behavior:\s*smooth/);
  assert.match(css, /\.area-group h2\s*\{[^}]*scroll-margin-top:\s*24px/);
  assert.match(css, /\.area-button\s*\{[^}]*min-height:\s*48px/);
  assert.match(css, /\.area-buttons\s*\{[^}]*flex-wrap:\s*wrap/);
});

test("the tips page points at the directory and does not name Rapid", async () => {
  const html = await readFile(path.join(root, "index.html"), "utf8");
  assert.match(html, /href="\/directory"/);
  assert.match(html, /Order Same-Day Delivery Near You Now/);
  assert.match(html, /Connect with a local same-day courier in your area now/);
  assert.doesNotMatch(html, /Browse the independent same-day courier directory/);
  assert.doesNotMatch(html, /Open the courier directory when you want a local company/);
  assert.match(html, /Initial listings are unpaid/);
  assert.doesNotMatch(html, /no paid placements/i);
  assert.equal((html.match(/rapid/gi) || []).length, 0);
  // Both Directory buttons use the tracked go.18pluscreate.com link; prose links stay on /directory.
  assert.deepEqual(html.match(/https:\/\/go\.18pluscreate\.com\/[a-z0-9-]+/g) || [], [
    "https://go.18pluscreate.com/courier-directory",
    "https://go.18pluscreate.com/courier-directory",
  ]);
  assert.match(html, /<a class="button hero-cta" id="directory-link" href="https:\/\/go\.18pluscreate\.com\/courier-directory">/);
  assert.match(html, /<a class="jump jump-go" href="https:\/\/go\.18pluscreate\.com\/courier-directory">/);
  assert.equal((html.match(/href="\/directory"/g) || []).length, 3);
  assert.equal((html.match(/youtube-nocookie\.com\/embed\//g) || []).length, 0);
  assert.match(html, /id="featured-reels"/);
  assert.match(html, /src="reels\.js"/);
  assert.match(html, /id="bookmark-medallion"/);
});
