import { chromium } from 'playwright';

const URL = 'http://localhost:2000';

async function start(page) {
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.click('button:has-text("INSERT COIN")');
  await page.waitForSelector('.play-area');
  await page.click('.play-area');
  await page.waitForTimeout(200);
}

function playerX(page) {
  return page.evaluate(() => {
    const m = document.querySelector('.player')?.style.transform.match(/translate\(([-\d.]+)px/);
    return m ? parseFloat(m[1]) : 0;
  });
}

const browser = await chromium.launch();
const page = await browser.newPage();

await start(page);
const x0 = await playerX(page);
await page.keyboard.down('ArrowRight');
await page.waitForTimeout(400);
await page.keyboard.up('ArrowRight');
const x1 = await playerX(page);
console.log('ArrowRight:', x1 - x0 > 5 ? 'PASS' : 'FAIL', x1 - x0);

await page.keyboard.down('Space');
await page.waitForTimeout(50);
await page.keyboard.up('Space');
await page.waitForTimeout(300);
const yAfterJump = await page.evaluate(() => {
  const m = document.querySelector('.player')?.style.transform.match(/translate\([-\d.]+px,\s*([-\d.]+)px\)/);
  return m ? parseFloat(m[1]) : 0;
});
console.log('Jump (y should be less than ground ~194):', yAfterJump < 180 ? 'PASS' : 'FAIL', yAfterJump);

// Walk to right edge for wrap
for (let i = 0; i < 40; i++) {
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(50);
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(30);
}
const xWrap = await playerX(page);
console.log('After walk right (wrap should put x low):', xWrap < 200 ? 'PASS wrap' : 'FAIL no wrap', xWrap);

await browser.close();
