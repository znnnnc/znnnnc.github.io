# 圣诞奇妙夜 · 圣诞树留言（网页版 V1.9.1）

🌲 **线上地址：<https://znnnnc.github.io>**

现在打开网站**默认是「雪屋」（小游戏首页）**；想要种树、留言、挂饰、拆信，点右侧金色「📬 留言箱」进入**留言处**（`tree.html`）。两个页面共用同源存档和雪王币。

> ⭐ **给接手的人：先读工作区根目录的 `交接文档.md`**（全局现状、架构、密钥位置、发布流程、测试方法、小程序进度、待打磨清单）。本 README 是总说明 + 每版条目；逐版细节在 `更新日志.md`。
>
> 仓库只是源码和静态页面，不用仓库页面本身当入口，直接开上面的网址。
> 控制台（`admin.html`）是内部工具，不给用户看，网页上也别出现「后台」两个字。

---

> 小程序方向的设计框架见 `小程序设计.md`（《圣诞奇妙夜》/「雪屋奇妙夜」）；备案文案见 `备案填写文案.md`。

## 一、现在长什么样（V1.9.1）

- **首页 `index.html` = 「圣诞奇妙夜」雪屋**（原来的 `game.html`）：
  - 养树：浇水（10 次/天）、施肥（30 雪王币）、成长升级到 100 级、重生（阶级 < 20，+10%/级）
  - 小游戏：接礼物（简单 ×2 / 普通 ×3 / 困难 ×4）、圣诞记忆翻牌（6 / 8 / 10 对）、堆雪人 DIY（14 类部件；雪人展览馆 ≤10、院子 ≤3）
  - 系统：每日任务、每日签到（V1.8.4 改版：7 天 7 种不同礼物/加成，第 7 天「连签之星」限定雪地摆件）、幸运大转盘、背包（30→80 格）、10 只宠物 + 10 类加成、雪人展览馆、5 套场景、成就、声音面板、震动开关、新手教程
  - 右侧竖排入口最上面是**金色 📬 留言箱** → `tree.html`；左上没有返回键
- **留言处 `tree.html`（V1.9 之前叫 `index.html`）**：没树时直接是种树页（名字 / 树名 / 11 种帽子 / 实时预览 / 「种下它」）；有树时是单栏主人页（树 + 树顶装饰 / 设置 / 装扮 / 背景 / 雪地 / 挂饰 / 小铺 / 分享 8 个 chip + 金色「📬 留言箱」弹层：倒计时、开启时间、留言统计、邀请、分享、平安夜的信）；访客页可留言 / 挂饰 / 雪地互动。顶部「‹ 退出」回雪屋；底部有加载进度条。访客与主人页都显示「🕒 最后上线」
  - 留言：文字（200 字）+ 配图（≤1.6MB）+ 挂饰 + 公开 / 仅主人可见 + 匿名；平安夜 20:00 前锁内容；所有人（含树主人）只看到「匿名朋友」，仅控制台可见真名
  - 装饰：树顶 11 种；树形 3、树色 4、彩带 5；背景 5 套；挂饰 26 种手绘卡通 SVG（`ornaments-art.js`）+ 6 限定挂饰；雪地摆设 7 种（`snowfield-art.js` 的 `PROPS`，含连签之星）；雪人会自己散步 / 蹦跳 / 眨眼 / 冒气泡（`snow-lively.js`）
  - 音乐：8 首 Kevin MacLeod（incompetech.com）CC BY 4.0，v5 引擎（每首独立 Audio + blob 预热）；支持我的歌单（本地文件存 IndexedDB / 直链）
  - 分享二维码、保存卡片；设置面板（改名、删除自己的树、管理员入口）
- **`game.html`**：旧链接跳转页（`./` 或 `#/` → `tree.html`）
- **控制台 `admin.html`**：数据看板、所有留言、树管理（改任意树装修 / 删树）、快照与恢复、接口调试

---

## 二、目录

```
web/
  public/          网站源码（index.html=雪屋首页 / tree.html=圣诞树留言处 / game.html=旧链接跳转页 / admin.html / css / js / audio / robots.txt）
  build-static.mjs 把 public 复制成 dist，并生成 404.html 和 .nojekyll
  server.js / data/  本地演示用的 Node 服务器与数据（线上不用）
  dist/            构建产物（部署脚本会生成）
supabase/
  functions/tree/index.ts   线上唯一的后端（Supabase Edge Function，v43）
  functions/site/index.ts   早期尝试（未使用，别当线上）
  schema.sql        trees / messages / visits 建表
scripts/
  deploy.mjs       一键构建 + 发布网站到 GitHub Pages（带版本号会自动存档）
  save-major.mjs / rollback.mjs / preview-deploy.mjs
  update-function.py  推送云函数
  snapshot.py      立刻给数据库打一份快照
  wechat-mcp.mjs   微信开发者工具 MCP 小脚本
_preview/
  tokens.local.json  本地密钥（不上传、别外发、别删）
backup/            每个上线版本的静态快照（v1.0 … v1.9.1，含 zip 和 info）
miniprogram/ cloudfunctions/       早期的小程序原型（未维护，别直接用）
更新日志.md（也在仓库根）· 小程序设计.md / 备案填写文案.md / 交接文档.md（工作区根，本机文档）
```

线上服务：

| 东西 | 在哪 |
| --- | --- |
| 网站 | GitHub Pages，仓库 `znnnnc/znnnnc.github.io` |
| 数据库 / 图片 | Supabase 项目 `eqbutzdxkhcrtpvvszyr`（表：trees / messages / visits / snapshots ...） |
| 后端接口 | 同一个 Supabase 项目的云函数 `tree` |
| 控制台 | `https://znnnnc.github.io/admin.html`（口令在 `_preview/tokens.local.json` 的 `admin.token`） |

---

## 三、怎么改、怎么发

平时该跑的只有这三个：

```powershell
# 1) 改完代码，发网站（会自动换版本号 → 构建 → 原子提交 → 等 Pages 构建 → 自动 tag+backup）
node scripts/deploy.mjs v1.9.2

# 2) 改了云函数才需要跑
python scripts/update-function.py

# 3) 动数据之前，先打快照
python scripts/snapshot.py
```

说明：

- `deploy.mjs` 会先把 `web/public/index.html` 和 `tree.html` 里的 `?v=xxxx` 换成新戳，
  这样手机浏览器和微信不会拿旧的 JS/CSS 缓存（之前"改了没生效"就是这个坑）。
- 发版前**手动**改版本文字：`index.html` / `tree.html` 的 `.ver`（如 V1.9.1）和 `tutorial.js` 的 `VERSION`；deploy 只换 `?v=` 戳、不改版本文字。
- 部署是**一次性原子提交**（Git Trees API 一个 commit 推全部文件），
  不会出现"提交了一半被 Pages 抓起"的半新半旧版本（之前白屏就是这么来的）。
- GitHub Pages 构建偶尔会排队很久，脚本会一直等到 `built`。如果报错就过一会儿再跑一次。
- 本地预览：双击 `启动网页版.cmd`（走本地演示数据，不碰线上）。

---

## 四、数据保护（铁律）

1. **发版只改代码，不碰数据。** 数据库里的树和留言原样保留。
2. **数据库结构只做加法。** 只允许 `create table if not exists`、`add column if not exists`；
   不 `drop table`、`drop column`、`truncate`，不随手 `delete`。
3. **清理数据必须先问。** 就算看着像测试数据，也要先说清楚是哪几条、等主人确认。
4. **动数据之前先快照。**

备份机制：

| 机制 | 说明 |
| --- | --- |
| 每日自动快照 | 每天 03:10 全量存进 `snapshots` 表，保留最近 60 份 |
| 手动快照 | 控制台「立即快照」或 `python scripts/snapshot.py` |
| 导出 / 导入 | 控制台可以导出 JSON 备份，也可以导入合并 |
| 快照恢复 | 控制台「数据库快照」可以点恢复（合并语义，只补不删） |

> 注意：快照是整库的，不能单独救一棵树。删树前想清楚。

---

## 音乐与授权

- 内置曲目在 `web/public/audio/`，来自 Kevin MacLeod（incompetech.com），
  **CC BY 4.0**：使用时必须保留署名。面板底部已经写了署名，别删。
- 用户自己导入的歌单只存在他自己的浏览器里（IndexedDB / localStorage），不上传服务器。
- 以前 WebAudio 现场合成的三首（"自己写的"）已经删掉，不要恢复。
- **别把 v5 音乐引擎改回单个 `<audio>` 换 src，也别改回 WebAudio 全量缓冲**：微信里会只有一首能放 / 一直卡在加载。v5 = 每首一个 Audio 对象 + `warmAll()` blob 预热（详见 `交接文档.md` §4 和 `更新日志.md` 的音乐条目）。

## 管理员入口

- 树页「⚙️ 设置」面板最下面有个「🔧 管理员入口」：输口令 → 存进 sessionStorage → 跳控制台
- 控制台里新增「调试工具 · 接口调试」：选接口、填 JSON、点发送看返回
- 口令不在代码里（前端只看到入口，没口令进不去）；存在 `_preview/tokens.local.json` 的 admin.token
- 云端口令是 Supabase 环境变量 ADMIN_TOKEN

## 五、几个容易踩的坑

- **缓存**：用户说"没变化"时先让他 Ctrl+F5（手机重开页面）；发版必须换 `?v=`。
- **实时同步**：树页每 3 秒（手机 6 秒）静默拉一次状态，控制台改完装修，对方不刷新也会变。
- **手机性能**：现在手机和电脑用的是同一份 CSS（不要再做"手机特供"的削弱，会掉细节）。
  之前那些优化已经全部撤了。
- **匿名留言**：树上只显示「匿名朋友」，树主人也看不到真名；只有控制台里能看到。
  用户能看到的地方**不要提"后台"**。
- **控制台**：`admin.html` 带 noindex，`robots.txt` 屏蔽，网页里没有任何入口链接。

---

## 六、历史

- 早期做过小程序版（`miniprogram/`、`cloudfunctions/`）和"临时公网隧道"（cloudflared），
  现在都不用了，已清理。
- 曾经的 Netlify / Vercel 部署、旧文档、旧压缩包都已删除，以这份说明为准。

## 版本存档规则（大小版本一视同仁）

- **每个上线版本都存死**（大版本、小版本、修订版一样）：git tag（如 v1.8）+ 本地 `backup/<tag>-dist/` + `backup/<tag>-dist.zip` + `backup/<tag>-info.txt`
- 发布：`node scripts/deploy.mjs v1.8` —— Pages 构建成功后自动调用 `scripts/save-major.mjs v1.8` 打 tag、复制 dist、打 zip、写 info
- 手动补存档：`node scripts/save-major.mjs v1.8`（tag 已存在且指向不是当前 main 时会报错，不覆盖已发布的 tag）
- 回滚到某个 tag：`node scripts/rollback.mjs v1.8`

---

## 《圣诞奇妙夜》雪屋（现在的 `index.html`；V1.9 之前叫 `game.html`）

- `web/public/index.html`：雪屋首页（单文件内联 CSS / JS，V1.9 起 = 原 `game.html`），共用 `js/` 里的 scene-art.js、hat-art.js、tree-art.js、ornaments-art.js、snowfield-art.js、music.js、**sfx.js、sound-ui.js、pets-v16.js、pets-lively.js、snowman-gallery.js、snow-lively.js、tutorial.js** 等
- 留言处（`web/public/tree.html` + `js/app.js` + `css/app.css`，V1.9 之前是 `index.html`）V1.6 新增模块：`js/sfx.js`、`js/sound-ui.js`、`js/tutorial.js` + `css/tutorial.css`（统一声音面板与新手教程，两页共用）；`js/pets-v16.js`（`window.PET_PACK` 10 只宠物数据/立绘）、`js/snowman-gallery.js`（`window.SnowGallery` 雪人展览馆）、`js/snowfield-art.js`（14 类雪人部件绘制，接口向后兼容）
- 游戏存档在 localStorage 的 `xmas_v11_state`（雪王币、雪人雪屋 `snowlist`、摆设 `props`、限定挂饰 `limitedOrns`、**雪人展览馆 `snowgallery`（≤10，`[{id,n,c,at}]`）** 等）；主站和游戏同源，主站读它来判断限定挂饰是否解锁
- 图标 / 声音：`xmas_sfx_muted`（音效开关，V1.6 起统一面板写入；旧 `sfxOn` 只迁移一次）、`xmas_music_muted_v3`、`xmas_music_volume_v1`；教程首访标记 `xmas_tutorial_seen_v16:home` / `:game`；主站雪屋拖动位置 `xmas_hut_pos_v16`
- 内测发布：`node scripts/preview-deploy.mjs v16` → `https://znnnnc.github.io/preview/v16/`（只发子目录，不动主站根目录）；上一版 `preview/v15/`
- 雪地云端数据：`trees.extras` = `{ sf:[…最多 6 样 snowman/prop], c:{ball,cocoa,fw,wish}, at:{…}, hang:[…主人无留言挂饰 key，最多 14] }`；云函数 action `snowfield`（树主人布置）/ `interact`（任何人互动，kind=ball|cocoa|wish，旧 fw 兼容）/ **`hang`（V1.6，树主人设置无留言挂饰；公开的 `ornaments` 末尾追加 `{id:'hang-i', key, ornament:key, name:''}`，与留言挂饰共用 14 个树位并优先给留言）**；云函数版本 **v40**（改前快照 #26）
- V1.6 云函数 action 清单变化：`hang` 新增；`interact` 新增 `wish`；`api.js` 对应 `Store.setHang` / `Store.wish`
- V1.6 内测已验证：`node web/build-static.mjs` → 本地 `web/dist` 回归（`_tmp/qa-cdp.mjs`，报告 `_tmp/v16-qa-report.md`）

- V1.6 修订：主站顶栏 `#coinPill` 显示雪王币余额（读 `xmas_v11_state.coins`，点它进雪屋）；**留言处小铺只卖留言处用品（雪地摆设 + 限定挂饰），雪屋「❄ 雪堆 · 商店（种树页）」只卖雪屋升级 / 盲盒 / 特效 / 宠物**，两边共用同一个雪王币钱包；旧名「雪地小铺」已全部改为「留言处小铺」。

## V1.7（2026-12-15，正式上线）

- **雪屋与交互**：点小雪屋进入更快；商店买完停在原地不跳顶；按钮 / 弹层响应更跟手；关卡里去掉雪人展览馆入口，改为主场景顶部「🏛️ 雪人展览馆」按钮（玩法不变）。
- **独立入口**：每日任务、每日签到、背包、幸运转盘都从关卡 / 商店里独立出来，在雪屋主场景直接点。
- **背包**：雪屋主场景独立入口；可卖重复物（原价 30%）、扩容（30 格起，500 币起每格 +100，最多 100 格）、打开盲盒、同款宠物升星。
- **幸运转盘**：原盲盒改为独立转盘，80 雪王币转一次，点转盘转圈出结果（直接得挂饰 / 宠物 / 特效 / 雪王币，或转到「盲盒」）；转到盲盒先进背包，**必须去背包点「打开盲盒」才开奖**（仍按原概率池）。
- **浇水**：每天总共 10 次，重生 / 换阶级不重置，跨天 0 点恢复。
- **声音**：右上角 🔊 打开声音面板——背景音乐开关 + 音量 + 曲目选择（8 首内置圣诞歌，点哪首放哪首）；音效开关 + 每个音效单独调节音量（点击 / 金币 / 浇水 / 施肥 / 升级 / 成就 / 放置 / 许愿等）。
- **宠物**：会散步、蹦跳、坐下打盹、看向点击处，点它会有回应（爱心等），不再只是左右来回走。
- **教程 / 文档**：`web/public/js/tutorial.js` 升到 1.7（仍 5 组，共 37 节：雪屋组新增「背包」，原「盲盒」改为「幸运转盘 & 盲盒」，同步浇水 / 签到 / 展览馆 / 声音 / 宠物 / 商店不跳顶等文案）；首访标记沿用 `xmas_tutorial_seen_v16:home` / `:game`；`更新日志.md` 追加「V1.7（2026-12-15，正式上线）」。
- 已构建并发布内测：`node web/build-static.mjs` → `node scripts/preview-deploy.mjs v17`（commit `5da5a82`）；旧链接 `preview/v16/` 也同步到同一版（commit `933fd17`）；内测地址：https://znnnnc.github.io/preview/v17/ · 雪屋/游戏：https://znnnnc.github.io/preview/v17/game.html；随后已**正式上线主站**：`node scripts/deploy.mjs` → commit `9d3dcbf`，版本标记 `V1.7`，主站 https://znnnnc.github.io/ 已是 V1.7（`preview/v17/`、`preview/v16/` 保留）


## V1.7.1 / V1.7.2（2026-12-15 夜，手机打开慢专项 · 已上线主站）

- 首屏只同步加载 7 个核心文件（index.html + app.css + cloud-config / music / sfx / ornaments-art / api / app）；**tutorial.js、tutorial.css、sound-ui.js、snowfield-art.js、qrcode.js 全部改为按需 / 后台加载**，清单在 `index.html` 底部 `<script type="application/json" id="lazyScripts">`，由 `app.js` 的 `ensureLazy(name)` 加载（`lazyUrl / loadScriptOnce / loadTutorialCss / afterWindowLoad`）。`deploy.mjs` 的 `?v=` 替换会一并更新 JSON 里的版本号。
- 首屏缓存：`localStorage['xmas_tree_cache_v1:<树id>']`（`readTreeCache / writeTreeCache / dropTreeCache / payloadSig / userIsEditing`，app.js「V1.7.1：首屏缓存」段）。已揭晓（revealed）或 >180KB 的 payload 不缓存；7 天过期；删除树时 drop。
- 云函数 `tree`：`stats` 与 `messages` 并行查询（v41，`python scripts/update-function.py`）；`api.js` 的 `cloudRequest(path, options, attempt)` 增加 15s AbortController 超时 + 只读请求失败重试一次 + `withTimeout(init,6000)` / 中文错误提示。
- `music.js`：**不要在打开页面时下歌**。`init()` 只恢复曲目 + 读自定义歌单；第一次 `pointerdown/keydown`（捕获阶段）或 window load 后 4 秒才 `getPlayer(current())` 准备当前一首；`startWarmAll()` 在 `play()` 成功后晚 3 秒才开始下其余 7 首（`saveData` 时跳过）。改前每次打开都会下当前歌 + 1.2 秒后后台下全部 8 首（~14.5MB）。
- 雪屋预热（`scheduleGameWarm` / `bindGameWarmTriggers`）：load 后 6 秒再预热；首次点按后 900ms 再 `warmGameAssets(true)`。
- 发布：V1.7.1 `node scripts/deploy.mjs` → commit `58ae89a`（`?v=mxovjpvu`）；V1.7.2 `node scripts/deploy.mjs` → commit `a3aab17`（`?v=mxovs33g`）；云函数 v41。
- 本地回归：`_tmp/lead_v171_e2e.mjs` 21/21 PASS；`_tmp/music_defer_test.mjs` 通过（load 后 2.5s 内 0 个 MP3 请求；load+4.0s 才开始下当前一首；点击后 1.8s 内 playing=true；之后才后台下其余 7 首）。


## V1.7.3（2026-12-16，难度选择并入「接礼物」· 已上线主站）

- `web/public/game.html`：`showLevels()` 去掉难度区块（不再有 `[data-diff]`）；`DIFFS` 仍保留。新增 `ciRender()` / `startCatch()`；`openCatch()` 改为先显示 `#catchIntro`（`.ci-diffs` 3 个 `data-cidiff` 按钮、`#ciNote`、`#catchStart`、`#catchIntroExit`），`startCatch()` 开局时把 `G.diff = S.difficulty`；局内 `DIFFS[G.diff]` 决定速度 / 掉落 / 炸弹、倍率、暂停信息与 hardBest；`catchAgain` 改为 `openCatch()`（回到难度选择）。
- `web/public/js/tutorial.js`：「进入 / 选难度 / 开始接礼物」三条文案改为「难度在接礼物游戏自己的开始界面里选；堆雪人没有难度」。
- 发布：`node scripts/deploy.mjs`（见本次 commit）。


## V1.8（2026-12-16，正式上线 · 圣诞记忆翻牌）

- **新增小游戏「🃏 圣诞记忆翻牌」**：只改 `web/public/game.html`（t5 修复后 3748 行，保持 CRLF；顶栏版本徽标 `.brand .ver` 在第 731 行为「**V1.8**」），三段内联代码均带 `V1.8：圣诞记忆翻牌` 锚点：
  - CSS `/* ===== V1.8：圣诞记忆翻牌 ===== */`（第 575 行起，插在「多端适配」前）：`.memgame / .mem-top / .mem-hud / .mem-board-wrap / .mem-board（4 列 × var(--mem-rows)，max-width 540 / max-height 680）/ .mem-card / .mem-inner（3D rotateY）/ .mem-back / .mem-front / .is-flipped / .is-matched / .is-wrong / .is-justmatched / .mem-msg / .mem-over / .mem-over-in / .mem-res-row / .mem-sfx-row / .mem-switch`、keyframes `memLow / memMatchedPulse / memMatchFlash / memShake / memMsg`、360px 媒体查询与 `prefers-reduced-motion`。
  - HTML `<div class="memgame hidden" id="memGame">`（第 889 行起，插在 `#sgModal` 前）：返回 ← / ⚙、HUD（`time / pairs / miss / combo`）、`#memBoard`、`#memMsg`、`#memIntro`（3 难度 + 说明 + 开始翻牌 + 回去）、`#memPauseOver`（游戏中「已暂停」：继续游戏 / 重新开始本局 / 退出本局（不算成绩）；开始界面与结算界面「设置」：关闭 / 回去；三处都带音效开关）、`#memOver`（标题 + 明细 + 再来一局 + 回去）。
  - JS `// ========== V1.8：圣诞记忆翻牌 ==========`（第 2655 行起，插在 `catchIntroExit` 绑定后）：`MEM_DIFFS / MEM_FALLBACK / MEM_BACK_SVG`、状态 `M`、Fisher-Yates 洗牌、`ORNAMENT_ART` 随机不重复正面（缺资源降级 emoji）、点击翻牌（`lock` 防第 3 张、配对发光 + `sfx`、失误翻回 + `combo` 清零）、倒计时与配对 / 过关判定（开始翻牌后才走，暂停冻结）、过关与超时结算、暂停 / 重开 / 退出、`visibilitychange` 自动暂停。
- **入口**：`showLevels()` 的 hub 新增第 3 个按钮 `data-hub="memory"`，顺序 接礼物 → 堆雪人 → 记忆翻牌；关卡页仍无每日任务 / 签到 / 展览馆入口。
- **暂停 / 设置（`#memPauseOver`，`memOpenPause()` 按 `M.state` 切换文案）**：游戏中点右上角「⚙」→「已暂停」，显示剩余秒数、已配对 / 总对数、本局难度，倒计时与配对 / 过关判定冻结（`memFreezeTimers` / `memResumeTimers`），按钮「继续游戏」「重新开始本局」（重新发牌，不结算不算成绩）「退出本局（不算成绩）」（不结算，回关卡）；开始界面点「⚙」→「设置」显示「当前难度：…」，结算界面点「⚙」→「设置」显示「本局难度：…」（均为 对数 · 秒数 · 每对币数），两种都只有「关闭」「回去」（`memRestart` 隐藏，不再出现「继续游戏」「退出本局（不算成绩）」——t5 审查 F3）；三处都有「🔊 音效」开关（与统一声音面板 / `S.sfxOn` / `localStorage` 同步）；切后台自动暂停。
- **难度（`MEM_DIFFS`）**：`easy { pairs 6, rows 3, time 50, mult 2, perPair 6, clearBonus 20, perfectBonus 20 }`、`normal { 8, 4, 70, 3, 9, 30, 30 }`、`hard { 10, 5, 95, 4, 12, 40, 40 }`；满分 76 / 132 / 200 雪王币；每对 = 3 币 × 倍率；难度在记忆翻牌自己的开始界面选，存 `S.memDiff`（与接礼物的 `S.difficulty` 独立）。
- **存档**：`xmas_v11_state` 新增 `memDiff: 'normal'` 与 `mem: { plays, wins, perfect, pairs, maxCombo, clears: { easy, normal, hard }, bestTime: { easy, normal, hard } }`；加载旧存档时自动补默认值。
- **每日任务 `DAILY_TASKS`**（第 1293 行起，现 6 项）：新增 `{ id: 'memory', name: '玩 1 局记忆翻牌', goal: 1, reward: 25 }`；`memFinish()` 结算后 `bumpDaily('memory')`（过关或时间到都算，重开 / 退出不算）。
- **成就 `ACH_LIST`（8 个）**：`mem1` 记忆新手（完成 1 局，+20）、`mem10` 记忆好手（累计 10 局，+60）、`memnormal` 普通通关（+40）、`memhard` 困难全清（+100）、`memperfect` 过目不忘（零失误通关 1 次，+50）、`memcombo` 连对达人（单局最高连对达到 5 对，+50）、`mempairs` 百对纪念（累计配对 100 对，+80）、`memfast` 闪电记忆（简单 ≤25 秒通关，+40）。
- **调试句柄**：`window.__xmasV14.mem = { state, M, DIFFS, S, open, start, pause, resume, exit }`（第 3711 行挂在 `window.__xmasV14` 上；`state()` 返回 `state / paused / lock / diff / memDiff / rem / elapsed / matched / misses / combo / maxCombo / totalPairs / lockPending / lockRemain / winPending / winRemain / cards`）；卡牌带 `data-idx` / `data-key`。
- **教程 / 文档**：`web/public/js/tutorial.js` 升到 1.8（5 组 38 节，雪屋组新增「圣诞记忆翻牌（V1.8 新）」一节，位于「堆雪人：滚 3 个球拿评分」（`b-snow`）与「雪人 DIY：从眼睛到配饰」（`b-diy`）之间（`b-memory`）；同步「关卡三个小游戏」「每日任务 6 项」「成就范围」「雪王币来源」）；`更新日志.md` 追加「V1.8 · 2026-12-16：圣诞记忆翻牌（正式上线）」。
- **上线记录**：先在 `preview/v18/` 内测并把关（commit `5044040`，线上复核 41 PASS / 0 FAIL），随后用 `node scripts/deploy.mjs v1.8` 正式发布主站（commit `549fe79`），自动存档 tag `v1.8` + `backup/v1.8-dist/` + `backup/v1.8-dist.zip` + `backup/v1.8-info.txt`。

## V1.8.1（2026-12-16，正式上线 · 奖励重新平衡 + 宠物加成重新分工）

- **记忆翻牌奖励**（`game.html` `MEM_DIFFS`）：`easy { perPair 50, clearBonus 150, perfectBonus 150 }` 满分 600、`normal { 75, 250, 250 }` 满分 1100、`hard { 100, 350, 350 }` 满分 1700（原 76 / 132 / 200）。`mult` 仅保留作参考。
- **新增加成类型**（`pets-v16.js` `BONUS_TYPES`）：`snowCoins` 堆雪人雪王币、`memCoins` 记忆翻牌雪王币（`memFinish`: `total = base + round(base * pct / 100)`，结算表新增「宠物加成」行）、`memTime` 记忆翻牌时间（`memTimeSec(D) = round(D.time * (1 + petPct('memTime') / 100), 0.1)`，用于 `memStart` / `memPaintHud` / 超时上限 / `memFinish` 的 usedSec / 暂停信息）。
- **宠物分工**（10 只各管一项）：snowman→snowCoins；deer→catchScore；penguin→fertGain；bunny→waterGain；gingerbread→memCoins；fox→memTime；hedgehog→dailyBonus；owl→boxPetLuck；snowleopard→catchCoins（保留）；snowelf→growAll。接礼物相关从 5 只缩到 2 只。`pets-v16.js` `VERSION` 1.8.1；`tutorial.js` `VERSION` 1.8.1 同步数值。
- `game.html` 顶栏徽标 `V1.8.1`。
- 细节：难度按钮的秒数也随小狐狸的加时更新（62 / 86.8 / 117.8 秒）；雪人打扮页标题固定一行；本地 36/36 回归全过。
- 发布：`node scripts/deploy.mjs v1.8.1` → commit `3c137d65ac494fa952a456e996ae8f8e19717f7e`（短 `3c137d6`）；自动存档 tag `v1.8.1` + `backup/v1.8.1-dist/` + zip + info。

## V1.8.2（2026-12-16，正式上线 · 背包装格 + 面板可拖动 + 商店宠物全动 + 重生独立）

- **背包装格**（`web/public/game.html`）：`openBagPanel` 改成按总格数渲染 `.bag-scroll > .bag-grid` 的固定格位（空格 `.bag-item.bag-empty` 带「＋ 空」）；格子超过 40 个加 `.bag-dense`（5 列），超过 64 个再加 `.bag-xl`（6 列）；`.bag-scroll{max-height:42vh;overflow-y:auto}` 内部滑动并保留滚动位置。
- **面板拖动关闭**：`#sheet .sheet-card` 顶部新增 `.sheet-grip`（`bindSheetDrag()`）；按住 `.sheet-grip` 或 `.sheet-head`（排除 `.sheet-close`）往下拖：位移 ≥6px 且纵向为主进入拖动，`dy>96` 或（`dy>28` 且速度 >0.55 px/ms）松手 `closeSheet()`，轻点 / 小幅拖动不误关。
- **商店 10 只宠物全动**：`game.html` CSS 为 gingerbread（gbBounce / gbArmL·R）、fox（fxProwl / fx-tail）、hedgehog（hdTotter / hd-apple）、owl（owlSway / owlFlap）、snowleopard（slProwl / sl-tail）、snowelf（seFloat / se-star）补上动画；`pets-v16.js` 的 art 里给对应部件加了 class 包裹（`.gb-arm`、`.fx-tail`、`.hd-apple`、`.owl-wings`、`.sl-tail`、`.se-star`、各 `-eyes`）。
- **重生独立**：商店里移除重生卡片；`#sideEntries` 新增 `#rebirthEntry`（♻️ 重生）→ `showRebirth()` 面板（条件：圣诞树等级 100 / 雪屋等级 10 / 当前阶级 < 20；`#rebirthBtn` → `doRebirth()`）；`window.__xmasV14.showRebirth`。
- **教程**：`tutorial.js` `VERSION` → 1.8.2；重生入口、背包格子、面板拖动关闭、侧栏入口说明更新。
- **回归**：本地无头 Edge 29/29 PASS（徽标 / 5 个侧栏入口 / 拖动位移·关闭·小拖动不关·拖标题 / 商店无重生 / 10 宠动画 / 重生面板与执行 / 空背包 30 格 / 有物 5 件仍 30 格 / 卖出与滚动保持 / cap 50 五列 / cap 80 六列 / 扩容 / 0 报错）。
- **发布**：`node scripts/deploy.mjs v1.8.2` → commit `8ae94a0778ec54b4188401d475f576fcdca898e2`（短 `8ae94a0`）；自动存档 tag `v1.8.2` + `backup/v1.8.2-dist/` + `backup/v1.8.2-dist.zip` + `backup/v1.8.2-info.txt`。

## V1.8.3（2026-12-16，正式上线 · 雪人换装新界面 + 入口可拖动 + 震动反馈）

- **雪人 DIY 新布局**（`web/public/game.html` `sdRender()`，原「V1.6 DIY 增强」的 14 类不变）：`.sd-body`（`height: min(30vh, 250px)`）左栏 `.sd-tabs`（竖排 14 类，可滚），右栏 `.sd-opts`（3 列 grid，可滚）里每项是 `.sd-opt > canvas.sd-thumb + span.sd-opt-nm`；`sdThumbs()` 用临时 360×480 画布逐个 `SNOWFIELD_ART.drawSnowman(c2)` 后按 `SD_CROP` 的部位裁切画到缩略图；点分类换列表、点卡片更新 `SD.cfg[SD.tab]` 并保留 `scrollTop`、选中卡片自动滚进视野；`sdSizeCanvas()` 增加「按舞台剩余高度收窄画布宽度」（`widthCap = min(base, (stageH-10)*0.75)`），修复加高面板后雪人盖住分数条的问题。
- **入口拖动**：`ENTRY_POS_KEY = 'xmas_v11_entry_pos_v1'`；`entryPosAll / entryClamp / entryApplyPos / entrySavePos / initEntryDrag`，对 `#santaBtn` 与 `#snowpileBtn` 初始化；`pointerdown/move/up` + `setPointerCapture`，位移 ≥6px 才算拖动，`touch-action:none`；拖动后 600ms 内的 click 被捕获阶段拦下，不误触；位置按屏幕比例存储，`resize` 时夹回屏幕内；三个 `.entry` 的布局不变。
- **震动 + 设置**：`S.vibeOn`（默认 true，旧存档自动补）；`vibeOn() / vibe(pattern) / paintVibeUI() / setVibeOn(on)`（`navigator.vibrate`，开关存 `xmas_v11_state`，save quiet）；触发点：water/fert(12)、checkLevelUp(18)、announceAch(25)、doRebirth([30,40,60])、openBagBox(25)、转盘结果(28)、bombHit(60)、接礼物接到(8)、记忆配对(12)/配错(35)、memFinish(win?30:15)、snowFinish(perfect?30:12)；`memOpenPause` 与 catch `pauseGame` 里 `paintVibeUI()`；`#memVibeBtn`、`#catchVibeBtn` 绑定 `setVibeOn(!vibeOn())`。顶栏新增 `#settingsBtn`（⚙️）→ `openSettings()`：`.set-row` 里 `#setVibeBtn/#setVibeTxt` + `#setSoundBtn`（closeSheet → `SoundCenter.open()`）+ `#setTutBtn`（closeSheet → `XmasTutorial.open()`）；`</style>` 前新增 `.set-row` 等 CSS。
- **教程**：`tutorial.js` `VERSION` → 1.8.3；`b-enter` 加「入口可拖动（V1.8.3）」步；`b-diy` lead/step 改为左分类右图卡说明；`e-sound` tips 加「震动开关（V1.8.3）」。
- **回归**：本地无头 Edge 39/39 PASS（设置面板 / 震动开关与持久化 / 关震动后不震 / 浇水·施肥会震 / 设置里打开声音面板与教程 / 新布局左右分栏·14 类左栏可滚·右侧图卡有内容·帽子列表可滚·选卡更新·滚动保持 / 圣诞老人与雪堆拖动·位置记住·不误触 / 点按仍可打开 / 0 异常）。
- **发布**：`node scripts/deploy.mjs v1.8.3` → commit `5b8da6774dd65e0a4663be2c7a4c3253f11b6a6c`（短 `5b8da67`）；自动存档 tag `v1.8.3` + `backup/v1.8.3-dist/` + `backup/v1.8.3-dist.zip` + `backup/v1.8.3-info.txt`。


## V1.8.4（2026-12-16，正式上线 · 每日签到改版 + 连签之星限定雪地摆件）

- **签到改版**（`web/public/game.html`）：旧金币数组 `SIGN_REWARDS` → `SIGN_GIFTS`（7 条 `{k, name, ico, tip}`：box/water/time/fert/aim/coin/star）；`S.signin` 增 `buff`（`{d, k}`，`signBuff(k)` 只认当天）；`showSignin()` / `signClaimNow()` 重写：第 7 天 star → `S.props.push('signstar')`（已拥有改送 box）、water → 今日 `waterLimit()+3`、time → `memTimeSec()+15`、fert → `fertGain()×1.5`、aim → `endCatch` 的 `effScore + 10`（写 catchRes/catchSub 加成文字）、coin → `signCoinMult()` 1.25 作用于 `endCatch` 的 `gain`、`memFinish()` 新「签到加成」行、`snowFinish()` 的 coins；签到不再 `S.coins +=`。面板：每格 `.sico` 图标 / `.sign-final` 第 7 天整行金卡 / 已签无 claim 按钮改为绿字「✓ 今天已签到」/ `.sign-buff` 今日生效行。
- **连签之星**：`js/snowfield-art.js` 新增 `P.signstar` 与 `PROPS` 项 `{key:'signstar', name:'连签之星', exclusive:true, price:0}`；主站 `js/app.js` `shopBody` 过滤 `p.exclusive`；`sfLib()` 从 `gameStateRaw().props` 自动读新 prop；云函数 `supabase/functions/tree/index.ts` `SNOW_PROPS` 加 `signstar` → v42。
- **接礼物结算换行**：`endCatch` 的 `catchRes` 改 innerHTML，加成时插 `<br><span class="catch-res2">加成后 X 分</span>`；`.catch-over h2/p` 加 `max-width:100%`、`padding`、居中 `line-height`；`ciRender` 的 `ciNote` 追加 `signBuff('aim')/signBuff('coin')` 提示。
- **教程**：`tutorial.js` `VERSION` → 1.8.4；`b-signin` 重写（7 天礼物表、今日生效、连签之星、重复送盲盒、背包满格提示）；`b-enter` / `c-spend` 等同步。顶栏 `.ver` → `V1.8.4`。
- **回归 / 发布**：本地无头 Edge 39/39 PASS（见 更新日志 V1.8.4）；`node scripts/deploy.mjs v1.8.4` → commit `c6897e4c6971aec1ee1b1b72f47dcf0b1ae3caf7`（短 `c6897e4`）；tag `v1.8.4` + backup。


## V1.8.5（2026-12-16，bug 修复）

- `web/public/js/app.js`：新增 `refreshAfterGameReturn()`（`updateCoinPill` → `refreshSnowPlay` → 打开中的 `#sfPanelBody` / `#shopBody` / `#hangBody` 各自 refresh → `applyScene`）；`boot()` 里的 `pageshow` / `focus` / `storage`（`xmas_v11_state`）/ `visibilitychange` 事件改为调用它（原来只调 `updateCoinPill`）。
- `refreshSfPanel()` / `refreshShopBody()` / `refreshHangPanel()` 加内容签名去重（`_sfHtml` / `_shopHtml` / `_hangHtml`），内容没变不重建 DOM。
- `doPlay()` 的 `playBusy` 冷却提示：`雪球还没落地，慢一点～` → `别急，上一份心意还在路上～`。
- `game.html` 顶栏 `.ver` → `V1.8.5`（`tutorial.js` VERSION 未变 1.8.4，教程文案未改）。
- 发布：`node scripts/deploy.mjs v1.8.5` → commit d07a00b；tag v1.8.5 + backup。


## V1.8.6（2026-12-16，每棵树加「最后上线时间」）

- 数据库 `trees.last_seen_at bigint not null default 0`（快照 #27）；现有 18 棵树回填：`visits` 里带 `?owner=` 的最后一次主人访问时间，否则创建时间。
- 云函数 `tree` v43：`touchOwnerSeen(tree, now)`（60 秒节流），`tree` 与 `state` 路由在 owner token 匹配时调用；`publicTree` 新增 `lastSeenAt`；`admin_trees` / `admin` topTrees 带 `last_seen_at` / `lastSeenAt`。
- 主站：`app.js` `lastSeenLine(tree)` → `.hero-seen`「🕒 最后上线：…」（主人页 / 访客页都显示，title 为精确时间）；3 秒轮询里同步这行字；`app.css` `.hero-seen`。
- 控制台 `admin.html`：树列表每棵树一行「🕒 最后上线 …」，树管理下拉同样带「· 最后上线 …」。
- 发布：`node scripts/deploy.mjs v1.8.6` → commit b7a3cb7；tag v1.8.6 + backup。


## V1.8.7（2026-12-16，雪人动起来）

- 新增 `web/public/js/snow-lively.js`（`window.SnowLively`，V1.8.7）：主站树页雪地 `.snowfield .sf-man`、雪屋院子 `.yard-snow`、雪人展览馆 `.sg-canvas` 三处雪人都会「呼吸 + 随机动作（hop/sway/leanL/leanR/stretch/nod）+ 眨眼 + 小气泡」；点一下会开心蹦跳、冒爱心并 `sfx('pop')`，旁边 1–2 个邻居跟着动；尊重 `prefers-reduced-motion`，`document.hidden` 时暂停。
- `snowfield-art.js`：`drawSnowman(canvas, cfg, pose)` 新增 `pose`（`{blink:true}` 闭眼；墨镜眼不眨）；`app.js` `ensureLazy` 加 `snowlively` 链、`snowfieldHtml`/`mountSnowfield` 挂载；`index.html` lazyScripts 注册；`game.html` 引入脚本并给 `renderYard` / `refreshGallery` 挂载。
- `tutorial.js` VERSION 1.8.7 + 雪地 / 院子 / 看馆藏 文案；`game.html` `.ver` → V1.8.7。
- 发布：`node scripts/deploy.mjs v1.8.7` → commit 764a200369157954fedc2956c9c14d7454b8d94f（短 `764a200`）；tag `v1.8.7` + backup；无数据库 / 云函数改动。


## V1.8.8（2026-12-16，雪人会散步 + 修底部按钮弹回顶部）

- `web/public/js/snow-lively.js`（VERSION 1.8.8）：主站树页雪地 `.snowfield .sf-man` 与雪屋院子 `#snowyard .yard-snow` 的雪人会自己左右散步（每 1.8–5.6 秒决定一次：附近 / 回原位附近 / 全范围随机；速度 18–30 px/s，一次 ≤6.5 秒），走路时 `sl-walk` 摇摆、`.sl-flip > canvas { scale: -1 1 }` 转身；选点避开其他雪人（一个身位 + 2px，拥挤时自适应），没空位就歇；正在走时不做原地小动作；`getState()` 增 `walkers`/`walking`；resize / orientationchange 重新量；`prefers-reduced-motion` 不走路。展览馆卡片仍只原地动画。
- `web/public/js/app.js`：`focusout` 里删掉 `window.scrollTo(0, 0)`（只保留 `fixViewportHeight()`）——修复点底部按钮后页面被弹回顶部。
- `tutorial.js` VERSION 1.8.8 + 雪地 / 院子「雪人也散步（V1.8.8）」文案；`game.html` `.ver` → V1.8.8。
- 回归：本地无头 Edge 散步 / 间距 / 展览馆 / 真实点击滚动全 PASS（详见 更新日志 V1.8.8）。
- 发布：`node scripts/deploy.mjs v1.8.8` → commit 2d70d8be15d175118562c3d4613dfa791a65240e（短 `2d70d8b`）；tag `v1.8.8` + backup；无数据库 / 云函数改动。


## V1.9（2026-12-16，打开网站默认就是雪屋；留言箱单独进圣诞树留言）

- **首页与留言处对调**：`web/public/index.html` 现在是「圣诞奇妙夜」雪屋（原 `game.html` 全部内容，`.ver` → V1.9）；原来的圣诞树留言页整体搬到 `web/public/tree.html`（hash 路由 `#/`、`#/t/<id>`、`#/about` 不变）；旧 `game.html` 改为跳转页（`location.replace('./' + location.search + location.hash)` + meta refresh + 「点这里进入」链接）。（之前各版写「`game.html`」的地方，现在指 `index.html`。）
- **雪屋 → 留言箱**：雪屋右侧快捷入口最上面新增金色圆按钮 `#mailboxEntry`（`.side-entry-mail`），底部 dock 第一个按钮 `#msgBtn`（没种树时原本的「留言」按钮也统一叫「留言箱」）→ `goMailbox()` → `./tree.html`。雪屋左上角 `‹`（`#backBtn`）：有上一页 `history.back()`，没有上一页则回 `./tree.html`。
- **留言处（tree.html）**：无树时直接是种树页 `plantPageHtml()`（「种一棵只属于你的圣诞树」+ 实时预览树，选帽即换 + 你的名字 / 给树起个名字（选填）/ 11 种帽子 / 「种下它」；`welcomeHtml()` 与 `openPlantPanel()` 已删除）；主人页单栏 `.owner-main`，功能 chip 下面是金色小按钮「📬 留言箱」（`.mailbox-btn`，有留言显示条数）→ 弹层 `mailboxPanelHtml()`（倒计时 / 留言统计 / 邀请 / 分享 / 到点后的「平安夜的信」），开着时 `refreshOpenMailbox()` 原地更新。`app.js`：`view.plant` / `freshPlantState()` / `bindPlantPage()` / `pickPlantHat()` / `focusPlantName()` / `doPlant()` / `mailboxPanelHtml()` / `openMailboxPanel()` / `refreshOpenMailbox()`；点击处理 `[data-plant-hat]`、`plant-submit`、`open-mailbox`。`app.css` 末尾追加 V1.9 样式。
- **留言处 → 雪屋**：`gameEntryUrl()` 改为 `./?v=<stamp>#scene=<sc>`，左下角小屋 `.game-entry`、顶栏金币胶囊 `#coinPill`、`app.js` 里 3 处「去雪屋」链接都指向 `./`；`shareUrl()` 改为 `.../tree.html#/t/<id>`；`warmGameAssets` 的预取地址 `./?v=<stamp>`（`hash` 识别 `/(game\.html|\.\/\?v=)/i`）。
- **旧链接兼容**：`index.html` 的 `<head>` 内联脚本：`location.hash` 以 `#/` 开头（`#/t/<id>`、`#/about` 等）→ `location.replace('./tree.html' + location.search + hash)`；并监听 `hashchange`（已经在雪屋页时改 hash 也会转）。`#scene=...` 不受影响。实测 `/#/about` → `tree.html` 并自动弹出教程（沿用 V1.6 逻辑）；`/#/t/<id>` → `tree.html#/t/<id>?owner=...`（本机有 owner token 时自动升级为主人视图）。
- **构建/部署**：`scripts/deploy.mjs` 的 `?v=` 重写扩到 `['index.html', 'tree.html']`；`web/build-static.mjs` 的 404.html 仍是 index.html 的副本。`tutorial.js` VERSION 1.9.0（入口 / 雪屋 / 种树 / 留言章节文案改写，全文「主站」→「留言处」）。
- 回归（本地 headless Edge 390×844，本地演示模式，35/35 PASS、0 JS 报错）：清空 localStorage 打开 `/` → 雪屋；`#mailboxEntry` / `#msgBtn` 可见；点留言箱 → `/tree.html` 种树页 → 填名/树名/选帽种下 → 主人页（`.mailbox-btn`）；留言箱弹层正常且邀请链接 `http://127.0.0.1:8765/tree.html#/t/<id>`；关弹层后真实鼠标点左下角雪屋 → 回 `/`；雪屋 dock 留言箱 → 回 `/tree.html` 主人页；`/#/about`（同文档 hashchange 与直接加载）→ tree.html 教程；`/#/t/<id>` → `/tree.html#/t/<id>`；`/game.html?scene=night` → `/?scene=night`；`/game.html#scene=aurora` → `/#scene=aurora`；`/?scene=snow#scene=snow` 不误跳；再刷新 `/` 仍停在雪屋。线上复核通过。
- 发布：`node scripts/deploy.mjs` → commit `7147e8e95bb8b1e8e280b89ecfc0494a32ec19dd`（短 `7147e8e`）；tag `v1.9` + `backup/v1.9-dist` + zip + info。无数据库 / 云函数改动；小程序未上线。

## V1.9.1（2026-12-16，雪屋首页体验打磨 + 留言处加载进度条）

- **雪屋首页 `index.html`**：删掉左上角 `#backBtn`（`.nav-back` CSS、`backBtn.onclick` 绑定一并删）；只保留金色 `#mailboxEntry` 入口去留言处（dock 里的 `#msgBtn` 也删了）。
- **留言处 `tree.html`**：顶栏左侧 `#exitBtn.exit-btn`（「‹ 退出」，`href="./"`）回雪屋。
- **预热 / 更快**：`index.html` 里 `warmMailboxAssets()`（`requestIdleCallback` timeout 2500 或首屏后延迟；首次 `pointerdown/keydown/touchstart` 或 hover 留言箱触发；`fetch` 进 HTTP 缓存；saveData / 2g / 离线跳过）预取 tree.html + app.css/cloud-config.js/music.js/sfx.js/ornaments-art.js/api.js/app.js 共 8 个；云模式 `mailboxWarmTreeData()` 延迟 1600ms 预取「我的最新一棵树」写 `xmas_tree_cache_v1:<id>`；app.js loadRoute 缓存优先渲染调整。
- **进度条**：`tree.html` 底部 `#loadbar.loadbar`（`#lbTxt` / `#lbPct` / `#lbFill`），内联脚本 0→7–19% 左右（计时器节流时直接跳 100），`boot()` 24%，`loadRoute()` 45%，`refreshTree()` 86%，完成 100%「打开啦」→ `is-done` → `is-hidden`；加载时只显示「正在打开留言箱…」。
- **版本**：`.ver` V1.9.1（index.html、tree.html）；`tutorial.js` VERSION `1.9.1`，相关文案更新。
- 验证：本地 390×844 headless Edge 演示模式：t1 5/5、t2 9/9、t4 8/8、t5 截图（限速+清缓存下进度条 0→7→10→12→15→17→19→100、底部「正在打开留言箱… 15%」）；留言箱面板 `[data-act="open-mailbox"]` 打开/关闭正常；0 JS 报错。
- 发布：`node scripts/deploy.mjs v1.9.1` → commit `bfc6b6b9cf1003b6efa627588a20b47b46b882c1`（短 `bfc6b6b`）；tag `v1.9.1` + `backup/v1.9.1-dist` + zip + info；无数据库 / 云函数改动。