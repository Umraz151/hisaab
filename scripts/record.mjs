import puppeteer from "puppeteer-core";
import fs from "node:fs";

const URL = process.env.APP_URL || "http://localhost:4173/";
const DIR = "/tmp/video";
fs.rmSync(DIR, { recursive: true, force: true });
fs.mkdirSync(DIR, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--hide-scrollbars", "--window-size=1320,940"],
  defaultViewport: { width: 1320, height: 940, deviceScaleFactor: 1 },
});
const page = await browser.newPage();
await page.goto(URL, { waitUntil: "networkidle2", timeout: 60000 });

const client = await page.createCDPSession();
const frames = [];
client.on("Page.screencastFrame", async (f) => {
  frames.push({ ts: f.metadata.timestamp, wall: Date.now() / 1000, file: `${DIR}/f${String(frames.length).padStart(5, "0")}.jpg` });
  fs.writeFileSync(frames[frames.length - 1].file, Buffer.from(f.data, "base64"));
  await client.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
});
await client.send("Page.startScreencast", { format: "jpeg", quality: 82, maxWidth: 1320, maxHeight: 940, everyNthFrame: 1 });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const marks = [];
const mark = (label) => marks.push({ label, wall: Date.now() / 1000 });
const clickText = (t) =>
  page.evaluate((text) => {
    const el = [...document.querySelectorAll("button")].find((b) => b.textContent?.trim().toLowerCase().includes(text.toLowerCase()));
    if (!el) return false;
    el.click();
    return true;
  }, t);
const typeInto = (placeholderPart, value) =>
  page.evaluate(
    ({ p, v }) => {
      const input = [...document.querySelectorAll("input")].find((i) => (i.placeholder || "").toLowerCase().includes(p.toLowerCase()));
      if (!input) return false;
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
      setter.call(input, v);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    },
    { p: placeholderPart, v: value },
  );
const smoothScroll = async (ms, to = 320) => {
  const steps = Math.max(8, Math.round(ms / 40));
  for (let i = 1; i <= steps; i++) {
    await page.evaluate((y) => {
      const c = document.querySelector(".canvas");
      if (c) c.scrollTop = y;
    }, (to * i) / steps);
    await wait(ms / steps);
  }
};

await wait(1800);
mark("home");

// 1. home
await wait(2200);
await smoothScroll(1600, 300);
await wait(600);
await smoothScroll(900, 0);

// 2. sales today
mark("sales");
await clickText("sales today");
await wait(2600);
await smoothScroll(1500, 240);
await wait(500);

// 3. show the OpenUI Lang
mark("code");
await clickText("OpenUI Lang");
await wait(2200);
await smoothScroll(1800, 560);
await wait(1500);
await clickText("Hide OpenUI Lang");
await wait(500);

// 4. record a payment
mark("pay");
await clickText("record a payment");
await wait(1400);
await typeInto("Name as it appears", "Vinod Shetty");
await wait(700);
await typeInto("0", "600");
await wait(900);
await clickText("Record payment");
await wait(2200);

// 5. who owes me money now
mark("owes");
await clickText("who owes me money");
await wait(2600);

// 6. ask box matches the shelf
mark("ask");
await page.click(".composer input");
await page.type(".composer input", "sales today", { delay: 45 });
await wait(500);
await page.keyboard.press("Enter");
await wait(2600);

// 7. add an entry
mark("entry");
await clickText("add 500 from Ramesh for PAN card");
await wait(1600);
await clickText("Save entry");
await wait(2000);
mark("final");
await clickText("sales today");
await wait(2400);
await smoothScroll(1200, 200);

await wait(800);
await client.send("Page.stopScreencast").catch(() => {});
await wait(400);

const meta = frames.map((f, i) => ({
  file: f.file,
  wall: f.wall,
  dur: i + 1 < frames.length ? Math.min(4.0, Math.max(0.03, frames[i + 1].wall - f.wall)) : 1.6,
}));
let acc = 0;
const videoTimes = meta.map((f) => {
  const t = acc;
  acc += f.dur;
  return t;
});
const total = acc;
fs.writeFileSync("/tmp/video/concat.txt", meta.map((f) => `file '${f.file}'\nduration ${f.dur.toFixed(3)}`).join("\n") + `\nfile '${meta[meta.length - 1].file}'\n`);
const chapters = marks.map((m) => {
  let idx = meta.findIndex((f) => f.wall >= m.wall);
  if (idx < 0) idx = meta.length - 1;
  return { label: m.label, t: videoTimes[idx] };
});
fs.writeFileSync("/tmp/video/chapters.json", JSON.stringify({ total, chapters }, null, 2));
console.log("frames:", frames.length, "seconds:", total.toFixed(1));
console.log(JSON.stringify(chapters));
await browser.close();
