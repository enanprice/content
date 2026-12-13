// Opens the render page in headless Chromium, served locally, 1080x1920 at device scale 1.
const { chromium } = require("playwright");
const path = require("path");
const { serve } = require("./serve.cjs");
const HERE = path.join(__dirname, "..");
async function openScene({ query = "" } = {}) {
  const { server, url } = await serve({
    "/scene": path.join(HERE, "scene"), "/fonts": path.join(HERE, "fonts"), "/out": path.join(HERE, "out"),
    "/three": path.join(HERE, "node_modules", "three"), "/game": path.join(HERE, "..", "..")
  });
  const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(`${url}/scene/index.html${query}`);
  await page.waitForFunction(() => window.__ready, null, { timeout: 120000 });
  await page.evaluate(() => window.__ready());
  if (errors.length) console.error("page errors:", errors.join("\n"));
  return { page, browser, server, errors, close: async () => { await browser.close(); server.close(); } };
}
module.exports = { openScene };
