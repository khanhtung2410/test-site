/**
 * Lighthouse CI puppeteer script: login as the seeded student account so
 * authenticated pages (like /exams) can be audited.
 *
 * Runs before each collected URL when configured in .lighthouserc.json.
 */
module.exports = async (browser) => {
  const page = await browser.newPage();
  const baseUrl = 'http://127.0.0.1:3000';

  await page.goto(`${baseUrl}/exams`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page
    .waitForFunction(() => document.readyState === 'complete', { timeout: 15000 })
    .catch(() => {});
  await new Promise((resolve) => setTimeout(resolve, 1500));
  if (page.url().includes('/exams') && !page.url().includes('/login')) {
    await page.close();
    return;
  }

  await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('input[name="username"]', { timeout: 30000 });
  await page
    .waitForFunction(() => document.readyState === 'complete', { timeout: 15000 })
    .catch(() => {});
  await new Promise((resolve) => setTimeout(resolve, 1500));

  await page.evaluate(() => {
    const u = document.querySelector('input[name="username"]');
    const p = document.querySelector('input[name="password"]');
    if (u) {
      u.focus();
      u.value = '';
      u.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (p) {
      p.focus();
      p.value = '';
      p.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
  await page.type('input[name="username"]', 'student', { delay: 20 });
  await page.type('input[name="password"]', 'Demo@12345', { delay: 20 });

  await page.click('button[type="submit"]');
  try {
    await page.waitForFunction(() => window.location.pathname.startsWith('/exams'), {
      timeout: 45000,
    });
  } catch {
    const url = page.url();
    const body = await page.evaluate(() => document.body.innerText.slice(0, 800));
    throw new Error(`Login did not reach /exams. url=${url} body=${body}`);
  }

  await page.close();
};
