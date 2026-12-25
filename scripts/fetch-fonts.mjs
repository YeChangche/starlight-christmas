#!/usr/bin/env node
/**
 * 下载并自托管字体（构建时执行一次即可）。
 *   node scripts/fetch-fonts.mjs
 *
 * - Cormorant Garamond：标题与“Merry Christmas”使用的拉丁衬线体
 * - Noto Serif SC：页面固定中文文案的子集（只包含站内出现的汉字，体积很小）
 *
 * 网页运行时不会请求 Google Fonts，微信内置浏览器也能稳定显示。
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FONT_DIR = path.join(ROOT, 'assets', 'fonts');
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

async function fetchText(url) {
  const response = await fetch(url, { headers: { 'user-agent': UA } });
  if (!response.ok) throw new Error(`GET ${url} -> ${response.status}`);
  return response.text();
}

async function fetchBuffer(url) {
  const response = await fetch(url, { headers: { 'user-agent': UA } });
  if (!response.ok) throw new Error(`GET ${url} -> ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

function parseFontFaces(css) {
  const faces = [];
  // Google Fonts adds a /* latin */ style comment before each subset block for
  // normal families. With ?text=... (Noto Serif SC) the comment is omitted, so
  // the comment part is optional here.
  const blocks = css.matchAll(
    /(?:\/\*\s*([^*]+?)\s*\*\/\s*)?@font-face\s*{([\s\S]*?)}/g
  );
  for (const match of blocks) {
    const comment = (match[1] || '').trim();
    const body = match[2];
    const style = (body.match(/font-style:\s*([^;]+);/) || [])[1]?.trim() || 'normal';
    const url = (body.match(/src:\s*url\(([^)]+)\)/) || [])[1]?.trim();
    if (url) faces.push({ subset: comment, style, url });
  }
  return faces;
}

async function uniqueChars() {
  const files = ['index.html', 'js/app.js'];
  const found = new Set();
  const cjk = /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF\u3000-\u303F]/gu;
  const extra = '，。！？；：、·—…“”‘’（）《》';

  for (const file of files) {
    const source = await readFile(path.join(ROOT, file), 'utf8');
    for (const match of source.matchAll(cjk)) found.add(match[0]);
  }
  for (const char of extra) found.add(char);

  return Array.from(found).sort().join('');
}

async function main() {
  await mkdir(FONT_DIR, { recursive: true });
  console.log('→ reading characters from index.html + js/app.js ...');
  const text = await uniqueChars();
  console.log(`  ${Array.from(text).length} unique CJK / punctuation characters`);

  // ----- Cormorant Garamond (latin subset) -----
  const cormorantCss = await fetchText(
    'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;1,500&display=swap'
  );
  const cormorantFaces = parseFontFaces(cormorantCss).filter(
    (face) => face.subset === 'latin'
  );
  const cormorantTargets = [
    { style: 'normal', file: 'cormorant-garamond-latin-500-normal.woff2' },
    { style: 'italic', file: 'cormorant-garamond-latin-500-italic.woff2' }
  ];

  for (const target of cormorantTargets) {
    const face = cormorantFaces.find((item) => item.style === target.style);
    if (!face) throw new Error(`Cormorant Garamond ${target.style} face not found`);
    const buffer = await fetchBuffer(face.url);
    await writeFile(path.join(FONT_DIR, target.file), buffer);
    console.log(`✓ ${target.file} (${(buffer.length / 1024).toFixed(1)} kB)`);
  }

  // ----- Noto Serif SC (subset for the fixed Chinese copy) -----
  const notoUrl =
    'https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@500&display=swap&text=' +
    encodeURIComponent(text);
  const notoCss = await fetchText(notoUrl);
  const faces = parseFontFaces(notoCss);
  if (!faces.length) throw new Error('Noto Serif SC face not found');

  // With text=... Google Fonts normally returns one woff2. Merge defensively if
  // the response contains more than one style/subset.
  const uniqueUrls = [...new Set(faces.map((face) => face.url))];
  const buffers = [];
  for (const url of uniqueUrls) buffers.push(await fetchBuffer(url));

  const notoFile = 'noto-serif-sc-500-subset.woff2';
  if (buffers.length === 1) {
    await writeFile(path.join(FONT_DIR, notoFile), buffers[0]);
    console.log(`✓ ${notoFile} (${(buffers[0].length / 1024).toFixed(1)} kB)`);
  } else {
    // Keep all parts and print the CSS so the @font-face rules can be adapted.
    for (let i = 0; i < buffers.length; i += 1) {
      const file = `noto-serif-sc-500-subset-${i + 1}.woff2`;
      await writeFile(path.join(FONT_DIR, file), buffers[i]);
      console.log(`✓ ${file} (${(buffers[i].length / 1024).toFixed(1)} kB)`);
    }
    console.warn('Noto Serif SC returned multiple files — check the CSS and update style.css.');
  }

  // ----- Licences (SIL Open Font License) -----
  const licences = [
    [
      'OFL-CormorantGaramond.txt',
      'https://raw.githubusercontent.com/google/fonts/main/ofl/cormorantgaramond/OFL.txt'
    ],
    [
      'OFL-NotoSerifSC.txt',
      'https://raw.githubusercontent.com/google/fonts/main/ofl/notoserifsc/OFL.txt'
    ]
  ];
  for (const [file, url] of licences) {
    try {
      const licence = await fetchText(url);
      await writeFile(path.join(FONT_DIR, file), licence);
      console.log(`✓ ${file}`);
    } catch (error) {
      console.warn(`! 未能下载 ${file}（${error.message}），但这不影响字体使用。`);
    }
  }

  console.log('\n字体已保存到 assets/fonts/，无需再次下载。');
}

main().catch((error) => {
  console.error('\n字体下载失败：', error.message);
  process.exitCode = 1;
});
