import puppeteer from "puppeteer-core";

const URL = process.env.APP_URL || "http://localhost:4173/";
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--hide-scrollbars"],
  defaultViewport: { width: 1320, height: 940, deviceScaleFactor: 2 },
});
const page = await browser.newPage();
const logs = [];
page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));
page.on("console", (m) => {
  if (m.type() === "error") logs.push(`[error] ${m.text()}`);
});
await page.goto(URL, { waitUntil: "networkidle2", timeout: 60000 });
await new Promise((r) => setTimeout(r, 1500));

const clickText = async (text) => {
  const ok = await page.evaluate((t) => {
    const el = [...document.querySelectorAll("button")].find((b) => b.textContent?.trim().toLowerCase().includes(t.toLowerCase()));
    if (!el) return false;
    el.click();
    return true;
  }, text);
  if (!ok) console.log("  (no button matching", text, ")");
  return ok;
};

// 1. open the add-entry screen, save it, expect a success callout and a new entry
console.log("--- form + mutation");
await clickText("add 500 from Ramesh for PAN card");
await new Promise((r) => setTimeout(r, 800));
const before = await page.evaluate(() => document.querySelector(".screen-card")?.innerText.length);
await clickText("Save entry");
await new Promise((r) => setTimeout(r, 1200));
const after = await page.evaluate(() => ({
  text: document.querySelector(".screen-card")?.innerText ?? "",
  hasCallout: !!document.querySelector('[class*="callout"]'),
}));
console.log("callout:", after.hasCallout, "| text:", after.text.replace(/\n+/g, " | ").slice(0, 300));

// 2. go back to sales today and check the number moved
await clickText("sales today");
await new Promise((r) => setTimeout(r, 900));
const sales = await page.evaluate(() => document.querySelector(".screen-card")?.innerText.replace(/\n+/g, " | ").slice(0, 220));
console.log("sales now:", sales);

// 3. a button that asks for a new screen while no key is set
console.log("--- action without a key");
await clickText("Record a payment");
await new Promise((r) => setTimeout(r, 800));
const state = await page.evaluate(() => ({
  needModel: !!document.querySelector(".need-model"),
  mode: document.querySelector(".app")?.getAttribute("data-mode"),
}));
console.log(JSON.stringify(state));

if (logs.length) console.log(logs.slice(0, 10).join("\n"));
await page.screenshot({ path: "/tmp/shots/after.png" });
await browser.close();
