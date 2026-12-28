/**
 * Lighthouse CI puppeteer script: login as the seeded student account so
 * authenticated pages (like /exams) can be audited.
 *
 * Runs before each collected URL when configured in .lighthouserc.json.
 *
 * Credentials: read from CI job env. Defaults are the public local/CI seed
 * values only when env is empty; do not use this script against production.
 */
module.exports = async (browser) => {
  const page = await browser.newPage();
  const baseUrl = process.env.LH_BASE_URL || 'http://127.0.0.1:3000';
  const username = process.env.LH_AUTH_USERNAME || 'student';
  const password = process.env.LH_AUTH_PASSWORD || 'Demo@12345';

  await page
    .goto(`${baseUrl}/exams`, { waitUntil: 'networkidle2', timeout: 30000 })
    .catch(() => page.goto(`${baseUrl}/exams`, { waitUntil: 'domcontentloaded', timeout: 30000 }));
  await page
    .waitForFunction(() => document.readyState === 'complete', { timeout: 15000 })
    .catch(() => {});
  const onExams = await page
    .waitForFunction(() => window.location.pathname.startsWith('/exams'), { timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  if (onExams && !page.url().includes('/login')) {
    await page.close();
    return;
  }

  await page.goto(`${baseUrl}/login`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('input[name="username"]', { visible: true, timeout: 30000 });
  await page.waitForSelector('input[name="password"]', { visible: true, timeout: 30000 });
  await page
    .waitForFunction(
      () => {
        const u = document.querySelector('input[name="username"]');
        const p = document.querySelector('input[name="password"]');
        const button = document.querySelector('button[type="submit"]');
        return !!u && !!p && !!button && !button.hasAttribute('disabled');
      },
      { timeout: 15000 },
    )
    .catch(() => {});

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
  await page.type('input[name="username"]', username, { delay: 20 });
  await page.type('input[name="password"]', password, { delay: 20 });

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
