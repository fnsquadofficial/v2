/* Make the link preview pictures for FreakyNews stories: static/assets/og-news-TOPIC.png, one per topic in TOPICS (build.py).
   Only needed when a topic is added or the look changes. Needs Playwright (npm install playwright), then:

       node scripts/make_news_cards.cjs
*/
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const assets = path.join(__dirname, "../static/assets");
const font = `data:font/woff2;base64,${fs.readFileSync(path.join(assets, "space-grotesk.woff2")).toString("base64")}`;
const topics = { gaming: ["Gaming", "#d8f478"], tech: ["Tech", "#e0e7ee"], malaysia: ["Malaysia", "#c2c5ff"], entertainment: ["Entertainment", "#d8f478"], sports: ["Sports", "#c2c5ff"] };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  for (const [key, [name, colour]] of Object.entries(topics)) {
    await page.setContent(`<style>@font-face{font-family:G;src:url(${font})}*{margin:0;box-sizing:border-box}
      body{width:1200px;height:630px;padding:70px 76px;background:${colour};color:#151613;font:700 40px G;letter-spacing:-.04em;display:flex;flex-direction:column;justify-content:space-between}
      h1{font-size:196px;line-height:.86;letter-spacing:-.075em;text-transform:uppercase}
      p{display:flex;justify-content:space-between;align-items:center}
      b{background:#151613;color:${colour};padding:10px 24px 12px;border-radius:12px;font-size:52px}</style>
      <h1>Freaky<br>News</h1><p><b>${name}</b><span>FN Squad</span></p>`);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(assets, `og-news-${key}.png`) });
  }
  await browser.close();
})();
