/**
 * Lighthouse CI puppeteer script: login as the seeded student account so
 * authenticated pages (like /exams) can be audited.
 *
 * Runs before each collected URL when configured in .lighthouserc.json.
 */
module.exports = async (browser) => {
  const page = await browser.newPage();
  const baseUrl = 'http://127.0.0.1:3000';

  await page.goto(`${baseUrl}/exams`, { waitUntil: 'networkidle0' });
  if (page.url().includes('/exams')) {
    await page.close();
    return;
  }

  await page.goto(`${baseUrl}/login`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('input[name="username"]', { timeout: 30000 });
  await page.type('input[name="username"]', 'student');
  await page.type('input[name="password"]', 'Demo@12345');
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 30000 }),
    page.click('button[type="submit"]'),
  ]);

  const url = page.url();
  if (!url.includes('/exams')) {
    throw new Error(`Login did not reach /exams, current url: ${url}`);
  }

  await page.close();
};
