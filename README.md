# ✦ Starlight Christmas · 星夜圣诞树

**把一整棵星光送给你。**

一个打开就像掉进星空的圣诞树小站：纯黑背景、近 2000 颗会呼吸的颗粒光点、带裸眼 3D 视差的旋转圣诞树、会跟随晃动的星河、树顶星与流星，配上一首温柔的《Jingle Bells (Calm)》；还能填写收件人、署名和祝福语，生成一条专属链接，直接发到微信里。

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

更多尺寸（320×568 超小屏、360×640 小屏、横屏、1366×768 笔记本、带名字的个性化页面）见 [`docs/`](docs/)。

---

## 亮点

- **真正的黑底星空**：不是贴图背景，全部由 Canvas 实时绘制；纯黑底 + 星云光晕 + 三档亮度星点 + 斜向银河带。
- **颗粒光点圣诞树**：三条绿色螺旋光带、两条金色灯串、星尘填充、金/玫瑰色“星芒灯球”、顶部发光星和地面星环，约 1860 颗（桌面）/ 1300 颗（手机）光点。
- **会呼吸的闪**：每颗粒子有自己的闪烁节奏、远近层次和十字星芒；几颗亮星还会在背景里闪光。
- **裸眼 3D 景深**：树体使用透视投影 + 偏航/俯仰相机，近处光点更大更亮、远处更暗；环绕树身的前景光点与近景层让画面真正“分前后”，不需要 3D 眼镜，鼠标、触摸拖动或设备倾斜都能控制。
- **会跟随晃动的星河**：背景银河与每颗星按深度做不同幅度的平移和整体倾斜，共用一个带惯性回弹的弹簧；轻点树身时还会把 3D 镜头“踢”一下，星空跟着摇摆。
- **动态场景**：整棵树缓慢旋转，不定时出现流星；四周有缓慢上浮的星尘。
- **手机视口稳定**：以 `visualViewport` 统一驱动 `.app` 和 Canvas 尺寸；手机地址栏伸缩、旋转或输入法弹出时，界面和树不会再被纵向拉长。
- **圣诞背景音乐**：Kevin MacLeod 的 **Jingle Bells (Calm)**（CC BY 3.0），温柔的钢琴/铃声编曲与星空很搭；底部新增圆形音乐按钮，可随时暂停/继续，静音偏好会保存在本地。
- **可交互**：轻点/点击画面任意位置，树身会从下往上亮起一圈光波，同时炸开一簇星屑；点树顶星更亮。
- **专属祝福链接**：填写「收件人 / 署名 / 祝福语」，生成 `?to=…&from=…&msg=…` 链接，可一键复制，打开后标题和文字都会变成专属内容。
- **微信友好**：响应式、适配刘海安全区、支持 `prefers-reduced-motion`；已配置页面标题、描述、1200×1200 分享封面和一个隐藏的 300×300 缩略图，方便微信抓取链接卡片。
- **分享面板 + 二维码**：电脑端点「分享」或生成专属链接后，会显示可扫描的二维码；手机端保持一键复制，微信内附带右上角分享提示；非微信手机浏览器支持系统原生分享。
- **完全静态 & 零第三方依赖**：无框架、无 CDN、无第三方统计；字体、二维码库和背景音乐都由本站资源目录提供，不请求任何外部服务。
- **不收集隐私**：祝福语只被编码进链接，不会上传到任何服务器；音乐开关偏好只保存在浏览器本地 `localStorage`。

---

## 裸眼 3D 与晃动星河

- 树体使用真正的透视投影（`TREE_PERSPECTIVE`）和偏航/俯仰相机：鼠标在页面中移动、手指在树上拖动，或设备直接提供 `deviceorientation` 数据时，整棵树会跟着改变视角；松手后由弹簧带回中位。
- 背景星场只读取同一个惯性弹簧值：近星比远星移动更多，银河还会绕画面中心轻微倾斜，所以星星是“跟着镜头晃动”，而不是整张背景图平移。
- 新增近景光点层（`buildNearStars()`）：约 20～38 颗围绕树身的亮点/柔光斑，位于树体前方，会随相机产生更明显的位移，增强前后景深。
- 移动端触摸：点按/拖动树身会立即改变视角；松手后约 0.9 秒回中，不会留下歪斜的构图。
- **手机陀螺仪 / 方向权限**：iOS 13+ 的 Safari 与微信要求由用户手势授权。除了第一次轻点树身/画面时自动请求权限，底部还会出现一个圆形的 **「3D」按钮**：点它会直接发起授权，适合首次点击没有触发授权弹窗的浏览器/内嵌 WebView。允许后，倾斜手机会驱动同一套相机和星河晃动，并出现“体感 3D 已开启”的提示；Android 等直接提供 `deviceorientation` 事件的浏览器无需额外授权。未授权、拒绝或设备不提供方向数据时，触摸拖动、点按和自动星河摆动仍然有效。
- 授权成功后同一页面内不会重复请求；点按树身/画面或 3D 按钮会触发，音乐、分享等其它按钮和弹窗不会触发系统权限框。授权被拒绝后 3D 按钮仍会保留，可手动重试（在系统设置修改权限后也可刷新页面）。
- **为什么不能完全免授权**：从 iOS 13 开始，系统强制要求网页在读取运动与方向数据前取得用户许可，网页侧没有合法绕过方式；这里做的是把授权放到真实用户手势里，并增加一个可见、可重试的 3D 按钮。
- 授权被拒绝时，页面会给出“可在系统设置中允许后刷新”的提示，同时保留 3D 按钮供重新尝试；部分微信内嵌浏览器如果没有暴露 `requestPermission` 或方向事件，3D 按钮会提示当前浏览器未开放陀螺仪。
- `prefers-reduced-motion` 下关闭跟随指针/倾斜的相机晃动、星场视差平移与倾斜、以及视角踢动，保留原有的缓慢闪烁画面。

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

静态站点不依赖服务器端运行环境，Nginx 直接读取文件。Cloudflare 会对 CSS/JS/图片等静态资源做缓存（实测 CSS/JS 12 小时、图片 30 天），因此 `index.html` 里给 CSS、JS、Noto 字体和分享封面都带了版本参数（当前 `v=20261226-3`）。后续替换这些文件时，请同步把这些版本号往上加，避免访客或 CDN 继续使用旧文件。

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

> 音乐提示：受浏览器/微信自动播放策略限制，带声音的音频通常不能在无交互时自动响起。页面会先尝试自动播放；如果被拦截，**你第一次轻点/点击页面任意位置时，背景音乐就会开始**。底部圆形音乐按钮可以随时关闭或重新开启。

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

## 背景音乐与署名

当前背景音乐：

- **曲目**：Jingle Bells (Calm) — Kevin MacLeod（[incompetech.com](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100188)）
- **授权**：Creative Commons Attribution 3.0 Unported（[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)）
- **原始音源**：[incompetech MP3](https://incompetech.com/music/royalty-free/mp3-royaltyfree/Jingle%20Bells%20Calm.mp3)
- **页面署名**：页面底部固定显示 `♪ Jingle Bells (Calm) — Kevin MacLeod · CC BY 3.0`，点击可跳转到曲目页和授权页
- **本地文件**：`assets/audio/jingle-bells-calm.mp3`（2:16，128 kbps 立体声 MP3，约 2.1 MB）
- **本项目的处理**：裁掉首尾静音、提升 11 dB、加淡入淡出后重新编码为 128 kbps MP3；详细说明见 `assets/audio/MUSIC-LICENSE.txt`

播放逻辑：

- 首次访问默认希望播放音乐；页面加载后会尝试自动播放，被浏览器拦截时等待第一次用户手势（`pointerdown` / `keydown` / 微信 `WeixinJSBridgeReady`）。
- 音频使用 `preload="none"`，不拖慢首屏；第一次需要播放时才下载。
- 底部圆形音乐按钮：播放中点击 → 暂停并记住「关闭」；关闭状态点击 → 立即播放并记住「开启」；偏好保存在 `localStorage` 的 `starlight-music-enabled`。
- 想换音乐：替换 `assets/audio/jingle-bells-calm.mp3`，同步修改 `<audio src>`、页面底部的 `.music-credit` 署名与 `MUSIC-LICENSE.txt`。如果换成 CC0/公共领域素材，可以移除署名行；如果继续使用本录音，请保留 CC BY 3.0 署名和授权链接。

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
| 裸眼 3D 透视强度 | `js/app.js` 的 `TREE_PERSPECTIVE`、`treeCamera()`、`drawTree()` |
| 近景光点数量 / 造型 | `js/app.js` 的 `buildNearStars()` 与 `drawNearStars()` |
| 跟手 / 倾斜晃动强度与回弹 | `js/app.js` 的 `updateSway()`（stiffness / damping / 目标幅度）、`handleOrientation()` |
| 手机视口尺寸来源 | `js/app.js` 的 `readViewportBox()` / `syncViewportBox()`；`css/style.css` 的 `.app` 使用 `--app-w` / `--app-h` |
| 背景音乐 / 音量 / 淡入时长 | `assets/audio/`、`js/app.js` 的 `MUSIC_VOLUME` / `MUSIC_FADE_MS`；`index.html` 的 `<audio id="bgMusic">` |
| 默认音乐偏好 | `localStorage` 的 `starlight-music-enabled`；首次访问默认开启 |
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
- 小屏 360×640、超小屏 320×568、横屏 844×390
- 标题不溢出、树不超出屏幕、弹窗不超出屏幕、底部按钮/音乐署名不越界、输入框字号 ≥ 16px（避免 iOS 自动放大）
- 视口稳定：`visualViewport` 作为尺寸来源、`.app` 与 Canvas 尺寸一致、Canvas 像素宽高比与 CSS 宽高比一致；390×844 → 390×700 动态缩放、人为改小 `.app` CSS 盒高度后 Canvas 不拉伸、恢复后回到可见视口
- 3D 与晃动：鼠标左右移动会让 `sway` 向对应方向变化、触摸点按会立即更新视角并在松手后回中、模拟 `deviceorientation` 倾斜会驱动相同弹簧；近景光点层存在
- 陀螺仪权限握手：模拟 iOS 的 `DeviceOrientationEvent.requestPermission`，验证首次树身手势会自动请求、底部 3D 按钮初始可见且授权后隐藏、点击 3D 按钮可单独发起授权，记录 granted 并出现体感提示；随后方向事件正常驱动 3D 视差
- 点击树身交互、定制表单、URL 参数回填、复制按钮、返回修改、Esc 关闭、焦点回收、Toast 消失
- 分享行为：桌面端打开分享面板 + 二维码、手机端一键复制、微信内右上角提示、二维码 SVG 生成与显隐
- 另外用解码器验证过：普通链接与最长（收件人 12 + 署名 12 + 祝福语 24 字符）链接生成的二维码都能正确识别
- 背景音乐：首屏加载、首次手势后开始播放、播放进度推进、音乐按钮暂停/恢复、`aria-pressed` 与按钮文案、`localStorage` 静音偏好在刷新后保持
- `prefers-reduced-motion` 下标题仍可见、布局正常（不启用跟随指针/倾斜的相机晃动）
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
│   ├── audio/
│   │   ├── jingle-bells-calm.mp3   背景音乐（CC BY 3.0）
│   │   └── MUSIC-LICENSE.txt       音乐署名与处理说明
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
- 视觉和文案可以随节日主题自由修改；页面里的星光、流星和小星屑都是程序实时生成的，没有使用外部图片或视频素材；背景音乐使用了有署名的 CC BY 3.0 录音（见上）。
- 音乐/音频播放兼容：音频为通用 MP3；受系统与微信策略影响，带声音的播放始终以第一次用户手势为起点；暂停后再次开启会从上次位置继续。
- 字体、音乐与第三方库授权：
  - **Cormorant Garamond** — SIL Open Font License 1.1，见 `assets/fonts/OFL-CormorantGaramond.txt`
  - **Noto Serif SC** — SIL Open Font License 1.1，见 `assets/fonts/OFL-NotoSerifSC.txt`
  - **qrcode-generator 2.0.4** — MIT License，见 `js/vendor/qrcode-LICENSE.txt`（仅用于本地生成分享二维码）
  - **Jingle Bells (Calm)** Kevin MacLeod (incompetech.com) — CC BY 3.0，见 `assets/audio/MUSIC-LICENSE.txt` 与页面底部署名
- 代码以 MIT License 开源（见 `LICENSE`）；字体、音乐与第三方库遵循各自的授权。

---

**Merry Christmas. 愿所有美好，如约而至 ✦**
