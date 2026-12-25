# ✦ Starlight Christmas · 星夜圣诞树

**把一整棵星光送给你。**

一个打开就像掉进星空的圣诞树小站：纯黑背景、近 2000 颗会呼吸的颗粒光点、缓慢旋转的 3D 圣诞树、树顶星与流星；还能填写收件人、署名和祝福语，生成一条专属链接，直接发到微信里。

> 项目已按 IntelliJ IDEA / WebStorm 可直接打开的结构组织，不需要任何框架或后端。

**在线体验（可直接发微信）：** [https://www.cheischenxi.asia/](https://www.cheischenxi.asia/)

---

## 效果预览

<p align="center">
  <img src="docs/preview-desktop.png" alt="桌面端效果：黑底、繁星、旋转粒子圣诞树" width="860">
</p>

<p align="center">
  <img src="docs/preview-mobile.png" alt="微信手机端效果" width="300">
  &nbsp;&nbsp;
  <img src="docs/preview-mobile-modal.png" alt="定制祝福弹窗" width="300">
  &nbsp;&nbsp;
  <img src="docs/preview-mobile-success.png" alt="专属链接生成成功" width="300">
</p>

更多尺寸（360×640 小屏、横屏、1366×768 笔记本、带名字的个性化页面）见 [`docs/`](docs/)。

---

## 亮点

- **真正的黑底星空**：不是贴图背景，全部由 Canvas 实时绘制；纯黑底 + 星云光晕 + 三档亮度星点 + 斜向银河带。
- **颗粒光点圣诞树**：三条绿色螺旋光带、两条金色灯串、星尘填充、金/玫瑰色“星芒灯球”、顶部发光星和地面星环，约 1860 颗（桌面）/ 1300 颗（手机）光点。
- **会呼吸的闪**：每颗粒子有自己的闪烁节奏、远近层次和十字星芒；几颗亮星还会在背景里闪光。
- **动态场景**：整棵树缓慢旋转，鼠标移动有轻微视差；不定时出现流星；四周有缓慢上浮的星尘。
- **可交互**：轻点/点击画面任意位置，树身会从下往上亮起一圈光波，同时炸开一簇星屑；点树顶星更亮。
- **专属祝福链接**：填写「收件人 / 署名 / 祝福语」，生成 `?to=…&from=…&msg=…` 链接，可一键复制，打开后标题和文字都会变成专属内容。
- **微信友好**：响应式、适配刘海安全区、支持 `prefers-reduced-motion`；已配置页面标题、描述、1200×1200 分享封面和一个隐藏的 300×300 缩略图，方便微信抓取链接卡片。
- **分享面板 + 二维码**：电脑端点「分享」或生成专属链接后，会显示可扫描的二维码；手机端保持一键复制，微信内附带右上角分享提示；非微信手机浏览器支持系统原生分享。
- **完全静态 & 零运行时依赖**：无框架、无 CDN、无第三方统计、无网络请求；字体也随项目自托管，微信内置浏览器离线环境也能稳定显示。
- **不收集隐私**：祝福语只被编码进链接，不会上传到任何服务器。

---

## 在 IntelliJ IDEA 中运行

1. 打开 IntelliJ IDEA，选择 **File → Open…**，打开 `starlight-christmas` 文件夹。
2. 推荐在 IDEA 底部打开 **Terminal**，执行：

   ```bash
   npm start
   ```

   打开终端里显示的地址：`http://localhost:4173/`。
   `npm start` 使用的是项目自带的零依赖 Node 静态服务器，不需要先 `npm install`。

3. 也可以直接右键 `index.html` → **Open in Browser**，适合只查看效果。  
   但这样地址栏是 `file://…`，无法生成可分享链接，也不方便测试复制按钮，所以更推荐第 2 步。

4. 在 IDEA 的 **npm** 工具窗口中，也可以直接双击 `start` 脚本启动。

环境要求：Node.js 20+（本机测试版本为 Node 24；`npm start` 本身零依赖，较新的 Node 18 也能运行）。端口被占用时可换一个：

```bash
# macOS / Linux
PORT=4180 npm start

# Windows PowerShell
$env:PORT=4180; npm start
```

服务默认监听 `0.0.0.0`，启动后会打印本机和同一 Wi-Fi 下的局域网地址。**同一 Wi-Fi 下的手机**可以临时访问局域网地址，但要发给微信好友，仍然需要下一节的公网链接。

---

## 生成一条可以发微信的链接

### 方案 A：自有域名 + 服务器（宝塔 Nginx，当前线上）

当前正式入口已经部署在自己的服务器上：

```
https://www.cheischenxi.asia/
```

- 服务器：通过 Cloudflare Tunnel 对外提供 HTTPS
- Web 服务：宝塔 Nginx，站点根目录 `/www/wwwroot/www.cheischenxi.asia`
- 部署方式：把 `index.html`、`assets/`、`css/`、`js/` 上传到站点根目录即可；不需要 Node 或数据库

静态站点不依赖服务器端运行环境，Nginx 直接读取文件。后续如果替换 `css/style.css` 或 `js/app.js`，建议在 `index.html` 里给资源地址追加版本号（例如 `css/style.css?v=2`），避免 CDN 缓存旧文件。

### 方案 B：GitHub Pages（源码备份 / 预览，可选）

项目同时保留了 GitHub Pages 作为备用预览入口（需要时也可作为正式备用站）：

```bash
git init
git add .
git commit -m "feat: starlight christmas tree"
gh repo create starlight-christmas --public --source . --push
```

在 GitHub 仓库 **Settings → Pages** 选择 `main` 分支、`/ (root)` 目录并保存即可。发布后访问：

```
https://<你的 GitHub 用户名>.github.io/starlight-christmas/
```

> 当前正式站和 `index.html` 中的 `og:url`、`og:image`、`twitter:image`、`image_src` 与 `canonical` 使用 `https://www.cheischenxi.asia/`。  
> 如果你以后把站点迁移到别的域名，请同步修改这些绝对地址，分享卡片才会指向正确位置。

### 方案 C：其他静态托管

把 `index.html`、`assets/`、`css/`、`js/` 上传到任意静态托管即可，关键是让 `index.html` 位于站点根路径：

- Cloudflare Pages / Vercel / Netlify：连接 Git 仓库，构建命令留空，输出目录填 `/`
- 腾讯云 COS / 阿里云 OSS：开启静态网站托管，默认首页设为 `index.html`
- 其他 Nginx / Apache：把目录设为站点根目录

> 如果主要面向中国大陆的微信用户，可以优先使用自有服务器/国内节点 + 已备案域名；HTTPS 也更利于“复制链接”使用现代剪贴板 API。

### 在微信里怎么发

1. 手机微信内：点底部的 **分享**，会一键复制当前链接（带专属参数）；也可以点 **定制祝福** 生成专属链接并自动复制。复制后粘贴到微信聊天框发送。
2. 微信内也可以点右上角 **···** → **发送给朋友**，页面会提示这个更快的原生分享入口（普通网页不能绕过微信直接弹出转发面板，那需要认证公众号 + JS-SDK）。
3. 电脑上：点 **分享** 会打开分享面板并自动复制链接，面板里会出现二维码——用手机扫一扫即可打开，再在微信里转发；点 **定制祝福** 生成专属链接后同样会显示二维码。
4. 非微信的手机浏览器（如 Safari / Chrome）：如果支持 Web Share API，会直接调起系统分享面板；否则自动回退为复制链接。
5. 不同版本微信对链接卡片封面的抓取略有差异。页面已准备：`<title>`、`meta description`、`og:image`、`assets/share-cover.png`（1200×1200），以及 300×300 的隐藏缩略图。

**自定义链接格式**（由弹窗自动生成，不需要手写）：

```
https://你的域名/?to=小明&from=阿杰&msg=圣诞快乐，愿你的每一天都闪闪发光
```

- `to`：收件人，最多 12 个字符
- `from`：署名，最多 12 个字符
- `msg`：祝福语，最多 24 个字符
- 都可选；不填就显示默认的「愿所有美好，如约而至」
- 页面只把这些文字放进 `textContent` 和 URL 参数，不会执行 HTML，限制不能绕过

---

## 定制与二次开发

| 想改什么 | 在哪里改 |
| --- | --- |
| 年份 `2026` | `index.html` 里的 `CHRISTMAS · 2026` |
| 默认祝福语 / 默认标题 | `js/app.js` 顶部的 `DEFAULT_MESSAGE`、`DEFAULT_TITLE` |
| 收件人/署名/祝福语字数上限 | `js/app.js` 的 `LIMITS` |
| 树的颜色 | `js/app.js` 的 `SPRITE_RGB`：emerald / mint / ice / white / gold / champagne / rose / amber |
| 光点数量 / 密度 | `js/app.js` 的 `buildTree()`：`density` 与各 `Math.round(… * density)` |
| 树旋转速度、闪烁 | `frame()` 里的 `0.14`，以及粒子上的 `twSpeed` / `glSpeed` |
| 第一颗流星出现时间 | `js/app.js` 初始状态里的 `nextShootAt` |
| 按钮、字体、间距、弹窗样式 | `css/style.css` |
| 分享封面 / Apple 图标 | 运行 `npm run assets` 重新生成（需 Chrome/Edge） |
| 中文 / 英文字体 | 运行 `npm run fonts` 重新抓取；或直接替换 `assets/fonts/` 下同名 woff2 |

小提示：修改了固定中文文案后，如果要让新出现的汉字也使用 Noto Serif SC 的衬线字形，再跑一次 `npm run fonts` 即可重新生成中文子集。

### 可选脚本

```bash
npm install          # 只安装开发/验收工具 playwright-core
npm run screenshots  # 用真实 Chrome/Edge 跑多尺寸验收并刷新 docs/ 预览图
npm run assets       # 重新生成 assets/share-cover.png 和 apple-touch-icon.png
npm run fonts        # 重新下载 Cormorant Garamond + 中文子集字体
```

`npm run screenshots` 会自动检查：

- 桌面 1440×900、笔记本 1366×768、微信 iPhone 390×844（DPR 2）
- 小屏 360×640、横屏 844×390
- 标题不溢出、树不超出屏幕、弹窗不超出屏幕、输入框字号 ≥ 16px（避免 iOS 自动放大）
- 点击树身交互、定制表单、URL 参数回填、复制按钮、返回修改、Esc 关闭、焦点回收、Toast 消失
- 分享行为：桌面端打开分享面板 + 二维码、手机端一键复制、微信内右上角提示、二维码 SVG 生成与显隐
- 另外用解码器验证过：普通链接与最长（收件人 12 + 署名 12 + 祝福语 24 字符）链接生成的二维码都能正确识别
- `prefers-reduced-motion` 下标题仍可见、布局正常
- 本地服务/资源无 404、无 console/page error

如果浏览器不在默认路径，可以设置 `CHROME_PATH` 环境变量。

---

## 项目结构

```
starlight-christmas/
├── index.html                 页面结构、SEO/微信 meta、弹窗
├── css/
│   └── style.css              全部视觉样式与响应式细节
├── js/
│   ├── app.js                 星空/圣诞树 Canvas、交互、定制与分享逻辑
│   └── vendor/
│       ├── qrcode.js          本地托管的二维码生成库
│       └── qrcode-LICENSE.txt  qrcode-generator 的 MIT 许可
├── assets/
│   ├── fonts/                 自托管字体 + OFL 授权文件
│   ├── favicon.svg
│   ├── apple-touch-icon.png
│   └── share-cover.png        微信/OG 方形分享封面
├── docs/                      各尺寸验收截图
├── scripts/
│   ├── fetch-fonts.mjs        字体下载/中文子集生成
│   ├── make-assets.mjs        分享封面与图标生成
│   └── verify.mjs             真实浏览器验收
├── server.mjs                 零依赖本地静态服务器
├── package.json
├── .editorconfig
├── .nojekyll                  GitHub Pages 免 Jekyll 处理
├── LICENSE
└── README.md
```

---

## 兼容性与说明

- 目标环境：现代 Chrome / Safari / Edge，以及微信内置浏览器（X5 / WKWebView）。
- 使用 Canvas 2D + 预渲染光晕 sprites，避免逐粒子模糊滤镜；DPR 上限 2，并按画布总像素自动封顶。
- 尊重系统“减少动态效果”设置：关闭入场旋转、流星和大部分动画，仍保留完整画面与交互。
- 视觉和文案可以随节日主题自由修改；页面里的星光、流星和小星屑都是程序实时生成的，没有使用外部图片或视频素材。
- 字体与第三方库授权：
  - **Cormorant Garamond** — SIL Open Font License 1.1，见 `assets/fonts/OFL-CormorantGaramond.txt`
  - **Noto Serif SC** — SIL Open Font License 1.1，见 `assets/fonts/OFL-NotoSerifSC.txt`
  - **qrcode-generator 2.0.4** — MIT License，见 `js/vendor/qrcode-LICENSE.txt`（仅用于本地生成分享二维码）
- 代码以 MIT License 开源（见 `LICENSE`）；字体与第三方库遵循各自的授权。

---

**Merry Christmas. 愿所有美好，如约而至 ✦**
