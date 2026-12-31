# 今天吃什么 · 程序员做饭指南

一个基于开源菜谱项目 [HowToCook](https://github.com/Anduin2017/HowToCook) 的「每天吃什么」手机 Web App（PWA）。  
**一套代码，Android / iOS / 鸿蒙都能用**：手机浏览器打开即可，支持「添加到主屏幕」和离线使用。

**在线访问（GitHub Pages）：<https://sznhhm.github.io/qsm-recipes/>**

<img src="icons/icon-192.png" alt="今天吃什么应用图标" width="96" />

## 界面预览

| 今天吃什么 | 做法详情 | 菜谱库 |
| --- | --- | --- |
| <img src="screenshots/01-today.png" alt="今天" width="240" /> | <img src="screenshots/02-detail-top.png" alt="做法详情" width="240" /> | <img src="screenshots/04-recipes.png" alt="菜谱库" width="240" /> |

截图是在 390×844 手机视口下用本机 Edge 实际渲染的（2026-12-31）。

## 功能

- **今天**：按当前时间（早/午/晚）展示今天的主推荐，另外两顿作为待选；单餐可「换一换」，或一键换一批。
- **菜谱库**：374 道菜谱，按 10 个分类筛选；支持搜菜名、食材（如「鸡蛋」「番茄」），还有「显示更多」分页。
- **做法详情**：原料/工具可勾选、用量参考、分步骤打卡与进度条、小贴士、跳转原菜谱。
- **我的**：收藏、最近看过、数据来源说明。
- **本地优先**：收藏、今日菜单、最近浏览存在 `localStorage`；Service Worker 缓存外壳、数据和看过的图片，断网也能用。

## 本地预览

在本目录（`outputs/每天吃什么`）运行一个静态文件服务器即可（不要直接双击 `index.html`，`file://` 下无法 fetch 数据）：

```bash
# 方式一：Python
python -m http.server 41730

# 方式二：Node（任选一个已安装的静态服务器）
npx serve .
```

然后打开 <http://localhost:41730/>。手机上测试：电脑和手机连同一 WiFi，用电脑的局域网 IP 访问 `http://<电脑IP>:41730/`。

> 局域网 HTTP 可以正常使用；但要 **安装为 PWA / 离线**，需要 HTTPS（或在 localhost 上调试）。

## 手机安装

| 系统 | 浏览器 | 操作 |
| --- | --- | --- |
| Android | Chrome / Edge | 打开 HTTPS 地址 → 菜单 ⋮ →「添加到主屏幕 / 安装应用」 |
| iOS / iPadOS | Safari | 打开 HTTPS 地址 → 分享 ↑ →「添加到主屏幕」 |
| HarmonyOS | 系统浏览器 | 打开 HTTPS 地址 → 菜单 →「添加至桌面 / 添加到主屏幕」；不同版本菜单名略有差异 |

如果系统浏览器没有「安装」项，也可以先当普通网页用；功能完全一样。

**想生成真正可上架的原生安装包**，需要再封装一层：Android 可用 Capacitor / TWA，iOS 需要 macOS + Xcode，HarmonyOS NEXT 需要 DevEco Studio + ArkWeb / 元服务工程。当前交付的是三端通用的 PWA，不包括 .apk / .ipa / .hap。

## 部署（拿到 HTTPS）

把本目录所有文件原样上传到任意静态托管即可，因全部路径都是相对路径，也支持放在子路径下：

- GitHub Pages（仓库 Pages 设置指向本目录）
- Cloudflare Pages
- Vercel / Netlify
- 自己的 Nginx / 宝塔站点

## 目录

```
每天吃什么/
├── index.html                 外壳与底部导航
├── styles.css                 移动端样式（含安全区、响应式）
├── app.js                     路由、推荐、搜索、收藏、步骤打卡
├── sw.js                      离线缓存
├── manifest.json              PWA 清单
├── icons/                     应用图标
├── data/recipes.json          374 道菜谱（约 1 MB）
├── data/meta.json             数据版本与统计
├── images/                    174 张 WebP 封面
├── ATTRIBUTION.md             来源与数据处理说明
└── LICENSE-HowToCook.txt      原项目 Unlicense
```

## 数据来源

- 上游：<https://github.com/Anduin2017/HowToCook>
- 固定提交：`7263e6ed9a0defd0227151532afbd09a5cffa458`（2026-12-28）
- 许可证：Unlicense
- 共解析 374 道菜（模板已排除），174 道有实拍封面。因为原项目部分旧菜谱没有配图，本应用用分类 emoji 渐变封面兜底。

> 注：上一轮 50 大 GitHub 项目视频的 42:45 字幕与幻灯片里没有菜谱项目；本项目采用 GitHub 上最知名的中文菜谱开源项目 HowToCook 作为数据基础。如果记的是另一个菜谱仓库，告诉我名字即可替换数据层。

## 已知边界

- PWA 的三端「适配」是浏览器层面：Android Chrome、iOS Safari、HarmonyOS 浏览器均可使用并添加到主屏幕；未打包原生安装包、未上架应用商店。
- 实际验证环境是本机 Edge 159（Chromium）的 390×844 手机视口，未在真实 iPhone / 鸿蒙设备上跑过。
- 离线首次安装前需要联网加载一次；Service Worker 只缓存本机看过的菜图，未看过的图断网时显示占位色块。
- 菜谱内容是社区贡献，原文个别有笔误或未闭合括号（例如「乡村啤酒鸭」原料），展示按原文保留，未擅自改写事实。
- 无账号/云同步；数据只在本机浏览器，清理站点数据会丢失收藏。

## 验证记录（2026-12-31）

- 在 Edge 159 无头、**390×844** 手机视口下实际打开并截图：今天 / 菜谱 / 详情 / 我的全部正常渲染，控制台 0 error。
- 自动化交互检查 **21 项全部通过**：换一换与持久化、打开详情、步骤/原料打卡、收藏、餐次选择、搜索、空结果、清空搜索、分类筛选、取消收藏、Service Worker 注册、离线刷新等。
- **374 / 374** 个菜谱详情页全部加载成功，无异常。
- 320 px 窄屏无横向溢出；`Page.getInstallabilityErrors()` 返回空数组。
