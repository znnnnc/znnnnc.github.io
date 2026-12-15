/**
 * 圣诞奇妙夜 V1.7 · 统一声音入口（SoundCenter）
 * ------------------------------------------------------------
 * 一个 🔊 按钮 + 弹出卡片，主站和雪屋（game.html）共用：
 *   ┌ 声音                  ✕ ┐
 *   │ 🎵 背景音乐          [开关] │
 *   │    音量  ────●─────  80%  │
 *   │    选择曲目（内置 8 首 + 我的歌单，可滚动） │
 *   │    ⏮ 上一首  ⏹ 停止  下一首 ⏭ │
 *   │ ✨ 音效              [开关] │
 *   │    点击  ──●──────  100%  │
 *   │    金币  ──●──────  100%  │
 *   │    …（每个音效单独音量，可滚动） │
 *   └ 关掉哪一项，就只静音哪一项 ┘
 *
 * 依赖：
 *   - js/music.js     window.MusicBox（背景音乐状态与播放/音量/曲目）
 *   - js/sfx.js       window.Sfx     （统一音效；每个音效单独音量）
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
 *   - 背景音乐开关：MusicBox 的 xmas_music_muted_v3（'1' 关闭 / '0' 开启）
 *   - 背景音乐音量：MusicBox 的 xmas_music_volume_v1（0~1）
 *   - 背景音乐曲目：MusicBox 的 xmas_music_track_v2（曲目 id）
 *   - 音效开关：    window.Sfx 的 xmas_sfx_muted     （'1' 关闭 / '0' 开启）
 *   - 音效单独音量：window.Sfx 的 xmas_sfx_vol_v1    （JSON { 音效名: 0~1 }）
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
 *   onChange(fn) · paint() · openPanel() · closePanel() · setMusicVolume(v) · setSfxVolume(name, v) · KEYS
 * 兼容说明：V1.6 的 init/open/close/toggle/isOpen/refresh/state/onChange/KEYS.music/KEYS.sfx 全部保留；
 *           data-sound="music" / data-sound="sfx" / [data-sound-note="music"|"sfx"] 选择器保留。
 * V1.7 新增选择器：
 *   [data-music-volume] 背景音乐音量滑杆；[data-music-vol-val] 百分比；
 *   [data-sound-tracks] 曲目列表容器；[data-track-id] 每首曲目按钮（.is-current / .is-playing）；
 *   [data-sound-track-state] 列表当前状态；[data-sound-act="prev"|"stop"|"next"] 曲目按钮；
 *   [data-sound-sfx-list] 音效列表容器；[data-sfx-row] 单行；[data-sfx-volume="click"] 单音效滑杆；[data-sfx-val] 百分比。
 */
(function () {
  'use strict';

  var STYLE_ID = 'sound-ui-style';
  var KEY_MUSIC = 'xmas_music_muted_v3';
  var KEY_SFX = 'xmas_sfx_muted';
  var KEY_MUSIC_VOLUME = 'xmas_music_volume_v1';
  var KEY_SFX_VOLUMES = 'xmas_sfx_vol_v1';

  // Sfx 模块异常/未加载时的兜底：与 sfx.js 的 SOUNDS 保持一致
  var SFX_FALLBACK_NAMES = ['click', 'coin', 'pop', 'bad', 'water', 'fert', 'level', 'ach', 'place', 'great', 'wish'];
  var SFX_FALLBACK_LABELS = {
    click: '点击', coin: '金币', pop: '弹出', bad: '失误', water: '浇水', fert: '施肥',
    level: '升级', ach: '成就', place: '放置', great: '完美', wish: '许愿'
  };

  var opts = {};
  var initialized = false;
  var btn = null;
  var panel = null;
  var isOpen = false;
  var listeners = [];
  var hooksBound = false;
  var tracksSig = '';
  var sfxSig = '';

  // ---------------- 存储 / 状态读取 ----------------
  function readKey(k) {
    try { return localStorage.getItem(k); } catch (e) { return null; }
  }

  function writeKey(k, v) {
    try { localStorage.setItem(k, v); } catch (e) { /* ignore */ }
  }

  function clamp01(v) {
    v = Number(v);
    if (!isFinite(v)) return 1;
    return Math.max(0, Math.min(1, v));
  }

  function pctText(v) {
    return Math.round(clamp01(v) * 100) + '%';
  }

  function attrEsc(s) {
    return String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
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
        if (sfx.enabled === 'boolean') return sfx.enabled;
      } catch (e) { /* ignore */ }
    }
    return readKey(KEY_SFX) !== '1';
  }

  function getMusicVolume() {
    var mb = window.MusicBox;
    if (mb && typeof mb.getVolume === 'function') {
      try {
        var v = Number(mb.getVolume());
        if (isFinite(v)) return clamp01(v);
      } catch (e) { /* ignore */ }
    }
    var raw = parseFloat(readKey(KEY_MUSIC_VOLUME));
    return isFinite(raw) ? clamp01(raw) : 1;
  }

  function setMusicVolume(v) {
    v = clamp01(v);
    var mb = window.MusicBox;
    if (mb && typeof mb.setVolume === 'function') {
      try { return mb.setVolume(v); } catch (e) { /* fall through */ }
    }
    writeKey(KEY_MUSIC_VOLUME, String(v));
    return v;
  }

  function getSfxNames() {
    var sfx = window.Sfx;
    if (sfx && sfx.SOUNDS && typeof sfx.SOUNDS === 'object') {
      try {
        var keys = Object.keys(sfx.SOUNDS);
        if (keys.length) return keys;
      } catch (e) { /* ignore */ }
    }
    return SFX_FALLBACK_NAMES.slice();
  }

  function getSfxLabels() {
    var out = {};
    var k;
    for (k in SFX_FALLBACK_LABELS) {
      if (Object.prototype.hasOwnProperty.call(SFX_FALLBACK_LABELS, k)) out[k] = SFX_FALLBACK_LABELS[k];
    }
    var sfx = window.Sfx;
    try {
      if (sfx && sfx.SOUND_LABELS && typeof sfx.SOUND_LABELS === 'object') {
        for (k in sfx.SOUND_LABELS) {
          if (Object.prototype.hasOwnProperty.call(sfx.SOUND_LABELS, k)) out[k] = String(sfx.SOUND_LABELS[k]);
        }
      }
    } catch (e) { /* ignore */ }
    return out;
  }

  function getSfxVolumes() {
    var sfx = window.Sfx;
    if (sfx && typeof sfx.getVolumes === 'function') {
      try {
        var all = sfx.getVolumes();
        if (all && typeof all === 'object') return all;
      } catch (e) { /* ignore */ }
    }
    var names = getSfxNames();
    var parsed = null;
    try { parsed = JSON.parse(readKey(KEY_SFX_VOLUMES) || 'null'); } catch (e2) { /* ignore */ }
    var out = {};
    for (var i = 0; i < names.length; i++) {
      var name = names[i];
      var v = 1;
      if (parsed && typeof parsed === 'object' && parsed[name] !== undefined) {
        var n = Number(parsed[name]);
        if (isFinite(n)) v = clamp01(n);
      }
      out[name] = v;
    }
    return out;
  }

  function getSfxVolume(name) {
    var sfx = window.Sfx;
    if (sfx && typeof sfx.getSoundVolume === 'function') {
      try { return clamp01(sfx.getSoundVolume(name)); } catch (e) { /* ignore */ }
    }
    var all = getSfxVolumes();
    return all[name] !== undefined ? clamp01(all[name]) : 1;
  }

  function setSfxVolume(name, v) {
    v = clamp01(v);
    var sfx = window.Sfx;
    if (sfx && typeof sfx.setSoundVolume === 'function') {
      try { return sfx.setSoundVolume(name, v); } catch (e) { /* fall through */ }
    }
    if (sfx && typeof sfx.setVolume === 'function') {
      try { return sfx.setVolume(v, name); } catch (e2) { /* fall through */ }
    }
    var all = getSfxVolumes();
    all[name] = v;
    writeKey(KEY_SFX_VOLUMES, JSON.stringify(all));
    emitState();
    return v;
  }

  function getMusicTracks() {
    var mb = window.MusicBox;
    if (!mb) return [];
    try {
      if (typeof mb.allTracks === 'function') {
        var list = mb.allTracks();
        if (list && list.length) return list.slice();
      }
      if (mb.tracks && mb.tracks.length) return mb.tracks.slice();
    } catch (e) { /* ignore */ }
    return [];
  }

  function getCurrentTrackObj() {
    var mb = window.MusicBox;
    if (!mb) return null;
    try {
      if (typeof mb.current === 'function') {
        var c = mb.current();
        if (c && c.id) return c;
      }
      if (typeof mb.state === 'function') {
        var st = mb.state();
        if (st && st.track && st.track.id) return st.track;
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  function getCurrentTrackId() {
    var c = getCurrentTrackObj();
    return c ? c.id : null;
  }

  function isMusicPlaying() {
    var mb = window.MusicBox;
    if (!mb) return false;
    try {
      if (typeof mb.isPlaying === 'function') return !!mb.isPlaying();
      if (typeof mb.state === 'function') {
        var st = mb.state();
        return !!(st && st.playing);
      }
    } catch (e) { /* ignore */ }
    return false;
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
    return '点击与提示音 · 可单独调音量';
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
      '.sound-panel{position:fixed;z-index:130;top:64px;right:12px;width:304px;max-width:calc(100vw - 24px);max-height:calc(100vh - 16px);max-height:calc(100dvh - 16px);box-sizing:border-box;padding:10px 10px 8px;border-radius:18px;border:1px solid rgba(255,255,255,.16);background:rgba(12,24,38,.94);color:#eaf6ff;box-shadow:0 18px 50px rgba(0,0,0,.45),0 2px 8px rgba(0,0,0,.25);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);font-family:inherit;text-align:left;opacity:0;visibility:hidden;pointer-events:none;transform:translateY(16px) scale(.98);transform-origin:top right;transition:transform .24s cubic-bezier(.22,.8,.3,1),opacity .18s ease,visibility 0s linear .24s;display:flex;flex-direction:column;overflow:hidden}',
      '.sound-panel.is-open{opacity:1;visibility:visible;pointer-events:auto;transform:translateY(0) scale(1);transition:transform .24s cubic-bezier(.22,.8,.3,1),opacity .18s ease,visibility 0s}',
      '.sound-panel-head{flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 4px 6px 6px}',
      '.sound-panel-title{font-size:14px;font-weight:700;letter-spacing:.04em;color:#ffe4a8}',
      '.sound-panel-close{width:28px;height:28px;border:0;border-radius:50%;background:rgba(255,255,255,.08);color:#fff;font-size:13px;line-height:1;cursor:pointer;-webkit-tap-highlight-color:transparent}',
      '.sound-panel-body{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding-right:2px}',
      '.sound-panel-body::-webkit-scrollbar,.sound-tracks::-webkit-scrollbar,.sound-sfx-list::-webkit-scrollbar{width:4px}',
      '.sound-panel-body::-webkit-scrollbar-thumb,.sound-tracks::-webkit-scrollbar-thumb,.sound-sfx-list::-webkit-scrollbar-thumb{background:rgba(255,255,255,.18);border-radius:999px}',
      '.sound-section{padding:2px 0 4px}',
      '.sound-section + .sound-section{border-top:1px solid rgba(255,255,255,.1);margin-top:4px;padding-top:6px}',
      '.sound-row{display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;padding:8px;margin:0;border:0;border-radius:12px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}',
      '.sound-row:hover{background:rgba(255,255,255,.06)}',
      '.sound-row:active{background:rgba(255,255,255,.1)}',
      '.sound-row:focus-visible,.sound-panel-close:focus-visible,.sound-btn:focus-visible,.sound-track:focus-visible,.sound-mini-btn:focus-visible,.sound-slider:focus-visible{outline:2px solid #f5cf8f;outline-offset:2px}',
      '.sound-row-ico{flex:none;width:30px;height:30px;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;font-size:15px;background:rgba(255,255,255,.08);line-height:1}',
      '.sound-row[aria-checked="false"] .sound-row-ico{opacity:.55;filter:grayscale(.6)}',
      '.sound-row-meta{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}',
      '.sound-row-meta b{font-size:14px;font-weight:600;color:#f4f8fc;line-height:1.25}',
      '.sound-row-meta small{font-size:11px;color:#9db4c8;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.sound-knob{flex:none;position:relative;width:42px;height:24px;border-radius:999px;background:rgba(255,255,255,.16);transition:background .2s ease}',
      '.sound-knob i{position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#e9f2fa;box-shadow:0 1px 3px rgba(0,0,0,.35);transition:transform .2s cubic-bezier(.22,.8,.3,1),background .2s ease}',
      '.sound-row[aria-checked="true"] .sound-knob{background:linear-gradient(135deg,#f7dda8,#e8b96e)}',
      '.sound-row[aria-checked="true"] .sound-knob i{transform:translateX(18px);background:#0b2233}',
      '.sound-slider-row{display:flex;align-items:center;gap:8px;padding:1px 8px 4px}',
      '.sound-slider-label{flex:none;min-width:28px;font-size:11.5px;color:#b9cbdc}',
      '.sound-slider-val{flex:none;min-width:34px;text-align:right;font-size:11px;color:#9db4c8;font-variant-numeric:tabular-nums}',
      '.sound-slider{flex:1;min-width:0;width:100%;height:28px;margin:0;padding:0;background:transparent;-webkit-appearance:none;appearance:none;cursor:pointer;accent-color:#f5cf8f;touch-action:pan-y}',
      '.sound-slider::-webkit-slider-runnable-track{height:4px;border-radius:999px;background:rgba(255,255,255,.2)}',
      '.sound-slider::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:17px;height:17px;margin-top:-6.5px;border-radius:50%;background:linear-gradient(135deg,#ffe9bd,#e8b96e);border:0;box-shadow:0 1px 4px rgba(0,0,0,.45)}',
      '.sound-slider::-moz-range-track{height:4px;border-radius:999px;background:rgba(255,255,255,.2)}',
      '.sound-slider::-moz-range-thumb{width:17px;height:17px;border:0;border-radius:50%;background:linear-gradient(135deg,#ffe9bd,#e8b96e);box-shadow:0 1px 4px rgba(0,0,0,.45)}',
      '.sound-tracks-head{display:flex;align-items:center;justify-content:space-between;margin:4px 8px 3px;font-size:11px;color:#9db4c8;letter-spacing:.03em}',
      '.sound-tracks-head [data-sound-track-state]{color:#f5cf8f;font-size:10.5px}',
      '.sound-tracks{display:flex;flex-direction:column;gap:2px;max-height:158px;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:1px 2px 2px}',
      '.sound-tracks-empty{margin:6px 8px;font-size:11.5px;color:#8fa7bc;line-height:1.5}',
      '.sound-tracks-group{margin:5px 8px 2px;font-size:10.5px;color:#8fa7bc;letter-spacing:.05em}',
      '.sound-track{display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;padding:6px 8px;margin:0;border:1px solid transparent;border-radius:10px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}',
      '.sound-track:hover{background:rgba(255,255,255,.06)}',
      '.sound-track:active{background:rgba(255,255,255,.1)}',
      '.sound-track-ico{flex:none;width:24px;height:24px;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;font-size:11px;background:rgba(255,255,255,.07);color:#b9cbdc;line-height:1}',
      '.sound-track-meta{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}',
      '.sound-track-meta b{font-size:12.5px;font-weight:600;color:#eef5fb;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.sound-track-meta small{font-size:10.5px;color:#8fa7bc;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.sound-track-flag{flex:none;font-size:10px;color:#8fa7bc;white-space:nowrap}',
      '.sound-track.is-current{background:rgba(245,207,143,.13);border-color:rgba(245,207,143,.42)}',
      '.sound-track.is-current .sound-track-ico{background:rgba(245,207,143,.22);color:#ffe4a8}',
      '.sound-track.is-current .sound-track-meta b{color:#ffe4a8}',
      '.sound-track.is-current .sound-track-flag{color:#f5cf8f}',
      '.sound-track.is-playing .sound-track-ico{background:linear-gradient(135deg,#ffe9bd,#e8b96e);color:#0b2233;animation:sound-pulse 1.3s ease-in-out infinite}',
      '@keyframes sound-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.12)}}',
      '.sound-track-actions{display:flex;gap:6px;padding:6px 6px 2px}',
      '.sound-mini-btn{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:3px;min-height:32px;padding:5px 4px;border-radius:10px;border:1px solid rgba(255,255,255,.13);background:rgba(255,255,255,.06);color:#e6f0f8;font:inherit;font-size:11.5px;line-height:1.2;cursor:pointer;-webkit-tap-highlight-color:transparent;white-space:nowrap}',
      '.sound-mini-btn:hover{background:rgba(255,255,255,.11)}',
      '.sound-mini-btn:active{background:rgba(255,255,255,.16)}',
      '.sound-mini-btn:disabled{opacity:.42;cursor:default}',
      '.sound-sfx-list{display:flex;flex-direction:column;gap:1px;max-height:208px;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:1px 2px 2px}',
      '.sound-sfx-row{display:flex;align-items:center;gap:8px;padding:1px 8px;border-radius:10px}',
      '.sound-sfx-row:hover{background:rgba(255,255,255,.04)}',
      '.sound-sfx-name{flex:none;width:44px;font-size:12px;color:#dbe9f5;line-height:1.3}',
      '.sound-sfx-row .sound-slider{height:26px}',
      '.sound-sfx-val{flex:none;min-width:34px;text-align:right;font-size:10.5px;color:#9db4c8;font-variant-numeric:tabular-nums}',
      '.sound-sfx-row.is-zero .sound-sfx-name,.sound-sfx-row.is-zero .sound-sfx-val{color:#7f95a8}',
      '.sound-panel-tip{margin:4px 6px 2px;font-size:10.5px;color:#8fa7bc;line-height:1.4}',
      '@media (prefers-reduced-motion: reduce){.sound-panel,.sound-panel.is-open,.sound-knob i,.sound-btn,.sound-track.is-playing .sound-track-ico{transition:none;animation:none}}'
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
      '<div class="sound-panel-body" data-sound-body>' +
        '<div class="sound-section" data-sound-section="music">' +
          '<button class="sound-row" type="button" role="switch" aria-checked="true" data-sound="music">' +
            '<span class="sound-row-ico" aria-hidden="true">🎵</span>' +
            '<span class="sound-row-meta"><b>背景音乐</b><small data-sound-note="music">已开启</small></span>' +
            '<span class="sound-knob" aria-hidden="true"><i></i></span>' +
          '</button>' +
          '<div class="sound-slider-row">' +
            '<span class="sound-slider-label">音量</span>' +
            '<input class="sound-slider" type="range" min="0" max="100" step="1" value="100" data-music-volume aria-label="背景音乐音量">' +
            '<output class="sound-slider-val" data-music-vol-val>100%</output>' +
          '</div>' +
          '<div class="sound-tracks-head"><span>选择曲目</span><span data-sound-track-state></span></div>' +
          '<div class="sound-tracks" data-sound-tracks role="listbox" aria-label="选择背景音乐"></div>' +
          '<div class="sound-track-actions">' +
            '<button class="sound-mini-btn" type="button" data-sound-act="prev" title="上一首">⏮ 上一首</button>' +
            '<button class="sound-mini-btn" type="button" data-sound-act="stop" title="停止背景音乐">⏹ 停止</button>' +
            '<button class="sound-mini-btn" type="button" data-sound-act="next" title="下一首">下一首 ⏭</button>' +
          '</div>' +
        '</div>' +
        '<div class="sound-section" data-sound-section="sfx">' +
          '<button class="sound-row" type="button" role="switch" aria-checked="true" data-sound="sfx">' +
            '<span class="sound-row-ico" aria-hidden="true">✨</span>' +
            '<span class="sound-row-meta"><b>音效</b><small data-sound-note="sfx">点击与提示音</small></span>' +
            '<span class="sound-knob" aria-hidden="true"><i></i></span>' +
          '</button>' +
          '<div class="sound-sfx-list" data-sound-sfx-list></div>' +
        '</div>' +
        '<p class="sound-panel-tip">点歌即切换背景音乐；每个音效都能单独调大小，调完自动记住。</p>' +
      '</div>';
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

  // ---------------- 曲目列表 ----------------
  function appendTrackButtons(box, list, curId, playing) {
    for (var i = 0; i < list.length; i++) {
      var t = list[i];
      if (!t || !t.id) continue;
      var cur = t.id === curId;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'sound-track' + (cur ? ' is-current' : '') + (cur && playing ? ' is-playing' : '');
      b.setAttribute('data-track-id', t.id);
      b.setAttribute('role', 'option');
      b.setAttribute('aria-selected', cur ? 'true' : 'false');
      if (t.name) b.title = t.name;
      var ico = document.createElement('span');
      ico.className = 'sound-track-ico';
      ico.setAttribute('aria-hidden', 'true');
      ico.textContent = cur && playing ? '▶' : '♪';
      var meta = document.createElement('span');
      meta.className = 'sound-track-meta';
      var nm = document.createElement('b');
      nm.textContent = t.name || t.id;
      meta.appendChild(nm);
      if (t.desc) {
        var ds = document.createElement('small');
        ds.textContent = t.desc;
        meta.appendChild(ds);
      }
      var flag = document.createElement('span');
      flag.className = 'sound-track-flag';
      flag.textContent = cur ? (playing ? '正在播放' : '当前') : '';
      b.appendChild(ico);
      b.appendChild(meta);
      b.appendChild(flag);
      box.appendChild(b);
    }
  }

  function renderTracks() {
    if (!panel) return;
    var box = panel.querySelector('[data-sound-tracks]');
    if (!box) return;
    var tracks = getMusicTracks();
    var curId = getCurrentTrackId();
    var playing = isMusicPlaying();
    var loading = false;
    var err = '';
    try {
      var mb = window.MusicBox;
      var st = mb && typeof mb.state === 'function' ? mb.state() : null;
      if (st) {
        loading = !!st.loading;
        err = st.lastError || '';
      }
    } catch (e) { /* ignore */ }
    var sig = tracks.map(function (t) { return (t && t.id ? t.id : '') + ':' + (t && t.name ? t.name : '') + ':' + (t && t.custom ? 'c' : 'b'); }).join('|') +
      '#' + curId + '#' + (playing ? '1' : '0') + '#' + (loading ? '1' : '0') + '#' + err;
    if (sig !== tracksSig) {
      tracksSig = sig;
      var prevScroll = 0;
      try { prevScroll = box.scrollTop || 0; } catch (e1) { /* ignore */ }
      box.innerHTML = '';
      if (!tracks.length) {
        var empty = document.createElement('p');
        empty.className = 'sound-tracks-empty';
        empty.textContent = '音乐模块未加载，暂时不能选曲。';
        box.appendChild(empty);
      } else {
        var builtin = tracks.filter(function (t) { return !t.custom; });
        var mine = tracks.filter(function (t) { return t.custom; });
        appendTrackButtons(box, builtin, curId, playing);
        if (mine.length) {
          var g = document.createElement('div');
          g.className = 'sound-tracks-group';
          g.textContent = '我的歌单';
          box.appendChild(g);
          appendTrackButtons(box, mine, curId, playing);
        }
      }
      try { box.scrollTop = prevScroll; } catch (e2) { /* ignore */ }
      if (isOpen) ensureCurrentTrackVisible();
    }

    var headState = panel.querySelector('[data-sound-track-state]');
    if (headState) {
      var curTrack = getCurrentTrackObj();
      var txt = '';
      if (err) txt = '播放失败：' + err;
      else if (curTrack && playing) txt = '正在播放';
      else if (curTrack) txt = '当前曲目';
      headState.textContent = txt;
    }

    var hasTracks = tracks.length > 0;
    var btns = panel.querySelectorAll('[data-sound-act]');
    for (var i = 0; i < btns.length; i++) {
      var act = btns[i].getAttribute('data-sound-act');
      if (act === 'prev' || act === 'next') btns[i].disabled = !hasTracks;
      else if (act === 'stop') btns[i].disabled = !(playing || getMusicOn());
    }
  }

  function playMusicById(id) {
    if (!id) return;
    var mb = window.MusicBox;
    if (!mb) return;
    var r = null;
    try {
      if (typeof mb.playTrack === 'function') r = mb.playTrack(id);
      else if (typeof mb.setTrack === 'function') r = mb.setTrack(id);
    } catch (e) { r = null; }
    // MusicBox 在 playTrack 内同步更新当前曲目并 emit；这里立刻兜底刷新一次
    paint();
    emitState();
    if (r && typeof r.then === 'function') {
      r.then(function () { paint(); emitState(); }, function () { paint(); emitState(); });
    }
  }

  // 让当前曲目在列表可视区域内（打开面板 / 曲目列表刷新时）
  function ensureCurrentTrackVisible() {
    if (!panel) return;
    var box = panel.querySelector('[data-sound-tracks]');
    if (!box) return;
    var curEl = box.querySelector('.is-current');
    if (!curEl) return;
    try {
      var cr = curEl.getBoundingClientRect();
      var br = box.getBoundingClientRect();
      if (cr.top < br.top) box.scrollTop -= (br.top - cr.top);
      else if (cr.bottom > br.bottom) box.scrollTop += (cr.bottom - br.bottom);
    } catch (e) { /* ignore */ }
  }

  function onMusicAction(act) {
    var tracks = getMusicTracks();
    var mb = window.MusicBox;
    if (act === 'stop') {
      if (mb) {
        try {
          if (typeof mb.stop === 'function') mb.stop();
          else if (typeof mb.pause === 'function') mb.pause();
        } catch (e) { /* ignore */ }
      } else {
        setMusicOn(false);
      }
      paint();
      emitState();
      return;
    }
    if (!tracks.length) return;
    var curId = getCurrentTrackId();
    var idx = -1;
    for (var i = 0; i < tracks.length; i++) {
      if (tracks[i] && tracks[i].id === curId) { idx = i; break; }
    }
    var n = tracks.length;
    var nextIdx;
    if (act === 'prev') nextIdx = idx < 0 ? n - 1 : (idx - 1 + n) % n;
    else nextIdx = idx < 0 ? 0 : (idx + 1) % n;
    var nextTrack = tracks[nextIdx];
    if (nextTrack && nextTrack.id) playMusicById(nextTrack.id);
  }

  // ---------------- 音效列表 ----------------
  function renderSfxList() {
    if (!panel) return;
    var box = panel.querySelector('[data-sound-sfx-list]');
    if (!box) return;
    var names = getSfxNames();
    var labels = getSfxLabels();
    var vols = getSfxVolumes();
    var sig = names.join(',') + '#' + names.map(function (n) { return labels[n] || ''; }).join(',');
    if (sig !== sfxSig) {
      sfxSig = sig;
      box.innerHTML = '';
      for (var i = 0; i < names.length; i++) {
        var name = names[i];
        var label = labels[name] || name;
        var row = document.createElement('div');
        row.className = 'sound-sfx-row';
        row.setAttribute('data-sfx-row', name);
        var lab = document.createElement('span');
        lab.className = 'sound-sfx-name';
        lab.textContent = label;
        var inp = document.createElement('input');
        inp.type = 'range';
        inp.className = 'sound-slider';
        inp.min = '0';
        inp.max = '100';
        inp.step = '1';
        inp.setAttribute('data-sfx-volume', name);
        inp.setAttribute('aria-label', label + '音效音量');
        inp.value = String(Math.round(clamp01(vols[name] !== undefined ? vols[name] : 1) * 100));
        var out = document.createElement('output');
        out.className = 'sound-sfx-val';
        out.setAttribute('data-sfx-val', name);
        row.appendChild(lab);
        row.appendChild(inp);
        row.appendChild(out);
        box.appendChild(row);
      }
    }
    for (var j = 0; j < names.length; j++) {
      syncSfxRow(names[j], vols[names[j]] !== undefined ? vols[names[j]] : 1);
    }
  }

  function syncSfxRow(name, v) {
    if (!panel) return;
    v = clamp01(v);
    var key = attrEsc(name);
    var inp = panel.querySelector('[data-sfx-volume="' + key + '"]');
    if (inp) {
      var want = Math.round(v * 100);
      if (Math.abs(Number(inp.value) - want) > 0.5) inp.value = String(want);
      var row = closest(inp, '.sound-sfx-row');
      if (row) row.classList.toggle('is-zero', v <= 0);
    }
    var out = panel.querySelector('[data-sfx-val="' + key + '"]');
    if (out) out.textContent = pctText(v);
  }

  function syncMusicVolumeUi() {
    if (!panel) return;
    var mv = getMusicVolume();
    var mSlider = panel.querySelector('[data-music-volume]');
    if (mSlider) {
      var want = Math.round(mv * 100);
      if (Math.abs(Number(mSlider.value) - want) > 0.5) mSlider.value = String(want);
    }
    var mVal = panel.querySelector('[data-music-vol-val]');
    if (mVal) mVal.textContent = pctText(mv);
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

    syncMusicVolumeUi();
    renderTracks();
    renderSfxList();

    panel.classList.toggle('is-open', isOpen);
    panel.setAttribute('aria-hidden', isOpen ? 'false' : 'true');
    if (isOpen) positionPanel();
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
    var margin = 8;
    var maxH = Math.max(180, vh - margin * 2);
    panel.style.maxHeight = Math.round(maxH) + 'px';
    var pw = panel.offsetWidth || 304;
    var ph = panel.offsetHeight || 360;
    if (ph > maxH) ph = maxH;

    var top = rect.bottom + 8;
    if (top + ph > vh - margin) {
      var above = rect.top - ph - 8;
      if (above >= margin) top = above;
      else top = Math.max(margin, vh - ph - margin);
    }
    if (top < margin) top = margin;
    var left = rect.right - pw;
    if (left < margin) left = margin;
    if (left + pw > vw - margin) left = Math.max(margin, vw - pw - margin);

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
    ensureCurrentTrackVisible();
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
    var t = e.target;
    var closeEl = closest(t, '.sound-panel-close');
    if (closeEl) {
      closePanel(true);
      return;
    }
    var trackEl = closest(t, '[data-track-id]');
    if (trackEl && panel && panel.contains(trackEl)) {
      playMusicById(trackEl.getAttribute('data-track-id'));
      return;
    }
    var actEl = closest(t, '[data-sound-act]');
    if (actEl && panel && panel.contains(actEl)) {
      if (!actEl.disabled) onMusicAction(actEl.getAttribute('data-sound-act'));
      return;
    }
    var row = closest(t, '[data-sound]');
    if (!row || !panel || !panel.contains(row)) return;
    var kind = row.getAttribute('data-sound');
    if (kind === 'music') toggleMusic();
    else if (kind === 'sfx') toggleSfx();
  }

  function onPanelInput(e) {
    var t = e.target;
    if (!t || typeof t.getAttribute !== 'function') return;
    if (t.hasAttribute('data-music-volume')) {
      var mv = clamp01(Number(t.value) / 100);
      setMusicVolume(mv);
      var mVal = panel && panel.querySelector('[data-music-vol-val]');
      if (mVal) mVal.textContent = pctText(mv);
      emitState();
      return;
    }
    var name = t.getAttribute('data-sfx-volume');
    if (name) {
      var sv = clamp01(Number(t.value) / 100);
      setSfxVolume(name, sv);
      syncSfxRow(name, sv);
      emitState();
    }
  }

  // 松开滑杆时给一声该音效的试听（只有音效开启且音量 > 0 才会响）
  function onPanelChange(e) {
    var t = e.target;
    if (!t || typeof t.getAttribute !== 'function') return;
    var name = t.getAttribute('data-sfx-volume');
    if (!name) return;
    if (!getSfxOn()) return;
    if (getSfxVolume(name) <= 0) return;
    if (window.Sfx && typeof window.Sfx.play === 'function') {
      try { window.Sfx.play(name); } catch (e) { /* ignore */ }
    }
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
    panel.addEventListener('input', onPanelInput);
    panel.addEventListener('change', onPanelChange);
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
    var curTrack = getCurrentTrackObj();
    return {
      open: isOpen,
      music: musicOn,
      sfx: sfxOn,
      muted: !musicOn && !sfxOn,
      button: btn,
      panel: panel,
      track: curTrack ? curTrack.id : null,
      trackName: curTrack ? (curTrack.name || curTrack.id) : null,
      playing: isMusicPlaying(),
      musicVolume: getMusicVolume(),
      sfxVolumes: getSfxVolumes(),
      keys: {
        music: KEY_MUSIC,
        sfx: KEY_SFX,
        musicVolume: KEY_MUSIC_VOLUME,
        sfxVolumes: KEY_SFX_VOLUMES
      }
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
    setMusicVolume: function (v) {
      var r = setMusicVolume(v);
      paint();
      emitState();
      return r;
    },
    setSfxVolume: function (name, v) {
      var r = setSfxVolume(name, v);
      paint();
      emitState();
      return r;
    },
    getSfxVolumes: getSfxVolumes,
    KEYS: {
      music: KEY_MUSIC,
      sfx: KEY_SFX,
      musicVolume: KEY_MUSIC_VOLUME,
      sfxVolumes: KEY_SFX_VOLUMES
    }
  };

  window.SoundCenter = api;
})();
