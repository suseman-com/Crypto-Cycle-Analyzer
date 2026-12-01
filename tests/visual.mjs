/* Optional visual harness. Requires a local chromium (puppeteer-core) and a
   static server on :8765.  Usage: node tests/visual.mjs [tokens] [out.png] [w] [h] */
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';

const tokens = (process.argv[2] || 'BTC,ETH,SOL,TIA,ARB,PEPE').split(',');
const out = process.argv[3] || 'shots/dash.png';
const width = +(process.argv[4] || 1600);
const height = +(process.argv[5] || 1000);

const PORT = process.env.PORT || 8765;
const browser = await puppeteer.launch({
  args: [...chromium.args, '--no-sandbox', '--disable-gpu'],
  executablePath: await chromium.executablePath(),
  headless: true,
  defaultViewport: { width, height, deviceScaleFactor: 1 }
});
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'networkidle2', timeout: 25000 });
await page.waitForFunction('window.APP && window.UNIVERSE', { timeout: 15000 });
await page.evaluate((tk) => tk.forEach((t) => window.APP.add(t)), tokens);
await new Promise((r) => setTimeout(r, 800));
await page.screenshot({ path: out });
const m = await page.evaluate(() => ({
  overflowX: document.documentElement.scrollWidth > window.innerWidth,
  cards: document.querySelectorAll('.card').length,
  svg: document.querySelectorAll('svg').length,
  cols: [...document.querySelectorAll('.col')].map((c) => c.scrollHeight - c.clientHeight)
}));
console.log(JSON.stringify(m));
if (errs.length) console.log('errors:', errs.slice(0, 4));
await browser.close();
