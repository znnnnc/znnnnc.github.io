/**
 * 圣诞奇妙夜 V1.6 · 统一声音入口（SoundCenter）
 * ------------------------------------------------------------
 * 把游戏页原来的 #sfxBtn + #musicBtn 两个静音按钮，以及主站的音乐按钮，
 * 合并为一个 🔊 按钮 + 弹出卡片：
 *   ┌ 声音            ✕ ┐
 *   │ 🎵 背景音乐  [开关] │
 *   │ ✨ 音效      [开关] │
 *   └ 关掉哪一项，就只静音哪一项 ┘
 *
 * 依赖：
 *   - js/music.js     window.MusicBox（背景音乐状态与播放）
 *   - js/sfx.js       window.Sfx     （统一音效）
 * 引入顺序：music.js → sfx.js → sound-ui.js（页面结尾或 defer 均可）。
 *
 * 初始化：
 *   游戏页  SoundCenter.init({ getSfxOn: () => S.sfxOn !== false,
 *                             setSfxOn: on => { S.sfxOn = on; save(); } });
 *   主站    SoundCenter.init();                       // 自动找 #soundBtn，找不到则创建并放入 .topbar-actions
 *   可选：  SoundCenter.init({ button: '#soundBtn', mount: '.subhud-right' });
 *           SoundCenter.init({ create: false });      // 只接管页面上已有的 #soundBtn，不自动创建
 *
 * 持久化：
 *   - 背景音乐：MusicBox 的 xmas_music_muted_v3（'1' 关闭 / '0' 开启）
 *   - 音效：    window.Sfx 的 xmas_sfx_muted     （'1' 关闭 / '0' 开启）
 *   - 若把旧的 S.sfxOn 通过 getSfxOn 传进来，且尚未存过 xmas_sfx_muted，
 *     首次初始化会把旧状态迁移成统一状态；之后以统一状态为准并回写 S.sfxOn。
 *
 * 面板动画：
 *   .sound-panel 始终在 DOM 中，默认 opacity:0 / translateY(16px) / visibility:hidden；
 *   打开时加 .is-open 上滑淡入（0.24s cubic-bezier(.22,.8,.3,1)），关闭反向过渡。
 *   若页面想统一控制动画，可直接复用 .sound-panel / .is-open 两个 class。
 *
 * 对外暴露：window.SoundCenter
 *   init(options) · open() · close() · toggle() · isOpen() · refresh() · state()
 *   onChange(fn) · paint() · openPanel() · closePanel() · KEYS
 */
(function () {
  'use strict';

  var STYLE_ID = 'sound-ui-style';
  var KEY_MUSIC = 'xmas_music_muted_v3';
  var KEY_SFX = 'xmas_sfx_muted';

  var opts = {};
  var initialized = false;
  var btn = null;
  var panel = null;
  var isOpen = false;
  var listeners = [];
  var hooksBound = false;

  // ---------------- 存储 / 状态读取 ----------------
  function readKey(k) {
    try { return localStorage.getItem(k); } catch (e) { return null; }
  }

  function writeKey(k, v) {
    try { localStorage.setItem(k, v); } catch (e) { /* ignore */ }
  }

  function getMusicOn() {
    var mb = window.MusicBox;
    if (mb) {
      try {
        if (typeof mb.isEnabled === 'function') return !!mb.isEnabled();
        if (typeof mb.isMuted === 'function') return !mb.isMuted();
        if (typeof mb.enabled === 'boolean') return mb.enabled;
      } catch (e) { /* ignore */ }
    }
    return readKey(KEY_MUSIC) !== '1';
  }

  function getSfxOn() {
    var sfx = window.Sfx;
    if (sfx) {
      try {
        if (typeof sfx.isEnabled === 'function') return !!sfx.isEnabled();
        if (typeof sfx.enabled === 'boolean') return sfx.enabled;
      } catch (e) { /* ignore */ }
    }
    return readKey(KEY_SFX) !== '1';
  }

  function getMusicNote(on) {
    if (!on) return '已关闭';
    var mb = window.MusicBox;
    if (mb) {
      try {
        var st = typeof mb.state === 'function' ? mb.state() : null;
        if (st && st.supported === false) return '此设备不支持播放';
        if (st && st.loading) return '正在加载…';
        if (typeof mb.isPlaying === 'function' && mb.isPlaying()) {
          var t = typeof mb.current === 'function' ? mb.current() : null;
          var name = t && (t.name || t.title);
          return name ? ('正在播放 · ' + name) : '正在播放';
        }
      } catch (e) { /* ignore */ }
    }
    return '已开启 · 点击播放';
  }

  function getSfxNote(on) {
    if (!on) return '已关闭';
    var sfx = window.Sfx;
    if (sfx) {
      try {
        if (typeof sfx.isSupported === 'function' && !sfx.isSupported()) return '此设备不支持音效';
      } catch (e) { /* ignore */ }
    }
    return '点击与提示音';
  }

  function setMusicOn(on) {
    var mb = window.MusicBox;
    if (mb) {
      try {
        if (typeof mb.setEnabled === 'function') return mb.setEnabled(on);
        if (on) {
          if (typeof mb.play === 'function') return mb.play();
        } else if (typeof mb.pause === 'function') {
          mb.pause();
          return Promise.resolve(false);
        }
      } catch (e) { /* fall through to storage */ }
    }
    writeKey(KEY_MUSIC, on ? '0' : '1');
    return Promise.resolve(!!on);
  }

  // 统一写音效状态：Sfx 存在时以 Sfx 为准，同时通知页面（如游戏的 S.sfxOn）
  function applySfx(on) {
    on = !!on;
    writeKey(KEY_SFX, on ? '0' : '1');
    var sfx = window.Sfx;
    if (sfx && typeof sfx.setEnabled === 'function') {
      try { sfx.setEnabled(on); } catch (e) { /* ignore */ }
    }
    if (typeof opts.setSfxOn === 'function') {
      try { opts.setSfxOn(on); } catch (e2) { /* ignore */ }
    }
    return on;
  }

  // ---------------- 样式 ----------------
  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var css = [
      '.sound-btn{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;border-radius:50%;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.08);color:#f3f7fa;font-size:17px;line-height:1;cursor:pointer;flex:none;-webkit-tap-highlight-color:transparent;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);transition:transform .15s ease,background .15s ease,border-color .15s ease,opacity .15s ease}',
      '.sound-btn:active{transform:scale(.94)}',
      '.sound-btn[aria-expanded="true"]{background:rgba(245,207,143,.24);border-color:rgba(245,207,143,.55);color:#ffe4a8}',
      '.sound-btn.has-off{opacity:.88}',
      '.sound-btn.is-muted{opacity:.62}',
      '.sound-btn--float{position:fixed;top:calc(10px + env(safe-area-inset-top, 0px));right:calc(12px + env(safe-area-inset-right, 0px));z-index:90}',
      '.sound-panel{position:fixed;z-index:130;top:64px;right:12px;width:272px;max-width:calc(100vw - 24px);box-sizing:border-box;padding:10px 10px 8px;border-radius:18px;border:1px solid rgba(255,255,255,.16);background:rgba(12,24,38,.94);color:#eaf6ff;box-shadow:0 18px 50px rgba(0,0,0,.45),0 2px 8px rgba(0,0,0,.25);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);font-family:inherit;text-align:left;opacity:0;visibility:hidden;pointer-events:none;transform:translateY(16px) scale(.98);transform-origin:top right;transition:transform .24s cubic-bezier(.22,.8,.3,1),opacity .18s ease,visibility 0s linear .24s}',
      '.sound-panel.is-open{opacity:1;visibility:visible;pointer-events:auto;transform:translateY(0) scale(1);transition:transform .24s cubic-bezier(.22,.8,.3,1),opacity .18s ease,visibility 0s}',
      '.sound-panel-head{display:flex;align-items:center;justify-content:space-between;padding:0 4px 6px 6px}',
      '.sound-panel-title{font-size:14px;font-weight:700;letter-spacing:.04em;color:#ffe4a8}',
      '.sound-panel-close{width:28px;height:28px;border:0;border-radius:50%;background:rgba(255,255,255,.08);color:#fff;font-size:13px;line-height:1;cursor:pointer;-webkit-tap-highlight-color:transparent}',
      '.sound-row{display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;padding:9px 8px;margin:0;border:0;border-radius:12px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}',
      '.sound-row:hover{background:rgba(255,255,255,.06)}',
      '.sound-row:active{background:rgba(255,255,255,.1)}',
      '.sound-row:focus-visible,.sound-panel-close:focus-visible,.sound-btn:focus-visible{outline:2px solid #f5cf8f;outline-offset:2px}',
      '.sound-row-ico{flex:none;width:30px;height:30px;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;font-size:15px;background:rgba(255,255,255,.08);line-height:1}',
      '.sound-row[aria-checked="false"] .sound-row-ico{opacity:.55;filter:grayscale(.6)}',
      '.sound-row-meta{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}',
      '.sound-row-meta b{font-size:14px;font-weight:600;color:#f4f8fc;line-height:1.25}',
      '.sound-row-meta small{font-size:11px;color:#9db4c8;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.sound-knob{flex:none;position:relative;width:42px;height:24px;border-radius:999px;background:rgba(255,255,255,.16);transition:background .2s ease}',
      '.sound-knob i{position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#e9f2fa;box-shadow:0 1px 3px rgba(0,0,0,.35);transition:transform .2s cubic-bezier(.22,.8,.3,1),background .2s ease}',
      '.sound-row[aria-checked="true"] .sound-knob{background:linear-gradient(135deg,#f7dda8,#e8b96e)}',
      '.sound-row[aria-checked="true"] .sound-knob i{transform:translateX(18px);background:#0b2233}',
      '.sound-panel-tip{margin:4px 6px 2px;font-size:10.5px;color:#8fa7bc;line-height:1.4}',
      '@media (prefers-reduced-motion: reduce){.sound-panel,.sound-panel.is-open,.sound-knob i,.sound-btn{transition:none}}'
    ].join('\n');
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  // ---------------- DOM ----------------
  function closest(el, sel) {
    if (!el) return null;
    if (el.closest) return el.closest(sel);
    var node = el;
    while (node && node.nodeType === 1) {
      if (node.matches && node.matches(sel)) return node;
      node = node.parentNode;
    }
    return null;
  }

  function buildPanel() {
    var el = document.createElement('div');
    el.className = 'sound-panel';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', '声音设置');
    el.setAttribute('aria-hidden', 'true');
    el.setAttribute('data-sound-panel', '1');
    el.innerHTML =
      '<div class="sound-panel-head">' +
        '<span class="sound-panel-title">声音</span>' +
        '<button class="sound-panel-close" type="button" aria-label="关闭声音设置">✕</button>' +
      '</div>' +
      '<button class="sound-row" type="button" role="switch" aria-checked="true" data-sound="music">' +
        '<span class="sound-row-ico" aria-hidden="true">🎵</span>' +
        '<span class="sound-row-meta"><b>背景音乐</b><small data-sound-note="music">已开启</small></span>' +
        '<span class="sound-knob" aria-hidden="true"><i></i></span>' +
      '</button>' +
      '<button class="sound-row" type="button" role="switch" aria-checked="true" data-sound="sfx">' +
        '<span class="sound-row-ico" aria-hidden="true">✨</span>' +
        '<span class="sound-row-meta"><b>音效</b><small data-sound-note="sfx">点击与提示音</small></span>' +
        '<span class="sound-knob" aria-hidden="true"><i></i></span>' +
      '</button>' +
      '<p class="sound-panel-tip">关掉哪一项，就只静音哪一项，随时可以再打开。</p>';
    return el;
  }

  function resolveEl(ref) {
    if (!ref) return null;
    if (typeof ref === 'string') {
      try { return document.querySelector(ref); } catch (e) { return null; }
    }
    return ref;
  }

  function createButton(options) {
    var b = document.createElement('button');
    b.type = 'button';
    b.id = 'soundBtn';
    b.className = 'sound-btn';
    b.textContent = '🔊';
    b.setAttribute('aria-label', '声音设置');
    var mount = resolveEl(options.mount);
    if (!mount) mount = document.querySelector('.subhud-right, .topbar-actions');
    if (mount) {
      mount.appendChild(b);
    } else {
      b.classList.add('sound-btn--float');
      (document.body || document.documentElement).appendChild(b);
    }
    return b;
  }

  function paint() {
    if (!btn || !panel) return;
    var musicOn = getMusicOn();
    var sfxOn = getSfxOn();
    var allOff = !musicOn && !sfxOn;

    btn.textContent = allOff ? '🔇' : '🔊';
    btn.classList.toggle('is-muted', allOff);
    btn.classList.toggle('has-off', !allOff && (!musicOn || !sfxOn));
    if (allOff) btn.setAttribute('aria-label', '声音设置（已全部静音）');
    else btn.setAttribute('aria-label', '声音设置');
    btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');

    var mRow = panel.querySelector('[data-sound="music"]');
    if (mRow) mRow.setAttribute('aria-checked', musicOn ? 'true' : 'false');
    var sRow = panel.querySelector('[data-sound="sfx"]');
    if (sRow) sRow.setAttribute('aria-checked', sfxOn ? 'true' : 'false');

    var mNote = panel.querySelector('[data-sound-note="music"]');
    if (mNote) mNote.textContent = getMusicNote(musicOn);
    var sNote = panel.querySelector('[data-sound-note="sfx"]');
    if (sNote) sNote.textContent = getSfxNote(sfxOn);

    panel.classList.toggle('is-open', isOpen);
    panel.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
  }

  function emitState() {
    var snap = state();
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](snap); } catch (e) { /* ignore */ }
    }
  }

  function positionPanel() {
    if (!panel || !btn || !isOpen) return;
    var rect;
    try { rect = btn.getBoundingClientRect(); } catch (e) { return; }
    var vw = window.innerWidth || document.documentElement.clientWidth || 360;
    var vh = window.innerHeight || document.documentElement.clientHeight || 640;
    var pw = panel.offsetWidth || 272;
    var ph = panel.offsetHeight || 190;

    var top = rect.bottom + 8;
    if (top + ph > vh - 8 && rect.top - ph - 8 >= 8) top = rect.top - ph - 8;
    if (top < 8) top = 8;
    var left = rect.right - pw;
    if (left < 8) left = 8;
    if (left + pw > vw - 8) left = Math.max(8, vw - pw - 8);

    panel.style.top = Math.round(top) + 'px';
    panel.style.left = Math.round(left) + 'px';
    panel.style.right = 'auto';
    panel.style.transformOrigin = (rect.left + rect.width / 2 > vw / 2) ? 'top right' : 'top left';
  }

  function openPanel() {
    if (!panel || isOpen) return;
    isOpen = true;
    positionPanel();
    paint();
    positionPanel();
    emitState();
  }

  function closePanel(restoreFocus) {
    if (!isOpen) return;
    isOpen = false;
    paint();
    emitState();
    if (restoreFocus && btn && typeof btn.focus === 'function') {
      try { btn.focus({ preventScroll: true }); } catch (e) {
        try { btn.focus(); } catch (e2) { /* ignore */ }
      }
    }
  }

  // ---------------- 交互 ----------------
  function onBtnClick(e) {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    if (isOpen) closePanel(false);
    else openPanel();
  }

  function toggleMusic() {
    var next = !getMusicOn();
    // 乐观点亮开关，MusicBox 的 Promise 落地后再按真实状态刷新
    var row = panel && panel.querySelector('[data-sound="music"]');
    if (row) row.setAttribute('aria-checked', next ? 'true' : 'false');
    var note = panel && panel.querySelector('[data-sound-note="music"]');
    if (note) note.textContent = next ? '正在开启…' : '已关闭';
    var r;
    try { r = setMusicOn(next); } catch (e) { r = null; }
    if (r && typeof r.then === 'function') {
      r.then(function () { paint(); emitState(); }, function () { paint(); emitState(); });
    } else {
      paint();
      emitState();
    }
  }

  function toggleSfx() {
    var next = !getSfxOn();
    var row = panel && panel.querySelector('[data-sound="sfx"]');
    if (row) row.setAttribute('aria-checked', next ? 'true' : 'false');
    applySfx(next);
    paint();
    emitState();
    // 重新打开音效时给一声轻反馈（静音时 SFX 完全不响）
    if (next && window.Sfx && typeof window.Sfx.play === 'function') {
      try { window.Sfx.play('click'); } catch (e) { /* ignore */ }
    }
  }

  function onPanelClick(e) {
    var closeEl = closest(e.target, '.sound-panel-close');
    if (closeEl) {
      closePanel(true);
      return;
    }
    var row = closest(e.target, '[data-sound]');
    if (!row || !panel || !panel.contains(row)) return;
    var kind = row.getAttribute('data-sound');
    if (kind === 'music') toggleMusic();
    else if (kind === 'sfx') toggleSfx();
  }

  function onDocPointerDown(e) {
    if (!isOpen) return;
    var t = e.target;
    if (panel && t && (t === panel || (panel.contains && panel.contains(t)))) return;
    if (btn && t && (t === btn || (btn.contains && btn.contains(t)))) return;
    closePanel(false);
  }

  function onDocKeyDown(e) {
    if (!isOpen) return;
    var key = e.key || '';
    if (key === 'Escape' || key === 'Esc' || e.keyCode === 27) {
      if (typeof e.preventDefault === 'function') e.preventDefault();
      closePanel(true);
    }
  }

  function bindExternal() {
    if (hooksBound) return;
    hooksBound = true;
    try {
      if (window.MusicBox && typeof window.MusicBox.onChange === 'function') {
        window.MusicBox.onChange(function () {
          if (initialized) paint();
        });
      }
    } catch (e) { /* ignore */ }
    try {
      if (window.Sfx && typeof window.Sfx.onChange === 'function') {
        window.Sfx.onChange(function () {
          if (initialized) paint();
        }, false);
      }
    } catch (e2) { /* ignore */ }
  }

  // ---------------- 对外 API ----------------
  function init(options) {
    options = options || {};
    if (initialized) {
      if (typeof options.getSfxOn === 'function') opts.getSfxOn = options.getSfxOn;
      if (typeof options.setSfxOn === 'function') opts.setSfxOn = options.setSfxOn;
      paint();
      return api;
    }
    if (typeof document === 'undefined') return api;

    opts = {
      button: options.button,
      mount: options.mount,
      create: options.create,
      getSfxOn: typeof options.getSfxOn === 'function' ? options.getSfxOn : null,
      setSfxOn: typeof options.setSfxOn === 'function' ? options.setSfxOn : null
    };

    injectStyle();

    var b = resolveEl(options.button);
    if (!b) b = document.getElementById('soundBtn');
    if (!b && options.create !== false) b = createButton(options);
    if (!b) return api; // 没有按钮可接管：保持未初始化，稍后可以再次 init

    btn = b;
    btn.classList.add('sound-btn');
    if (btn.tagName === 'BUTTON' && !btn.getAttribute('type')) btn.setAttribute('type', 'button');
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-expanded', 'false');
    if (!btn.hasAttribute('aria-label')) btn.setAttribute('aria-label', '声音设置');

    panel = buildPanel();
    (document.body || document.documentElement).appendChild(panel);
    initialized = true;

    // 旧游戏 S.sfxOn → 统一音效状态（只迁移一次：新的 key 从未写过时）
    try {
      if (opts.getSfxOn && readKey(KEY_SFX) === null) {
        applySfx(opts.getSfxOn() !== false);
      }
    } catch (e) { /* ignore */ }

    btn.addEventListener('click', onBtnClick);
    panel.addEventListener('click', onPanelClick);
    document.addEventListener('pointerdown', onDocPointerDown, true);
    document.addEventListener('mousedown', onDocPointerDown, true);
    document.addEventListener('keydown', onDocKeyDown, false);
    window.addEventListener('resize', positionPanel);
    window.addEventListener('scroll', positionPanel, true);

    bindExternal();
    paint();
    return api;
  }

  function refresh() {
    if (initialized) paint();
    return api;
  }

  function state() {
    var musicOn = getMusicOn();
    var sfxOn = getSfxOn();
    return {
      open: isOpen,
      music: musicOn,
      sfx: sfxOn,
      muted: !musicOn && !sfxOn,
      button: btn,
      panel: panel
    };
  }

  function onChange(fn) {
    if (typeof fn !== 'function') return function () {};
    listeners.push(fn);
    try { fn(state()); } catch (e) { /* ignore */ }
    return function () {
      var i = listeners.indexOf(fn);
      if (i >= 0) listeners.splice(i, 1);
    };
  }

  var api = {
    init: init,
    open: openPanel,
    close: function () { closePanel(false); },
    toggle: function () { if (isOpen) closePanel(false); else openPanel(); },
    isOpen: function () { return isOpen; },
    refresh: refresh,
    paint: paint,
    state: state,
    onChange: onChange,
    openPanel: openPanel,
    closePanel: closePanel,
    KEYS: { music: KEY_MUSIC, sfx: KEY_SFX }
  };

  window.SoundCenter = api;
})();
