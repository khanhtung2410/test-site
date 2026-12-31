import { expect, test } from '@playwright/test';
import { seedAttempt } from './helpers/attempt-fixture';
import { loginAsAdmin, loginAsStudent, loginAsTeacher, loginAsUsername } from './helpers/auth';

test('body dùng Source Sans 3 và heading dùng Lexend', async ({ page }) => {
  await loginAsTeacher(page);
  await page.goto('/teacher/questions');

  const bodyFont = await page
    .locator('body')
    .evaluate((element) => getComputedStyle(element).fontFamily);
  expect(bodyFont).toContain('Source Sans 3');

  const headingFont = await page
    .locator('h1')
    .first()
    .evaluate((element) => getComputedStyle(element).fontFamily);
  expect(headingFont).toContain('Lexend');

  const navFont = await page
    .locator('nav')
    .first()
    .evaluate((element) => getComputedStyle(element).fontFamily);
  expect(navFont).toContain('Lexend');

  const buttonFont = await page
    .locator('nav[aria-label="Điều hướng giáo viên"] a')
    .first()
    .evaluate((element) => getComputedStyle(element).fontFamily);
  expect(buttonFont).toContain('Lexend');
});

test('/teacher/questions shows the shared teacher navigation', async ({ page }) => {
  const isMobile = (page.viewportSize()?.width ?? 0) < 1024;
  await loginAsTeacher(page);
  await page.goto('/teacher/questions');
  if (isMobile) await page.getByRole('button', { name: 'Mở điều hướng' }).click();

  const navigation = page.getByRole('navigation', { name: 'Điều hướng giáo viên' });
  await expect(navigation.getByRole('link', { name: 'Ngân hàng câu hỏi' })).toBeVisible();
  await expect(navigation.getByRole('link', { name: 'Danh sách đề thi' })).toBeVisible();
  if (isMobile) await page.keyboard.press('Escape');
  if (!isMobile) {
    await expect(page.getByRole('navigation', { name: 'Điều hướng giáo viên' })).toBeVisible();
  }
  await expect(
    page.locator('nav[aria-label="Điều hướng giáo viên"] a[aria-current="page"]'),
  ).toHaveCount(1);
});

test('/admin/users shows the shared admin navigation', async ({ page }) => {
  const isMobile = (page.viewportSize()?.width ?? 0) < 1024;
  await loginAsAdmin(page);
  await page.goto('/admin/users');
  if (isMobile) await page.getByRole('button', { name: 'Mở điều hướng' }).click();

  const navigation = page.getByRole('navigation', { name: 'Điều hướng quản trị' });
  await expect(navigation.getByRole('link', { name: 'Người dùng' })).toBeVisible();
  if (isMobile) await page.keyboard.press('Escape');
  if (!isMobile) {
    await expect(page.getByRole('navigation', { name: 'Điều hướng quản trị' })).toBeVisible();
  }
  await expect(
    page.locator('nav[aria-label="Điều hướng quản trị"] a[aria-current="page"]'),
  ).toHaveCount(1);
});

test('/teacher/exams shows matching desktop and mobile rows', async ({ page }) => {
  await loginAsTeacher(page);
  await page.goto('/teacher/exams');

  await expect(page.locator('thead th')).toHaveCount(6);

  const desktopRows = await page.locator('tbody tr').count();
  expect(desktopRows).toBeGreaterThan(0);
  await expect(page.locator('section > ul > li')).toHaveCount(desktopRows);
});

test('/admin/users shows the users table or empty state from real data', async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto('/admin/users');

  const section = page.getByRole('region', { name: 'Bảng người dùng' });
  await expect(section).toBeVisible();
  const empty = section.getByRole('status').filter({ hasText: 'Chưa có người dùng' });
  const anyRow = section.locator('tbody tr, ul li');
  if ((await anyRow.count()) > 0) {
    await expect(anyRow.first()).toBeAttached();
  } else {
    await expect(empty.first()).toBeVisible();
  }
});

test('/admin/users keeps the nav link active', async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto('/admin/users');
  const navs = page.locator('nav[aria-label="Điều hướng quản trị"]');
  // Trong HTML stream, nav fallback của Suspense nằm trong aside còn nav đã
  // resolve nằm trong <div hidden> chờ thay thế. Chờ swap xong rồi mới assert
  // để chắc chắn trang ổn định chỉ còn đúng một nav, không che render trùng.
  await expect(navs.locator('a[href="/admin/users"][aria-current="page"]')).toHaveCount(1);
  await expect(navs).toHaveCount(1);
  await expect(navs.locator('a[aria-current="page"]')).toHaveCount(1);
});

test('drawer closes and drops dialog semantics when the viewport reaches lg', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 839 });
  await loginAsAdmin(page);
  await page.goto('/admin/users');

  const openButton = page.locator('button[aria-label="Mở điều hướng"]');
  const sidebar = page.locator('aside#app-sidebar');
  const nav = page.locator('nav[aria-label="Điều hướng quản trị"]');
  await openButton.click();
  await expect(sidebar).toHaveAttribute('role', 'dialog');
  await expect(page.getByRole('button', { name: 'Đóng điều hướng' })).toBeVisible();

  await page.setViewportSize({ width: 1440, height: 900 });

  await expect(openButton).toHaveAttribute('aria-expanded', 'false');
  await expect(sidebar).not.toHaveAttribute('role', 'dialog');
  await expect(sidebar).not.toHaveAttribute('aria-modal', 'true');
  await expect(page.getByRole('button', { name: 'Đóng điều hướng' })).toHaveCount(0);
  await nav.getByRole('link').last().focus();
  await page.keyboard.press('Tab');
  await expect(nav.getByRole('link').first()).not.toBeFocused();
});

test('drawer link click returns focus to the open button', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 839 });
  await loginAsTeacher(page);
  await page.goto('/teacher/questions');

  const openButton = page.locator('button[aria-label="Mở điều hướng"]');
  await openButton.click();
  const nav = page.getByRole('navigation', { name: 'Điều hướng giáo viên' });
  await nav.getByRole('link', { name: 'Danh sách đề thi' }).click();

  await expect(page).toHaveURL(/\/teacher\/exams$/);
  await expect(openButton).toHaveAttribute('aria-expanded', 'false');
  await expect(openButton).toBeFocused();
});

test('/attempts/[attemptId] navigator keeps answer status without a visual check mark', async ({
  page,
}) => {
  const fixture = await seedAttempt({ questionCount: 4, answeredCount: 1 });
  try {
    await loginAsUsername(page, fixture.studentUsername);
    await page.setViewportSize({ width: 1440, height: 900 });
    // Effect gọi /clock chỉ chạy sau khi hydrate; click trước lúc đó là no-op.
    const initialClock = page.waitForResponse((response) =>
      response.url().includes(`/api/attempts/${fixture.attemptId}/clock`),
    );
    await page.goto(`/attempts/${fixture.attemptId}`);
    await initialClock;

    const buttons = page.locator('button[aria-label^="Câu "]');
    await expect(buttons.first()).toBeVisible();

    // Câu đã trả lời chỉ hiện nhãn "đã trả lời" khi không còn là câu đang làm.
    const secondQuestion = page.locator('button[aria-label^="Câu 2,"]');
    await secondQuestion.click();
    await expect(secondQuestion).toHaveAttribute('aria-label', 'Câu 2, đang làm');

    const labels = await buttons.evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('aria-label') ?? ''),
    );
    expect(labels).toEqual([
      'Câu 1, đã trả lời',
      'Câu 2, đang làm',
      'Câu 3, chưa trả lời',
      'Câu 4, chưa trả lời',
    ]);

    for (const text of await buttons.allTextContents()) {
      expect(text).not.toContain('✓');
    }
  } finally {
    await fixture.cleanup();
  }
});

test('/attempts/[attemptId] question navigator grid fits at 1000px', async ({ page }) => {
  const fixture = await seedAttempt({ questionCount: 12, answeredCount: 1 });
  try {
    await loginAsUsername(page, fixture.studentUsername);
    await page.setViewportSize({ width: 1000, height: 700 });
    await page.goto(`/attempts/${fixture.attemptId}`);

    const grid = page.locator('nav[aria-label="Danh sách câu hỏi"] div.grid');
    await expect(grid).toBeVisible();

    await page.getByRole('button', { name: 'Cần xem lại', exact: true }).click();

    const aside = page.locator('aside');
    await expect(aside).toBeVisible();
    const asideBox = await aside.boundingBox();
    expect(asideBox, 'navigator aside has a bounding box').not.toBeNull();
    expect(asideBox!.width, 'navigator aside width at 1000px').toBeGreaterThanOrEqual(320);

    const geometry = await grid.evaluate((node) => {
      const legend = node.parentElement?.querySelector('ul');
      const legendFlag = Array.from(legend?.querySelectorAll('li') ?? [])
        .find((item) => item.textContent?.includes('Đã đánh dấu'))
        ?.querySelector('span[aria-hidden="true"]');
      return {
        scrollWidth: node.scrollWidth,
        clientWidth: node.clientWidth,
        legendFlagColor: legendFlag ? getComputedStyle(legendFlag).color : null,
        buttons: Array.from(node.querySelectorAll('button')).map((button) => {
          const rect = button.getBoundingClientRect();
          const style = getComputedStyle(button);
          const flag = button.querySelector('span[aria-hidden="true"]');
          return {
            label: button.getAttribute('aria-label') ?? '',
            x: rect.x,
            y: rect.y,
            right: rect.right,
            width: rect.width,
            height: rect.height,
            backgroundColor: style.backgroundColor,
            borderWidth: style.borderTopWidth,
            boxShadow: style.boxShadow,
            flagColor: flag ? getComputedStyle(flag).color : null,
            text: button.textContent ?? '',
          };
        }),
      };
    });

    expect(
      geometry.scrollWidth,
      `grid scrollWidth=${geometry.scrollWidth} must be <= clientWidth=${geometry.clientWidth}`,
    ).toBeLessThanOrEqual(geometry.clientWidth);
    for (let index = 1; index < geometry.buttons.length; index += 1) {
      const previous = geometry.buttons[index - 1]!;
      const current = geometry.buttons[index]!;
      if (Math.abs(current.y - previous.y) > 1) continue;
      expect(current.x, `button ${index + 1} overlaps button ${index}`).toBeGreaterThanOrEqual(
        previous.right,
      );
    }
    for (const [index, button] of geometry.buttons.entries()) {
      expect(button.width, `button ${index + 1} width`).toBeGreaterThanOrEqual(44);
      expect(button.height, `button ${index + 1} height`).toBeGreaterThanOrEqual(44);
    }

    const currentButton = geometry.buttons.find((button) => button.label.includes('đang làm'));
    const unansweredButton = geometry.buttons.find((button) =>
      button.label.includes('chưa trả lời'),
    );
    expect(currentButton, 'current question button is present').toBeDefined();
    expect(unansweredButton, 'unanswered question button is present').toBeDefined();
    expect(currentButton!.borderWidth, 'current button needs a 2px border').toBe('2px');
    expect(unansweredButton!.borderWidth, 'unanswered button keeps a 1px border').toBe('1px');
    expect(currentButton!.boxShadow, 'question buttons must not use an outer ring').toBe('none');
    expect(currentButton!.backgroundColor).not.toBe(unansweredButton!.backgroundColor);

    const flaggedButton = geometry.buttons.find((button) => button.label.includes('đã đánh dấu'));
    expect(flaggedButton, 'flagged question button is present').toBeDefined();
    expect(flaggedButton!.text).toContain('⚑');
    expect(flaggedButton!.flagColor, 'flag glyph uses the warning colour').toBe(
      geometry.legendFlagColor,
    );
    expect(flaggedButton!.flagColor, 'flag glyph resolves to --color-warning').toBe(
      'rgb(180, 83, 9)',
    );
  } finally {
    await fixture.cleanup();
  }
});

test('/attempts/[attemptId]/result shows the locked answer screen', async ({ page }) => {
  const fixture = await seedAttempt({
    questionCount: 2,
    answeredCount: 2,
    status: 'SUBMITTED',
    allowReview: false,
    score: 8,
    startedAt: new Date('2026-11-26T16:30:00.000Z'),
    opensAt: new Date('2026-11-26T16:00:00.000Z'),
    expiresAt: new Date('2026-11-26T17:00:00.000Z'),
    submittedAt: new Date('2026-11-26T17:00:00.000Z'),
    closesAt: new Date('2026-11-26T17:00:00.000Z'),
  });
  try {
    await loginAsUsername(page, fixture.studentUsername);
    await page.goto(`/attempts/${fixture.attemptId}/result`);

    await expect(page.getByRole('heading', { name: 'Điểm có ngay, đáp án chờ mở' })).toBeVisible();
    await expect(page.getByText('8/10')).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Kết quả' })).toHaveCount(0);

    const bodyText = (await page.locator('body').allTextContents()).join(' ');
    expect(bodyText).not.toContain('Đúng');
    expect(bodyText).not.toContain('Sai');

    await expect(page.getByRole('rowheader', { name: 'Trạng thái' })).toBeVisible();
    await expect(page.getByText('Đã nộp · Điểm đã có')).toBeVisible();
    await expect(page.getByRole('rowheader', { name: 'Mở đáp án lúc' })).toBeVisible();
    await expect(page.getByRole('cell', { name: /17:00, 26\/11\/2026/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Xem lại bài làm' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Về danh sách đề' })).toHaveAttribute(
      'href',
      '/exams',
    );
  } finally {
    await fixture.cleanup();
  }
});

test('/attempts/[attemptId] toggles the review flag on the current question', async ({ page }) => {
  const fixture = await seedAttempt({ questionCount: 5 });
  try {
    await loginAsUsername(page, fixture.studentUsername);
    await page.goto(`/attempts/${fixture.attemptId}`);

    const flagButton = page.getByRole('button', { name: 'Cần xem lại', exact: true });
    await expect(flagButton).toBeVisible();
    await expect(flagButton).toHaveAttribute('aria-pressed', 'false');

    await flagButton.click();

    const activeFlagButton = page.getByRole('button', { name: 'Đã đánh dấu', exact: true });
    await expect(activeFlagButton).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('button[aria-label^="Câu 1,"]')).toContainText('⚑');

    await activeFlagButton.click();

    await expect(page.getByRole('button', { name: 'Cần xem lại', exact: true })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await expect(page.locator('button[aria-label^="Câu 1,"]')).not.toContainText('⚑');
  } finally {
    await fixture.cleanup();
  }
});

test('/attempts/[attemptId] desktop sidebar shows the running timer and progress', async ({
  page,
}) => {
  const fixture = await seedAttempt({
    questionCount: 30,
    answeredCount: 30,
    expiresInSeconds: 240,
  });
  try {
    await loginAsUsername(page, fixture.studentUsername);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/attempts/${fixture.attemptId}`);

    const sidebar = page.locator('aside');
    await expect(sidebar).toBeVisible();
    await expect(sidebar.getByText('THỜI GIAN CÒN LẠI', { exact: true })).toBeVisible();
    await expect(sidebar.getByText('Còn 5 phút', { exact: true })).toBeVisible();
    await expect(sidebar.getByText(/30 đã trả lời/)).toBeVisible();
    await expect(sidebar.getByText('Nhấn số để chuyển nhanh giữa các câu')).toBeVisible();
    await expect(sidebar.getByRole('button', { name: 'Nộp bài', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Nộp bài', exact: true })).toHaveCount(2);
    await expect(page.getByRole('button', { name: 'Lưu & thoát' })).toHaveCount(0);

    const questionButton = page
      .locator('nav[aria-label="Danh sách câu hỏi"] button[aria-label^="Câu "]')
      .first();
    const radius = await questionButton.evaluate((node) => getComputedStyle(node).borderRadius);
    expect(radius, 'question buttons use an 8px radius').toBe('8px');

    const grid = page.locator('nav[aria-label="Danh sách câu hỏi"] div.grid');
    const overflow = await grid.evaluate((node) => ({
      scrollWidth: node.scrollWidth,
      clientWidth: node.clientWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);
  } finally {
    await fixture.cleanup();
  }
});

test('/attempts/[attemptId] question sheet works at Pixel 7 width', async ({ page }) => {
  const fixture = await seedAttempt({ questionCount: 12 });
  try {
    await loginAsUsername(page, fixture.studentUsername);
    await page.setViewportSize({ width: 412, height: 839 });
    await page.goto(`/attempts/${fixture.attemptId}`);

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(
      overflow.scrollWidth,
      `document scrollWidth=${overflow.scrollWidth} must be <= innerWidth=${overflow.innerWidth}`,
    ).toBeLessThanOrEqual(overflow.innerWidth);

    const openButton = page.getByRole('button', { name: 'Mở danh sách câu' });
    await expect(openButton).toBeVisible();
    expect(await openButton.textContent()).toContain('Câu');

    await openButton.click();

    const navigator = page.locator('nav[aria-label="Danh sách câu hỏi"]');
    await expect(navigator).toBeVisible();
    await expect(navigator.locator('button[aria-label^="Câu "]')).toHaveCount(12);

    await page.getByRole('button', { name: 'Đóng danh sách câu' }).click();
    await expect(navigator).toBeHidden();
  } finally {
    await fixture.cleanup();
  }
});

test('/admin/users desktop uses a fixed sidebar with an active link', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await loginAsAdmin(page);
  await page.goto('/admin/users');

  const sidebar = page.locator('aside#app-sidebar');
  await expect(sidebar).toBeVisible();
  const sidebarBox = await sidebar.boundingBox();
  expect(sidebarBox, 'sidebar has a bounding box').not.toBeNull();
  expect(sidebarBox!.x, 'sidebar sits at the left edge').toBe(0);
  expect(sidebarBox!.width, 'sidebar uses w-72').toBe(288);

  const navigation = page.getByRole('navigation', { name: 'Điều hướng quản trị' });
  await expect(navigation.getByRole('link', { name: 'Người dùng' })).toHaveAttribute(
    'aria-current',
    'page',
  );

  const linkBoxes = await navigation
    .getByRole('link')
    .evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().toJSON()));
  expect(linkBoxes.length).toBeGreaterThan(0);
  for (let index = 1; index < linkBoxes.length; index += 1) {
    expect(linkBoxes[index]!.x, 'sidebar links stay stacked, not horizontal').toBe(linkBoxes[0]!.x);
    expect(linkBoxes[index]!.y, 'sidebar links keep a vertical order').toBeGreaterThan(
      linkBoxes[index - 1]!.y,
    );
  }

  const linkColors = await navigation
    .getByRole('link')
    .evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).color));
  expect(linkColors[0], 'active link uses primary text on surface').toBe('rgb(124, 58, 237)');
  if (linkColors.length > 1) {
    expect(linkColors[1], 'inactive link uses light text on the dark sidebar').toBe(
      'rgb(255, 255, 255)',
    );
  }

  const activeLink = navigation.getByRole('link', { name: 'Người dùng' });
  await activeLink.hover();
  const hoverStyle = await activeLink.evaluate((node) => {
    const style = getComputedStyle(node);
    const channels = (value: string) => (value.match(/\d+/g) ?? []).slice(0, 3).map(Number);
    const luminance = (value: string) => {
      const [red, green, blue] = channels(value);
      const linear = [red ?? 0, green ?? 0, blue ?? 0].map((channel) => {
        const scaled = channel / 255;
        return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
    };
    const foreground = luminance(style.color);
    const background = luminance(style.backgroundColor);
    return {
      color: style.color,
      background: style.backgroundColor,
      contrast:
        (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05),
    };
  });
  expect(hoverStyle.background, 'active hover never uses primary-hover').not.toBe(
    'rgb(109, 40, 217)',
  );
  expect(hoverStyle.color, 'active hover keeps primary text').toBe('rgb(124, 58, 237)');
  expect(hoverStyle.contrast, 'active hover contrast >= 4.5:1').toBeGreaterThanOrEqual(4.5);

  const mainBox = await page.locator('main').boundingBox();
  expect(mainBox, 'main content has a bounding box').not.toBeNull();
  expect(mainBox!.x, 'content is offset by lg:pl-72').toBeGreaterThanOrEqual(288);
});

test('/admin/users mobile drawer opens, closes and restores focus', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 839 });
  await loginAsAdmin(page);
  await page.goto('/admin/users');

  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    overflow.scrollWidth,
    `document scrollWidth=${overflow.scrollWidth} must be <= innerWidth=${overflow.innerWidth}`,
  ).toBeLessThanOrEqual(overflow.innerWidth);

  const openButton = page.getByRole('button', { name: 'Mở điều hướng' });
  const sidebar = page.locator('aside#app-sidebar');
  const navigation = page.getByRole('navigation', { name: 'Điều hướng quản trị' });
  await expect(openButton).toBeVisible();
  await expect(openButton).toHaveAttribute('aria-controls', 'app-sidebar');
  await expect(openButton).toHaveAttribute('aria-expanded', 'false');
  await expect(sidebar, 'closed drawer is hidden from the accessibility tree').toBeHidden();
  await expect(navigation.getByRole('link')).toHaveCount(0);

  await openButton.click();

  await expect(openButton).toHaveAttribute('aria-expanded', 'true');
  await expect(sidebar).toBeVisible();
  await expect.poll(() => sidebar.evaluate((node) => node.getBoundingClientRect().x)).toBe(0);
  await expect(page.getByRole('button', { name: 'Đóng điều hướng' })).toBeVisible();
  await expect(sidebar).toHaveAttribute('role', 'dialog');
  await expect(sidebar).toHaveAttribute('aria-modal', 'true');
  await expect(navigation.getByRole('link').first()).toBeFocused();
  await expect(openButton).not.toBeFocused();

  await navigation.getByRole('link').last().focus();
  await page.keyboard.press('Tab');
  await expect(navigation.getByRole('link').first()).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(navigation.getByRole('link').last()).toBeFocused();

  const openOverflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(openOverflow.scrollWidth).toBeLessThanOrEqual(openOverflow.innerWidth);

  await page.keyboard.press('Escape');

  await expect(openButton).toHaveAttribute('aria-expanded', 'false');
  await expect(openButton).toBeFocused();
  await expect(page.getByRole('button', { name: 'Đóng điều hướng' })).toHaveCount(0);
  await expect(sidebar).toBeHidden();
  await expect(navigation.getByRole('link')).toHaveCount(0);
  await expect
    .poll(() => sidebar.evaluate((node) => node.getBoundingClientRect().x))
    .toBeLessThan(0);
});

test('/teacher/exams marks the query link active after client navigation', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await loginAsTeacher(page);
  await page.goto('/teacher/exams');
  const nav = page.getByRole('navigation', { name: 'Điều hướng giáo viên' });
  await expect(nav.getByRole('link', { name: 'Danh sách đề thi' })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(nav.locator('a[aria-current="page"]')).toHaveCount(1);
  await page.getByRole('link', { name: 'Tạo đề thi' }).click();
  await expect(page).toHaveURL(/mode=create/);
});

test('/admin/users uses one uppercase h1 and a named table section with badges', async ({
  page,
}) => {
  await loginAsAdmin(page);
  await page.goto('/admin/users');

  const heading = page.getByRole('heading', { level: 1, name: 'Người dùng', exact: true });
  await expect(heading).toBeVisible();
  await expect(page.locator('h1')).toHaveCount(1);
  const headingStyle = await heading.evaluate((node) => {
    const style = getComputedStyle(node);
    return { transform: style.textTransform, font: style.fontFamily };
  });
  expect(headingStyle.transform, 'page title is uppercase').toBe('uppercase');
  expect(headingStyle.font, 'page title uses Lexend').toMatch(/Lexend/i);

  const section = page.getByRole('region', { name: 'Bảng người dùng' });
  await expect(section).toBeVisible();
  await expect(section.getByRole('heading', { level: 2, name: 'Bảng người dùng' })).toBeVisible();
  await expect(section.locator('table')).toHaveCount(1);
  const isMobile = (page.viewportSize()?.width ?? 0) < 768;
  if (isMobile) {
    await expect(section.locator('ul > li').first()).toBeVisible();
  } else {
    await expect(section.getByRole('table')).toBeVisible();
  }

  expect(
    await section.locator('span.rounded-full').filter({ hasText: 'Đang dùng' }).count(),
    'active status uses a badge with text',
  ).toBeGreaterThan(0);
  expect(
    await section.locator('span.rounded-full').filter({ hasText: 'Đã khóa' }).count(),
    'locked status uses a badge with text',
  ).toBeGreaterThan(0);
});

test('/teacher/questions uses one uppercase h1 and a named table section with badges', async ({
  page,
}) => {
  await loginAsTeacher(page);
  await page.goto('/teacher/questions');

  const heading = page.getByRole('heading', {
    level: 1,
    name: 'Ngân hàng câu hỏi',
    exact: true,
  });
  await expect(heading).toBeVisible();
  await expect(page.locator('h1')).toHaveCount(1);
  const transform = await heading.evaluate((node) => getComputedStyle(node).textTransform);
  expect(transform, 'page title is uppercase').toBe('uppercase');

  const section = page.getByRole('region', { name: 'Bảng câu hỏi' });
  await expect(section).toBeVisible();
  await expect(section.getByRole('heading', { level: 2, name: 'Bảng câu hỏi' })).toBeVisible();
  await expect(section.locator('table')).toHaveCount(1);
  expect(
    await section.locator('span.rounded-full').filter({ hasText: 'Đang dùng' }).count(),
    'active status uses a badge with text',
  ).toBeGreaterThan(0);
});

test('/teacher/exams?mode=create exposes VR-06 and VR-07 input bounds', async ({ page }) => {
  await loginAsTeacher(page);
  await page.goto('/teacher/exams?mode=create');

  const duration = page.getByRole('spinbutton', { name: 'Thời lượng (phút)' });
  const attempts = page.getByRole('spinbutton', { name: 'Số lượt tối đa' });
  await expect(duration).toHaveAttribute('min', '1');
  await expect(duration).toHaveAttribute('max', '480');
  await expect(attempts).toHaveAttribute('min', '1');
  await expect(attempts).toHaveAttribute('max', '10');
});

test('/teacher/exams?mode=create keeps the title required', async ({ page }) => {
  await loginAsTeacher(page);
  await page.goto('/teacher/exams?mode=create');
  await page.getByRole('button', { name: 'Lưu đề thi' }).click();

  await expect(page.getByRole('alert').filter({ hasText: 'Tên đề thi' })).toBeVisible();
  await expect(page.getByText(/Đã tạo đề thi/)).toHaveCount(0);
});

test('/teacher/exams?mode=create rejects a duration outside 1-480', async ({ page }) => {
  await loginAsTeacher(page);
  await page.goto('/teacher/exams?mode=create');
  const duration = page.getByRole('spinbutton', { name: 'Thời lượng (phút)' });
  await page.getByRole('textbox', { name: 'Tên đề thi' }).fill('Đề kiểm tra');

  for (const value of ['0', '-1', '481']) {
    await duration.fill(value);
    await page.getByRole('button', { name: 'Lưu đề thi' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Thời lượng' })).toBeVisible();
    await expect(page.getByText(/Đã tạo đề thi/)).toHaveCount(0);
  }
});

test('/teacher/exams?mode=create rejects attempts outside 1-10', async ({ page }) => {
  await loginAsTeacher(page);
  await page.goto('/teacher/exams?mode=create');
  const attempts = page.getByRole('spinbutton', { name: 'Số lượt tối đa' });
  await page.getByRole('textbox', { name: 'Tên đề thi' }).fill('Đề kiểm tra');

  for (const value of ['0', '11']) {
    await attempts.fill(value);
    await page.getByRole('button', { name: 'Lưu đề thi' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Số lượt tối đa' })).toBeVisible();
    await expect(page.getByText(/Đã tạo đề thi/)).toHaveCount(0);
  }
});

test('/teacher/exams?mode=create marks both time inputs invalid when one is missing', async ({
  page,
}) => {
  await loginAsTeacher(page);
  await page.goto('/teacher/exams?mode=create');
  await page.getByRole('textbox', { name: 'Tên đề thi' }).fill('Đề kiểm tra');
  await page.getByLabel('Mở lúc').fill('2026-12-01T10:00');

  await page.getByRole('button', { name: 'Lưu đề thi' }).click();

  const alert = page.getByRole('alert').filter({ hasText: 'Cần nhập cả thời gian mở và đóng' });
  await expect(alert).toBeVisible();
  for (const input of [page.getByLabel('Mở lúc'), page.getByLabel('Đóng lúc')]) {
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(input).toHaveAttribute('aria-describedby', 'time-error');
  }
  expect(await alert.evaluate((node) => node.parentElement?.tagName)).not.toBe('LABEL');
  await expect(
    page.locator('label').filter({ hasText: 'Cần nhập cả thời gian mở và đóng' }),
  ).toHaveCount(0);
});

test('/teacher/exams?mode=create rejects closesAt not after opensAt', async ({ page }) => {
  await loginAsTeacher(page);
  await page.goto('/teacher/exams?mode=create');
  await page.getByRole('textbox', { name: 'Tên đề thi' }).fill('Đề kiểm tra');
  await page.getByLabel('Mở lúc').fill('2026-12-02T10:00');
  await page.getByLabel('Đóng lúc').fill('2026-12-01T10:00');

  await page.getByRole('button', { name: 'Lưu đề thi' }).click();

  await expect(page.getByRole('alert').filter({ hasText: 'Thời gian đóng' })).toBeVisible();
  await expect(page.getByText(/Đã tạo đề thi/)).toHaveCount(0);
});

test('/teacher/exams?mode=create saves a new exam and lists it', async ({ page }) => {
  const title = `Đề lưu thật ${Date.now()}`;
  await loginAsTeacher(page);
  await page.goto('/teacher/exams?mode=create');
  await page.getByRole('textbox', { name: 'Tên đề thi' }).fill(title);
  await page.getByLabel('Mở lúc').fill('2020-01-01T08:00');
  await page.getByLabel('Đóng lúc').fill('2030-12-31T17:00');
  await page.locator('input[name="questionIds"][value="seed_question_single"]').check();

  await page.getByRole('button', { name: 'Lưu đề thi' }).click();

  await expect(page.getByText('Đã lưu đề thi.')).toBeVisible();
  await page.goto('/teacher/exams');
  await expect(page.getByRole('link', { name: title })).toBeVisible();
});

test('a teacher-created exam appears for the student', async ({ page }) => {
  const title = `Đề xuyên vai trò ${Date.now()}`;
  await loginAsTeacher(page);
  await page.goto('/teacher/exams?mode=create');
  await page.getByRole('textbox', { name: 'Tên đề thi' }).fill(title);
  await page.getByLabel('Mở lúc').fill('2020-01-01T08:00');
  await page.getByLabel('Đóng lúc').fill('2030-12-31T17:00');
  await page.locator('input[name="questionIds"][value="seed_question_single"]').check();
  await page.getByRole('button', { name: 'Lưu đề thi' }).click();
  await expect(page.getByText('Đã lưu đề thi.')).toBeVisible();

  await page.context().clearCookies();
  await loginAsStudent(page);
  await page.goto('/exams');
  await expect(page.getByText(title)).toBeVisible();
});

test('/admin/users switches between mobile cards and desktop table at md', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 839 });
  await loginAsAdmin(page);
  await page.goto('/admin/users');

  const section = page.getByRole('region', { name: 'Bảng người dùng' });
  await expect(section.locator('table')).toHaveCount(1);
  await expect(section.locator('table')).toBeHidden();
  await expect(section.locator('ul')).toBeVisible();

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(section.locator('table')).toBeVisible();
  await expect(section.locator('ul')).toBeHidden();
});

test('/teacher/exams?mode=create keeps question checkboxes centered and unshrunk', async ({
  page,
}) => {
  await loginAsTeacher(page);
  await page.goto('/teacher/exams?mode=create');

  const checkbox = page.locator('input[name="questionIds"]').first();
  const label = page.locator('label').filter({ has: checkbox }).first();
  const align = await label.evaluate((node) => getComputedStyle(node).alignItems);
  const box = await checkbox.evaluate((node) => {
    const style = getComputedStyle(node);
    return {
      shrink: style.flexShrink,
      width: node.getBoundingClientRect().width,
      height: node.getBoundingClientRect().height,
    };
  });

  expect(align).toBe('center');
  expect(box.shrink).toBe('0');
  expect(box.width).toBeGreaterThanOrEqual(20);
  expect(box.height).toBeGreaterThanOrEqual(20);
});
