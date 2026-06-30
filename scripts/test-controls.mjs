/** Quick smoke test: start game, press D, check player moved */
import { chromium } from 'playwright';

const URL = 'http://localhost:2000';

function getPlayerPos(page) {
  return page.evaluate(() => {
    const el = document.querySelector('.player');
    if (!el) return null;
    const m = el.style.transform.match(/translate\(([-\d.]+)px,\s*([-\d.]+)px\)/);
    return m ? { x: parseFloat(m[1]), y: parseFloat(m[2]) } : null;
  });
}

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(URL, { waitUntil: 'networkidle' });
await page.click('button:has-text("INSERT COIN")');
await page.waitForSelector('.play-area');
await page.click('.play-area');
await page.waitForTimeout(200);

const before = await getPlayerPos(page);
console.log('Before:', before);

await page.keyboard.down('KeyD');
await page.waitForTimeout(500);
await page.keyboard.up('KeyD');

const after = await getPlayerPos(page);
console.log('After:', after);

const moved = before && after && Math.abs(after.x - before.x) > 5;
console.log(moved ? 'PASS: player moved' : 'FAIL: player did not move');

await browser.close();
process.exit(moved ? 0 : 1);
