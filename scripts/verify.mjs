#!/usr/bin/env node
/**
 * 真实浏览器验收 + 生成 README 预览图
 *
 * 用法：
 *   npm start                    # 另开一个终端保持本地服务运行
 *   npm run screenshots          # 本脚本
 *
 * 可选环境变量：
 *   BASE_URL=http://127.0.0.1:4173
 *   CHROME_PATH=C:\Program Files\Google\Chrome\Application\chrome.exe
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs');
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:4173';
const BASE_ORIGIN = new URL(BASE_URL).origin;

const WECHAT_IOS_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50(0x1800322f) NetType/WIFI Language/zh_CN';

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser'
].filter(Boolean);

const chromePath = CHROME_CANDIDATES.find((candidate) => fs.existsSync(candidate));

if (!chromePath) {
  console.error('未找到 Chrome / Edge。请设置 CHROME_PATH 后再运行。');
  process.exit(1);
}

fs.mkdirSync(OUT, { recursive: true });

const problems = [];
const metricReports = [];

const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  // Mute the headless audio output, and force the autoplay-blocked path so
  // the "start on the first user gesture" behaviour is always exercised.
  args: [
    '--hide-scrollbars',
    '--force-color-profile=srgb',
    '--mute-audio',
    '--autoplay-policy=user-gesture-required'
  ]
});

function attachDiagnostics(page, label) {
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`[${label}] console.error: ${message.text()}`);
  });
  page.on('pageerror', (error) => {
    problems.push(`[${label}] pageerror: ${error.message}`);
  });
  page.on('requestfailed', (request) => {
    // Ignore browser-security-software injections (for example Kaspersky's
    // long-polling probe); only this site's own resources are our concern.
    if (!request.url().startsWith(BASE_ORIGIN)) return;
    problems.push(`[${label}] requestfailed: ${request.url()} ${request.failure()?.errorText || ''}`);
  });
  page.on('response', (response) => {
    if (!response.url().startsWith(BASE_ORIGIN)) return;
    if (response.status() >= 400) {
      problems.push(`[${label}] HTTP ${response.status()}: ${response.url()}`);
    }
  });
}

async function openPage(contextOptions, label, url = BASE_URL, initScript = null) {
  const context = await browser.newContext(contextOptions);
  try {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE_ORIGIN });
  } catch (error) {
    // Clipboard permissions are a test convenience; the UI handles failure.
  }
  if (typeof initScript === 'function') {
    await context.addInitScript(initScript);
  }
  const page = await context.newPage();
  attachDiagnostics(page, label);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForSelector('html[data-scene-ready="true"]', { timeout: 15000 });
  await page.evaluate(() => (document.fonts ? document.fonts.ready : Promise.resolve())).catch(() => {});
  await page.waitForTimeout(2700);
  return { context, page };
}

async function snap(page, fileName) {
  await page.screenshot({ path: path.join(OUT, fileName), type: 'png' });
  console.log(`  🖼  ${fileName}`);
}

function readMetrics(page) {
  return page.evaluate(() => {
    const rect = (selector) => {
      const element = document.querySelector(selector);
      if (!element) return null;
      const box = element.getBoundingClientRect();
      return {
        top: Math.round(box.top * 10) / 10,
        bottom: Math.round(box.bottom * 10) / 10,
        left: Math.round(box.left * 10) / 10,
        right: Math.round(box.right * 10) / 10,
        width: Math.round(box.width * 10) / 10,
        height: Math.round(box.height * 10) / 10
      };
    };
    const title = document.querySelector('.title');
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio },
      fonts: document.fonts ? document.fonts.status : 'unknown',
      title: {
        rect: rect('.title'),
        scrollWidth: title.scrollWidth,
        clientWidth: title.clientWidth,
        text: title.innerText
      },
      greeting: rect('.greeting'),
      recipient: rect('#recipient'),
      message: rect('#message'),
      signature: rect('#signature'),
      hint: rect('.hint'),
      musicCredit: rect('.music-credit'),
      musicToggle: rect('#musicToggle'),
      dock: rect('.dock'),
      music: (() => {
        const audio = document.querySelector('#bgMusic');
        const button = document.querySelector('#musicToggle');
        return {
          exists: !!audio,
          paused: audio ? audio.paused : null,
          currentTime: audio ? Math.round(audio.currentTime * 10) / 10 : null,
          duration: audio ? Math.round((audio.duration || 0) * 10) / 10 : null,
          readyState: audio ? audio.readyState : null,
          errorCode: audio && audio.error ? audio.error.code : null,
          src: audio ? audio.getAttribute('src') : null,
          loop: audio ? audio.loop : null,
          playingClass: button ? button.classList.contains('is-playing') : null,
          enabledClass: button ? button.classList.contains('is-enabled') : null,
          ariaPressed: button ? button.getAttribute('aria-pressed') : null,
          ariaLabel: button ? button.getAttribute('aria-label') : null,
          pref: (() => {
            try {
              return localStorage.getItem('starlight-music-enabled');
            } catch (error) {
              return 'unavailable';
            }
          })()
        };
      })(),
      tree: window.__starlight ? window.__starlight.layout : null,
      counts: window.__starlight ? window.__starlight.counts : null,
      viewportInfo: window.__starlight ? window.__starlight.viewport : null,
      motion: window.__starlight ? window.__starlight.motion : null,
      scroll: {
        docWidth: document.documentElement.scrollWidth,
        bodyWidth: document.body.scrollWidth,
        docHeight: document.documentElement.scrollHeight,
        bodyHeight: document.body.scrollHeight
      },
      modal: {
        hidden: document.querySelector('#customizeModal').hidden,
        open: document.querySelector('#customizeModal').classList.contains('is-open'),
        formHidden: document.querySelector('#formView').hidden,
        successHidden: document.querySelector('#successView').hidden,
        labelledBy: document.querySelector('.modal').getAttribute('aria-labelledby'),
        qr: (() => {
          const share = document.querySelector('#qrShare');
          const code = document.querySelector('#qrCode');
          const path = code ? code.querySelector('svg path') : null;
          return {
            hiddenAttr: share ? share.hidden : null,
            display: share ? getComputedStyle(share).display : null,
            hasSvg: !!(code && code.querySelector('svg')),
            pathLength: path ? (path.getAttribute('d') || '').length : 0,
            visible: !!(
              share &&
              !share.hidden &&
              getComputedStyle(share).display !== 'none' &&
              code.querySelector('svg path')
            )
          };
        })()
      },
      text: {
        title: document.title,
        recipient: document.querySelector('#recipient').innerText,
        message: document.querySelector('#message').textContent,
        signature: document.querySelector('#signature').textContent,
        toast: document.querySelector('#toast').textContent,
        toastVisible: document.querySelector('#toast').classList.contains('is-visible'),
        generatedLink: document.querySelector('#generatedLink').value
      },
      url: window.location.href
    };
  });
}

function canvasConsistency(metrics) {
  const vp = metrics.viewportInfo;
  if (!vp || !vp.canvasCssWidth || !vp.canvasCssHeight || !vp.canvasPixelWidth || !vp.canvasPixelHeight) {
    return {
      canvasMatchesApp: false,
      canvasAspectMatches: false,
      appMatchesVisibleViewport: false
    };
  }

  const dpr = vp.dpr || 1;
  const backingWidthCss = vp.canvasPixelWidth / dpr;
  const backingHeightCss = vp.canvasPixelHeight / dpr;
  const cssRatio = vp.canvasCssWidth / vp.canvasCssHeight;
  const pixelRatio = vp.canvasPixelWidth / vp.canvasPixelHeight;
  const visualActive =
    vp.visualWidth > 0 &&
    vp.visualHeight > 0 &&
    Math.abs((vp.visualScale === null || vp.visualScale === undefined ? 1 : vp.visualScale) - 1) < 0.02;

  return {
    canvasMatchesApp:
      Math.abs(vp.canvasCssWidth - vp.appWidth) <= 1.5 &&
      Math.abs(vp.canvasCssHeight - vp.appHeight) <= 1.5 &&
      Math.abs(backingWidthCss - vp.canvasCssWidth) <= 1.5 &&
      Math.abs(backingHeightCss - vp.canvasCssHeight) <= 1.5,
    canvasAspectMatches: Math.abs(cssRatio - pixelRatio) < 0.005,
    appMatchesVisibleViewport:
      !visualActive ||
      (Math.abs(vp.appWidth - Math.round(vp.visualWidth)) <= 1.5 &&
        Math.abs(vp.appHeight - Math.round(vp.visualHeight)) <= 1.5)
  };
}

function validate(label, metrics) {
  const { tree, viewport, title, greeting, dock, scroll, hint, musicCredit, musicToggle } = metrics;
  const canvasChecks = canvasConsistency(metrics);
  const checks = {
    ...canvasChecks,
    noHorizontalOverflow:
      scroll.docWidth <= viewport.width + 1 && scroll.bodyWidth <= viewport.width + 1,
    titleFits: title.scrollWidth <= title.clientWidth + 1,
    titleInsideViewport: title.rect.left >= -1 && title.rect.right <= viewport.width + 1,
    greetingAboveTree: tree ? greeting.bottom <= tree.topBound + 2 : false,
    starInsideViewport: tree ? tree.starY - tree.starR * 1.35 >= 0 : false,
    treeFitsHorizontally: tree
      ? tree.cx - tree.R * 1.1 >= 0 && tree.cx + tree.R * 1.1 <= viewport.width
      : false,
    groundInsideViewport: tree ? tree.groundY + tree.R * 0.14 <= viewport.height + 1 : false,
    dockInsideViewport: dock.bottom <= viewport.height + 1,
    dockFitsHorizontally: dock.left >= 0 && dock.right <= viewport.width + 1,
    treeHasRoom: tree ? tree.coneHeight >= 150 : false,
    musicCreditFitsHorizontally:
      !!musicCredit && musicCredit.left >= 0 && musicCredit.right <= viewport.width + 1,
    musicCreditAboveDock: !!musicCredit && !!dock && musicCredit.bottom <= dock.top + 1,
    hintAboveMusicCredit:
      !hint || hint.height <= 1 || (!!musicCredit && hint.bottom <= musicCredit.top - 2),
    musicButtonIsRound:
      !!musicToggle && Math.abs(musicToggle.width - musicToggle.height) <= 1
  };
  const failed = Object.entries(checks).filter(([, ok]) => !ok).map(([name]) => name);
  metricReports.push({ label, checks, failed });
  console.log(`  checks: ${failed.length ? '❌ ' + failed.join(', ') : '✅ all pass'}`);
  return failed;
}

function assert(condition, message) {
  if (!condition) problems.push(message);
}

async function readClipboard(page) {
  try {
    return await page.evaluate(() => navigator.clipboard.readText());
  } catch (error) {
    return null;
  }
}

// ---------------------------------------------------------------------------
// 1. Desktop hero
// ---------------------------------------------------------------------------
console.log('\n▶ Desktop 1440 × 900');
{
  const { context, page } = await openPage(
    { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: 'zh-CN' },
    'desktop'
  );
  const metrics = await readMetrics(page);
  validate('desktop-1440x900', metrics);
  assert(metrics.title.text === 'Merry Christmas', 'desktop: title text changed');
  await snap(page, 'preview-desktop.png');

  // Tap on the tree -> hint disappears.
  await page.mouse.click(720, 430);
  await page.waitForTimeout(450);
  const touched = await page.evaluate(() => document.querySelector('#app').classList.contains('is-touched'));
  assert(touched, 'desktop: clicking the stage did not trigger the interaction state');

  // The first gesture starts the background music (or it already started if
  // autoplay was permitted); the round dock button toggles it off and on.
  await page.waitForTimeout(1600);
  const musicPlaying = await readMetrics(page);
  assert(musicPlaying.music.exists, 'desktop: audio element missing');
  assert(
    musicPlaying.music.playingClass && musicPlaying.music.paused === false,
    'desktop: background music did not start after the first interaction'
  );
  assert(
    musicPlaying.music.currentTime > 0.1,
    `desktop: background music did not advance (currentTime=${musicPlaying.music.currentTime})`
  );
  assert(
    musicPlaying.music.ariaLabel === '暂停背景音乐',
    'desktop: music button aria-label should offer pause while playing'
  );
  assert(
    musicPlaying.music.ariaPressed === 'true',
    'desktop: music aria-pressed should be true while playing'
  );
  assert(
    musicPlaying.music.src && musicPlaying.music.src.endsWith('assets/audio/jingle-bells-calm.mp3'),
    'desktop: audio source is not the expected MP3'
  );
  assert(musicPlaying.music.loop === true, 'desktop: background music should loop');

  await page.click('#musicToggle');
  await page.waitForTimeout(500);
  const musicOff = await readMetrics(page);
  assert(
    musicOff.music.paused === true && musicOff.music.playingClass === false,
    'desktop: music toggle did not pause the music'
  );
  assert(musicOff.music.ariaPressed === 'false', 'desktop: music aria-pressed should be false when off');
  assert(musicOff.music.pref === '0', 'desktop: music preference was not saved as off');

  await page.click('#musicToggle');
  await page.waitForTimeout(1500);
  const musicOnAgain = await readMetrics(page);
  assert(
    musicOnAgain.music.paused === false && musicOnAgain.music.playingClass === true,
    'desktop: music toggle did not resume the music'
  );
  assert(musicOnAgain.music.pref === '1', 'desktop: music preference was not saved as on');
  assert(
    musicOnAgain.music.currentTime !== null && musicOnAgain.music.currentTime > 0,
    'desktop: music did not resume from the pause position'
  );

  // Customise -> success -> copy -> back -> Escape.
  await page.click('#customizeButton');
  await page.waitForSelector('#customizeModal.is-open');
  await page.waitForTimeout(450);
  await page.fill('#toInput', '小明');
  await page.fill('#fromInput', '阿杰');
  await page.fill('#msgInput', '圣诞快乐，愿你的每一天都闪闪发光');
  const counter = await page.textContent('#msgCount');
  assert(counter && counter.startsWith('16 / 24'), `desktop: message counter showed "${counter}"`);
  await page.click('#customizeForm button[type="submit"]');
  await page.waitForSelector('#successView:not([hidden])');
  await page.waitForTimeout(500);

  const afterSubmit = await readMetrics(page);
  const query = new URL(afterSubmit.url).searchParams;
  assert(query.get('to') === '小明', 'desktop: "to" param missing after submit');
  assert(query.get('from') === '阿杰', 'desktop: "from" param missing after submit');
  assert(query.get('msg') === '圣诞快乐，愿你的每一天都闪闪发光', 'desktop: "msg" param missing after submit');
  assert(afterSubmit.text.recipient.includes('小明'), 'desktop: recipient not shown');
  assert(afterSubmit.text.signature.includes('阿杰'), 'desktop: signature not shown');
  assert(afterSubmit.text.message === '圣诞快乐，愿你的每一天都闪闪发光', 'desktop: message not updated');
  assert(afterSubmit.text.title === 'Merry Christmas · 送给小明', 'desktop: document.title not personalised');
  assert(afterSubmit.modal.successHidden === false, 'desktop: success view not visible');
  assert(afterSubmit.modal.labelledBy === 'successTitle', 'desktop: aria-labelledby not updated');
  assert(afterSubmit.modal.qr.visible, 'desktop: QR code is not visible in the success view');
  assert(afterSubmit.modal.qr.hasSvg && afterSubmit.modal.qr.pathLength > 100, 'desktop: QR SVG was not generated');
  const focusAfterSubmit = await page.evaluate(() => document.activeElement && document.activeElement.id);
  assert(focusAfterSubmit === 'copyLinkButton', 'desktop: focus did not move to the copy button in the success view');
  const clipboardAfterSubmit = await readClipboard(page);
  if (clipboardAfterSubmit) {
    assert(
      clipboardAfterSubmit === afterSubmit.text.generatedLink,
      'desktop: clipboard content does not match generated link'
    );
  }
  await snap(page, 'preview-desktop-modal.png');

  await page.click('#copyLinkButton');
  await page.waitForTimeout(250);
  const toastAfterCopy = await page.evaluate(() => {
    const toast = document.querySelector('#toast');
    return { text: toast.textContent, visible: toast.classList.contains('is-visible') };
  });
  assert(toastAfterCopy.visible, 'desktop: copy toast not visible');
  assert(toastAfterCopy.text.includes('已复制'), 'desktop: copy toast text unexpected');

  await page.click('#backButton');
  await page.waitForSelector('#formView:not([hidden])');
  const formValues = await page.evaluate(() => ({
    to: document.querySelector('#toInput').value,
    from: document.querySelector('#fromInput').value,
    msg: document.querySelector('#msgInput').value,
    focusInside: document.querySelector('.modal').contains(document.activeElement)
  }));
  assert(formValues.to === '小明' && formValues.from === '阿杰', 'desktop: form values lost after Back');
  assert(formValues.focusInside, 'desktop: focus did not stay inside the modal after Back');

  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  const closedState = await page.evaluate(() => ({
    hidden: document.querySelector('#customizeModal').hidden,
    activeId: document.activeElement && document.activeElement.id
  }));
  assert(closedState.hidden, 'desktop: Escape did not close the modal');
  assert(closedState.activeId === 'customizeButton', 'desktop: focus was not restored to the trigger button');

  // Desktop Share opens the share panel (link + QR) and copies the URL.
  await page.click('#shareButton');
  await page.waitForSelector('#customizeModal.is-open');
  await page.waitForSelector('#successView:not([hidden])');
  await page.waitForTimeout(550);
  const sharePanel = await readMetrics(page);
  assert(sharePanel.modal.open, 'desktop: share panel did not open');
  assert(sharePanel.modal.successHidden === false, 'desktop: share panel success view not visible');
  assert(sharePanel.modal.qr.visible && sharePanel.modal.qr.pathLength > 100, 'desktop: share panel QR missing');
  assert(
    sharePanel.text.generatedLink === afterSubmit.text.generatedLink,
    'desktop: share panel link is not the current personalised URL'
  );
  assert(
    sharePanel.text.toastVisible && sharePanel.text.toast.includes('已复制'),
    'desktop: share panel did not show the copied state'
  );
  const sharedClipboard = await readClipboard(page);
  if (sharedClipboard) {
    assert(sharedClipboard === afterSubmit.text.generatedLink, 'desktop: share copied a different URL');
  }
  await snap(page, 'preview-desktop-share.png');

  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  const closedShare = await page.evaluate(() => ({
    hidden: document.querySelector('#customizeModal').hidden,
    activeId: document.activeElement && document.activeElement.id
  }));
  assert(closedShare.hidden, 'desktop: Escape did not close the share panel');
  assert(closedShare.activeId === 'shareButton', 'desktop: focus was not restored to the share button');

  // Reload the personalised URL and confirm it restores the greeting.
  await page.goto(afterSubmit.url, { waitUntil: 'load' });
  await page.waitForSelector('html[data-scene-ready="true"]', { timeout: 15000 });
  await page.waitForTimeout(800);
  const restored = await readMetrics(page);
  assert(restored.text.recipient.includes('小明'), 'desktop: recipient not restored after reload');
  assert(restored.text.message === '圣诞快乐，愿你的每一天都闪闪发光', 'desktop: message not restored after reload');
  assert(restored.text.signature.includes('阿杰'), 'desktop: signature not restored after reload');

  // The camera follows the pointer: the star field and tree both read the
  // same spring value.  Check that the update actually happens and settles.
  await page.mouse.move(150, 450, { steps: 8 });
  await page.waitForTimeout(1100);
  const leftMotion = await readMetrics(page);
  assert(
    leftMotion.motion && leftMotion.motion.swayX < -0.35,
    `desktop: pointer-left sway did not activate (${JSON.stringify(leftMotion.motion)})`
  );
  await page.mouse.move(1290, 450, { steps: 8 });
  await page.waitForTimeout(1100);
  const rightMotion = await readMetrics(page);
  assert(
    rightMotion.motion && rightMotion.motion.swayX > 0.35,
    `desktop: pointer-right sway did not activate (${JSON.stringify(rightMotion.motion)})`
  );
  assert(
    rightMotion.counts && rightMotion.counts.nearStars > 0,
    'desktop: the near camera layer is missing'
  );

  await context.close();
}

// ---------------------------------------------------------------------------
// 2. Mobile hero + modal screenshots
// ---------------------------------------------------------------------------
console.log('\n▶ Mobile 390 × 844 (WeChat iPhone UA, DPR 2)');
{
  const { context, page } = await openPage(
    {
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      userAgent: WECHAT_IOS_UA,
      locale: 'zh-CN'
    },
    'mobile'
  );
  const metrics = await readMetrics(page);
  validate('mobile-390x844', metrics);
  await snap(page, 'preview-mobile.png');

  // Touch the tree and make sure the hint can fade.
  await page.touchscreen.tap(195, 430);
  await page.waitForTimeout(300);
  const touched = await page.evaluate(() => document.querySelector('#app').classList.contains('is-touched'));
  assert(touched, 'mobile: tapping the tree did not trigger the interaction state');

  await page.waitForTimeout(1600);
  const mobileMusic = await readMetrics(page);
  assert(
    mobileMusic.music.playingClass && mobileMusic.music.paused === false,
    'mobile: background music did not start after the first tap'
  );
  assert(
    mobileMusic.music.currentTime > 0.1,
    `mobile: background music did not advance (currentTime=${mobileMusic.music.currentTime})`
  );
  assert(
    mobileMusic.music.pref === null || mobileMusic.music.pref === '1',
    'mobile: music preference has an unexpected value'
  );

  // Customise modal.
  await page.click('#customizeButton');
  await page.waitForSelector('#customizeModal.is-open');
  await page.waitForTimeout(500);
  const modalMetrics = await page.evaluate(() => {
    const panel = document.querySelector('.modal').getBoundingClientRect();
    const close = document.querySelector('#closeModalButton').getBoundingClientRect();
    return {
      panel: { top: panel.top, bottom: panel.bottom, left: panel.left, right: panel.right },
      close: { top: close.top, right: close.right },
      viewport: { width: innerWidth, height: innerHeight },
      minInputFont: Math.min(
        ...Array.from(document.querySelectorAll('.field input')).map((input) =>
          parseFloat(getComputedStyle(input).fontSize)
        )
      )
    };
  });
  assert(
    modalMetrics.panel.left >= 0 && modalMetrics.panel.right <= modalMetrics.viewport.width + 1,
    'mobile: modal overflows horizontally'
  );
  assert(modalMetrics.panel.bottom <= modalMetrics.viewport.height + 1, 'mobile: modal overflows vertically');
  assert(modalMetrics.minInputFont >= 16, 'mobile: input font-size under 16px (iOS zoom risk)');
  await snap(page, 'preview-mobile-modal.png');

  await page.fill('#toInput', '小明');
  await page.fill('#fromInput', '阿杰');
  await page.fill('#msgInput', '圣诞快乐，愿你的每一天都闪闪发光');
  await page.click('#customizeForm button[type="submit"]');
  await page.waitForSelector('#successView:not([hidden])');
  await page.waitForTimeout(550);
  await snap(page, 'preview-mobile-success.png');

  const after = await readMetrics(page);
  const params = new URL(after.url).searchParams;
  assert(params.get('to') === '小明' && params.get('from') === '阿杰', 'mobile: query params not written');
  assert(after.text.recipient.includes('小明'), 'mobile: recipient not displayed after submit');
  assert(after.text.message === '圣诞快乐，愿你的每一天都闪闪发光', 'mobile: message not displayed after submit');
  assert(after.modal.qr.hasSvg && after.modal.qr.pathLength > 100, 'mobile: QR SVG was not generated');
  assert(!after.modal.qr.visible, 'mobile: QR code should stay hidden on phones');
  const successClipboard = await readClipboard(page);
  if (successClipboard) {
    assert(successClipboard === after.text.generatedLink, 'mobile: clipboard content does not match generated link');
  }

  await page.click('#closeModalButton');
  await page.waitForTimeout(500);
  const closed = await page.evaluate(() => document.querySelector('#customizeModal').hidden);
  assert(closed, 'mobile: close button did not hide the modal');

  // Let the success toast fade before taking a clean personalised hero shot.
  await page.waitForTimeout(2500);
  const cleanView = await page.evaluate(() => ({
    toastVisible: document.querySelector('#toast').classList.contains('is-visible'),
    modalHidden: document.querySelector('#customizeModal').hidden,
    appClasses: document.querySelector('#app').className
  }));
  assert(!cleanView.toastVisible, 'mobile: toast did not fade out after its timeout');
  assert(cleanView.modalHidden, 'mobile: modal should be hidden again');
  assert(!cleanView.appClasses.includes('modal-open'), 'mobile: modal-open class was not removed');
  await snap(page, 'preview-mobile-personalised.png');

  // In WeChat, Share stays a one-tap copy and adds the top-right menu hint.
  await page.click('#shareButton');
  await page.waitForTimeout(350);
  const wechatShare = await readMetrics(page);
  assert(
    wechatShare.modal.hidden && !wechatShare.modal.open,
    'mobile: Share should not open a modal inside WeChat'
  );
  assert(
    wechatShare.text.toastVisible &&
      wechatShare.text.toast.includes('已复制') &&
      wechatShare.text.toast.includes('右上角'),
    'mobile: WeChat share toast is missing the top-right hint'
  );
  const wechatClipboard = await readClipboard(page);
  if (wechatClipboard) {
    assert(wechatClipboard === after.url, 'mobile: share copied a different URL');
  }

  await context.close();
}

// ---------------------------------------------------------------------------
// 3. Small mobile 360 × 640
// ---------------------------------------------------------------------------
console.log('\n▶ Small mobile 360 × 640');
{
  const { context, page } = await openPage(
    {
      viewport: { width: 360, height: 640 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      userAgent: WECHAT_IOS_UA,
      locale: 'zh-CN'
    },
    'mobile-small'
  );
  const metrics = await readMetrics(page);
  validate('mobile-360x640', metrics);
  await snap(page, 'preview-mobile-small.png');
  await context.close();
}

// ---------------------------------------------------------------------------
// 4. Landscape phone 844 × 390
// ---------------------------------------------------------------------------
console.log('\n▶ Landscape phone 844 × 390');
{
  const { context, page } = await openPage(
    {
      viewport: { width: 844, height: 390 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      userAgent: WECHAT_IOS_UA,
      locale: 'zh-CN'
    },
    'landscape'
  );
  const metrics = await readMetrics(page);
  validate('landscape-844x390', metrics);
  await snap(page, 'preview-landscape.png');
  await context.close();
}

// ---------------------------------------------------------------------------
// 5. Laptop 1366 × 768
// ---------------------------------------------------------------------------
console.log('\n▶ Laptop 1366 × 768');
{
  const { context, page } = await openPage(
    { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, locale: 'zh-CN' },
    'laptop'
  );
  const metrics = await readMetrics(page);
  validate('laptop-1366x768', metrics);
  await snap(page, 'preview-laptop.png');
  await context.close();
}

// ---------------------------------------------------------------------------
// 6. Narrow phone 320 × 568 + persisted mute preference
// ---------------------------------------------------------------------------
console.log('\n▶ Narrow phone 320 × 568 + persisted music preference');
{
  const { context, page } = await openPage(
    {
      viewport: { width: 320, height: 568 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      userAgent: WECHAT_IOS_UA,
      locale: 'zh-CN'
    },
    'mobile-320'
  );
  const metrics = await readMetrics(page);
  validate('mobile-320x568', metrics);
  await snap(page, 'preview-mobile-320.png');

  await page.touchscreen.tap(160, 280);
  await page.waitForTimeout(1500);
  const playing = await readMetrics(page);
  assert(
    playing.music.playingClass || playing.music.paused === false,
    'mobile-320: first tap did not start the music'
  );

  await page.click('#musicToggle');
  await page.waitForTimeout(500);
  const off = await readMetrics(page);
  assert(off.music.paused === true && off.music.pref === '0', 'mobile-320: mute did not persist');

  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('html[data-scene-ready="true"]', { timeout: 15000 });
  await page.waitForTimeout(900);
  await page.touchscreen.tap(160, 280);
  await page.waitForTimeout(1200);
  const stillOff = await readMetrics(page);
  assert(
    stillOff.music.paused === true && stillOff.music.playingClass === false,
    'mobile-320: saved mute preference was ignored after reload'
  );
  assert(stillOff.music.pref === '0', 'mobile-320: muted preference changed after reload');

  await page.click('#musicToggle');
  await page.waitForTimeout(1500);
  const reenabled = await readMetrics(page);
  assert(
    reenabled.music.paused === false && reenabled.music.playingClass === true,
    'mobile-320: music did not start when tapping the music button'
  );
  assert(reenabled.music.pref === '1', 'mobile-320: re-enabled preference was not saved');

  await context.close();
}

// ---------------------------------------------------------------------------
// 7. Mobile viewport stability + 3D sway
// ---------------------------------------------------------------------------
console.log('\n▶ Mobile viewport stability + 3D sway');
{
  const { context, page } = await openPage(
    {
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      userAgent: WECHAT_IOS_UA,
      locale: 'zh-CN'
    },
    'viewport-sway',
    BASE_URL,
    () => {
      // Simulate the iOS-only permission handshake without a native prompt.
      window.__tiltPermissionCalls = 0;
      const api = window.DeviceOrientationEvent;
      if (!api) return;
      try {
        Object.defineProperty(api, 'requestPermission', {
          configurable: true,
          value: () => {
            window.__tiltPermissionCalls += 1;
            return Promise.resolve('granted');
          }
        });
      } catch (error) {
        window.__tiltPermissionMockError = String(error);
      }
    }
  );
  const initial = await readMetrics(page);
  validate('mobile-viewport-initial', initial);
  assert(
    initial.viewportInfo && initial.viewportInfo.source === 'visualViewport',
    'viewport: visualViewport is not the sizing source'
  );
  const tiltButton = await page.evaluate(() => {
    const button = document.querySelector('#tiltToggle');
    return button
      ? {
          hidden: button.hidden,
          display: getComputedStyle(button).display,
          label: button.getAttribute('aria-label')
        }
      : null;
  });
  assert(
    tiltButton && !tiltButton.hidden && tiltButton.display !== 'none',
    'viewport: the 3D permission button should be visible before permission is granted'
  );

  // Address bars and keyboards change the visible height. The app and the
  // canvas backing store must both follow it, with no vertical stretch.
  await page.setViewportSize({ width: 390, height: 700 });
  await page.waitForTimeout(500);
  const shorter = await readMetrics(page);
  validate('mobile-viewport-700', shorter);
  assert(
    Math.abs(shorter.viewport.height - 700) <= 1 && Math.abs(shorter.viewport.width - 390) <= 1,
    'viewport: resize did not update the layout size'
  );

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(450);

  // Simulate the old failure mode: a CSS box whose height differs from the
  // window while the app is still using the same rendering pipeline.
  await page.evaluate(() => {
    const style = document.createElement('style');
    style.id = 'qa-stretch';
    style.textContent = '#app { height: 78vh !important; }';
    document.head.appendChild(style);
  });
  await page.waitForTimeout(450);
  const stretched = await readMetrics(page);
  const stretchedChecks = canvasConsistency(stretched);
  assert(
    stretchedChecks.canvasMatchesApp && stretchedChecks.canvasAspectMatches,
    'viewport: canvas does not match the app box after a box-height change'
  );
  assert(
    Math.abs(stretched.viewportInfo.appHeight - Math.round(844 * 0.78)) <= 2,
    'viewport: forced box height was not observed'
  );

  await page.evaluate(() => {
    const style = document.getElementById('qa-stretch');
    if (style) style.remove();
  });
  await page.waitForTimeout(450);
  const restored = await readMetrics(page);
  const restoredChecks = canvasConsistency(restored);
  assert(
    restoredChecks.appMatchesVisibleViewport && restoredChecks.canvasMatchesApp,
    'viewport: app did not return to the visible viewport after restoring CSS'
  );

  // Optional tilt parallax: synthetic DeviceOrientation events should move
  // the camera in the same way real tilt would.
  await page.evaluate(() => {
    window.dispatchEvent(new Event('orientationchange'));
    const fire = (beta, gamma) => {
      const event = new Event('deviceorientation');
      Object.defineProperties(event, {
        beta: { value: beta },
        gamma: { value: gamma },
        alpha: { value: 0 }
      });
      window.dispatchEvent(event);
    };
    fire(45, 0);
    fire(75, 42);
  });
  await page.waitForTimeout(1200);
  const tilted = await readMetrics(page);
  assert(tilted.motion && tilted.motion.gyroActive, 'viewport: tilt parallax is not listening');
  assert(
    tilted.motion && tilted.motion.swayX > 0.35 && tilted.motion.swayY > 0.25,
    `viewport: tilt did not move the sway (${JSON.stringify(tilted.motion)})`
  );

  // A touch updates the parallax target immediately, then recenters once the
  // user lets go rather than leaving the tree permanently crooked.
  await page.touchscreen.tap(300, 600);
  await page.waitForTimeout(350);
  const tapped = await readMetrics(page);
  assert(
    tapped.motion && tapped.motion.pointerX > 0.5,
    'viewport: touch did not update the parallax target'
  );
  const tiltPermission = await page.evaluate(() => ({
    calls: window.__tiltPermissionCalls,
    error: window.__tiltPermissionMockError || null,
    motion: window.__starlight ? window.__starlight.motion : null,
    buttonHidden: document.querySelector('#tiltToggle').hidden,
    toast: document.querySelector('#toast').textContent,
    toastVisible: document.querySelector('#toast').classList.contains('is-visible')
  }));
  assert(tiltPermission.error === null, `viewport: tilt permission mock failed (${tiltPermission.error})`);
  assert(
    tiltPermission.calls === 1,
    `viewport: the first stage tap should request tilt permission exactly once (${JSON.stringify(tiltPermission)})`
  );
  assert(
    tiltPermission.motion && tiltPermission.motion.tiltPermission === 'granted',
    'viewport: granted tilt permission was not recorded'
  );
  assert(
    tiltPermission.toastVisible && tiltPermission.toast.includes('体感 3D'),
    'viewport: granted tilt permission should explain the gesture'
  );
  assert(
    tiltPermission.buttonHidden,
    'viewport: the 3D button should hide after permission is granted'
  );
  await page.waitForTimeout(1100);
  const recentered = await readMetrics(page);
  assert(
    recentered.motion && Math.abs(recentered.motion.pointerX - 0.5) < 0.1,
    'viewport: touch parallax did not recenter after release'
  );

  // A fresh load should also let the visible 3D button make the permission
  // request directly, as a fallback when the first scene tap did not prompt.
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('html[data-scene-ready="true"]', { timeout: 15000 });
  await page.waitForTimeout(600);
  const buttonBefore = await page.evaluate(() => {
    const button = document.querySelector('#tiltToggle');
    return button && !button.hidden && getComputedStyle(button).display !== 'none';
  });
  assert(buttonBefore, 'viewport: the 3D button is not usable after a reload');
  await page.click('#tiltToggle');
  await page.waitForTimeout(450);
  const buttonPermission = await page.evaluate(() => ({
    calls: window.__tiltPermissionCalls,
    motion: window.__starlight ? window.__starlight.motion : null,
    buttonHidden: document.querySelector('#tiltToggle').hidden
  }));
  assert(
    buttonPermission.calls === 1,
    `viewport: the 3D button did not request permission (${JSON.stringify(buttonPermission)})`
  );
  assert(
    buttonPermission.motion && buttonPermission.motion.tiltPermission === 'granted',
    'viewport: the 3D button did not grant tilt permission'
  );
  assert(buttonPermission.buttonHidden, 'viewport: the 3D button stayed visible after granting');

  await context.close();
}

// ---------------------------------------------------------------------------
// 8. Reduced motion
// ---------------------------------------------------------------------------
console.log('\n▶ Reduced motion');
{
  const { context, page } = await openPage(
    {
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
      locale: 'zh-CN',
      reducedMotion: 'reduce'
    },
    'reduced-motion'
  );
  const metrics = await readMetrics(page);
  validate('reduced-motion', metrics);
  const titleHidden = await page.evaluate(() => {
    const element = document.querySelector('.title');
    return getComputedStyle(element).opacity === '0';
  });
  assert(!titleHidden, 'reduced-motion: title stayed invisible');
  await page.mouse.move(80, 260, { steps: 6 });
  await page.waitForTimeout(700);
  const calm = await readMetrics(page);
  assert(
    calm.motion && Math.abs(calm.motion.swayX) < 0.01 && Math.abs(calm.motion.swayY) < 0.01,
    `reduced-motion: camera sway should stay calm (${JSON.stringify(calm.motion)})`
  );
  await context.close();
}

// ---------------------------------------------------------------------------
// 9. Asset checks
// ---------------------------------------------------------------------------
for (const asset of [
  'assets/fonts/cormorant-garamond-latin-500-normal.woff2',
  'assets/fonts/cormorant-garamond-latin-500-italic.woff2',
  'assets/fonts/noto-serif-sc-500-subset.woff2',
  'assets/audio/jingle-bells-calm.mp3',
  'assets/audio/MUSIC-LICENSE.txt',
  'assets/favicon.svg',
  'assets/share-cover.png',
  'assets/apple-touch-icon.png'
]) {
  if (!fs.existsSync(path.join(ROOT, asset))) {
    problems.push(`missing asset: ${asset}`);
  }
}

await browser.close();

console.log('\n────────────────────────────────────────');
for (const report of metricReports) {
  console.log(
    `${report.failed.length ? '❌' : '✅'} ${report.label}${
      report.failed.length ? ' → ' + report.failed.join(', ') : ''
    }`
  );
}

if (problems.length) {
  console.log('\n需要处理的问题：');
  for (const problem of problems) console.log('  - ' + problem);
  process.exitCode = 1;
} else {
  console.log('\n全部检查通过，预览图已生成到 docs/。');
}
