/**
 * 圣诞奇妙夜 V1.7 · 宠物灵性模块 pets-lively.js
 * ------------------------------------------------------------
 * 让雪地里的宠物「活」起来：不只是左右来回走，而是各有性格地
 * 散步（走走停停）、蹦跳、坐下、打盹冒 zzz、东张西望、看向/小跑跟向
 * 用户最近点击的位置、靠近圣诞树/圣诞老人/雪堆/其它宠物互动、
 * 彼此打招呼、偶尔冒爱心/音符/雪粒小气泡；点某只宠物会被逗得跳起来。
 *
 * 对外契约（window.PetLively）：
 *   mount(wrapEl, keys, opts)  在 wrapEl（#pets 容器）里创建/重建 `.pet pet-<key>` 子元素并开始驱动；
 *                              keys 为当前上场宠物 key 数组（最多 10 个，顺序同 petActive()）。
 *                              wrapEl 也接受 CSS 选择器字符串。opts 可选 { onTap(key, el) }。
 *                              重复调用会先卸载旧实例再以新 keys 重置，不会重复绑定监听/rAF。
 *   unmount()                  停止 rAF/定时器、移除所有监听、删除本模块创建的子元素。
 *   refresh()                  重新测量容器宽度并夹紧位置（窗口尺寸变化/布局变化后可调；窗口 resize 已自动处理）。
 *   附加：version、getState()（调试/QA 用只读快照）。
 *
 * 美术：读取 window.PET_PACK（byKey / pets / 数组）里每只宠物的 .art；读不到时降级为 emoji，不报错。
 * 样式：模块自动注入 <style id="petLivelyStyle">（只作用于 .pl-pet / .pl-bubble / .pl-art，不污染其它模块）。
 * 交互：document 级 pointerdown 监听（passive，不 preventDefault、不拦截点击/滚动）；
 *       只有 .pet 元素本身是 pointer-events:auto，容器其余区域仍是 pointer-events:none。
 * 性能：rAF 每帧只写 transform 字符串（变化时才写），不逐帧改 DOM 结构；document.hidden 时停 rAF；
 *       prefers-reduced-motion: reduce 时停 rAF，只做静态摆放 + 每 ~5s 一次轻微小动，点击仍有回应。
 * 依赖：无（不依赖 jQuery；音效可选，try/catch 调用 window.sfx('pop') / Sfx.play('pop')）。
 *
 * 接入 game.html（一行）：  if (window.PetLively) PetLively.mount(document.getElementById('pets'), petActive(), { onTap: function () { try { sfx('pop'); } catch (e) {} } });
 */
(function (root) {
  'use strict';
  if (!root) return;

  var VERSION = '1.7.0';
  var STYLE_ID = 'petLivelyStyle';
  var MAX_PETS = 10;
  var BASE_W = 390;

  /* ---------- 每只宠物的性情（速度/步态/跳跃/打盹倾向/好奇度/气泡/被点回应） ---------- */
  var PROFILES = {
    snowman: {
      name: '小雪人', size: 1.03, speed: 4.6, waddle: 5.5, bob: 2.2, stepFreq: 5.5,
      hopH: 13, hopBias: 0.7, napBias: 1.25, sitBias: 1.15, curious: 0.45, spread: 4.2,
      hover: 0, bubbles: ['❄️', '⛄', '♪'], react: ['❄️', '❤️', '⛄']
    },
    deer: {
      name: '小驯鹿', size: 1.04, speed: 9.6, waddle: 3.5, bob: 3.2, stepFreq: 9,
      hopH: 18, hopBias: 1.3, napBias: 0.7, sitBias: 0.8, curious: 0.75, spread: 5.5,
      hover: 0, bubbles: ['🔔', '♪', '❄️'], react: ['♪', '❤️', '✨']
    },
    penguin: {
      name: '小企鹅', size: 0.98, speed: 6.2, waddle: 11, bob: 1.6, stepFreq: 7.5,
      hopH: 8, hopBias: 0.5, napBias: 1.0, sitBias: 1.1, curious: 0.55, spread: 4.6,
      hover: 0, bubbles: ['♪', '❤️', '❄️'], react: ['❤️', '♪', '✨']
    },
    bunny: {
      name: '雪兔', size: 0.92, speed: 10.8, waddle: 2.5, bob: 2.0, stepFreq: 11,
      hopH: 22, hopBias: 2.6, napBias: 0.8, sitBias: 0.7, curious: 0.8, spread: 5.5,
      hover: 0, bubbles: ['❤️', '✨', '♪'], react: ['❤️', '✨', '🥕']
    },
    gingerbread: {
      name: '姜饼人', size: 0.9, speed: 7.4, waddle: 8, bob: 2.4, stepFreq: 8.5,
      hopH: 15, hopBias: 1.7, napBias: 0.7, sitBias: 0.8, curious: 0.7, spread: 5,
      hover: 0, bubbles: ['♪', '✨', '❤️'], react: ['✨', '❤️', '🍪']
    },
    fox: {
      name: '小狐狸', size: 0.98, speed: 10.4, waddle: 4, bob: 2.6, stepFreq: 10,
      hopH: 17, hopBias: 1.2, napBias: 1.1, sitBias: 1.0, curious: 0.85, spread: 6,
      hover: 0, bubbles: ['♪', '✨', '❤️'], react: ['❤️', '✨', '♪']
    },
    hedgehog: {
      name: '小刺猬', size: 0.88, speed: 4.0, waddle: 4.5, bob: 1.2, stepFreq: 6,
      hopH: 6, hopBias: 0.35, napBias: 1.5, sitBias: 1.3, curious: 0.35, spread: 4,
      hover: 0, bubbles: ['❄️', '✨', '♪'], react: ['✨', '❤️', '❄️']
    },
    owl: {
      name: '猫头鹰', size: 0.94, speed: 3.4, waddle: 3, bob: 1.4, stepFreq: 4.5,
      hopH: 10, hopBias: 0.6, napBias: 1.8, sitBias: 1.8, curious: 0.5, spread: 3.5,
      hover: 0, bubbles: ['♪', '🌙', '👀'], react: ['♪', '❤️', '✨']
    },
    snowleopard: {
      name: '雪豹', size: 1.06, speed: 12.0, waddle: 3, bob: 2.8, stepFreq: 11,
      hopH: 20, hopBias: 1.4, napBias: 1.0, sitBias: 0.9, curious: 0.9, spread: 6.5,
      hover: 0, bubbles: ['✨', '❄️', '♪'], react: ['✨', '❤️', '❄️']
    },
    snowelf: {
      name: '雪精灵', size: 1.0, speed: 8.6, waddle: 4, bob: 0, stepFreq: 6,
      hopH: 16, hopBias: 1.1, napBias: 0.8, sitBias: 1.0, curious: 0.75, spread: 5.5,
      hover: 3.5, bubbles: ['✨', '❄️', '♪'], react: ['✨', '❤️', '⭐']
    }
  };
  var DEFAULT_PROFILE = {
    name: '小宠物', size: 1, speed: 7, waddle: 5, bob: 2, stepFreq: 8,
    hopH: 14, hopBias: 1, napBias: 1, sitBias: 1, curious: 0.6, spread: 4.5,
    hover: 0, bubbles: ['♪', '❤️', '✨'], react: ['❤️', '✨', '♪']
  };
  var FALLBACK_EMOJI = {
    snowman: '⛄', deer: '🦌', penguin: '🐧', bunny: '🐰', gingerbread: '🍪',
    fox: '🦊', hedgehog: '🦔', owl: '🦉', snowleopard: '🐆', snowelf: '🧝'
  };
  /* 初始行为种子：让一登场就有散步/蹦跳/坐着/打盹/张望的差异（按顺序错开） */
  var SEED_MODES = ['walk', 'idle', 'hop', 'walk', 'sit', 'look', 'walk', 'nap', 'hop', 'idle'];

  var CSS = [
    '/* ===== V1.7 PetLively：有灵性的宠物（只作用于 .pl-pet） ===== */',
    '#pets > .pl-pet, .pl-pet {',
    '  position: absolute !important; left: 0; bottom: 94px; width: 44px; height: 50px;',
    '  margin: 0; padding: 0; border: 0; background: none; font-size: 34px; line-height: 1;',
    '  pointer-events: auto; cursor: pointer; -webkit-tap-highlight-color: transparent;',
    '  -webkit-user-select: none; user-select: none; touch-action: manipulation;',
    '  will-change: transform; transform-origin: 50% 100%; contain: layout style;',
    '}',
    '#pets .pl-pet .pl-art {',
    '  display: block; position: absolute; left: 50%; bottom: 0; width: 42px; margin-left: -21px;',
    '  transform-origin: 50% 100%; will-change: transform; pointer-events: none;',
    '}',
    '#pets .pl-pet .pl-art > .pet-inner { display: block; transform-origin: 50% 100%; animation: none !important; }',
    '#pets .pl-pet .pl-art svg { width: 42px !important; height: auto; display: block; animation: none !important; }',
    '#pets .pl-pet .pl-art .pl-fallback {',
    '  display: block; width: 44px; height: 50px; line-height: 50px; text-align: center; font-size: 34px;',
    '}',
    '#pets .pl-pet .pl-bubble {',
    '  position: absolute; left: 50%; top: 0; z-index: 5;',
    '  font-family: "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", "Microsoft YaHei", sans-serif;',
    '  font-size: 15px; line-height: 1.1; padding: 3px 6px; border-radius: 999px;',
    '  background: rgba(255, 255, 255, .95); color: #22303c; box-shadow: 0 2px 8px rgba(0, 0, 0, .38);',
    '  white-space: nowrap; pointer-events: none; opacity: 0;',
    '  transform: translate(-50%, 8px) scale(.55);',
    '  transition: opacity .2s ease, transform .32s cubic-bezier(.2, 1.5, .4, 1);',
    '  will-change: opacity, transform;',
    '}',
    '#pets .pl-pet .pl-bubble.pl-show { opacity: 1; transform: translate(-50%, -16px) scale(1); }',
    '#pets .pl-pet .pl-bubble.pl-show.pl-zzz { animation: plZzz 1.7s ease-in-out infinite alternate; }',
    '@keyframes plZzz {',
    '  from { transform: translate(-46%, -8px) scale(.85) rotate(-6deg); opacity: .55; }',
    '  to { transform: translate(-58%, -24px) scale(1.15) rotate(6deg); opacity: 1; }',
    '}',
    '#pets .pl-pet.pl-react .pl-art > .pet-inner { animation: plArtHop .55s cubic-bezier(.3, .7, .4, 1) !important; }',
    '@keyframes plArtHop {',
    '  0% { transform: translateY(0) rotate(0) scale(1); }',
    '  30% { transform: translateY(-12px) rotate(-6deg) scale(1.05); }',
    '  58% { transform: translateY(0) rotate(5deg) scale(1.06, .93); }',
    '  80% { transform: translateY(-5px) rotate(-3deg) scale(1); }',
    '  100% { transform: translateY(0) rotate(0) scale(1); }',
    '}',
    '@media (max-width: 360px) {',
    '  #pets > .pl-pet, .pl-pet { width: 40px; height: 44px; }',
    '  #pets .pl-pet .pl-art { width: 36px; margin-left: -18px; }',
    '  #pets .pl-pet .pl-art svg { width: 36px !important; }',
    '  #pets .pl-pet .pl-art .pl-fallback { width: 40px; height: 44px; line-height: 44px; font-size: 30px; }',
    '  #pets .pl-pet .pl-bubble { font-size: 14px; }',
    '}',
    '@media (prefers-reduced-motion: reduce) {',
    '  #pets .pl-pet .pl-bubble { transition: opacity .15s ease; }',
    '}'
  ].join('\n');

  /* ---------- 小工具 ---------- */
  function rand(a, b) { return a + Math.random() * (b - a); }
  function randInt(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function nowMs() { try { return (root.performance && root.performance.now) ? root.performance.now() : Date.now(); } catch (e) { return Date.now(); } }

  var raf = root.requestAnimationFrame ? function (cb) { return root.requestAnimationFrame(cb); } : function (cb) { return root.setTimeout(function () { cb(nowMs()); }, 16); };
  var caf = root.cancelAnimationFrame ? function (id) { root.cancelAnimationFrame(id); } : function (id) { root.clearTimeout(id); };

  var S = null; // 当前会话（同一时刻只允许一个；重复 mount 会先卸载旧的）

  function profileOf(key) { return PROFILES[key] || DEFAULT_PROFILE; }

  function findPetDef(key) {
    var pack = null;
    try { pack = root.PET_PACK; } catch (e) { pack = null; }
    if (!pack) return null;
    var p = null, i;
    try {
      if (pack.byKey && pack.byKey[key]) p = pack.byKey[key];
      if (!p && pack.pets && pack.pets.length) {
        for (i = 0; i < pack.pets.length; i++) { if (pack.pets[i] && pack.pets[i].key === key) { p = pack.pets[i]; break; } }
      }
      if (!p && pack.length) {
        for (i = 0; i < pack.length; i++) { if (pack[i] && pack[i].key === key) { p = pack[i]; break; } }
      }
      if (!p && pack[key]) p = pack[key];
    } catch (e2) { p = null; }
    return p || null;
  }

  function artFor(key) {
    var def = findPetDef(key);
    if (def && typeof def.art === 'string' && def.art) return def.art;
    return '<span class="pet-inner pl-fallback">' + (FALLBACK_EMOJI[key] || '🐾') + '</span>';
  }

  function petName(key) {
    var def = findPetDef(key);
    if (def && def.name) return def.name;
    return profileOf(key).name || key;
  }

  function ensureStyle() {
    var doc = root.document;
    if (!doc) return;
    if (doc.getElementById(STYLE_ID)) return;
    var st = doc.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(st);
  }

  function isAlive(el) {
    if (!el) return false;
    try { return el.isConnected !== undefined ? el.isConnected : !!(root.document && root.document.documentElement.contains(el)); } catch (e) { return false; }
  }

  /* ---------- 会话与宠物构建 ---------- */
  function clampX(s, x) { return clamp(x, s.lo, s.hi); }

  function makeSession(wrap, keys, opts) {
    var list = [], seen = {}, i, k;
    if (keys && keys.length) {
      for (i = 0; i < keys.length && list.length < MAX_PETS; i++) {
        k = keys[i];
        if (typeof k === 'string' && k && !seen[k]) { seen[k] = 1; list.push(k); }
      }
    }
    return {
      wrap: wrap, keys: list, opts: opts || {}, pets: [],
      W: 0, width: 44, widthPct: 11.3, lo: 1.5, hi: 87,
      time: 0, last: 0, rafId: 0, gen: 0, frames: 0,
      reduce: false, mq: null, reduceTimer: 0,
      _pd: null, _kd: null, _vis: null, _rs: null, _mqh: null,
      _evName: '', _touch: false
    };
  }

  function measure(s) {
    var wrap = s.wrap;
    if (!wrap) return;
    var w = 0;
    try { w = wrap.clientWidth || Math.round(wrap.getBoundingClientRect().width); } catch (e) { w = 0; }
    if (!w || !isFinite(w) || w < 80) w = s.W || BASE_W;
    s.W = w;
    var ew = s.width || 44;
    if (s.pets.length && s.pets[0].el) {
      try { ew = s.pets[0].el.offsetWidth || ew; } catch (e) { /* ignore */ }
    }
    s.width = ew;
    s.widthPct = (ew / w) * 100;
    s.lo = 1.5;
    s.hi = Math.max(s.lo, 98.5 - s.widthPct);
    for (var i = 0; i < s.pets.length; i++) {
      var p = s.pets[i];
      p.x = clampX(s, p.x);
      if (p.targetX !== null && p.targetX !== undefined) p.targetX = clampX(s, p.targetX);
    }
  }

  function buildPets(s) {
    var doc = root.document;
    var wrap = s.wrap, i;
    // 清掉容器里旧的宠物元素（兼容旧 renderPets 残留 / 重复 mount），保证 .pet 数量 === keys 数量
    var old = wrap.querySelectorAll('.pet');
    for (i = 0; i < old.length; i++) { if (old[i].parentNode) old[i].parentNode.removeChild(old[i]); }
    s.pets = [];

    // V1.7 布局：下排（bottom 94px）宽散布 5 个点位；上排（bottom 144px）收在中间 5 个点位，
    // 避开左右两侧的圣诞老人 / 雪堆入口按钮（.entry，z-index:6，各占约 24% 宽度）。
    var total = s.keys.length;
    var upperCount = Math.max(0, Math.min(5, total - 5));
    var upperCenters = [];
    if (upperCount > 0) {
      if (upperCount === 1) {
        upperCenters = [50];
      } else {
        var uSpan = upperCount === 2 ? 16 : (upperCount === 3 ? 32 : 40);
        for (var u = 0; u < upperCount; u++) upperCenters.push(50 - uSpan / 2 + (uSpan * u) / (upperCount - 1));
      }
    }
    var lowerCenters = [8, 27, 46, 65, 84];

    for (i = 0; i < s.keys.length; i++) {
      var key = s.keys[i];
      var idx = i;
      var col = idx % 5, row = Math.floor(idx / 5);
      var center = row === 0 ? lowerCenters[col] : upperCenters[col];
      var prof = profileOf(key);
      var bottom = 94 + row * 50;
      var el = doc.createElement('div');
      el.className = 'pet pet-' + key + ' pl-pet';
      el.setAttribute('data-key', key);
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.setAttribute('aria-label', petName(key) + ' · 点我互动');
      el.style.bottom = bottom + 'px';
      el.style.left = '0';
      el.style.transform = 'translate3d(0,0,0)';
      el.innerHTML = '<span class="pl-bubble" aria-hidden="true"></span><span class="pl-art">' + artFor(key) + '</span>';
      wrap.appendChild(el);

      var p = {
        key: key, idx: idx, el: el,
        artEl: el.querySelector('.pl-art'),
        bubbleEl: el.querySelector('.pl-bubble'),
        prof: prof, col: col, row: row, bottom: bottom,
        center: center,
        home: center,
        x: center,
        dir: idx % 2 ? -1 : 1,
        size: prof.size || 1,
        speed: prof.speed * rand(0.88, 1.12),
        phase: Math.random() * 6.283,
        mode: 'idle', t: 0, dur: 1, targetX: null, partner: null, onArrive: null,
        hopFrom: 0, hopTo: 0, hopCount: 1, hopDur: 0.42, hopH: prof.hopH,
        walkPhase: Math.random() * 6.283,
        nextPauseAt: rand(0.6, 1.5), pauseLeft: 0,
        nextNapAt: idx % 3 === 0 ? 2 : rand(6, 14),
        nextCuriousAt: 0,
        bubbleUntil: 0, bubbleZzz: false, _bubbleTimer: 0, _reactTimer: 0,
        _lastTapMs: -99999,
        greetText: '', greetEmitAt: 0,
        y: 0, rot: 0, sx: 1, sy: 1,
        _trans: '', _art: '',
        _lastReactAt: -99
      };
      s.pets.push(p);
    }
    measure(s);

    for (i = 0; i < s.pets.length; i++) {
      var q = s.pets[i];
      q.home = clampX(s, q.center - s.widthPct / 2);
      q.x = clampX(s, q.home + rand(-1.4, 1.4));
      var mode = s.pets.length === 1 ? 'walk' : SEED_MODES[i % SEED_MODES.length];
      if (mode === 'nap' && s.pets.length < 4) mode = 'idle';
      if (mode === 'walk') startWalk(s, q, 0);
      else if (mode === 'hop') startHop(s, q, 0);
      else if (mode === 'sit') setMode(s, q, 'sit', rand(1.4, 2.6));
      else if (mode === 'nap') startNap(s, q, 0);
      else if (mode === 'look') startLook(s, q, 0);
      else setMode(s, q, 'idle', rand(0.8, 1.8));
      applyArt(s, q, true);
      updatePet(s, q, 0, 0);
    }
  }

  function petByEl(s, el) {
    for (var i = 0; i < s.pets.length; i++) if (s.pets[i].el === el) return s.pets[i];
    return null;
  }

  /* ---------- 状态机 ---------- */
  function setMode(s, p, mode, dur) {
    p.mode = mode;
    p.t = 0;
    p.dur = dur || 0;
    if (mode !== 'walk' && mode !== 'visit' && mode !== 'curious' && mode !== 'hop' && mode !== 'greet' && mode !== 'react' && mode !== 'peek') {
      p.onArrive = null;
    }
    try { p.el.setAttribute('data-state', mode); } catch (e) { /* ignore */ }
    var moving = (mode === 'walk' || mode === 'visit' || mode === 'curious' || mode === 'hop' || mode === 'greet' || mode === 'react');
    p.el.style.zIndex = String(moving ? (20 + p.idx) : (p.idx + 1));
  }

  function hideBubble(p) {
    if (p._bubbleTimer) { root.clearTimeout(p._bubbleTimer); p._bubbleTimer = 0; }
    p.bubbleUntil = 0;
    p.bubbleZzz = false;
    if (p.bubbleEl) {
      p.bubbleEl.classList.remove('pl-show');
      p.bubbleEl.classList.remove('pl-zzz');
    }
  }

  function showBubble(p, text, dur) {
    if (!p || !p.bubbleEl || !text) return;
    var el = p.bubbleEl;
    var was = el.classList.contains('pl-show');
    el.textContent = text;
    el.classList.remove('pl-zzz');
    el.classList.remove('pl-show');
    if (was) { void el.offsetWidth; } // 重新触发弹入过渡
    el.classList.add('pl-show');
    p.bubbleZzz = false;
    p.bubbleUntil = (S && S.time !== undefined ? S.time : 0) + (dur || 1.5);
    if (S && S.reduce) {
      // 减弱动效模式没有 rAF 收气泡，用定时器收起
      if (p._bubbleTimer) root.clearTimeout(p._bubbleTimer);
      p._bubbleTimer = root.setTimeout(function () {
        p._bubbleTimer = 0;
        if (S && !p.bubbleZzz && p.mode !== 'react') hideBubble(p);
      }, (dur || 1.5) * 1000 + 200);
    }
  }

  function showZzz(p) {
    if (!p || !p.bubbleEl) return;
    var el = p.bubbleEl;
    if (el.textContent !== '💤') el.textContent = '💤';
    el.classList.remove('pl-show');
    el.classList.remove('pl-zzz');
    void el.offsetWidth;
    el.classList.add('pl-zzz');
    el.classList.add('pl-show');
    p.bubbleZzz = true;
    p.bubbleUntil = 0;
  }

  function startWalk(s, p, now) {
    var prof = p.prof;
    var span = prof.spread;
    var far = Math.abs(p.x - p.home) > span * 0.9;
    var goHome = far && Math.random() < 0.55;
    var target = goHome ? p.home : p.home + rand(-span, span);
    if (!goHome && Math.random() < 0.22) {
      target = p.x + (Math.random() < 0.5 ? -1 : 1) * rand(span, span + 3);
    }
    target = clampX(s, target);
    if (Math.abs(target - p.x) < 0.8) {
      target = clampX(s, p.x + (Math.random() < 0.5 ? -1 : 1) * rand(2, span));
    }
    if (Math.abs(target - p.x) < 0.5) {
      setMode(s, p, 'idle', rand(0.5, 1.2));
      return;
    }
    p.targetX = target;
    p.onArrive = null;
    p.partner = null;
    p.nextPauseAt = rand(0.55, 1.5);
    p.pauseLeft = 0;
    p.dir = target >= p.x ? 1 : -1;
    setMode(s, p, 'walk', 0);
  }

  function startHop(s, p, now) {
    var prof = p.prof;
    var travel = Math.random() < (prof.hopBias > 1.2 ? 0.78 : 0.35);
    if (travel) {
      var dir = Math.random() < 0.5 ? -1 : 1;
      var dist = rand(2, 4.5) * (prof.hopBias > 1.5 ? 1.25 : 1);
      p.targetX = clampX(s, p.x + dir * dist);
      if (Math.abs(p.targetX - p.x) < 0.6) p.targetX = clampX(s, p.x - dir * dist);
      p.hopFrom = p.x;
      p.hopTo = p.targetX;
      p.dir = p.targetX >= p.x ? 1 : -1;
      p.hopCount = Math.max(2, Math.round(Math.abs(p.hopTo - p.hopFrom) / 3.2));
    } else {
      p.targetX = null;
      p.hopFrom = p.x;
      p.hopTo = p.x;
      p.hopCount = prof.hopBias > 1.5 ? 2 : randInt(1, 2);
    }
    p.hopDur = rand(0.36, 0.48) * (prof.hopBias > 1.5 ? 0.85 : 1);
    p.onArrive = null;
    p.partner = null;
    setMode(s, p, 'hop', 0);
  }

  function startLook(s, p, now) {
    p.dir = Math.random() < 0.7 ? -p.dir : p.dir;
    setMode(s, p, 'look', rand(0.8, 1.5));
  }

  function startNap(s, p, now) {
    p.targetX = null;
    p.onArrive = null;
    setMode(s, p, 'nap', rand(5, 8.5));
    showZzz(p);
  }

  function startPeek(s, p) {
    setMode(s, p, 'peek', rand(1.05, 1.5));
    showBubble(p, pick(['❓', '👀', '✨']), 1.25);
  }

  function startGreet(s, p, now) {
    var prof = p.prof;
    var q = p.partner;
    setMode(s, p, 'greet', rand(1.6, 2.3));
    p.greetText = pick(prof.bubbles);
    p.greetEmitAt = 0.35;
    if (q && q !== p && s.pets.indexOf(q) >= 0) {
      if (q.mode === 'nap') {
        if (Math.random() < 0.5) { hideBubble(q); setMode(s, q, 'look', rand(0.9, 1.4)); }
      }
      p.dir = q.x + s.widthPct / 2 >= p.x + s.widthPct / 2 ? 1 : -1;
      if (q.mode === 'idle' || q.mode === 'look' || q.mode === 'sit' || q.mode === 'peek') {
        q.dir = p.x >= q.x ? 1 : -1;
        if (q.mode === 'idle') { q.t = 0; q.dur = Math.max(q.dur || 0, 1.4); }
        showBubble(q, pick(q.prof.bubbles), 1.5);
      }
    }
  }

  function startVisit(s, p, now) {
    var others = [], i;
    for (i = 0; i < s.pets.length; i++) {
      var q = s.pets[i];
      if (q !== p && q.mode !== 'nap') others.push(q);
    }
    var partner = null;
    if (others.length && Math.random() < 0.7) partner = pick(others);
    var target;
    if (partner) {
      var gap = s.widthPct + 1.5;
      target = partner.x > p.x ? partner.x - gap : partner.x + gap;
      if (target < s.lo || target > s.hi) target = partner.x > p.x ? partner.x + gap : partner.x - gap;
      p.partner = partner;
    } else {
      p.partner = null;
      var a = Math.random();
      if (a < 0.5) target = 43 + rand(0, 9);        // 圣诞树脚下（居中的树底）
      else if (a < 0.75) target = rand(27, 30);      // 圣诞老人入口旁（按钮右侧的可见区域，不钻到按钮后面）
      else target = rand(66, 69);                    // 雪堆商店一侧（按钮左侧的可见区域）
    }
    p.onArrive = 'greet';
    target = clampX(s, target);
    if (Math.abs(target - p.x) < 1.2) {
      if (partner) p.dir = partner.x >= p.x ? 1 : -1;
      startGreet(s, p, now);
      return;
    }
    p.targetX = target;
    p.nextPauseAt = rand(0.7, 1.6);
    p.pauseLeft = 0;
    p.dir = target >= p.x ? 1 : -1;
    setMode(s, p, 'visit', 0);
  }

  function nextAction(s, p, now) {
    var prof = p.prof;
    var w = {
      walk: 30,
      hop: 15 * prof.hopBias,
      sit: 11 * prof.sitBias,
      nap: now >= p.nextNapAt ? 10 * prof.napBias : 0,
      look: 9,
      bubble: 7,
      visit: 12,
      idle: 8
    };
    var total = 0, k;
    for (k in w) { if (w.hasOwnProperty(k)) total += w[k]; }
    var r = Math.random() * total, chosen = 'idle';
    for (k in w) {
      if (!w.hasOwnProperty(k)) continue;
      r -= w[k];
      if (r <= 0) { chosen = k; break; }
    }
    if (chosen === 'walk') startWalk(s, p, now);
    else if (chosen === 'hop') startHop(s, p, now);
    else if (chosen === 'sit') setMode(s, p, 'sit', rand(1.3, 2.6));
    else if (chosen === 'nap') startNap(s, p, now);
    else if (chosen === 'look') startLook(s, p, now);
    else if (chosen === 'bubble') { showBubble(p, pick(prof.bubbles), 1.6); setMode(s, p, 'idle', rand(1.2, 1.8)); }
    else if (chosen === 'visit') startVisit(s, p, now);
    else setMode(s, p, 'idle', rand(0.6, 1.5));
  }

  function logic(s, p, dt, now) {
    var prof = p.prof;
    switch (p.mode) {
      case 'idle':
        if (p.t >= p.dur) nextAction(s, p, now);
        break;

      case 'walk':
      case 'visit':
      case 'curious': {
        if (p.targetX === null || p.targetX === undefined) {
          setMode(s, p, 'idle', rand(0.4, 1.0));
          break;
        }
        var moving = true;
        if (p.mode !== 'curious') {
          if (p.pauseLeft > 0) { p.pauseLeft -= dt; moving = false; }
          else if (p.t >= p.nextPauseAt) {
            p.pauseLeft = rand(0.35, 0.85);
            p.nextPauseAt = p.t + rand(0.9, 2.2);
            moving = false;
            if (Math.random() < 0.5) p.dir = -p.dir;
          }
        }
        if (moving) {
          var dx = p.targetX - p.x;
          var speed = p.mode === 'curious' ? p.speed * 1.75 : (p.mode === 'visit' ? p.speed * 1.1 : p.speed);
          if (Math.abs(dx) < 0.12) {
            p.x = p.targetX;
            var next = p.onArrive || 'idle';
            p.onArrive = null;
            if (next === 'peek') startPeek(s, p);
            else if (next === 'greet') startGreet(s, p, now);
            else setMode(s, p, 'idle', rand(0.4, 1.1));
          } else {
            var step = speed * dt;
            if (Math.abs(dx) <= step) p.x = p.targetX;
            else p.x += dx > 0 ? step : -step;
            p.dir = dx >= 0 ? 1 : -1;
            p.walkPhase += dt * prof.stepFreq * (p.mode === 'curious' ? 1.35 : 1);
          }
        }
        break;
      }

      case 'hop': {
        var total = p.hopCount * p.hopDur;
        if (p.targetX !== null && p.targetX !== undefined && p.hopFrom !== p.hopTo) {
          var k = Math.min(1, p.t / total);
          p.x = p.hopFrom + (p.hopTo - p.hopFrom) * k;
        }
        if (p.t >= total) {
          var na = p.onArrive || 'idle';
          p.onArrive = null;
          if (na === 'greet') startGreet(s, p, now);
          else if (na === 'peek') startPeek(s, p);
          else setMode(s, p, 'idle', rand(0.4, 1.0));
        }
        break;
      }

      case 'sit':
        if (p.t >= p.dur) {
          if (now >= p.nextNapAt && Math.random() < 0.45 * prof.napBias) startNap(s, p, now);
          else setMode(s, p, 'idle', rand(0.4, 1.0));
        }
        break;

      case 'nap':
        if (p.t >= p.dur) {
          hideBubble(p);
          p.nextNapAt = now + rand(9, 18);
          setMode(s, p, 'idle', rand(0.5, 1.2));
        }
        break;

      case 'look':
        if (p.t >= p.dur) setMode(s, p, 'idle', rand(0.3, 0.9));
        break;

      case 'peek':
        if (p.t >= p.dur) setMode(s, p, 'idle', rand(0.4, 1.0));
        break;

      case 'greet':
        if (p.greetEmitAt && p.t >= p.greetEmitAt) {
          p.greetEmitAt = 0;
          showBubble(p, p.greetText || pick(prof.bubbles), 1.5);
        }
        if (p.t >= p.dur) setMode(s, p, 'idle', rand(0.5, 1.2));
        break;

      case 'react':
        if (p.t >= p.dur) {
          p.el.classList.remove('pl-react');
          setMode(s, p, 'idle', rand(0.35, 0.8));
        }
        break;
    }
  }

  function pose(s, p, now) {
    var t = p.t, prof = p.prof, tau = now;
    var dir = p.dir || 1;
    var y = 0, rot = 0, sx = 1, sy = 1;
    sy *= 1 + Math.sin(tau * 1.9 + p.phase) * 0.016; // 呼吸感
    switch (p.mode) {
      case 'idle':
        rot = Math.sin(tau * 1.3 + p.phase) * 1.6;
        if (prof.waddle > 8) rot += Math.sin(tau * 3.1 + p.phase) * prof.waddle * 0.22;
        if (p.key === 'owl') rot = Math.sin(tau * 2.2 + p.phase) * 4.5;
        if (p.key === 'snowman') rot = Math.sin(tau * 1.6 + p.phase) * 2.2;
        if (p.key === 'bunny' && Math.sin(tau * 1.4 + p.phase) > 0.86) y = -2;
        if (prof.hover) y = -prof.hover * 0.35 + Math.sin(tau * 2.2 + p.phase) * prof.hover * 0.6;
        break;

      case 'walk':
      case 'visit':
      case 'curious': {
        var paused = p.mode !== 'curious' && p.pauseLeft > 0;
        if (prof.hover) {
          y = -prof.hover * 0.35 + Math.sin(tau * 2.2 + p.phase) * prof.hover * 0.6;
          rot = Math.sin(tau * 1.8 + p.phase) * 2.5;
        } else if (paused) {
          rot = Math.sin(tau * 1.8 + p.phase) * 2;
        } else {
          y = -Math.abs(Math.sin(p.walkPhase)) * prof.bob;
          rot = Math.sin(p.walkPhase) * prof.waddle * 0.55;
          sy *= 1 + Math.sin(p.walkPhase * 2) * 0.025;
        }
        break;
      }

      case 'hop': {
        var local = (t % p.hopDur) / p.hopDur;
        var s1 = Math.sin(Math.PI * local);
        y = -p.hopH * s1 - (prof.hover ? 2 : 0);
        var squash = Math.cos(Math.PI * 2 * local);
        sx = 1 + 0.05 * Math.max(0, -squash) - 0.04 * Math.max(0, s1);
        sy = 1 - 0.06 * Math.max(0, -squash) + 0.07 * s1;
        rot = dir * Math.sin(Math.PI * 2 * local) * 4;
        break;
      }

      case 'sit':
        sy *= 0.9; sx *= 1.06; y = 1;
        rot = Math.sin(tau * 1.1 + p.phase) * 2.5;
        break;

      case 'nap':
        sy *= 0.86 + Math.sin(tau * 1.25 + p.phase) * 0.025;
        sx *= 1.09; y = 2;
        rot = Math.sin(tau * 0.8 + p.phase) * 2;
        break;

      case 'look': {
        var k = Math.min(1, t / Math.max(0.01, p.dur));
        rot = Math.sin(k * Math.PI) * 4 * dir;
        y = -Math.abs(Math.sin(tau * 3 + p.phase)) * 1.2;
        break;
      }

      case 'peek':
        if (t < 0.46) y = -9 * Math.sin(Math.PI * (t / 0.46));
        rot = dir * 5 * Math.sin(Math.min(1, t / 0.9) * Math.PI);
        sy *= 1.03;
        break;

      case 'greet':
        y = -Math.abs(Math.sin(t * 4.2 + p.phase)) * 2.4;
        rot = Math.sin(t * 5.2 + p.phase) * 4 * dir;
        break;

      case 'react': {
        var rt = t, hop1 = 0.42, land = 0.16, hop2 = 0.35;
        if (rt < hop1) {
          var a = rt / hop1;
          y = -20 * Math.sin(Math.PI * a);
          rot = dir * 10 * Math.sin(Math.PI * a);
          sy *= 1 + 0.06 * Math.sin(Math.PI * a);
        } else if (rt < hop1 + land) {
          var a2 = (rt - hop1) / land;
          sy *= 1 - 0.12 * Math.sin(Math.PI * a2);
          sx *= 1 + 0.1 * Math.sin(Math.PI * a2);
        } else if (rt < hop1 + land + hop2) {
          var a3 = (rt - hop1 - land) / hop2;
          y = -11 * Math.sin(Math.PI * a3);
          rot = -dir * 8 * Math.sin(Math.PI * a3);
        } else {
          var tail = rt - hop1 - land - hop2;
          rot = dir * Math.sin(tail * 14) * 4 * Math.max(0, 1 - tail * 4);
        }
        break;
      }
    }
    p.y = y; p.rot = rot; p.sx = sx; p.sy = sy;
  }

  function applyPose(s, p) {
    var px = (p.x / 100) * s.W;
    var tr = 'translate3d(' + px.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px,0) rotate(' + p.rot.toFixed(2) + 'deg) scale(' + p.sx.toFixed(3) + ',' + p.sy.toFixed(3) + ')';
    if (tr !== p._trans) {
      p._trans = tr;
      p.el.style.transform = tr;
    }
  }

  function applyArt(s, p, force) {
    var tr = 'scaleX(' + (p.dir < 0 ? -1 : 1) + ') scale(' + p.size.toFixed(2) + ')';
    if (force || tr !== p._art) {
      p._art = tr;
      p.artEl.style.transform = tr;
    }
  }

  function updatePet(s, p, dt, now) {
    if (dt > 0) {
      p.t += dt;
      if (p.bubbleUntil && now >= p.bubbleUntil) hideBubble(p);
      logic(s, p, dt, now);
    }
    pose(s, p, now);
    applyArt(s, p, false);
    applyPose(s, p);
  }

  /* ---------- 点击/触摸反应 ---------- */
  function playSound(s, p) {
    try {
      if (typeof root.sfx === 'function') { root.sfx('pop'); return; }
      if (root.Sfx && typeof root.Sfx.play === 'function') { root.Sfx.play('pop'); return; }
      if (root.SFX && typeof root.SFX.play === 'function') { root.SFX.play('pop'); }
    } catch (e) { /* 音效永远不能影响宠物 */ }
  }

  function react(s, p) {
    if (!S || S !== s || !p) return;
    var tms = nowMs();
    if (tms - p._lastTapMs < 160) return; // 防止 pointerdown+click/touch 双触发
    p._lastTapMs = tms;

    if (p._bubbleTimer) { root.clearTimeout(p._bubbleTimer); p._bubbleTimer = 0; }
    if (p.bubbleZzz) { hideBubble(p); }
    p.targetX = null;
    p.onArrive = null;
    p.partner = null;
    if (!p.dir) p.dir = 1;
    setMode(s, p, 'react', 1.15);
    p.el.classList.remove('pl-react');
    showBubble(p, pick(p.prof.react), 1.5);

    if (s.reduce) {
      // 减弱动效：不跑 rAF，用一次性的 CSS 小跳 + 定时复位
      void p.el.offsetWidth;
      p.el.classList.add('pl-react');
      if (p._reactTimer) root.clearTimeout(p._reactTimer);
      p._reactTimer = root.setTimeout(function () {
        p._reactTimer = 0;
        if (S !== s) return;
        p.el.classList.remove('pl-react');
        if (p.mode === 'react') {
          setMode(s, p, 'idle', 99999);
          p.rot = 0; p.y = 0; p.sx = 1; p.sy = 1;
          applyPose(s, p);
        }
      }, 700);
    }

    playSound(s, p);

    // 附近的宠物看向它，偶尔跟着起哄
    var i;
    for (i = 0; i < s.pets.length; i++) {
      var q = s.pets[i];
      if (q === p) continue;
      if (Math.abs(q.x - p.x) > 18) continue;
      q.dir = (q.x + s.widthPct / 2) >= (p.x + s.widthPct / 2) ? -1 : 1;
      if (q.mode === 'idle' || q.mode === 'look') {
        if (Math.random() < 0.55) {
          setMode(s, q, 'look', rand(0.7, 1.2));
          if (Math.random() < 0.5) showBubble(q, pick(q.prof.react), 1.2);
        }
      } else if (q.mode === 'walk' && Math.random() < 0.35) {
        q.pauseLeft = Math.max(q.pauseLeft || 0, 0.7);
      }
    }

    try {
      if (s.opts && typeof s.opts.onTap === 'function') s.opts.onTap(p.key, p.el);
    } catch (e) { /* 回调异常不影响宠物 */ }
  }

  /* ---------- 用户点击位置：看向 / 小跑跟过去 ---------- */
  function closestPetEl(t) {
    if (!t) return null;
    if (t.nodeType !== 1) t = t.parentElement;
    while (t && t !== root.document) {
      if (t.classList && t.classList.contains('pl-pet')) return t;
      t = t.parentElement;
    }
    return null;
  }

  function isInteractiveTarget(t) {
    if (!t || t.nodeType !== 1) return false;
    try {
      if (t.closest && t.closest('button, a, input, select, textarea, label, .btn, .treebar, .sheet, .catchgame, .snowgame, .snowdress, .sg-modal, .hud, .subhud, [role="button"]:not(.pl-pet)')) return true;
    } catch (e) { /* ignore */ }
    return false;
  }

  function noteUserPoint(s, xp, yb, pursueAllowed) {
    var now = s.time;
    var wrapH = s.wrap.clientHeight || 600;
    var pursue = pursueAllowed && yb <= Math.max(300, wrapH * 0.62);
    var cands = [], i;
    for (i = 0; i < s.pets.length; i++) {
      var p = s.pets[i];
      if (p.mode === 'react') continue;
      var toward = (p.x + s.widthPct / 2) <= xp ? 1 : -1;
      if (p.mode === 'nap') {
        if (Math.random() < 0.5) { hideBubble(p); p.dir = toward; setMode(s, p, 'look', rand(0.9, 1.4)); }
        continue;
      }
      if (p.mode === 'idle' || p.mode === 'look' || p.mode === 'sit' || p.mode === 'peek') p.dir = toward;
      if (!pursue) continue;
      if (now < p.nextCuriousAt) continue;
      if (p.mode === 'curious' || p.mode === 'greet') continue;
      var dist = Math.abs(xp - (p.x + s.widthPct / 2));
      var cur = p.prof.curious * rand(0.65, 1.35);
      cands.push({ p: p, score: cur - dist / 42 + (p.mode === 'walk' ? 0.15 : 0) });
    }
    if (!pursue || !cands.length) return;
    cands.sort(function (a, b) { return b.score - a.score; });
    var maxN = s.pets.length >= 5 ? 2 : 1;
    var n = 0;
    for (i = 0; i < cands.length && n < maxN; i++) {
      var c = cands[i];
      if (c.score < 0.12) continue;
      var q = c.p;
      q.nextCuriousAt = now + rand(4.5, 8);
      q.partner = null;
      var tx = clampX(s, xp - s.widthPct / 2);
      var near = Math.abs(tx - q.x) < 2.5;
      if (near) {
        q.dir = (q.x + s.widthPct / 2) <= xp ? 1 : -1;
        startPeek(s, q);
      } else {
        q.targetX = tx;
        q.onArrive = 'peek';
        q.dir = tx >= q.x ? 1 : -1;
        q.nextPauseAt = rand(0.7, 1.5);
        q.pauseLeft = 0;
        setMode(s, q, 'curious', 0);
        if (Math.random() < 0.5) showBubble(q, '❓', 0.9);
      }
      n++;
    }
  }

  function onPointerDown(s, e) {
    if (S !== s || !s.wrap) return;
    var t = e.target;
    var petEl = closestPetEl(t);
    if (petEl) {
      if (!s.wrap.contains(petEl)) return;
      var p = petByEl(s, petEl);
      if (p) react(s, p);
      return;
    }
    var x = e.clientX, y = e.clientY;
    if ((typeof x !== 'number' || typeof y !== 'number') && e.touches && e.touches[0]) {
      x = e.touches[0].clientX; y = e.touches[0].clientY;
    }
    if (typeof x !== 'number' || typeof y !== 'number' || !isFinite(x) || !isFinite(y)) return;
    var rect;
    try { rect = s.wrap.getBoundingClientRect(); } catch (e2) { return; }
    if (!rect || !rect.width || !rect.height) return;
    if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) return;
    if (s.reduce) return;
    var xp = ((x - rect.left) / rect.width) * 100;
    var yb = rect.bottom - y;
    noteUserPoint(s, xp, yb, !isInteractiveTarget(t));
  }

  function onKeyDown(s, e) {
    if (S !== s) return;
    var key = e.key;
    if (key !== 'Enter' && key !== ' ' && key !== 'Spacebar') return;
    var el = closestPetEl(e.target);
    if (!el || !s.wrap || !s.wrap.contains(el)) return;
    var p = petByEl(s, el);
    if (!p) return;
    try { e.preventDefault(); } catch (e2) { /* ignore */ }
    react(s, p);
  }

  /* ---------- 循环 / 可见性 / 减弱动效 ---------- */
  function stopLoop(s) {
    s.gen = (s.gen || 0) + 1;
    if (s.rafId) {
      try { caf(s.rafId); } catch (e) { /* ignore */ }
      s.rafId = 0;
    }
  }

  function startLoop(s) {
    if (!s || S !== s || s.reduce || s.rafId) return;
    if (root.document && root.document.hidden) return;
    s.last = 0;
    var gen = s.gen;
    s.rafId = raf(function loop(now) {
      if (S !== s || s.gen !== gen) return;
      s.rafId = 0;
      if (s.reduce || (root.document && root.document.hidden)) return;
      if (!isAlive(s.wrap)) { unmountInternal(s); return; }
      var dt = s.last ? Math.min(0.05, Math.max(0, (now - s.last) / 1000)) : 0.016;
      s.last = now;
      s.time += dt;
      s.frames++;
      if (s.frames % 40 === 0) {
        var w = 0;
        try { w = s.wrap.clientWidth; } catch (e) { w = 0; }
        if (w && Math.abs(w - s.W) > 1) measure(s);
      }
      for (var i = 0; i < s.pets.length; i++) updatePet(s, s.pets[i], dt, s.time);
      if (S === s && s.gen === gen && !s.reduce && !(root.document && root.document.hidden)) {
        s.rafId = raf(loop);
      }
    });
  }

  function onVisibility(s) {
    if (S !== s) return;
    if (root.document && root.document.hidden) stopLoop(s);
    else if (!s.reduce) startLoop(s);
  }

  function stopReduced(s) {
    if (s.reduceTimer) {
      try { root.clearInterval(s.reduceTimer); } catch (e) { /* ignore */ }
      s.reduceTimer = 0;
    }
  }

  function enterReduced(s) {
    stopLoop(s);
    stopReduced(s);
    s.reduce = true;
    for (var i = 0; i < s.pets.length; i++) {
      var p = s.pets[i];
      hideBubble(p);
      p.el.classList.remove('pl-react');
      p.targetX = null; p.onArrive = null; p.partner = null;
      p.x = clampX(s, p.home);
      p.dir = p.idx % 2 ? -1 : 1;
      setMode(s, p, 'idle', 99999);
      applyArt(s, p, true);
      p.rot = p.dir * 1.5; p.y = 0; p.sx = 1; p.sy = 1;
      applyPose(s, p);
    }
    // 每 ~5s 只让一只宠物轻微动一下 / 偶尔冒个泡（没有连续 rAF）
    s.reduceTimer = root.setInterval(function () {
      if (S !== s || !s.reduce) return;
      if (root.document && root.document.hidden) return;
      var pets = s.pets;
      if (!pets.length) return;
      var p = pets[Math.floor(Math.random() * pets.length)];
      if (p.mode === 'react') return;
      s.time += 2;
      p.dir = Math.random() < 0.5 ? -1 : 1;
      applyArt(s, p, true);
      p.rot = p.dir * rand(1.5, 4.0);
      p.y = -Math.random() * 1.5; p.sx = 1; p.sy = 1;
      applyPose(s, p);
      if (Math.random() < 0.4) showBubble(p, pick(p.prof.bubbles), 1.4);
    }, 5200);
  }

  function exitReduced(s) {
    stopReduced(s);
    s.reduce = false;
    for (var i = 0; i < s.pets.length; i++) {
      var p = s.pets[i];
      if (p.mode === 'idle') { p.t = 0; p.dur = rand(0.4, 1.2); }
      p.noted = 0;
    }
    if (root.document && !root.document.hidden) startLoop(s);
  }

  function onReduceChange(s) {
    if (S !== s) return;
    var on = !!(s.mq && s.mq.matches);
    if (on && !s.reduce) enterReduced(s);
    else if (!on && s.reduce) exitReduced(s);
  }

  /* ---------- 对外 API ---------- */
  function mount(wrapEl, keys, opts) {
    var doc = root.document;
    if (!doc) return false;
    if (typeof wrapEl === 'string') {
      try { wrapEl = doc.querySelector(wrapEl); } catch (e) { wrapEl = null; }
    }
    if (!wrapEl || wrapEl.nodeType !== 1) return false;
    if (S) unmountInternal(S);
    ensureStyle();
    var s = makeSession(wrapEl, keys, opts);
    S = s;
    buildPets(s);

    // 事件监听（统一记录在 session 上，unmount 时全部移除；重复 mount 不会重复绑定）
    s._pd = function (e) { onPointerDown(s, e); };
    s._evName = root.PointerEvent ? 'pointerdown' : 'mousedown';
    s._touch = !root.PointerEvent;
    doc.addEventListener(s._evName, s._pd, { passive: true });
    if (s._touch) doc.addEventListener('touchstart', s._pd, { passive: true });

    s._kd = function (e) { onKeyDown(s, e); };
    doc.addEventListener('keydown', s._kd, false);

    s._vis = function () { onVisibility(s); };
    doc.addEventListener('visibilitychange', s._vis, false);

    s._rs = function () {
      if (S !== s) return;
      measure(s);
      if (s.reduce) {
        for (var i = 0; i < s.pets.length; i++) applyPose(s, s.pets[i]);
      }
    };
    root.addEventListener('resize', s._rs, { passive: true });

    try { s.mq = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : null; } catch (e) { s.mq = null; }
    s._mqh = function () { if (S !== s) return; onReduceChange(s); };
    if (s.mq) {
      try {
        if (s.mq.addEventListener) s.mq.addEventListener('change', s._mqh);
        else if (s.mq.addListener) s.mq.addListener(s._mqh);
      } catch (e2) { /* ignore */ }
    }

    if (s.mq && s.mq.matches) enterReduced(s);
    else { s.reduce = false; startLoop(s); }
    return true;
  }

  function unmountInternal(s) {
    if (!s) return;
    if (S === s) S = null;
    stopLoop(s);
    stopReduced(s);
    var doc = root.document, i;
    if (doc) {
      if (s._pd) {
        try { doc.removeEventListener(s._evName, s._pd); } catch (e) { /* ignore */ }
        if (s._touch) { try { doc.removeEventListener('touchstart', s._pd); } catch (e2) { /* ignore */ } }
      }
      if (s._kd) { try { doc.removeEventListener('keydown', s._kd, false); } catch (e3) { /* ignore */ } }
      if (s._vis) { try { doc.removeEventListener('visibilitychange', s._vis, false); } catch (e4) { /* ignore */ } }
    }
    if (s._rs) { try { root.removeEventListener('resize', s._rs); } catch (e5) { /* ignore */ } }
    if (s.mq && s._mqh) {
      try {
        if (s.mq.removeEventListener) s.mq.removeEventListener('change', s._mqh);
        else if (s.mq.removeListener) s.mq.removeListener(s._mqh);
      } catch (e6) { /* ignore */ }
    }
    for (i = 0; i < s.pets.length; i++) {
      var p = s.pets[i];
      if (p._reactTimer) { try { root.clearTimeout(p._reactTimer); } catch (e7) { /* ignore */ } p._reactTimer = 0; }
      if (p._bubbleTimer) { try { root.clearTimeout(p._bubbleTimer); } catch (e8) { /* ignore */ } p._bubbleTimer = 0; }
      if (p.el && p.el.parentNode) p.el.parentNode.removeChild(p.el);
    }
    s.pets = [];
    s._pd = s._kd = s._vis = s._rs = s._mqh = null;
  }

  function unmount() {
    if (S) unmountInternal(S);
    return true;
  }

  function refresh() {
    if (!S) return false;
    if (!S.wrap || !isAlive(S.wrap)) { unmount(); return false; }
    measure(S);
    if (S.reduce) {
      for (var i = 0; i < S.pets.length; i++) {
        var p = S.pets[i];
        p.x = clampX(S, p.x);
        applyPose(S, p);
      }
    }
    return true;
  }

  function getState() {
    if (!S) {
      return {
        mounted: false, version: VERSION, width: 0, widthPct: 0, keys: [],
        reduce: false, running: false, hidden: !!(root.document && root.document.hidden), pets: []
      };
    }
    var pets = [];
    for (var i = 0; i < S.pets.length; i++) {
      var p = S.pets[i];
      pets.push({
        key: p.key, x: p.x, mode: p.mode, bottom: p.bottom, dir: p.dir,
        y: p.y, rot: p.rot, bubble: p.bubbleEl ? p.bubbleEl.textContent : '',
        bubbleShown: !!(p.bubbleEl && p.bubbleEl.classList.contains('pl-show')),
        transform: p.el.style.transform
      });
    }
    return {
      mounted: true, version: VERSION, width: S.W, widthPct: S.widthPct,
      keys: S.keys.slice(), reduce: S.reduce, running: !!S.rafId,
      hidden: !!(root.document && root.document.hidden), pets: pets
    };
  }

  var PetLively = {
    version: VERSION,
    mount: mount,
    unmount: unmount,
    refresh: refresh,
    getState: getState
  };
  try { root.PetLively = PetLively; } catch (e) { /* ignore */ }
  if (typeof module !== 'undefined' && module.exports) module.exports = PetLively;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
