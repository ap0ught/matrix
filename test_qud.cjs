const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const errors = [];
  page.on('console', m => console.log('CONSOLE', m.type(), m.text()));
  page.on('pageerror', e => { console.log('PAGEERROR', e.message); errors.push(e.message); });
  await page.goto('file:///home/cmayfield/QudHUD/hud.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  console.log('ERRORS:', JSON.stringify(errors));
  await browser.close();
})();
