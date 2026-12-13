import puppeteer from "puppeteer-core";

const URL = process.env.APP_URL || "http://localhost:4173/";
const OUT = process.env.OUT_DIR || "/tmp/shots";

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--hide-scrollbars"],
  defaultViewport: { width: 1320, height: 940, deviceScaleFactor: 2 },
});
const page = await browser.newPage();
const logs = [];
page.on("console", (m) => {
  if (m.type() === "error" || m.type() === "warning") logs.push(`[${m.type()}] ${m.text()}`);
});
page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));

await page.goto(URL, { waitUntil: "networkidle2", timeout: 60000 });
await new Promise((r) => setTimeout(r, 2000));

const items = await page.evaluate(() =>
  [...document.querySelectorAll(".history-item")].map((el, i) => ({ i, label: el.textContent?.trim() ?? "" })),
);
console.log("shelf items:", items.length);

for (const it of items) {
  await page.evaluate((i) => {
    const el = document.querySelectorAll(".history-item")[i];
    el.click();
  }, it.i);
  await new Promise((r) => setTimeout(r, 900));
  const info = await page.evaluate(() => {
    const card = document.querySelector(".screen-card");
    const text = (card?.innerText ?? "").replace(/\n+/g, " | ");
    return { text, nodes: card?.querySelectorAll("*").length ?? 0 };
  });
  console.log(`\n#${it.i} ${it.label} (${info.nodes} nodes)`);
  console.log(info.text.slice(0, 700));
  if (/undefined|NaN|\[object/.test(info.text)) console.log("  !! suspicious value");
  await page.screenshot({ path: `${OUT}/shelf-${it.i}.png` });
}

if (logs.length) console.log("\n" + logs.slice(0, 30).join("\n"));
await browser.close();
