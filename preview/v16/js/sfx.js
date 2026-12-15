/**
 * 圣诞奇妙夜 V1.6 · 统一音效（WebAudio 合成）
 * ------------------------------------------------------------
 * 解决的问题：
 *   1) 旧版音效在页面加载时并没有真正"解锁" AudioContext，部分浏览器/微信里要等
 *      用户手势之后才会恢复，导致首次点击没声音；这里在首次任意用户手势时
 *      resume，并监听 WeixinJSBridgeReady。
 *   2) 旧版增益极低（~0.03），BGM 一响就被盖住；这里把主增益提高到 1，
 *      各音色峰值 0.1~0.2，并在每次发声时调用 MusicBox.duck() 让 BGM 短暂让位。
 *   3) 静音音效时完全不发声（不创建 AudioContext、不调度任何节点）。
 *
 * 用法：
 *   <script src="js/music.js"></script>
 *   <script src="js/sfx.js"></script>
 *   <script src="js/sound-ui.js"></script>
 *   Sfx.play('click') / sfx('click')
 *
 * 对外暴露：window.Sfx（别名 window.SFX），以及全局函数 window.sfx(name)。
 * 持久化：localStorage 'xmas_sfx_muted' = '1' 表示音效关闭，'0' 或缺省表示开启。
 */
(function () {
  'use strict';

  var KEY_MUTED = 'xmas_sfx_muted';
  var MASTER_VOLUME = 1;

  // 音效定义：tones 为 [频率, 相对起始秒, 持续秒, 波形, 峰值增益, 滑音目标频率?]
  var SOUNDS = {
    click: { dur: 0.07, tones: [[720, 0, 0.055, 'triangle', 0.16], [1080, 0.01, 0.04, 'sine', 0.05]] },
    coin:  { dur: 0.30, tones: [[988, 0, 0.09, 'sine', 0.18], [1319, 0.08, 0.16, 'sine', 0.18]] },
    pop:   { dur: 0.12, tones: [[523, 0, 0.07, 'triangle', 0.16, 784]] },
    bad:   { dur: 0.24, tones: [[220, 0, 0.18, 'sawtooth', 0.11, 110]] },
    water: { dur: 0.22, tones: [[420, 0, 0.16, 'sine', 0.14, 640]] },
    fert:  { dur: 0.22, tones: [[330, 0, 0.16, 'triangle', 0.13, 470]] },
    level: { dur: 0.45, tones: [[523, 0, 0.10, 'sine', 0.16], [659, 0.09, 0.10, 'sine', 0.16], [784, 0.18, 0.20, 'sine', 0.16]] },
    ach:   { dur: 0.50, tones: [[587, 0, 0.10, 'sine', 0.16], [784, 0.09, 0.10, 'sine', 0.16], [1047, 0.18, 0.26, 'sine', 0.17]] },
    place: { dur: 0.16, tones: [[180, 0, 0.10, 'sine', 0.20, 110]] },
    great: { dur: 0.34, tones: [[660, 0, 0.10, 'triangle', 0.15], [880, 0.10, 0.18, 'triangle', 0.15]] },
    wish:  { dur: 0.60, tones: [[784, 0, 0.14, 'sine', 0.13], [988, 0.10, 0.14, 'sine', 0.13], [1319, 0.20, 0.26, 'sine', 0.14], [1568, 0.34, 0.24, 'sine', 0.08]] }
  };

  var enabled = true;
  try {
    var stored = localStorage.getItem(KEY_MUTED);
    if (stored === '1') enabled = false;
  } catch (e) {}

  var ctx = null;
  var master = null;
  var comp = null;
  var hasCtor = !!(window.AudioContext || window.webkitAudioContext);
  var supported = hasCtor;
  var listeners = [];
  var active = 0;
  var plays = 0;
  var volume = MASTER_VOLUME;
  var unlockBound = false;

  function clampVolume(v) {
    v = Number(v);
    if (!isFinite(v)) return 1;
    return Math.max(0, Math.min(1, v));
  }

  function readEnabledFromStorage() {
    try {
      return localStorage.getItem(KEY_MUTED) !== '1';
    } catch (e) {
      return true;
    }
  }

  function ensureCtx() {
    if (ctx) return ctx;
    if (!supported) return null;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) {
        supported = false;
        return null;
      }
      var c = new AC();
      var m = c.createGain();
      m.gain.value = enabled ? volume : 0;
      try {
        var k = c.createDynamicsCompressor();
        // 连续点击叠加时压一下峰值，避免削波破音
        k.threshold.value = -18;
        k.knee.value = 18;
        k.ratio.value = 6;
        k.attack.value = 0.003;
        k.release.value = 0.18;
        m.connect(k);
        k.connect(c.destination);
        comp = k;
      } catch (e2) {
        m.connect(c.destination);
      }
      ctx = c;
      master = m;
      return ctx;
    } catch (e) {
      // 微信/iOS 某些环境 AudioContext 存在但构造失败：静默降级，不报错
      ctx = null;
      master = null;
      supported = false;
      return null;
    }
  }

  function unlock() {
    var c = ensureCtx();
    if (!c) return Promise.resolve(false);
    try {
      if (c.state === 'suspended' || c.state === 'interrupted') {
        var p = c.resume();
        if (p && typeof p.then === 'function') {
          return p.then(function () { return c.state === 'running'; }, function () { return false; });
        }
      }
      return Promise.resolve(c.state === 'running');
    } catch (e) {
      return Promise.resolve(false);
    }
  }

  function bindUnlock() {
    if (unlockBound) return;
    unlockBound = true;
    var handler = function () { unlock(); };
    var evs = ['pointerdown', 'touchstart', 'mousedown', 'keydown', 'click'];
    for (var i = 0; i < evs.length; i++) {
      try {
        window.addEventListener(evs[i], handler, true);
      } catch (e) {
        try { window.addEventListener(evs[i], handler); } catch (e2) {}
      }
    }
    // 微信 iOS 的音频解锁时机
    try {
      if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('WeixinJSBridgeReady', handler, false);
      }
    } catch (e3) {}
  }

  function tone(c, freq, at, dur, type, gain, slideTo) {
    var o = c.createOscillator();
    var g = c.createGain();
    o.type = type || 'sine';
    try { o.frequency.setValueAtTime(freq, at); } catch (e) {}
    if (slideTo) {
      try { o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), at + dur); } catch (e2) {}
    }
    var peak = Math.max(0.0002, gain);
    var attack = Math.min(0.012, dur * 0.25);
    try {
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(peak, at + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    } catch (e3) {}
    o.connect(g);
    g.connect(master || c.destination);
    try {
      o.start(at);
      o.stop(at + dur + 0.03);
    } catch (e4) {}
    o.onended = function () {
      try { o.disconnect(); } catch (e5) {}
      try { g.disconnect(); } catch (e6) {}
    };
  }

  function applyMasterGain(now) {
    if (!master || !ctx) return;
    var target = enabled ? volume : 0;
    try {
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(target, now, 0.015);
    } catch (e) {
      try { master.gain.value = target; } catch (e2) {}
    }
  }

  function play(name) {
    if (!enabled) return false;
    var key = typeof name === 'string' && SOUNDS[name] ? name : 'click';
    var def = SOUNDS[key];
    var c = ensureCtx();
    if (!c) return false;
    try {
      if (c.state === 'suspended' || c.state === 'interrupted') {
        var rp = c.resume();
        if (rp && typeof rp.catch === 'function') rp.catch(function () {});
      }
      // 让 BGM 短暂让位：点击/提示音期间 BGM 降到约 40%，结束平滑恢复
      if (window.MusicBox && typeof window.MusicBox.duck === 'function') {
        try { window.MusicBox.duck(Math.ceil(def.dur * 1000) + 80); } catch (e) {}
      }
      var t0 = c.currentTime + 0.008;
      for (var i = 0; i < def.tones.length; i++) {
        var t = def.tones[i];
        tone(c, t[0], t0 + (t[1] || 0), t[2], t[3], t[4], t[5]);
      }
      // 连续点击可以叠加：每次调用都独立调度，active 用于观测并发
      active += 1;
      plays += 1;
      (function (ms) {
        setTimeout(function () { active = Math.max(0, active - 1); }, ms);
      })(Math.ceil((def.dur + 0.05) * 1000));
      return true;
    } catch (e) {
      return false;
    }
  }

  function safeUnlock() {
    try {
      var p = unlock();
      if (p && typeof p.catch === 'function') p.catch(function () {});
      return p;
    } catch (e) {
      return Promise.resolve(false);
    }
  }

  function setEnabled(on) {
    on = !!on;
    var changed = enabled !== on;
    enabled = on;
    try { localStorage.setItem(KEY_MUTED, enabled ? '0' : '1'); } catch (e) {}
    if (master && ctx) applyMasterGain(ctx.currentTime);
    if (enabled) safeUnlock();
    if (changed) emit();
    return enabled;
  }

  function toggle() {
    return setEnabled(!enabled);
  }

  function getVolume() {
    return volume;
  }

  function setVolume(v) {
    volume = clampVolume(v);
    if (master && ctx) applyMasterGain(ctx.currentTime);
    return volume;
  }

  function emit() {
    var snap = state();
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](snap); } catch (e) {}
    }
  }

  function state() {
    return {
      supported: supported,
      enabled: enabled,
      muted: !enabled,
      active: active,
      plays: plays,
      playsCount: plays,
      volume: volume,
      contextState: ctx ? ctx.state : 'none',
      key: KEY_MUTED
    };
  }

  function onChange(fn, immediate) {
    if (typeof fn !== 'function') return function () {};
    listeners.push(fn);
    if (immediate !== false) {
      try { fn(state()); } catch (e) {}
    }
    return function () {
      var i = listeners.indexOf(fn);
      if (i >= 0) listeners.splice(i, 1);
    };
  }

  var api = {
    play: play,
    sfx: play,
    setEnabled: setEnabled,
    toggle: toggle,
    isEnabled: function () { return enabled; },
    isMuted: function () { return !enabled; },
    isSupported: function () { return supported; },
    unlock: function () { return safeUnlock(); },
    getVolume: getVolume,
    setVolume: setVolume,
    state: state,
    onChange: onChange,
    SOUNDS: SOUNDS,
    KEY: KEY_MUTED,
    // 仅测试/诊断：不重置持久化，只重新读取
    readStored: readEnabledFromStorage
  };

  try {
    Object.defineProperty(api, 'enabled', {
      get: function () { return enabled; },
      enumerable: true
    });
    Object.defineProperty(api, 'volume', {
      get: function () { return volume; },
      enumerable: true
    });
  } catch (e) {}

  window.Sfx = api;
  window.SFX = api;
  window.sfx = function (name) { return api.play(name); };

  bindUnlock();
})();
