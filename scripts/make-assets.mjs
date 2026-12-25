#!/usr/bin/env node
/**
 * 生成分享封面与 Apple 桌面图标（需要本地服务已启动）。
 *   node scripts/make-assets.mjs
 *
 * 输出：
 *   assets/share-cover.png    1200 × 1200  微信 / Open Graph 链接卡片封面
 *   assets/apple-touch-icon.png 180 × 180
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:4173';
const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium'
].filter(Boolean);
const chromePath = CANDIDATES.find((candidate) => fs.existsSync(candidate));
if (!chromePath) {
  console.error('未找到 Chrome / Edge，请设置 CHROME_PATH。');
  process.exit(1);
}

const browser = await chromium.launch({
  executablePath: chromePath,
  headless: true,
  args: ['--hide-scrollbars', '--force-color-profile=srgb']
});

// ---------------------------------------------------------------------------
// 1. Square share poster (1200 × 1200)
// ---------------------------------------------------------------------------
{
  const context = await browser.newContext({
    viewport: { width: 1200, height: 1200 },
    deviceScaleFactor: 1,
    locale: 'zh-CN'
  });
  const page = await context.newPage();
  await page.goto(BASE_URL, { waitUntil: 'load' });
  await page.waitForSelector('html[data-scene-ready="true"]', { timeout: 15000 });
  await page.waitForTimeout(2300);

  // Poster mode: no controls, a larger serif title and a bigger tree. Display:none
  // lets the boot layout fall back to the full height below the greeting.
  await page.addStyleTag({
    content: `
      .eyebrow, .hint, .music-credit, .dock { display: none !important; }
      .greeting { top: 82px !important; width: 1128px !important; }
      .title { margin-top: 0 !important; font-size: 152px !important; }
      .message { margin-top: 18px !important; font-size: 23px !important; line-height: 1.85 !important; }
      .signature { font-size: 20px !important; margin-top: 8px !important; }
    `
  });

  await page.waitForTimeout(700);
  await page.screenshot({
    path: path.join(ROOT, 'assets', 'share-cover.png'),
    type: 'png'
  });
  console.log('✓ assets/share-cover.png');
  await context.close();
}

// ---------------------------------------------------------------------------
// 2. Apple touch icon (180 × 180)
// ---------------------------------------------------------------------------
{
  const context = await browser.newContext({
    viewport: { width: 180, height: 180 },
    deviceScaleFactor: 1
  });
  const page = await context.newPage();
  await page.setContent(
    `<!doctype html>
     <html><head><style>
       html, body { margin: 0; padding: 0; width: 180px; height: 180px; overflow: hidden; background: #020504; }
       img { display: block; width: 180px; height: 180px; }
     </style></head>
     <body><img src="${BASE_URL.replace(/\/$/, '')}/assets/favicon.svg" alt=""></body></html>`,
    { waitUntil: 'networkidle' }
  );
  await page.screenshot({
    path: path.join(ROOT, 'assets', 'apple-touch-icon.png'),
    type: 'png'
  });
  console.log('✓ assets/apple-touch-icon.png');
  await context.close();
}

await browser.close();
console.log('分享素材生成完成。');
