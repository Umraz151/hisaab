import puppeteer from "puppeteer-core";

const URL = process.env.APP_URL || "http://localhost:4173/";
const OUT = process.env.OUT_DIR || "/tmp/shots";
const QUESTION = process.env.QUESTION || "";
const WAIT_MS = Number(process.env.WAIT_MS || 90000);

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--force-device-scale-factor=2", "--hide-scrollbars"],
  defaultViewport: { width: 1320, height: 900, deviceScaleFactor: 2 },
});

const page = await browser.newPage();
const logs = [];
page.on("console", (m) => logs.push(`[${m.type()}] ${m.text()}`));
page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));

await page.goto(URL, { waitUntil: "networkidle2", timeout: 60000 });
await new Promise((r) => setTimeout(r, 2500));
await page.screenshot({ path: `${OUT}/home.png` });
console.log("home screenshot saved");

if (QUESTION) {
  await page.type(".composer input", QUESTION, { delay: 20 });
  await page.keyboard.press("Enter");
  const t0 = Date.now();
  try {
    await page.waitForFunction(() => document.querySelector(".app")?.getAttribute("data-pending") === "0", {
      timeout: WAIT_MS,
      polling: 300,
    });
  } catch {
    console.log("timed out waiting for the answer");
  }
  const ms = Date.now() - t0;
  await new Promise((r) => setTimeout(r, 1200));
  await page.screenshot({ path: `${OUT}/answer.png` });
  const state = await page.evaluate(() => {
    const el = document.querySelector(".app");
    return {
      screens: el?.getAttribute("data-screens"),
      error: el?.getAttribute("data-error"),
      errorText: document.querySelector(".error-card p")?.textContent ?? null,
      blocks: document.querySelectorAll(".screen-card *").length,
    };
  });
  console.log("answered in", ms, "ms", JSON.stringify(state));
  const code = await page.evaluate(() => {
    const btn = [...document.querySelectorAll("button")].find((b) => b.textContent?.includes("OpenUI Lang"));
    return btn ? "has-toggle" : "no-toggle";
  });
  console.log(code);
}

if (logs.length) console.log(logs.slice(0, 40).join("\n"));
await browser.close();
