// Records the D3 demo video (3 minutes or less) of the deployed site at phone resolution.
//
// Run:  node --env-file=.env.demo scripts/record-demo.mjs
// Output: demo-videos/demo-d3.webm (plus demo-videos/demo-d3-tab2.webm when DEMO_RECORD_TAB2=1)
//
// Scenes: login, normal attempt, reload mid-attempt, offline then online,
// submit, expiry on a short exam, submit from two tabs.
import fs from 'node:fs';
import path from 'node:path';
import { chromium, devices } from '@playwright/test';

function need(name) {
  const value = process.env[name];
  if (!value) throw new Error('Missing environment variable ' + name);
  return value;
}

const BASE_URL = need('DEMO_BASE_URL').replace(/\/+$/, '');
const STUDENT_USERNAME = need('DEMO_STUDENT_USERNAME');
const STUDENT_PASSWORD = need('DEMO_STUDENT_PASSWORD');
// Exam titles exactly as the student sees them on the exam list.
const EXAM_MAIN = need('DEMO_EXAM_MAIN'); // normal duration, 3+ questions
const EXAM_SHORT = need('DEMO_EXAM_SHORT'); // short duration, used for the expiry scene
const EXAM_TWO_TABS = process.env.DEMO_EXAM_TWO_TABS || EXAM_MAIN; // needs a second attempt if same as EXAM_MAIN

const SHORT_EXAM_SECONDS = Number(process.env.DEMO_SHORT_SECONDS || 45);
const OPTIONS_PER_QUESTION = Number(process.env.DEMO_OPTIONS_PER_QUESTION || 4);
const PACE = Number(process.env.DEMO_PACE || 1); // below 1 = faster pauses
const HEADED = process.env.DEMO_HEADED === '1';
const RECORD_TAB2 = process.env.DEMO_RECORD_TAB2 === '1';
const OUT_DIR = process.env.DEMO_OUT_DIR || 'demo-videos';
const MAX_SECONDS = 180;

// Selectors below match the current Vietnamese UI. Update this block if the UI changes.
const UI = {
  loginPath: '/login',
  examsPath: '/exams',
  username: /tên đăng nhập|username/i,
  password: /mật khẩu|password/i,
  loginButton: /đăng nhập|login/i,
  card: 'article', // one exam card on the exam list
  startButton: /làm bài|làm tiếp|bắt đầu/i,
  answerInput: 'input[type="checkbox"], input[type="radio"]',
  checkedInput: 'input[type="checkbox"]:checked, input[type="radio"]:checked',
  nextButton: /câu sau|tiếp theo|câu tiếp|next/i, // only used when questions show one at a time
  submitButton: /nộp bài/i,
  confirmButton: /xác nhận|đồng ý|nộp bài/i,
  resultHeading: /kết quả bài làm/i,
};

// On-screen captions (the video has no voice). Keep them accurate to what the app really does.
const CAPTION = {
  login: '1/5 Đăng nhập tài khoản học viên',
  normal: '2/5 Làm bài: chọn đáp án, tự lưu từng câu',
  reload: '2/5 Tải lại trang giữa chừng: đáp án đã lưu vẫn còn',
  offline: '3/5 Mất mạng: đáp án chờ trong hàng đợi',
  online: '3/5 Có mạng lại: hàng đợi tự gửi lên máy chủ',
  submit: '3/5 Nộp bài và xem kết quả',
  expiry: '4/5 Đề ngắn: chờ hết giờ',
  expired: '4/5 Hết giờ: máy chủ chốt lượt, điểm hiện ngay',
  twoTabs: '5/5 Mở cùng lượt làm bài ở tab thứ hai',
  twoTabsOther: '5/5 Tab 2 nộp bài trước',
  twoTabsFirst: '5/5 Quay lại tab 1 và nộp bài',
};

// Even dimensions keep the video encoder happy. Close to the Pixel 7 viewport (412x839) used by the pixel7 E2E project.
const VIEWPORT = { width: 412, height: 914 };
const PHONE = {
  ...devices['Pixel 7'],
  viewport: VIEWPORT,
  locale: 'vi-VN',
  timezoneId: 'Asia/Ho_Chi_Minh',
};

// Runs inside every page: draws a caption bar that survives reloads (kept in sessionStorage).
function captionInit() {
  const KEY = '__demoCaption';
  const ID = '__demo_caption';
  function render() {
    if (!document.documentElement) return;
    let text = null;
    try {
      text = sessionStorage.getItem(KEY);
    } catch {
      // storage blocked, no caption
    }
    let el = document.getElementById(ID);
    if (!text) {
      if (el) el.remove();
      return;
    }
    if (!el) {
      el = document.createElement('div');
      el.id = ID;
      Object.assign(el.style, {
        position: 'fixed',
        top: 'calc(env(safe-area-inset-top, 0px) + 8px)',
        left: '8px',
        right: '8px',
        zIndex: '2147483647',
        padding: '8px 12px',
        borderRadius: '10px',
        background: 'rgba(17, 24, 39, 0.9)',
        color: '#ffffff',
        font: '600 14px/1.35 system-ui, sans-serif',
        textAlign: 'center',
        pointerEvents: 'none',
      });
      document.documentElement.appendChild(el);
    }
    if (el.textContent !== text) el.textContent = text;
  }
  window.__demoSetCaption = (text) => {
    try {
      if (text) sessionStorage.setItem(KEY, text);
      else sessionStorage.removeItem(KEY);
    } catch {
      // storage blocked, no caption
    }
    render();
  };
  setInterval(render, 300);
}

// Pause so a viewer can read the screen. This is pacing for the video, not test synchronization.
const beat = (page, ms) => page.waitForTimeout(Math.round(ms * PACE));
const caption = (page, text) => page.evaluate((value) => window.__demoSetCaption?.(value), text);

async function login(page) {
  await page.goto(BASE_URL + UI.loginPath);
  await caption(page, CAPTION.login);
  await beat(page, 1200);
  await page.getByLabel(UI.username).pressSequentially(STUDENT_USERNAME, { delay: 90 });
  await page.getByLabel(UI.password).pressSequentially(STUDENT_PASSWORD, { delay: 70 });
  await beat(page, 600);
  await page.getByRole('button', { name: UI.loginButton }).click();
  await page.waitForURL((url) => !url.pathname.startsWith(UI.loginPath));
}

async function openExam(page, title) {
  await page.goto(BASE_URL + UI.examsPath);
  const card = page
    .locator(UI.card)
    .filter({ has: page.getByRole('heading', { name: title, exact: true }) })
    .first();
  await card.waitFor();
  const action = card
    .getByRole('button', { name: UI.startButton })
    .or(card.getByRole('link', { name: UI.startButton }))
    .first();
  await action.waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {
    throw new Error('No "Làm bài" or "Làm tiếp" action on exam card: ' + title);
  });
  await beat(page, 900);
  await action.click();
  await page.locator(UI.answerInput).first().waitFor({ timeout: 20_000 });
}

async function answerQuestions(page, count) {
  const next = page.getByRole('button', { name: UI.nextButton });
  const oneAtATime = (await next.count()) > 0;
  for (let i = 0; i < count; i++) {
    const index = oneAtATime ? 0 : i * OPTIONS_PER_QUESTION;
    // force: custom-styled inputs are often visually hidden behind their label
    await page.locator(UI.answerInput).nth(index).check({ force: true });
    await beat(page, 1200);
    if (oneAtATime && i < count - 1) {
      const prompt = page.locator('fieldset legend');
      const previousPrompt = await prompt.textContent();
      await next.first().click();
      if (previousPrompt !== null) {
        await page.waitForFunction(
          (text) => document.querySelector('fieldset legend')?.textContent !== text,
          previousPrompt,
        );
      }
      await beat(page, 600);
    }
  }
}

async function submitAttempt(page) {
  await page.getByRole('button', { name: UI.submitButton }).first().click();
  const confirm = page.getByRole('dialog').getByRole('button', { name: UI.confirmButton }).first();
  const asked = await confirm.waitFor({ state: 'visible', timeout: 5000 }).then(
    () => true,
    () => false,
  );
  if (asked) {
    await beat(page, 600);
    await confirm.click();
  }
}

const waitForResult = async (page, timeout = 30_000) => {
  await page.waitForURL((url) => /\/attempts\/[^/]+\/result$/.test(url.pathname), {
    timeout,
  });
  await page.getByRole('heading', { name: UI.resultHeading }).waitFor({ timeout: 15_000 });
};

async function sceneNormalAndReload(page) {
  await openExam(page, EXAM_MAIN);
  await caption(page, CAPTION.normal);
  await answerQuestions(page, 2);

  const before = await page.locator(UI.checkedInput).count();
  if (before === 0) throw new Error('No checked answer before reload');
  await caption(page, CAPTION.reload);
  await beat(page, 1500);
  await page.reload();
  await page.locator(UI.answerInput).first().waitFor();
  await caption(page, CAPTION.reload);
  // The page may reopen on another question, but every answered question keeps its selection.
  await page.locator(UI.checkedInput).first().waitFor({ timeout: 10_000 });
  const after = await page.locator(UI.checkedInput).count();
  console.log('Checked answers before/after reload: ' + before + '/' + after);
  if (before !== after) throw new Error('Answers differ after reload: ' + before + '/' + after);
  await beat(page, 2500);
}

async function sceneOffline(page, context) {
  await caption(page, CAPTION.offline);
  await context.setOffline(true);
  await page.getByRole('alert').filter({ hasText: 'Không có kết nối' }).waitFor();
  await beat(page, 1500);
  const total = await page.locator(UI.answerInput).count();
  const unchecked = page.locator(
    'input[type="checkbox"]:not(:checked), input[type="radio"]:not(:checked)',
  );
  if ((await unchecked.count()) > 0 && total > 0) {
    await unchecked.last().check({ force: true });
  } else {
    throw new Error('No unchecked answer available for the offline scene');
  }
  await beat(page, 3500);
  await context.setOffline(false);
  await caption(page, CAPTION.online);
  await page
    .getByRole('status', { name: 'Trạng thái lưu' })
    .filter({ hasText: 'Đã lưu' })
    .waitFor({ timeout: 15_000 });
  await beat(page, 4500);
}

async function sceneSubmit(page) {
  await caption(page, CAPTION.submit);
  await beat(page, 1000);
  await submitAttempt(page);
  await waitForResult(page);
  await beat(page, 3500);
}

async function sceneExpiry(page) {
  await openExam(page, EXAM_SHORT);
  await caption(page, CAPTION.expiry);
  await answerQuestions(page, 1);
  const limit = (SHORT_EXAM_SECONDS + 30) * 1000;
  await waitForResult(page, limit);
  await caption(page, CAPTION.expired);
  await beat(page, 4000);
}

async function sceneTwoTabs(page, browser, context, tempDir) {
  await openExam(page, EXAM_TWO_TABS);
  await caption(page, CAPTION.twoTabs);
  await answerQuestions(page, 2);

  // Second tab: same login, separate context so it does not appear in the main video.
  const contextB = await browser.newContext({
    ...PHONE,
    storageState: await context.storageState(),
    ...(RECORD_TAB2 ? { recordVideo: { dir: tempDir, size: VIEWPORT } } : {}),
  });
  await contextB.addInitScript(captionInit);
  const pageB = await contextB.newPage();
  pageB.on('dialog', (dialog) => dialog.accept());
  const videoB = pageB.video();
  await openExam(pageB, EXAM_TWO_TABS);
  await caption(pageB, CAPTION.twoTabsOther);
  await beat(pageB, 1200);
  await submitAttempt(pageB);
  await waitForResult(pageB);
  await beat(pageB, 2500);
  await contextB.close();
  if (RECORD_TAB2 && videoB) {
    await videoB.saveAs(path.join(OUT_DIR, 'demo-d3-tab2.webm'));
  }

  await caption(page, CAPTION.twoTabsFirst);
  await beat(page, 2500);
  await submitAttempt(page);
  await waitForResult(page);
  await beat(page, 4500);
}

async function scene(name, run) {
  const startedAt = Date.now();
  console.log('Scene: ' + name);
  try {
    await run();
  } catch (error) {
    error.message = 'Scene "' + name + '" failed: ' + error.message;
    throw error;
  }
  console.log('  done in ' + Math.round((Date.now() - startedAt) / 1000) + 's');
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tempDir = fs.mkdtempSync(path.join(OUT_DIR, '.tmp-'));
  const browser = await chromium.launch({ headless: !HEADED });
  const context = await browser.newContext({
    ...PHONE,
    recordVideo: { dir: tempDir, size: VIEWPORT },
  });
  await context.addInitScript(captionInit);
  const page = await context.newPage();
  page.on('dialog', (dialog) => dialog.accept());
  const video = page.video();
  const startedAt = Date.now();
  let failure = null;

  try {
    await scene('login', () => login(page));
    await scene('normal attempt and reload', () => sceneNormalAndReload(page));
    await scene('offline then online', () => sceneOffline(page, context));
    await scene('submit', () => sceneSubmit(page));
    await scene('expiry', () => sceneExpiry(page));
    await scene('two tabs', () => sceneTwoTabs(page, browser, context, tempDir));
  } catch (error) {
    failure = error;
  } finally {
    // Always save what was recorded, even after a failure, to help debugging.
    await context.close();
    const outFile = path.join(OUT_DIR, 'demo-d3.webm');
    await video.saveAs(outFile);
    await browser.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
    const seconds = Math.round((Date.now() - startedAt) / 1000);
    console.log('Saved ' + outFile + ' (about ' + seconds + 's)');
    if (seconds > MAX_SECONDS) {
      console.warn(
        'WARNING: longer than ' + MAX_SECONDS + 's. Lower DEMO_PACE or DEMO_SHORT_SECONDS.',
      );
    }
  }

  if (failure) {
    console.error(failure.message);
    process.exitCode = 1;
  }
}

await main();
