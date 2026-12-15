/*!
 * 圣诞奇妙夜 V1.7 · 新手教程组件
 * 文件：web/public/js/tutorial.js（样式在 web/public/css/tutorial.css）
 *
 * 接入（两步）：
 *   1) 在 index.html / game.html 里引入：
 *        <link rel="stylesheet" href="./css/tutorial.css">
 *        <script src="./js/tutorial.js" defer></script>   （放在 app.js 之前或之后都可以）
 *   2) 主站「怎么玩」按钮（原 href="#/about"）改成：
 *        <button type="button" onclick="XmasTutorial.open()">怎么玩</button>
 *      游戏页顶栏加一个帮助按钮：
 *        <button type="button" onclick="XmasTutorial.open()">❓</button>
 *      首次引导（页面加载完、DOM 就绪后调用一次，只弹一次，可跳过）：
 *        主站：XmasTutorial.maybeFirstRun({ page: 'home' });
 *        雪屋：XmasTutorial.maybeFirstRun({ page: 'game' });
 *
 * API：
 *   XmasTutorial.open(opts)           打开完整教程（分节卡片 + 目录 + 上一节/下一节）
 *        opts.mode    'manual'（默认）| 'guide'（分步新手引导）
 *        opts.section 章节 id，如 'a-plant'、'b-pets'（可选，仅 manual）
 *        opts.step    引导起始步 0~4（可选，仅 guide）
 *        opts.onClose 关闭后的回调（可选）
 *   XmasTutorial.openGuide(opts)      打开分步新手引导（= open({ mode:'guide' })）
 *   XmasTutorial.maybeFirstRun(opts)  首次访问时弹一次 5 步引导；已看过返回 false
 *        opts.page  'home' | 'game'（可选，两页各自只弹一次）
 *        opts.delay 延迟毫秒（默认 700）
 *        opts.force 强制弹出且不记已看过（调试用）
 *        opts.onClose
 *   XmasTutorial.close()              关闭
 *   XmasTutorial.isOpen()             当前是否打开
 *   XmasTutorial.isSeen(page) / markSeen(page) / resetSeen(page)   localStorage 已读状态
 *   XmasTutorial.getGroups()          取当前教程内容（分组/分节数据）
 *
 * 交互：Esc / 点遮罩 / 右上角 ✕ 关闭；目录点击跳节；底部上一节/下一节；
 *       引导模式第 1/5 步，可跳过、可上一步/下一步，每步带「看这一节的详细步骤 →」。
 */
(function (global) {
  'use strict';

  if (global.XmasTutorial) return;

  var VERSION = '1.7';
  var BASE_SEEN_KEY = 'xmas_tutorial_seen_v16'; // 沿用 V1.6 的键名，老用户不重复弹引导
  var ROOT_ID = 'xmasTutorial';
  var CLOSE_MS = 260;

  // ---------------------------------------------------------------------------
  // 小工具
  // ---------------------------------------------------------------------------
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function seenKey(page) {
    return BASE_SEEN_KEY + (page ? ':' + page : '');
  }

  function isSeen(page) {
    try {
      return global.localStorage.getItem(seenKey(page)) === '1';
    } catch (e) {
      return false;
    }
  }

  function markSeen(page) {
    try {
      global.localStorage.setItem(seenKey(page), '1');
    } catch (e) { /* 隐私模式/存储禁用时忽略 */ }
  }

  function resetSeen(page) {
    try {
      global.localStorage.removeItem(seenKey(page));
    } catch (e) { /* ignore */ }
  }

  // 读取 V1.6 的宠物名单（pets-v16.js 的 PET_PACK；没加载时返回空数组，内容用兜底文案）
  function readPetNames() {
    var out = [];
    var pack = global.PET_PACK;
    if (!pack) return out;
    var cand = [];
    if (Array.isArray(pack)) cand = pack;
    else if (Array.isArray(pack.LIST)) cand = pack.LIST;
    else if (Array.isArray(pack.list)) cand = pack.list;
    else if (Array.isArray(pack.pets)) cand = pack.pets;
    else if (pack.pets && typeof pack.pets === 'object') {
      cand = Object.keys(pack.pets).map(function (k) {
        var v = pack.pets[k];
        return v && v.name ? v : { name: String(v || k) };
      });
    } else if (pack.ALL && typeof pack.ALL === 'object') {
      cand = Object.keys(pack.ALL).map(function (k) {
        var v = pack.ALL[k];
        return v && v.name ? v : { name: String(v || k) };
      });
    }
    cand.forEach(function (p) {
      if (typeof p === 'string') { if (p) out.push(p); }
      else if (p && p.name) out.push(String(p.name));
    });
    return out;
  }

  // 读取雪人 DIY 新部件（snowfield-art.js 扩充后的类别；未知时用兜底文案）
  function diyNewText() {
    var art = global.SNOWFIELD_ART;
    if (art && Array.isArray(art.CATS) && art.CATS.length > 8) {
      var extra = [];
      for (var i = 8; i < art.CATS.length; i++) {
        var nm = String((art.CATS[i] && art.CATS[i].name) || '').replace(/^[^\u4e00-\u9fa5A-Za-z]+/, '');
        if (nm && extra.indexOf(nm) < 0) extra.push(nm);
      }
      if (extra.length) {
        return 'V1.6 新增 ' + extra.length + ' 类：' + extra.join('、') + '（原来的 8 类都在），让雪人更有表情。';
      }
    }
    return 'V1.6 新增 6 类：眉毛、腮红、眼镜、发型、围巾配饰、胸针（原来的 8 类都在），让雪人更有表情。';
  }

  // 拆解步骤文案："加粗开头|后面的说明"；没有 "|" 时整句当说明
  function splitStep(s) {
    var i = String(s).indexOf('|');
    if (i > 0) return { b: String(s).slice(0, i), s: String(s).slice(i + 1) };
    return { b: '', s: String(s) };
  }

  // ---------------------------------------------------------------------------
  // 首次引导（5 步）
  // ---------------------------------------------------------------------------
  var GUIDE_STEPS = [
    {
      icon: '🌲',
      title: '先种一棵自己的树',
      text: '主站点「🎄 开始种树」，填上你的名字、挑一顶帽子；然后在树上点「🎨 装扮」，换树形、树色、彩带和树顶。',
      see: 'a-plant'
    },
    {
      icon: '✍️',
      title: '请朋友来写留言、挂礼物',
      text: '把「📤 分享」里的链接或二维码发给朋友。朋友挑一个挂饰、写一句话挂上树；你自己也能在「🔮 挂饰」里直接挂挂饰。',
      tips: ['留言内容锁到平安夜八点，之前只能看到谁写了多少字。'],
      see: 'a-message'
    },
    {
      icon: '🏠',
      title: '点左下角小雪屋，进去赚雪王币',
      text: '雪屋里可以浇水施肥养树、玩「接礼物」、堆雪人赚 🪙 雪王币；每天签到、做每日任务、拿成就也能白得币——每日任务、每日签到、背包、幸运转盘都在雪屋主场景有独立入口。',
      tips: ['小雪屋可以按住拖动，位置会记住；轻点一下很快就会进雪屋，拖动时不会误进。'],
      see: 'b-enter'
    },
    {
      icon: '🐾',
      title: '用雪王币把雪屋装满',
      text: '雪屋「❄ 雪堆 · 商店」只卖种树页用的：升级雪屋、宠物（共 10 只）、特效；抽奖去雪屋主场景独立的「幸运转盘」（80 雪王币转一次）。留言处「🛒 留言处小铺」只卖留言处用的：雪地摆设和限定挂饰。两边不混卖，雪王币共用。',
      see: 'c-spend'
    },
    {
      icon: '⭐',
      title: '去朋友树上互动，等平安夜拆信',
      text: '访客在树页「⛄ 雪地互动」里可以扔雪球 5 币、送热可可 10 币、⭐ 许愿 20 币；到 12 月 24 日 20:00，主人就能拆开所有留言。',
      tips: ['随时点右上角「怎么玩」或顶栏「❓」重看这份教程。'],
      see: 'a-reveal'
    }
  ];

  // 宠物名单的动态文案：pets-v16.js 已加载时用真实 10 只名字，否则用兜底
  function petNamesText() {
    var names = readPetNames();
    if (names.length >= 6) {
      return '共 ' + names.length + ' 只：' + names.join('、') + '。价格 400~900 雪王币，各有加成（见下方「加成」）。';
    }
    return '共 10 只：小雪人、小驯鹿、小企鹅、雪兔、姜饼人、小狐狸、小刺猬、猫头鹰、雪豹、雪精灵。价格 400~900 雪王币。';
  }

  // ---------------------------------------------------------------------------
  // 完整教程内容：A 主场 / B 雪屋 / C 雪王币 / D 互动 / E 常见问题
  // ---------------------------------------------------------------------------
  function buildGroups() {
    return [
      {
        id: 'A',
        icon: '🎄',
        title: '主场 · 圣诞树与留言',
        sub: '主站 index.html',
        sections: [
          {
            id: 'a-plant',
            icon: '🌲',
            title: '1 分钟种下你的树',
            lead: '打开主站，点「🎄 开始种树」，填三样东西就能拥有自己的圣诞树。',
            steps: [
              '点「🎄 开始种树」|在欢迎页正中间，金色按钮。',
              '填「你的名字」|最多 12 个字，朋友会在树上看到这个名字；再给树起个名字（选填，最多 16 字），比如「二零二六的冬天」。',
              '先戴一顶帽子|11 种任选：经典红帽、薄荷小帽、莓果小帽、金色王冠、顶一颗星星、蝴蝶结、爱心、天使光环、雪花顶、金色尖顶，或「什么都不戴」。之后还能随时换。',
              '点「种下它」|树就种好了。你的专属链接会出现在浏览器地址栏，也在「📤 分享」面板里。'
            ],
            tips: [
              '不用注册、不要钱；树只属于你，朋友来留言、挂礼物，平安夜八点你才能看见。',
              '这里不会给你发微信或短信提醒，记得时不时回来看看有没有新留言。',
              '主人身份藏在你的链接里：把主人链接收藏好，分享时用页面里的「📤 分享 / 二维码」。'
            ]
          },
          {
            id: 'a-diy',
            icon: '🎨',
            title: '装扮：树形 / 树色 / 彩带 / 树顶',
            lead: '点树页上的「🎨 装扮」，或在树上点一下，改完立刻生效，朋友那边也会同步。',
            steps: [
              '树形|标准 / 苗条 / 丰满，免费。',
              '树色|松绿 / 墨绿 / 冰蓝 / 雪松，免费。',
              '彩带|金色彩带 / 暖色彩灯 / 糖果串 / 雪花串 / 不挂彩带。',
              '树顶|点树顶的星星，或点「🎄 树顶装饰」，11 种帽子随手换。'
            ],
            tips: [
              '主站的装扮全部免费；雪屋里「🎨 装扮」给自家树换皮肤才花雪王币，两边各存各的，互不影响。',
              '「🖼 背景」有 5 套：星夜雪松、温馨小屋、雪原、极光雪原、圣诞小镇。'
            ]
          },
          {
            id: 'a-ornaments',
            icon: '🔮',
            title: '挂饰：让树热闹起来',
            lead: '挂饰是树上的小礼物：普通 26 种 + 限定 6 种；朋友留言时挑一个挂上去，你自己也能直接挂。',
            steps: [
              '普通挂饰 26 种|玻璃球、铃铛、圣诞袜、星星、礼物盒、雪花、糖果、蜡烛、泡泡、橘子、蝴蝶结、小熊、棒棒糖、小树、雪人、驯鹿、圣诞老人、姜饼人、冬青、苹果、和平鸽、纸杯蛋糕、栗子、风铃、圣诞猫、爱心。',
              '限定挂饰 6 种|热可可、小雪橇、姜饼屋、雪花球、极光球、胡桃夹子——只在留言处「🛒 留言处小铺」用雪王币换（雪屋商店不卖），换到后留言时才能选。',
              '访客挂礼物|写留言时在「挑一份挂到树上的礼物」里选一个，发送后挂饰和留言一起挂上树。',
              '主人直接挂|V1.6 新增「🔮 挂饰」入口：不用留言也能把已拥有的挂饰挂上树，没有留言、不显示名字（见「主人无留言挂饰」一节）。',
              '数量上限|整棵树最多 14 件装饰（留言挂饰 + 无留言挂饰一起算）。'
            ],
            tips: [
              '收集 10 种挂饰可解锁成就「挂饰收藏家」+100 雪王币；已收集数量显示在雪屋「❄ 雪堆 · 商店」里。'
            ]
          },
          {
            id: 'a-message',
            icon: '✍️',
            title: '写一句留给 ta 的话',
            lead: '朋友打开你的树页，滑到「给 XX 留句话」卡片就能留言。',
            steps: [
              '写下那句话|2~200 字，右下角有实时字数，最多 200 字。',
              '挑一份礼物|从挂饰里选一个挂在树上；没换到的限定挂饰显示 🔒。',
              '署名或匿名|「你的名字」最多 16 字，让 ta 知道是谁留的；勾选「匿名留言」，树上只显示「匿名朋友」。',
              '配一张图（可选）|支持 jpg / png，会自动压缩后上传。',
              '只给树主人看（可选）|勾上之后，别人点开这份礼物只看到「私密留言」。',
              '点「把这句话挂上树」|看到「挂上去了」页面就成功了，平安夜八点 ta 会亲手拆开。'
            ],
            tips: [
              '同一棵树同一个人最多留 10 条、每棵树最多 300 条；留言发出后不能改，想改就再写一条。',
              '不要钱、不公开；留言只有树主人在平安夜八点后能看到。'
            ]
          },
          {
            id: 'a-reveal',
            icon: '⏳',
            title: '平安夜 20:00 一起拆信',
            lead: '留言是「锁着」的：到 12 月 24 日 20:00（平安夜八点，北京时间）统一开锁。',
            steps: [
              '等待时|主人侧栏显示「留言将在平安夜开启」和倒计时；访客只能看到谁写了多少字。',
              '时间由服务器说了算|改手机时间没用，到点自动开锁。',
              '打开时|页面开着会自动解锁并弹出「平安夜快乐，留言已经打开」，留言展开成「平安夜的信」。',
              '预热|没到点前，可以先装扮树、摆雪地、写自己的树，再把链接分享给更多朋友。'
            ],
            tips: [
              '点树上的挂饰就能读那一条信；匿名留言只显示「匿名朋友」，私密留言只有主人能读。',
              '等待时留言墙上每一条还没到点的留言都是一点暖光：看不到字，但能看到是谁写的、写了多少字。',
              '过了平安夜再回来，信还在，随时慢慢看。'
            ]
          },
          {
            id: 'a-owner',
            icon: '⚙️',
            title: '主人面板：装扮 / 设置 / 分享 / 背景',
            lead: '主人页顶部的一排按钮就是你的控制台。',
            steps: [
              '🎄 树顶装饰 / 🎨 装扮 / 🖼 背景|换帽子、换树形树色彩带、换 5 套场景背景。',
              '⛄ 雪地 / 🛒 留言处小铺 / 🔮 挂饰|摆雪地、买摆设和限定挂饰、给树挂「无留言挂饰」。',
              '⚙️ 设置|改主人名字；「删除这棵树」要输入「删除」两个字确认，删掉不可恢复。',
              '📤 分享 / 二维码|复制专属链接、打开二维码（微信扫一扫直接进这棵树）、保存二维码图片。',
              '「温馨小屋」背景|专属室内装饰：窗边花环、壁炉上的圣诞袜、墙上倒数、檞寄生、桌上蜡烛，别的背景不会出现。'
            ],
            tips: [
              '主人链接只存在你自己的地址栏里；分享面板给出的是不带主人令牌的干净链接，朋友改不了你的树。'
            ]
          },
          {
            id: 'a-snowfield',
            icon: '🛒',
            title: '雪地布置 & 留言处小铺（V1.6 搬到留言处）',
            lead: '用雪屋赚的雪王币，把树下的雪地打扮给所有来客看。',
            steps: [
              '进「🛒 留言处小铺」|在树页留言处 / 雪地布置面板里进入。',
              '买雪地摆设 6 种|礼物堆 30、小雪松 40、路灯 50、小雪橇 60、小鸟屋 70、小鹿 80 雪王币。',
              '买限定挂饰 6 种|热可可 150、小雪橇 220、姜饼屋 260、雪花球 320、极光球 380、胡桃夹子 420 雪王币；买下后给树留言、主人挂饰都用得上。',
              '回到「⛄ 雪地」布置|从收藏里挑，最多摆 6 样（院子里的雪人 + 买到的摆设）。',
              '摆好|主人和访客都能在你的树页雪地上看到；已买过的物品显示「已拥有」。'
            ],
            tips: [
              '雪王币和雪屋游戏页共用同一份，去雪屋玩「接礼物」、签到、做任务就能赚；主站顶栏的金币胶囊显示的就是这份余额，点它也能直接进雪屋。',
              '只在这里卖|留言处用的雪地摆设、限定挂饰只在「🛒 留言处小铺」卖；雪屋和圣诞树的用品（雪屋升级 / 宠物 / 特效）去雪屋「❄ 雪堆 · 商店」，抽奖去雪屋主场景独立的「幸运转盘」。'
            ]
          },
          {
            id: 'a-help',
            icon: '❓',
            title: '随时打开教程 / 首次引导',
            lead: '主站右上角「怎么玩」就是本教程，随时可打开。',
            steps: [
              '首次访问|会自动弹一次 5 步新手引导，看完或点「跳过」后不再自动弹。',
              '随时重看|点右上角「怎么玩」打开完整版；左边目录（手机上是横向滑动）可直接跳到任意章节。',
              '雪屋游戏页|顶栏「❓」按钮同样能打开本教程，首次进雪屋也会给一次简短引导。'
            ],
            tips: [
              '教程里每个章节都是「一句话说明 + 操作步骤 + 小贴士」，照着点就行。'
            ]
          }
        ]
      },
      {
        id: 'B',
        icon: '🏠',
        title: '雪屋 · 游戏页',
        sub: 'game.html',
        sections: [
          {
            id: 'b-enter',
            icon: '🚪',
            title: '怎么进雪屋',
            lead: '雪屋是游戏页 game.html：赚雪王币、养树、养宠物、堆雪人的地方。',
            steps: [
              '怎么进|在主站树页左下角找到小雪屋 🏠，轻点一下，很快就能进入雪屋（V1.7 修复了偶尔要点很久才进去的问题）。',
              '可以拖动|按住小雪屋拖到喜欢的位置松手，位置会被记住；真正拖动过不会误进雪屋。',
              '怎么回主站|雪屋页面左上角「←」返回你的树。',
              '先认识界面|雪屋门口有小树苗、雪人和宠物；底部按钮是浇水、施肥、装扮、留言、背景、分享、成就；主场景上还有独立的「每日任务」「每日签到」「背包」「幸运转盘」入口，顶部有「🏛️ 雪人展览馆」；点「❄ 雪堆 · 商店」买东西，点圣诞老人 / 「关卡」去玩小游戏。',
              '更跟手（V1.7）|雪屋和主站的按钮、弹层、购买反馈都加快了响应；商店买完东西会停在原地，不再跳回顶部。'
            ],
            tips: [
              '雪王币、雪屋进度存在这个浏览器里；主站和雪屋共用同一份雪王币。'
            ]
          },
          {
            id: 'b-tree',
            icon: '🌱',
            title: '种树 / 浇水 / 施肥 / 升级',
            lead: '在雪屋里种一棵自己的树，靠浇水施肥把它养到 Lv.100。',
            steps: [
              '种树|第一次进雪屋，点院子里的小树苗种下自己的树。',
              '💧 浇水|每天总共只能浇 10 次，跨天 0 点恢复；重生 / 换阶级不会清零或重置（不是每个阶级各 10 次）。每次 +10 成长（雪兔的浇水成长加成、雪精灵的浇水与施肥成长加成会按百分比再多给），底部按钮会显示今天还剩几次。',
              '🧪 施肥|每次花 30 雪王币，+30 成长（小企鹅的施肥成长加成、雪精灵的浇水与施肥成长加成按百分比再多给），没有次数限制。',
              '升级|成长满 100 自动升 1 级，最高 Lv.100；顶部显示树当前等级和成长进度。'
            ],
            tips: [
              '每日任务里有「浇水 3 次」「施肥 1 次」；成就「勤劳园丁」累计浇水 10 次 +30 币。'
            ]
          },
          {
            id: 'b-seed',
            icon: '🌲',
            title: '树形 / 彩带 / 树顶 / 种子（阶级解锁）',
            lead: '雪屋底部「🎨 装扮」给自家树换造型，部分要花雪王币。',
            steps: [
              '树形（免费）|标准 / 苗条 / 丰满。',
              '彩带|金色彩带、不挂彩带自带；暖色彩灯 90、糖果串 120、雪花串 120 币。',
              '树顶|经典红帽、什么都不戴自带；薄荷小帽 120、莓果小帽 160、蝴蝶结 180、星星 200、爱心 200、雪花顶 200、金色王冠 240、金色尖顶 240、天使光环 300 币。',
              '🌱 树种子|阶级 0 圣诞树、1 雪松、2 翡翠松、3 银月树、5 极光树、8 星冠树、12 黄金树、16 传说之树；没到阶级显示 🔒。',
              '换种子|同时换掉树形和树色，不用额外花币。'
            ],
            tips: [
              '树色跟着种子走；雪屋的树和主站的树各自保存，主站装扮免费。'
            ]
          },
          {
            id: 'b-rebirth',
            icon: '♻️',
            title: '重生与阶级',
            lead: '重生是「带着加成从头再来」：变强，但会清空一部分进度。',
            steps: [
              '条件|树到 Lv.100 且雪屋升到 Lv.10。',
              '在哪点|「❄ 雪堆 · 商店」最下面「重生」卡片。',
              '会发生什么|阶级 +1（上限 20），清空雪王币、宠物、树装扮、特效、背包、雪屋等级和树等级（要重新种树）；每 1 阶级宠物加成 +10%；解锁更高级的树种子。',
              '保留什么|雪人展览馆里的雪人、买过的雪地摆设和限定挂饰都保留。',
              '浇水次数不重置（V1.7）|每天 10 次的浇水次数按天算，重生 / 换阶级不会刷新，已经浇过几次就还剩几次；过了 0 点才恢复。',
              '奖励|成就「第一次重生」+100 币，「五世同堂」（阶级 5）+300 币。'
            ],
            tips: [
              '重生前想清楚：雪王币、宠物和装扮都会清空；建议先花掉想花的、把想留的雪人收进展览馆。'
            ]
          },
          {
            id: 'b-catch',
            icon: '🎮',
            title: '接礼物小游戏（赚币主力）',
            lead: '「接礼物」是最稳的雪王币来源：30 秒一局，接得越多赚越多。',
            steps: [
              '进入|点雪屋里的圣诞老人 / 「关卡」入口，选「接礼物」（关卡里只有接礼物和堆雪人两个小游戏，每日任务 / 每日签到 / 雪人展览馆都不在这里了）。',
              '选难度|难度在「接礼物」游戏自己的开始界面里选（不在关卡页）：简单 每分 ×2（掉得慢、炸弹少）；普通 ×3；困难 ×4（掉得快、炸弹多）。堆雪人没有难度，每次都是滚 3 个球。',
              '开始接礼物|选好难度后点「开始接礼物」；30 秒内左右移动篮子接住掉下来的礼物；接到炸弹 -2 分。',
              '结算|雪王币 = 得分 × 难度倍率，再乘宠物加成（小雪人 / 姜饼人 / 雪豹提高雪王币；小驯鹿 / 小狐狸提高接礼物得分，分数更高）。',
              '最高分|会记在「最高分」和成就里。'
            ],
            tips: [
              '成就：玩 1 局 +20、10 局 +50、50 局 +120；单局 30 分 +40、60 分 +100；困难 50 分 +150。'
            ]
          },
          {
            id: 'b-snow',
            icon: '⛄',
            title: '堆雪人：滚 3 个球拿评分',
            lead: '「堆雪人」按住屏幕滚球，3 个球堆满后还能自己打扮。',
            steps: [
              '进入|关卡里的「⛄ 堆雪人」。',
              '滚 3 个球|依次是底球、中球、头：按住屏幕把雪球滚大。',
              '松手时机|雪球对准虚线圈时松手；每轮按误差给 0~3 分（误差 ≤7% 3 分、≤17% 2 分、≤35% 1 分）。',
              '结算|奖励 = 总分 × 10 雪王币，9/9 满分再 +30。',
              '接着打扮|堆完会进入雪人 DIY，给它换装、起名，然后「⛄ 收进雪屋」。'
            ],
            tips: [
              '每日任务「堆 1 个雪人」+25 币；成就：堆 3 个 +50、完美 9/9 +80。'
            ]
          },
          {
            id: 'b-diy',
            icon: '🎨',
            title: '雪人 DIY：从眼睛到配饰',
            lead: '雪人 DIY 有 8 类部件 + V1.6 新增部件，点一下画布立刻换装。',
            steps: [
              '8 类基础部件|👀 眼睛、🥕 鼻子、😊 嘴巴、🎩 帽子、🧣 围巾、🌿 手、⚪ 纽扣（0~3 颗）、✨ 配饰。',
              'V1.6 新部件|' + diyNewText(),
              '随机骰子|懒得搭就点 🎲 随机来一套。',
              '命名保存|名字最多 8 个字，不填就叫「小雪人」；点「⛄ 收进雪屋」保存。'
            ],
            tips: [
              'V1.6 起新堆的雪人都会收进「雪人展览馆」（最多 10 个），以前堆的旧雪人会自动搬进去。'
            ]
          },
          {
            id: 'b-gallery',
            icon: '🏛️',
            title: '雪人展览馆（V1.6，最多 10 个）',
            lead: 'V1.6 新增独立的「🏛️ 雪人展览馆」：堆过的雪人都收在这里，最多 10 个。',
            steps: [
              '入口|雪屋主场景顶部的「🏛️ 雪人展览馆」按钮（会显示已收藏数量），不用进堆雪人也能打开；关卡里已经不再放展览馆入口了。',
              '看馆藏|每个雪人显示画布造型、名字和日期；没有雪人时会有提示。',
              '管理|可「改名」（最多 12 个字）「删除」「重新打扮」「放到院子 / 收回」；院子最多同时放 3 个雪人，放满时会提示先收回一个。',
              '满了怎么办|馆藏到 10 个时再保存会提示：先删掉一个，或点「替换最旧」把最早的雪人换掉。',
              '旧雪人|以前堆在院子里的雪人会自动迁进展览馆，不会丢。'
            ],
            tips: [
              '展览馆是收藏，院子是展示：把最满意的 3 个放到院子，来雪屋的人就能看到。'
            ]
          },
          {
            id: 'b-bag',
            icon: '🎒',
            title: '背包：卖东西 / 扩容 / 开盲盒',
            lead: 'V1.7 把背包从商店里独立出来：雪屋主场景直接进「背包」，卖东西、扩容、打开盲盒都在这里。',
            steps: [
              '入口|雪屋主场景的独立「背包」入口，不用再先进「❄ 雪堆 · 商店」；面板上会显示已用格数 / 总格数。',
              '里面有什么|抽到重复的挂饰 / 宠物 / 特效，以及转盘转到、还没打开的「盲盒」都放在这里。',
              '卖东西|重复的挂饰 / 特效 / 宠物可以按原价 30% 卖掉换回雪王币；不想留的就在这里清掉。',
              '扩容|点「扩容 +1 格」：初始 30 格，每扩 1 格花 500 雪王币起，每扩一次价格递增 100 币，最多 100 格。',
              '打开盲盒|转盘转到「盲盒」后，在背包里点「打开盲盒」才开出奖励（仍按原概率池）；开盒次数和每日任务「开 1 个盲盒」也在开盒时才计入。',
              '宠物升星|背包里攒够 3 只同款宠物，可以给已拥有的同款升 1 星。'
            ],
            tips: [
              '背包和雪王币一样存在当前浏览器的本地存储里，清理浏览器数据会一起清空；背包满了抽到重复物会返还 20 雪王币。'
            ]
          },
          {
            id: 'b-box',
            icon: '🎡',
            title: '幸运转盘 & 盲盒：80 币转一次',
            lead: 'V1.7 把盲盒做成了独立的「幸运转盘」：每次花 80 雪王币转一次，可能直接转到礼物，也可能转到「盲盒」——盲盒先放进背包，去背包点「打开盲盒」才开出奖励。',
            steps: [
              '在哪转|雪屋主场景里独立的「转盘」入口（不在「❄ 雪堆 · 商店」里）；点一下转盘就花 80 雪王币开始转圈，停下就是结果。',
              '会转到什么|挂饰、宠物、特效、雪王币这类礼物直接到账；也可能转到「盲盒」物品，先放进背包。',
              '盲盒要自己开|转到「盲盒」不会自动开奖：去「背包」点「打开盲盒」，才按原来的概率池开出挂饰 / 宠物 / 特效；盲盒成就和每日任务进度也在真正打开时才算。',
              '奖品池 & 概率|和以前一样：挂饰（10 种随机：圣诞猫、苹果、糖果、姜饼人、圣诞老人、驯鹿、爱心、铃铛、星星、礼物盒）、宠物（10 只随机，权重 1~6）、特效（烟花、极光、流星雨）；整池合计 100%，每抽按权重独立抽取，没有额外的保底计数，概率说明在转盘面板里可查。',
              '抽到重复的|自动进背包，不会浪费：挂饰 / 特效 / 宠物都能在背包里卖（原价 30%）；3 只同款宠物可给已拥有的同款升 1 星；背包满了抽到重复物返还 20 雪王币。',
              '背包|初始 30 格，在独立的「背包」里可扩容（+1 格 500 币起、每扩一次递增 100 币，最多 100 格）。'
            ],
            tips: [
              '成就：第一次开盲盒 +20、累计 20 个 +100（在背包里点「打开盲盒」才算）；想要某只宠物直接买更稳，想顺便收集挂饰和特效再去转转盘。'
            ]
          },
          {
            id: 'b-pets',
            icon: '🐾',
            title: '宠物：10 只，雪屋等级决定上场数量',
            lead: '一共 10 只宠物：雪屋等级决定院子里最多同时上场几只，宠物加成拥有就生效；V1.7 起它们更有灵性，会在院子里自己玩耍。',
            steps: [
              '10 只宠物|' + petNamesText(),
              '怎么获得|在商店用雪王币直接买（400~900 币），或从幸运转盘 / 盲盒里抽到。',
              '升级|Lv.1~10，费用 = 升级价 × 当前等级（小雪人 120、小驯鹿 160、小企鹅 160、雪兔 140、姜饼人 140、小狐狸 150、小刺猬 145、猫头鹰 170、雪豹 185、雪精灵 200 起）；每升 1 级加成按各自的幅度继续涨。',
              '升星|1~5 星：背包里攒 3 只同款宠物升 1 星；星级倍率 1★×1、2★×1.25、3★×1.5、4★×1.8、5★×2.2，再叠加阶级加成（每阶 +10%）。',
              '加成（Lv.1 起）|小雪人 400：接礼物雪王币 +20%；小驯鹿 600：接礼物得分 +20%；小企鹅 600：施肥成长 +20%；雪兔 500：浇水成长 +20%；姜饼人 480：接礼物雪王币 +22%；小狐狸 560：接礼物得分 +24%；小刺猬 520：每日签到 / 任务奖励 +20%；猫头鹰 680：盲盒出宠概率（相对）+25%；雪豹 780：接礼物雪王币 +30%；雪精灵 880：浇水与施肥成长 +35%。',
              '更有灵性（V1.7）|宠物不再只会左右来回走：会自己散步、蹦跳、坐下打盹，还会望向你点的地方；点一点它会有回应（跳一下、冒爱心等）。',
              '谁生效|只算已上场的前 N 只（N = 雪屋等级，Lv.1 上场 1 只……Lv.10 上场 10 只，按拥有的先后顺序上场）；同类型加成直接相加。',
              '雪屋升级|商店「🏠 雪屋升级」花费 260 × 当前等级，最高 Lv.10；每升 1 级可同时上场的宠物 +1。'
            ],
            tips: [
              '想多带几只上场、多拿几份加成，就先升雪屋；宠物价格、加成和抽奖权重由 pets-v16.js 统一管理，以游戏内商店卡片为准。',
              '成就里还有「宠物满堂」「雪屋满级」，达成自动发币，具体条件以成就面板为准。'
            ]
          },
          {
            id: 'b-fx',
            icon: '✨',
            title: '特效：烟花 / 极光 / 流星雨',
            lead: '特效是雪屋里的氛围动画：烟花、极光、流星雨。',
            steps: [
              '价格|每种 260 雪王币，在商店「✨ 特效」买，也能从幸运转盘 / 盲盒抽到。',
              '开关|已拥有的点按钮可开 / 关；买下时自动开启。',
              '烟花|手动放烟花已取消，改成了主站树页的「⭐ 许愿」；主站背景自动放的烟花还在。',
              '极光 / 流星雨|在雪屋场景里播放极光、流星氛围；换成室内背景时变成彩灯串和壁炉火星。'
            ],
            tips: [
              '特效是可开关的装饰，不影响加成；想要干净画面在商店里关掉就行。'
            ]
          },
          {
            id: 'b-bg',
            icon: '🖼',
            title: '雪屋背景：5 套',
            lead: '雪屋底部「🖼 背景」切换，和主站一样有 5 套。',
            steps: [
              '星夜雪松|默认，免费。',
              '雪原|100 雪王币。',
              '极光雪原|200 雪王币。',
              '圣诞小镇|260 雪王币。',
              '温馨小屋|320 雪王币，室内场景（主站同一套背景有专属室内装饰）。'
            ],
            tips: [
              '成就「背景 3 套」+60 币；背景只改氛围，不影响树的成长和加成。'
            ]
          },
          {
            id: 'b-signin',
            icon: '📅',
            title: '每日签到 & 每日任务',
            lead: 'V1.7 起「每日签到」和「每日任务」从关卡里独立出来，雪屋主场景直接点，不用先进关卡；每天来点一点，白拿雪王币。',
            steps: [
              '每日签到|雪屋主场景的独立「每日签到」入口；7 天一轮，奖励 10 / 15 / 20 / 25 / 30 / 40 / 80 雪王币，第 7 天最多；断签从第 1 天重新开始。',
              '每日任务|同样是主场景的独立「每日任务」入口；5 项，每天 0 点刷新：玩 1 局接礼物 +30、浇水 3 次 +20、施肥 1 次 +20、开 1 个盲盒 +25、堆 1 个雪人 +25。',
              '在哪看|雪屋主场景上的「每日任务」和「每日签到」按钮直接打开；它们已经不在关卡面板里了。'
            ],
            tips: [
              '成就「第一次签到」+10、连续签到 7 天 +100。'
            ]
          },
          {
            id: 'b-ach',
            icon: '🏆',
            title: '成就 & 收集',
            lead: '「🏆 成就」会自动记录进度，达成后直接发雪王币，不用手动领。',
            steps: [
              '在哪看|雪屋底部「🏆 成就」按钮，顶部显示已达成数量。',
              '都包括什么|种树、树升级、重生 / 阶级、接礼物局数与高分、连续签到、盲盒次数、挂饰收集、集齐宠物、雪屋满级、浇水施肥、堆雪人次数与完美、树顶 5 种、背景 3 套等。',
              '奖励|每项 10~300 雪王币不等，达成时自动到账并弹提示。'
            ],
            tips: [
              '成就奖励是前期攒雪王币最快的方式之一；每项还差多少在成就面板里能看到。'
            ]
          },
          {
            id: 'b-yard',
            icon: '☃️',
            title: '雪屋院子与上院雪人',
            lead: '雪屋门口就是院子：雪人和宠物都在这里陪着你。',
            steps: [
              '上院雪人|在「雪人展览馆」把喜欢的雪人「放到院子」，院子最多同时展示 3 个。',
              '宠物|拥有的宠物会按雪屋等级出来玩：Lv.1 出来 1 只，Lv.10 最多 10 只全部出来；V1.7 起它们会散步、蹦跳、坐下打盹，点它还会有回应。',
              '摆到主站|院子里的雪人（最多 3 个）还能在树页「⛄ 雪地」里摆出来给访客看。',
              '旧雪人|以前直接存在院子里的雪人会自动搬进展览馆，并继续留在院子。'
            ],
            tips: [
              '堆新的雪人会进展览馆；院子只展示你选中的 3 个。'
            ]
          }
        ]
      },
      {
        id: 'C',
        icon: '💰',
        title: '雪王币 · 怎么赚、花在哪',
        sub: '主站与雪屋通用',
        sections: [
          {
            id: 'c-earn',
            icon: '🪙',
            title: '雪王币怎么赚',
            lead: '雪王币（🪙）只有一种，主站和雪屋通用，都在同一个浏览器里。',
            steps: [
              '开局|新玩家初始有 120 雪王币。',
              '接礼物|主力来源：得分 × 难度倍率（+ 宠物加成）。',
              '堆雪人|得分 × 10 币，满分 9/9 再 +30。',
              '签到 + 每日任务|签到 10~80；任务每项 20~30。',
              '成就|达成自动发 10~300 币。',
              '卖背包|在独立的「背包」里卖：重复的挂饰 / 宠物 / 特效可卖原价 30%；背包满时抽到重复物返还 20 币。'
            ],
            tips: [
              '币先别乱花：先做签到和任务，攒到 260 升雪屋、或者留着买宠物更划算。'
            ]
          },
          {
            id: 'c-spend',
            icon: '🧾',
            title: '雪王币花在哪（价目表）',
            lead: '一张表看清雪王币花在哪（价格以游戏内卡片为准，随版本可能微调）：',
            steps: [
              '主站 · 雪地摆设 6 种|礼物堆 30 / 小雪松 40 / 路灯 50 / 小雪橇 60 / 小鸟屋 70 / 小鹿 80。',
              '主站 · 限定挂饰 6 种|热可可 150 / 小雪橇 220 / 姜饼屋 260 / 雪花球 320 / 极光球 380 / 胡桃夹子 420。',
              '主站 · 雪地互动（访客花自己的币）|扔雪球 5 / 送热可可 10 / ⭐ 许愿 20。',
              '雪屋 · 幸运转盘 / 特效|幸运转盘 80 / 次（直接得礼物或转到盲盒，盲盒去背包打开）；特效 260 / 种。',
              '雪屋 · 雪屋升级 / 宠物|雪屋升级 260 × 当前等级（最高 Lv.10）；宠物约 400~900 币一只，升级花费 = 升级价 × 当前等级（Lv.1~10）。',
              '雪屋 · 树打扮 / 其他|彩带 90~120、树顶 120~300、背景 100~320、施肥 30 / 次；背包扩容在「背包」里，500 币起（每格 +100，最多 100 格）。'
            ],
            tips: [
              '价格可能随版本微调，购买前看卡片上的数字；买过的东西不会重复扣费。'
            ]
          }
        ]
      },
      {
        id: 'D',
        icon: '🎉',
        title: '互动 · 访客与主人一起玩',
        sub: '树页上的小互动',
        sections: [
          {
            id: 'd-guest',
            icon: '🎉',
            title: '访客在树页能做什么',
            lead: '访客打开朋友分享的树页链接，能做三件事：看树、写留言、在雪地上互动。',
            steps: [
              '看树|点树上的挂饰：到平安夜前只看到「谁写了多少字」，到点后按权限读信。',
              '写留言|「给 XX 留句话」卡片：写话 → 挑挂饰 → 署名 / 匿名 → 可配图 → 可只给主人看 → 发送。',
              '雪地互动|「⛄ 雪地互动」面板显示访客自己的 🪙 雪王币：❄️ 扔雪球 5、☕ 送热可可 10、⭐ 许愿 20，每次互动会扣自己的币，树上统计 +1。',
              '自己也想种树|页面底部「也去种一棵自己的树」回到欢迎页。'
            ],
            tips: [
              '访客的雪王币就是这台浏览器里雪屋赚到的币；没有币就先去雪屋玩两局接礼物。'
            ]
          },
          {
            id: 'd-wish',
            icon: '⭐',
            title: '许愿（V1.6 替换了手动烟花）',
            lead: 'V1.6 把「放烟花」换成了「⭐ 许愿」：雪地互动第三个按钮现在叫「⭐ 许愿」。',
            steps: [
              '怎么许愿|打开树页的「⛄ 雪地互动」，点「⭐ 许愿」花 20 雪王币。',
              '会看到什么|树页统计里的许愿次数 +1；之前的手动烟花效果取消，旧烟花计数保留但不再新增。',
              '自动烟花还在|主站背景的节日自动烟花不受影响。'
            ],
            tips: [
              '互动是给树添人气的小心意：雪球 5、热可可 10、许愿 20，量力而行。'
            ]
          },
          {
            id: 'd-hang',
            icon: '🔮',
            title: '主人无留言挂饰（V1.6 新）',
            lead: 'V1.6 主人可以直接挂挂饰，不用先有一条留言。',
            steps: [
              '入口|主站树页主人面板的「🔮 挂饰」。',
              '可选什么|已拥有的限定挂饰 + 普通 26 种挂饰。',
              '挂上去|选中的挂饰带「无名、无留言」标签挂到树上；访客只读可见，刷新或同步后仍在。',
              '上限|和留言挂饰合计最多 14 件；超了要先取下几件再挂。'
            ],
            tips: [
              '限定挂饰要先在留言处「🛒 留言处小铺」买到；普通挂饰不用买。'
            ]
          },
          {
            id: 'd-snowfield',
            icon: '⛄',
            title: '雪地怎么摆',
            lead: '主站树页的「⛄ 雪地」里，可以把雪屋收藏摆到树下的雪地上。',
            steps: [
              '打开|主人页「⛄ 雪地」。',
              '挑东西|从雪屋收藏里选：院子里的雪人（≤3 个）和你买到的雪地摆设。',
              '上限|最多摆 6 样。',
              '保存|访客打开树页时，雪地上就会显示你摆的东西。',
              '买新的|「🛒 留言处小铺」里 6 种摆设 30~80 币。'
            ],
            tips: [
              '雪地布置跟着这棵树保存在云端，换设备也能看到。'
            ]
          },
          {
            id: 'd-move',
            icon: '🖐',
            title: '拖动主站小雪屋（V1.6）',
            lead: 'V1.6 主站左下角的小雪屋可以拖到你想放的地方。',
            steps: [
              '拖动|按住小雪屋 🏠 拖到喜欢的位置，松手。',
              '会记住|位置保存在浏览器里，下次打开还在原处。',
              '轻点进入|拖动时不会触发跳转；轻点一下很快就能进雪屋（V1.7 修复了偶尔要点很久才进去的问题）。',
              '不会跑丢|松手会吸附在雪景范围内，不会飞出场景。'
            ],
            tips: [
              '手机上拖动时页面不会跟着滚动；雪屋挡住雪地摆设就把它拖到角落。'
            ]
          }
        ]
      },
      {
        id: 'E',
        icon: '❓',
        title: '常见问题',
        sub: '看不到、没声音、数据在哪',
        sections: [
          {
            id: 'e-locked',
            icon: '🔒',
            title: '为什么看不到留言内容？',
            lead: '留言内容看不到，通常是以下三种情况：',
            steps: [
              '还没到平安夜（平安夜解锁）|12 月 24 日 20:00（北京时间，服务器时间）才开锁；之前只能看到谁写了多少字。',
              '这是私密留言|勾了「只给树主人看」的留言，别人点开只看到「私密留言」，只有主人本人能读。',
              '匿名留言|勾了「匿名留言」只显示「匿名朋友」，不会显示是谁。',
              '改手机时间没用|服务器说了算；到点自动开锁，主人能看到所有留言。'
            ],
            tips: [
              '主人想看自己的信，用带主人令牌的链接进入；分享给别人的是不带令牌的链接。'
            ]
          },
          {
            id: 'e-anon',
            icon: '🎭',
            title: '为什么匿名 / 改名？',
            lead: '匿名和改名都是为了让你更自在：',
            steps: [
              '为什么匿名|有些祝福不想让 ta 猜是谁写的，勾选后只显示「匿名朋友」，名字不会落到树上。',
              '为什么改名|主人可在「⚙️ 设置」改「你的名字」（最多 12 字）；朋友留言的署名由朋友自己填（最多 16 字）；改名不影响树链接。',
              '隐私|不收费、不公开；匿名留言连树主人也看不到真名。'
            ],
            tips: [
              '如果希望 ta 知道是你，就别勾匿名，把名字写清楚。'
            ]
          },
          {
            id: 'e-sound',
            icon: '🔊',
            title: '声音怎么关 / 怎么调？',
            lead: '主站和雪屋统一用一个「🔊 声音」按钮：点一下弹出声音面板，背景音乐和音效分开调。',
            steps: [
              '打开面板|点主站或雪屋右上角的「🔊」按钮，弹出声音面板。',
              '背景音乐|有开关和音量滑杆；还能选曲目——内置 8 首圣诞歌，点哪首就放哪首（有「我的歌单」时也能在里面选）。',
              '音效|有总开关；下面还能「每个音效单独调节音量」：点击、金币、浇水、施肥、升级、成就、放置、许愿等提示音，哪个太吵就单独调小或调大。',
              '会被记住|开关、音量、选的曲目都存在浏览器里，刷新或下次打开还是你的设置。',
              '找不到按钮|主站和雪屋的顶栏都有「🔊」。'
            ],
            tips: [
              '想全静音：把「背景音乐」和「音效」两个开关都关掉。只想安静听歌、不被打扰：只关「音效」。'
            ]
          },
          {
            id: 'e-wechat',
            icon: '💬',
            title: '微信里没声音 / 要点一下才有？',
            lead: '微信 / iOS 浏览器里没声音，通常是这几个原因：',
            steps: [
              '微信 / iOS 要求先点一下|浏览器不允许页面一打开就出声：先点一下页面任意位置或「🔊」按钮，再确认声音面板里背景音乐、音效开关是开的、音量没拉到最低。',
              '检查音量|手机是否开了静音 / 勿扰、媒体音量是否太低；连着蓝牙耳机时声音可能在耳机里。',
              '还是没声音|刷新页面再点「🔊」；微信里可以点右上角「在浏览器打开」；电脑端检查系统音量。',
              'BGM 突然变小|是点击音效时临时压低背景音乐（duck），过一会儿自己恢复，不是坏了。'
            ],
            tips: [
              '第一次点「🔊」如果没响，多点一次：部分浏览器要等第一次手指操作后才允许启动音频。'
            ]
          },
          {
            id: 'e-data',
            icon: '💾',
            title: '数据保存在哪？换设备会丢吗？',
            lead: '不同数据存的位置不一样，换设备前先看一眼：',
            steps: [
              '树和留言|保存在云端：换手机打开链接也能看，朋友也能留言；主人令牌只在你自己的链接里。',
              '雪屋进度、背包和雪王币|保存在当前浏览器的本地存储：换浏览器 / 换设备不会自动带过去；清理浏览器数据会清空进度。',
              '主人链接|保存好主人链接或二维码截图；丢了主人令牌就只能以访客身份看自己的树。',
              '无痕模式|不会长期保存，别在无痕窗口里玩雪屋。'
            ],
            tips: [
              '同一台手机、同一个浏览器里，主站和雪屋共用同一份雪王币。'
            ]
          },
          {
            id: 'e-help',
            icon: '❓',
            title: '找不到按钮 / 教程怎么看？',
            lead: '找不到按钮或想再看教程时：',
            steps: [
              '主站|右上角「怎么玩」随时打开完整教程。',
              '雪屋|顶栏「❓」按钮打开同一套教程；首次进雪屋也会弹一次引导。',
              '首次引导|每个页面首次打开只自动弹一次，跳过也算看过，不会再打扰。',
              '分节跳转|电脑上左侧目录、手机上顶部横向滑动，点章节名直接跳。'
            ],
            tips: [
              '还是卡住，就把「怎么玩」里的目录从头看一遍——每个玩法都写了点哪里。'
            ]
          }
        ]
      }
    ];
  }

  // ---------------------------------------------------------------------------
  // 组件状态与 DOM
  // ---------------------------------------------------------------------------
  var el = {};            // { root, dialog, title, sub, toc, main, foot, prog }
  var built = false;
  var groupsCache = null;
  var flat = [];          // [{ group, sec, gi, si, tag }]
  var indexById = {};
  var mode = 'manual';
  var sectionIdx = 0;
  var guideIdx = 0;
  var closeTimer = null;
  var lastFocus = null;
  var closeCb = null;
  var isOpenFlag = false;
  var escBound = false;

  function ensureDom() {
    if (built) return;
    built = true;
    var root = document.createElement('div');
    root.id = ROOT_ID;
    root.className = 'xt-root';
    root.hidden = true;
    root.setAttribute('data-xt-root', '');
    root.innerHTML =
      '<div class="xt-backdrop" data-xt-close></div>' +
      '<div class="xt-dialog" role="dialog" aria-modal="true" aria-labelledby="xtTitle" tabindex="-1">' +
        '<header class="xt-head">' +
          '<div class="xt-brand">' +
            '<span class="xt-logo" aria-hidden="true">🎄</span>' +
            '<div class="xt-titles">' +
              '<h2 class="xt-title" id="xtTitle">新手教程 · 怎么玩</h2>' +
              '<p class="xt-sub"></p>' +
            '</div>' +
          '</div>' +
          '<button class="xt-close" type="button" data-xt-close aria-label="关闭教程">✕</button>' +
        '</header>' +
        '<div class="xt-progress" aria-hidden="true"><i></i></div>' +
        '<div class="xt-body">' +
          '<nav class="xt-toc" aria-label="教程目录"></nav>' +
          '<main class="xt-main" tabindex="-1"></main>' +
        '</div>' +
        '<footer class="xt-foot"></footer>' +
      '</div>';
    document.body.appendChild(root);
    el.root = root;
    el.dialog = root.querySelector('.xt-dialog');
    el.title = root.querySelector('.xt-title');
    el.sub = root.querySelector('.xt-sub');
    el.toc = root.querySelector('.xt-toc');
    el.main = root.querySelector('.xt-main');
    el.foot = root.querySelector('.xt-foot');
    el.prog = root.querySelector('.xt-progress i');

    root.addEventListener('click', onClick);

    if (!escBound) {
      escBound = true;
      document.addEventListener('keydown', onKeydown, true);
    }
  }

  function rebuildContent() {
    groupsCache = buildGroups();
    flat = [];
    indexById = {};
    groupsCache.forEach(function (g) {
      g.sections.forEach(function (s, si) {
        var item = {
          group: g,
          sec: s,
          gi: flat.length,
          si: si,
          tag: g.id + (si + 1)
        };
        indexById[s.id] = item;
        flat.push(item);
      });
    });
  }

  // ---------------------------------------------------------------------------
  // 渲染：目录 / 章节 / 引导
  // ---------------------------------------------------------------------------
  function renderToc() {
    var html = '';
    groupsCache.forEach(function (g) {
      html += '<div class="xt-toc-group">';
      html += '<p class="xt-toc-label">' + esc(g.id) + ' · ' + esc(g.title) + '</p>';
      g.sections.forEach(function (s, si) {
        html += '<button class="xt-toc-btn" type="button" data-sec="' + esc(s.id) + '">' +
          '<span class="xt-toc-tag">' + esc(g.id + (si + 1)) + '</span>' +
          '<span class="xt-toc-ico" aria-hidden="true">' + esc(s.icon) + '</span>' +
          '<span class="xt-toc-name">' + esc(s.title) + '</span>' +
          '</button>';
      });
      html += '</div>';
    });
    el.toc.innerHTML = html;
  }

  function stepsHtml(steps) {
    var html = '<ol class="xt-steps">';
    steps.forEach(function (raw, i) {
      var st = splitStep(raw);
      html += '<li class="xt-step">' +
        '<span class="xt-step-num" aria-hidden="true">' + (i + 1) + '</span>' +
        '<span class="xt-step-body">' +
          (st.b ? '<b class="xt-step-b">' + esc(st.b) + '</b>' : '') +
          '<span class="xt-step-s">' + esc(st.s) + '</span>' +
        '</span></li>';
    });
    html += '</ol>';
    return html;
  }

  function tipsHtml(tips) {
    if (!tips || !tips.length) return '';
    var html = '<div class="xt-tips"><p class="xt-tips-h"><span aria-hidden="true">💡</span> 小贴士</p><ul>';
    tips.forEach(function (t) { html += '<li>' + esc(t) + '</li>'; });
    html += '</ul></div>';
    return html;
  }

  function renderSection() {
    var item = flat[sectionIdx] || flat[0];
    if (!item) return;
    var s = item.sec;
    var g = item.group;
    el.root.setAttribute('data-sec', s.id);
    el.root.setAttribute('data-mode', 'manual');
    el.title.textContent = '新手教程 · 怎么玩';
    el.sub.textContent = '圣诞奇妙夜 V' + VERSION + ' · 全部玩法一册看懂';

    el.main.className = 'xt-main';
    el.main.innerHTML =
      '<article class="xt-sec xt-anim" data-sec="' + esc(s.id) + '">' +
        '<header class="xt-sec-head">' +
          '<span class="xt-sec-icon" aria-hidden="true">' + esc(s.icon) + '</span>' +
          '<div class="xt-sec-titles">' +
            '<p class="xt-kicker">' + esc(g.id) + ' · ' + esc(g.title) + '</p>' +
            '<h3 class="xt-sec-title">' + esc(s.title) + '</h3>' +
          '</div>' +
        '</header>' +
        '<p class="xt-lead">' + esc(s.lead) + '</p>' +
        stepsHtml(s.steps) +
        tipsHtml(s.tips) +
      '</article>';

    // 目录高亮
    var btns = el.toc.querySelectorAll('.xt-toc-btn');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-sec') === s.id;
      btns[i].classList.toggle('is-active', on);
      if (on) {
        btns[i].setAttribute('aria-current', 'true');
        if (btns[i].scrollIntoView) {
          try {
            btns[i].scrollIntoView({ block: 'nearest', inline: 'center' });
          } catch (e) { btns[i].scrollIntoView(); }
        }
      } else {
        btns[i].removeAttribute('aria-current');
      }
    }

    var total = flat.length;
    var gTotal = g.sections.length;
    var prevDis = sectionIdx <= 0;
    var nextLabel = sectionIdx >= total - 1 ? '看完了 · 开始玩 🎄' : '下一节 ›';
    el.foot.innerHTML =
      '<div class="xt-foot-left">' +
        '<button class="xt-btn xt-btn-ghost" type="button" data-xt-close>关闭</button>' +
      '</div>' +
      '<div class="xt-foot-mid">' + esc(g.id) + ' ' + esc(g.title.split(' · ')[0]) + ' · 第 ' + (item.si + 1) + ' / ' + gTotal + ' 节 <span class="xt-foot-sep">·</span> 全册 ' + (sectionIdx + 1) + ' / ' + total + '</div>' +
      '<div class="xt-nav">' +
        '<button class="xt-btn" type="button" data-xt-prev' + (prevDis ? ' disabled' : '') + '>‹ 上一节</button>' +
        '<button class="xt-btn xt-btn-primary" type="button" data-xt-next>' + esc(nextLabel) + '</button>' +
      '</div>';
    setProgress((sectionIdx + 1) / total);
    el.main.scrollTop = 0;
  }

  function renderGuide() {
    var st = GUIDE_STEPS[guideIdx] || GUIDE_STEPS[0];
    var total = GUIDE_STEPS.length;
    el.root.setAttribute('data-mode', 'guide');
    el.root.setAttribute('data-step', String(guideIdx + 1));
    el.root.removeAttribute('data-sec');
    el.title.textContent = '新手引导 · 5 步上手';
    el.sub.textContent = '第一次来？跟着走一遍就会了，随时可以跳过';

    el.main.className = 'xt-main xt-guide-main';
    el.main.innerHTML =
      '<div class="xt-guide xt-anim" data-guide-step="' + (guideIdx + 1) + '">' +
        '<div class="xt-guide-icon" aria-hidden="true">' + esc(st.icon) + '</div>' +
        '<p class="xt-guide-stepno">第 ' + (guideIdx + 1) + ' / ' + total + ' 步</p>' +
        '<h3 class="xt-guide-title">' + esc(st.title) + '</h3>' +
        '<p class="xt-guide-text">' + esc(st.text) + '</p>' +
        tipsHtml(st.tips) +
        (st.see ? '<button class="xt-link" type="button" data-xt-see="' + esc(st.see) + '">看这一节的详细步骤 →</button>' : '') +
      '</div>';

    var dots = '';
    for (var i = 0; i < total; i++) {
      dots += '<button class="xt-dot' + (i === guideIdx ? ' is-active' : '') + '" type="button" data-xt-dot="' + i + '" aria-label="第 ' + (i + 1) + ' 步"' + (i === guideIdx ? ' aria-current="step"' : '') + '></button>';
    }
    var last = guideIdx >= total - 1;
    el.foot.innerHTML =
      '<div class="xt-foot-left">' +
        '<button class="xt-btn xt-btn-ghost" type="button" data-xt-skip>跳过引导</button>' +
        '<button class="xt-btn xt-btn-ghost xt-foot-manual" type="button" data-xt-manual>完整教程</button>' +
      '</div>' +
      '<div class="xt-foot-mid"><div class="xt-dots" role="tablist" aria-label="引导步骤">' + dots + '</div></div>' +
      '<div class="xt-nav">' +
        '<button class="xt-btn" type="button" data-xt-prev' + (guideIdx <= 0 ? ' disabled' : '') + '>上一步</button>' +
        '<button class="xt-btn xt-btn-primary" type="button" data-xt-next>' + (last ? '开始玩 🎄' : '下一步 ›') + '</button>' +
      '</div>';
    setProgress((guideIdx + 1) / total);
    el.main.scrollTop = 0;
  }

  function setProgress(ratio) {
    if (el.prog) el.prog.style.width = Math.max(0, Math.min(1, ratio)) * 100 + '%';
  }

  // ---------------------------------------------------------------------------
  // 交互
  // ---------------------------------------------------------------------------
  function showManual(sectionId) {
    mode = 'manual';
    if (sectionId && indexById[sectionId]) {
      sectionIdx = indexById[sectionId].gi;
    } else if (sectionIdx < 0 || sectionIdx >= flat.length) {
      sectionIdx = 0;
    }
    renderToc();
    renderSection();
  }

  function showGuide(step) {
    mode = 'guide';
    guideIdx = typeof step === 'number' ? Math.max(0, Math.min(GUIDE_STEPS.length - 1, step)) : guideIdx;
    renderGuide();
  }

  function onClick(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var hit;

    if (t.closest('[data-xt-close]')) {
      close();
      return;
    }
    if ((hit = t.closest('[data-xt-skip]'))) {
      close();
      return;
    }
    if ((hit = t.closest('.xt-toc-btn'))) {
      var id = hit.getAttribute('data-sec');
      if (indexById[id]) {
        sectionIdx = indexById[id].gi;
        renderSection();
      }
      return;
    }
    if ((hit = t.closest('[data-xt-prev]'))) {
      if (hit.disabled) return;
      if (mode === 'guide') {
        if (guideIdx > 0) { guideIdx -= 1; renderGuide(); }
      } else if (sectionIdx > 0) {
        sectionIdx -= 1;
        renderSection();
      }
      return;
    }
    if ((hit = t.closest('[data-xt-next]'))) {
      if (hit.disabled) return;
      if (mode === 'guide') {
        if (guideIdx >= GUIDE_STEPS.length - 1) { close(); return; }
        guideIdx += 1;
        renderGuide();
      } else {
        if (sectionIdx >= flat.length - 1) { close(); return; }
        sectionIdx += 1;
        renderSection();
      }
      return;
    }
    if ((hit = t.closest('[data-xt-dot]'))) {
      var i = parseInt(hit.getAttribute('data-xt-dot'), 10);
      if (!isNaN(i)) {
        guideIdx = Math.max(0, Math.min(GUIDE_STEPS.length - 1, i));
        renderGuide();
      }
      return;
    }
    if ((hit = t.closest('[data-xt-see]'))) {
      showManual(hit.getAttribute('data-xt-see'));
      return;
    }
    if ((hit = t.closest('[data-xt-manual]'))) {
      showManual();
      return;
    }
  }

  function focusables() {
    if (!el.dialog) return [];
    var list = el.dialog.querySelectorAll('button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    var out = [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].offsetParent !== null || list[i] === document.activeElement) out.push(list[i]);
    }
    return out;
  }

  function onKeydown(e) {
    if (!isOpenFlag) return;
    if (e.key === 'Escape' || e.key === 'Esc') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key === 'Tab') {
      var f = focusables();
      if (!f.length) return;
      var first = f[0];
      var last = f[f.length - 1];
      var active = document.activeElement;
      if (e.shiftKey) {
        if (active === first || !el.dialog.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last || !el.dialog.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  function lockScroll() {
    document.documentElement.classList.add('xt-lock');
  }

  function unlockScroll() {
    document.documentElement.classList.remove('xt-lock');
  }

  function open(opts) {
    opts = opts || {};
    if (!document.body) return;
    ensureDom();
    if (!flat.length) rebuildContent();
    closeCb = typeof opts.onClose === 'function' ? opts.onClose : null;
    if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }

    mode = opts.mode === 'guide' ? 'guide' : 'manual';
    if (mode === 'guide') {
      guideIdx = typeof opts.step === 'number' ? Math.max(0, Math.min(GUIDE_STEPS.length - 1, opts.step)) : 0;
      el.root.classList.remove('xt-toc-open');
      renderGuide();
    } else {
      sectionIdx = 0;
      if (opts.section && indexById[opts.section]) sectionIdx = indexById[opts.section].gi;
      renderToc();
      renderSection();
    }

    el.root.hidden = false;
    el.root.setAttribute('aria-hidden', 'false');
    // 强制一次重排，让「从下到上」过渡每次都能触发
    void el.root.offsetWidth;
    el.root.classList.add('is-open');
    lockScroll();
    isOpenFlag = true;
    lastFocus = document.activeElement;

    setTimeout(function () {
      if (!isOpenFlag) return;
      var target = el.dialog.querySelector('.xt-toc-btn.is-active') || el.dialog;
      if (target && target.focus) {
        try { target.focus({ preventScroll: true }); } catch (e) { try { target.focus(); } catch (e2) { /* ignore */ } }
      }
    }, 40);
  }

  function close() {
    if (!el.root || el.root.hidden || !isOpenFlag) return;
    isOpenFlag = false;
    el.root.classList.remove('is-open');
    unlockScroll();
    el.root.setAttribute('aria-hidden', 'true');
    if (closeTimer) clearTimeout(closeTimer);
    closeTimer = setTimeout(function () {
      if (!isOpenFlag) el.root.hidden = true;
      closeTimer = null;
    }, CLOSE_MS);
    if (lastFocus && lastFocus.focus) {
      try { lastFocus.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
    }
    var cb = closeCb;
    closeCb = null;
    if (cb) {
      try { cb(); } catch (e) { /* ignore */ }
    }
  }

  function isOpen() {
    return !!(el.root && !el.root.hidden && isOpenFlag);
  }

  function openGuide(opts) {
    var o = opts || {};
    open({ mode: 'guide', step: o.step, onClose: o.onClose });
  }

  function maybeFirstRun(opts) {
    var o = opts || {};
    var page = o.page || '';
    if (!o.force && isSeen(page)) return false;
    if (!o.force) markSeen(page);
    var delay = typeof o.delay === 'number' ? o.delay : 700;
    var run = function () {
      if (isOpen()) return;
      open({ mode: 'guide', step: 0, onClose: o.onClose });
    };
    var waitDom = function () {
      if (delay > 0) setTimeout(run, delay);
      else run();
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', waitDom, { once: true });
    } else {
      waitDom();
    }
    return true;
  }

  function getGroups() {
    if (!groupsCache) rebuildContent();
    return groupsCache;
  }

  var api = {
    VERSION: VERSION,
    STORAGE_KEY: BASE_SEEN_KEY,
    open: open,
    openGuide: openGuide,
    close: close,
    isOpen: isOpen,
    maybeFirstRun: maybeFirstRun,
    isSeen: isSeen,
    markSeen: markSeen,
    resetSeen: resetSeen,
    getGroups: getGroups
  };

  global.XmasTutorial = api;
  global.XmasGuide = api; // 兼容别名
})(typeof window !== 'undefined' ? window : this);
