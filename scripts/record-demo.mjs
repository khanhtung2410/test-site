// Records the D3 demo video (3 minutes or less) of the deployed site at phone resolution.
//
// Run:  node --env-file=.env.demo scripts/record-demo.mjs
// Output: demo-videos/demo-d3.webm, demo-videos/demo-d3-tab2.webm and
// demo-videos/demo-d3-timeline.json; prints the ffmpeg command that overlays tab 2.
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
  twoTabs: '5/5 Tab 1: mở cùng lượt làm bài ở tab 2',
  twoTabsWaiting: '5/5 Tab 1: chờ tab 2 nộp bài (khung nhỏ)',
  twoTabsOther: '5/5 Tab 2: nộp bài trước',
  twoTabsFirst: '5/5 Quay lại tab 1: bài đã nộp ở tab 2',
  twoTabsResult: '5/5 Tab 1: thấy kết quả bài đã nộp ở tab 2',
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
  await beat(page, 1000);
  await page.getByLabel(UI.username).pressSequentially(STUDENT_USERNAME, { delay: 40 });
  await page.getByLabel(UI.password).pressSequentially(STUDENT_PASSWORD, { delay: 30 });
  await beat(page, 500);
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
  await beat(page, 700);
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
    await beat(page, 1000);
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
      await beat(page, 500);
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
  await beat(page, 1200);
  await page.reload();
  await page.locator(UI.answerInput).first().waitFor();
  await caption(page, CAPTION.reload);
  // The page may reopen on another question, but every answered question keeps its selection.
  await page.locator(UI.checkedInput).first().waitFor({ timeout: 10_000 });
  const after = await page.locator(UI.checkedInput).count();
  console.log('Checked answers before/after reload: ' + before + '/' + after);
  if (before !== after) throw new Error('Answers differ after reload: ' + before + '/' + after);
  await beat(page, 2200);
}

async function sceneOffline(page, context) {
  await caption(page, CAPTION.offline);
  await context.setOffline(true);
  await page.getByRole('alert').filter({ hasText: 'Không có kết nối' }).waitFor();
  await beat(page, 1200);
  const total = await page.locator(UI.answerInput).count();
  const unchecked = page.locator(
    'input[type="checkbox"]:not(:checked), input[type="radio"]:not(:checked)',
  );
  if ((await unchecked.count()) > 0 && total > 0) {
    await unchecked.last().check({ force: true });
  } else {
    throw new Error('No unchecked answer available for the offline scene');
  }
  await beat(page, 2800);
  await context.setOffline(false);
  await caption(page, CAPTION.online);
  await page
    .getByRole('status', { name: 'Trạng thái lưu' })
    .filter({ hasText: 'Đã lưu' })
    .waitFor({ timeout: 15_000 });
  await beat(page, 3800);
}

async function sceneSubmit(page) {
  await caption(page, CAPTION.submit);
  await beat(page, 800);
  await submitAttempt(page);
  await waitForResult(page);
  await beat(page, 3800);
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

function showCommand(outFile, timeline) {
  // Skip the first frames of tab 2 while the page is still loading.
  const start = Number(
    Math.max(timeline.twoTabsOffsetSeconds, timeline.twoTabsReadySeconds - 0.2).toFixed(3),
  );
  const trimStart = Number((start - timeline.twoTabsOffsetSeconds).toFixed(3));
  const end = Number((timeline.twoTabsOffsetSeconds + timeline.twoTabsClipSeconds).toFixed(3));
  const filter =
    `[1:v]trim=start=${trimStart},setpts=PTS-STARTPTS+${start}/TB,` +
    `scale=320:-2,pad=328:718:4:4:color=0xf59e0b[tab2];` +
    `[0:v][tab2]overlay=W-w-8:H-h-8:eof_action=pass:enable='between(t,${start},${end})'[v]`;
  const quote = (value) => (value.includes(' ') ? `"${value}"` : value);
  return (
    `ffmpeg -y -i ${quote(path.join(OUT_DIR, 'demo-d3.webm'))} ` +
    `-i ${quote(path.join(OUT_DIR, 'demo-d3-tab2.webm'))} ` +
    `-filter_complex "${filter}" -map "[v]" ` +
    `-c:v libx264 -pix_fmt yuv420p -crf 20 -movflags +faststart ${quote(outFile)}`
  );
}

async function sceneTwoTabs(page, browser, context, tempDir, recordingStartedAt) {
  await openExam(page, EXAM_TWO_TABS);
  await caption(page, CAPTION.twoTabs);
  await answerQuestions(page, 2);
  await caption(page, CAPTION.twoTabsWaiting);
  await beat(page, 1000);

  // Second tab: same login, separate context. Record it so it can be shown as picture-in-picture.
  const attemptUrl = page.url();
  const contextB = await browser.newContext({
    ...PHONE,
    storageState: await context.storageState(),
    recordVideo: { dir: tempDir, size: VIEWPORT },
  });
  const twoTabsOffsetSeconds = Number(((Date.now() - recordingStartedAt) / 1000).toFixed(3));
  let pageB;
  let videoB;
  let twoTabsReadySeconds;
  let twoTabsClipSeconds;
  try {
    await contextB.addInitScript(captionInit);
    pageB = await contextB.newPage();
    const tab2StartedAt = Date.now();
    pageB.on('dialog', (dialog) => dialog.accept());
    videoB = pageB.video();
    // Open the same attempt directly in the second tab. Going through /exams adds
    // production latency and the video only needs to show both tabs on the attempt.
    await pageB.goto(attemptUrl);
    await pageB.locator(UI.answerInput).first().waitFor({ timeout: 20_000 });
    twoTabsReadySeconds = Number(((Date.now() - recordingStartedAt) / 1000).toFixed(3));
    await caption(pageB, CAPTION.twoTabsOther);
    await beat(pageB, 1000);
    await submitAttempt(pageB);
    await waitForResult(pageB);
    await beat(pageB, 3500);
    twoTabsClipSeconds = Number(((Date.now() - tab2StartedAt) / 1000).toFixed(3));
  } finally {
    await contextB.close();
    if (videoB) {
      await videoB.saveAs(path.join(OUT_DIR, 'demo-d3-tab2.webm')).catch(() => undefined);
    }
  }
  const timeline = { twoTabsOffsetSeconds, twoTabsReadySeconds, twoTabsClipSeconds };
  fs.writeFileSync(
    path.join(OUT_DIR, 'demo-d3-timeline.json'),
    JSON.stringify(timeline, null, 2) + '\n',
  );

  // Back to tab 1: reload so the server shows the result of the attempt submitted in tab 2.
  await caption(page, CAPTION.twoTabsFirst);
  await beat(page, 1500);
  await page.reload();
  await waitForResult(page);
  await caption(page, CAPTION.twoTabsResult);
  await beat(page, 4500);
  return timeline;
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
  const startedAt = Date.now();
  const page = await context.newPage();
  page.on('dialog', (dialog) => dialog.accept());
  const video = page.video();
  let failure = null;
  let twoTabsTimeline = null;

  try {
    await scene('login', () => login(page));
    await scene('normal attempt and reload', () => sceneNormalAndReload(page));
    await scene('offline then online', () => sceneOffline(page, context));
    await scene('submit', () => sceneSubmit(page));
    await scene('expiry', () => sceneExpiry(page));
    await scene('two tabs', async () => {
      twoTabsTimeline = await sceneTwoTabs(page, browser, context, tempDir, startedAt);
    });
  } catch (error) {
    failure = error;
  } finally {
    // Always save what was recorded, even after a failure, to help debugging.
    await context.close();
    const outFile = path.join(OUT_DIR, 'demo-d3.webm');
    await video.saveAs(outFile);
    await browser.close();
    try {
      // Windows can keep the video file locked briefly after the browser closes.
      fs.rmSync(tempDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 250 });
    } catch (cleanupError) {
      console.warn('Could not remove temp dir: ' + cleanupError.message);
    }
    const seconds = Math.round((Date.now() - startedAt) / 1000);
    console.log('Saved ' + outFile + ' (about ' + seconds + 's)');
    if (seconds > MAX_SECONDS) {
      console.warn(
        'WARNING: longer than ' + MAX_SECONDS + 's. Lower DEMO_PACE or DEMO_SHORT_SECONDS.',
      );
    }
    if (twoTabsTimeline) {
      console.log('Compose command (tab 2 shown as picture-in-picture):');
      console.log(showCommand(path.join(OUT_DIR, 'demo-d3.mp4'), twoTabsTimeline));
    }
  }

  if (failure) {
    console.error(failure.message);
    process.exitCode = 1;
  }
}

await main();
