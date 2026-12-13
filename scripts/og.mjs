import puppeteer from "puppeteer-core";
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--hide-scrollbars","--force-device-scale-factor=1"], defaultViewport: { width: 1200, height: 630, deviceScaleFactor: 1 } });
const page = await browser.newPage();
await page.goto("http://localhost:4173/", { waitUntil: "networkidle2" });
await new Promise(r => setTimeout(r, 2500));
await page.screenshot({ path: "/downloads/hisaab-ui/public/preview.png" });
await browser.close();
