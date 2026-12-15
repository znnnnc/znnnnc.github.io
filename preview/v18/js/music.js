/**
 * 圣诞背景音乐播放器 v5
 *
 * 结论：微信里 <audio> 用「一首一个独立元素」最稳（不换 src），
 * 再配合很小的音频文件（32kbps 单声道，最大 1.3MB）+ 边下边播，点击后马上出声。
 * 上一版用 AudioContext 要先下完整首才能解码（慢网就卡在"正在加载音乐"），所以换回来了。
 *
 * 内置 8 首真实的圣诞颂歌（Kevin MacLeod / incompetech.com，CC BY 4.0）
 * 支持导入自己的歌单：本地音频文件（IndexedDB）或音频直链
 */
(function () {
  'use strict';

  var TRACKS = [
    { id: 'wish', name: 'We Wish You a Merry Christmas', desc: '圣诞快乐 · 欢快的合唱', file: 'We Wish You.mp3' },
    { id: 'jingle', name: 'Jingle Bells', desc: '铃儿响叮当', file: 'Jingle Bells 3.mp3' },
    { id: 'xmas', name: 'Oh, Christmas Tree', desc: '哦，圣诞树', file: 'Oh Xmas.mp3' },
    { id: 'deck', name: 'Deck the Halls', desc: '装饰大厅', file: 'Deck the Halls B.mp3' },
    { id: 'housetop', name: 'Up on a Housetop', desc: '屋顶上', file: 'Up on a Housetop.mp3' },
    { id: 'adeste', name: 'Adeste Fideles', desc: '齐来崇拜 · 八音盒', file: 'Adeste Fideles Shorter.mp3' },
    { id: 'chimes', name: 'Winter Chimes', desc: '冬日钟声 · 钢琴', file: 'Winter Chimes.mp3' },
    { id: 'clear', name: 'It Came Upon a Midnight Clear', desc: '午夜晴空 · 安静', file: 'It Came Upon a Midnight Clear.mp3' }
  ];

  var CREDIT = '音乐：Kevin MacLeod (incompetech.com) · CC BY 4.0';

  TRACKS.forEach(function (t) {
    t.src = './audio/' + encodeURIComponent(t.file);
    t.builtin = true;
    t.credit = CREDIT;
  });

  var KEY_TRACK = 'xmas_music_track_v2';
  var KEY_MUTED = 'xmas_music_muted_v3';
  var KEY_URLS = 'xmas_music_urls_v1';
  var KEY_VOLUME = 'xmas_music_volume_v1';
  var DUCK_FACTOR = 0.4; // 音效/BGM 让位时 BGM 降到用户音量的 40%

  var supported = typeof window !== 'undefined' && typeof window.Audio !== 'undefined';
  var players = {}; // id -> Audio
  var blobUrls = {}; // id -> blob: URL（后台提前下好的）
  var warming = {};
  var warmRunning = false;
  var listeners = [];
  var playing = false;
  var wantPlaying = false;
  var muted = false;
  var lastError = '';
  var allTracks = TRACKS.slice();
  var trackIndex = 0;
  var custom = [];

  try {
    muted = localStorage.getItem(KEY_MUTED) === '1';
  } catch (e) {
    /* ignore */
  }
  // 用户手动音量（0~1）。duck 只做乘数，不改写它，所以不会覆盖用户设置。
  var userVolume = 1;
  try {
    var savedVolume = parseFloat(localStorage.getItem(KEY_VOLUME));
    if (isFinite(savedVolume)) userVolume = Math.max(0, Math.min(1, savedVolume));
  } catch (e) {
    /* ignore */
  }
  var duckActive = false;
  var duckUntil = 0;
  var duckTimer = null;
  var volTimer = null;

  function current() {
    return allTracks[trackIndex] || allTracks[0] || TRACKS[0];
  }

  function emit() {
    var s = state();
    listeners.forEach(function (fn) {
      try {
        fn(s);
      } catch (e) {
        /* ignore */
      }
    });
  }

  function loadingNow() {
    var el = players[current().id];
    if (!wantPlaying || !el) return false;
    return el.readyState < 3;
  }

  function state() {
    return {
      playing: playing,
      muted: muted,
      enabled: !muted,
      volume: userVolume,
      effectiveVolume: effectiveVolume(),
      ducking: duckActive,
      track: current(),
      supported: supported,
      tracks: allTracks.slice(),
      lastError: lastError,
      loading: loadingNow()
    };
  }

  function saveTrack() {
    try {
      localStorage.setItem(KEY_TRACK, current().id);
    } catch (e) {
      /* ignore */
    }
  }

  function saveMuted() {
    try {
      localStorage.setItem(KEY_MUTED, muted ? '1' : '0');
    } catch (e) {
      /* ignore */
    }
  }

  // ---------------- 音量 / duck（BGM 给音效让位） ----------------
  function clampVolume(v) {
    v = Number(v);
    if (!isFinite(v)) return 1;
    return Math.max(0, Math.min(1, v));
  }

  function eachPlayer(fn) {
    Object.keys(players).forEach(function (id) {
      var el = players[id];
      if (!el) return;
      try { fn(el); } catch (e) { /* ignore */ }
    });
  }

  function setElVolume(el, v) {
    try { el.volume = clampVolume(v); } catch (e) { /* ignore */ }
  }

  function effectiveVolume() {
    return clampVolume(userVolume) * (duckActive ? DUCK_FACTOR : 1);
  }

  function setAllVolumes(v) {
    eachPlayer(function (el) { setElVolume(el, v); });
  }

  // 每 ~24ms 向目标音量靠近 40%，平滑起落；到达后自动停表。
  // 用定时器而不是 WebAudio/volumechange，是为了兼容移动端 <audio>。
  function startVolumeRamp() {
    if (volTimer) return;
    if (typeof setInterval !== 'function') {
      setAllVolumes(effectiveVolume());
      return;
    }
    volTimer = setInterval(function () {
      var target = effectiveVolume();
      var left = 0;
      eachPlayer(function (el) {
        var cur = typeof el.volume === 'number' ? el.volume : target;
        var diff = target - cur;
        if (Math.abs(diff) < 0.012) {
          if (cur !== target) setElVolume(el, target);
        } else {
          setElVolume(el, cur + diff * 0.4);
          left++;
        }
      });
      if (!left) {
        clearInterval(volTimer);
        volTimer = null;
      }
    }, 24);
  }

  function duckTimerTick() {
    var left = duckUntil - Date.now();
    if (left > 0) {
      duckTimer = setTimeout(duckTimerTick, left);
      return;
    }
    duckTimer = null;
    duckActive = false;
    startVolumeRamp();
  }

  // 临时把 BGM 降到用户音量的 ~40%，hold 毫秒后平滑恢复。
  // 连续调用会延长让位时间（取较晚的结束点）；不修改 userVolume、不持久化、不 emit。
  function duck(ms) {
    var hold = Number(ms);
    if (!isFinite(hold) || hold < 60) hold = 180;
    var now = Date.now();
    duckUntil = Math.max(duckUntil, now + hold);
    duckActive = true;
    if (duckTimer) clearTimeout(duckTimer);
    duckTimer = setTimeout(duckTimerTick, Math.max(0, duckUntil - now));
    startVolumeRamp();
    return effectiveVolume();
  }

  function unduck() {
    if (duckTimer) {
      clearTimeout(duckTimer);
      duckTimer = null;
    }
    duckUntil = 0;
    if (!duckActive) return effectiveVolume();
    duckActive = false;
    startVolumeRamp();
    return effectiveVolume();
  }

  // 手动设置音量：与 duck 相乘，互不覆盖
  function setVolume(v) {
    userVolume = clampVolume(v);
    try { localStorage.setItem(KEY_VOLUME, String(userVolume)); } catch (e) { /* ignore */ }
    startVolumeRamp();
    emit();
    return userVolume;
  }

  function getVolume() {
    return userVolume;
  }

  function isDucking() {
    return duckActive;
  }

  function bindPlayer(el, id) {
    el.addEventListener('playing', function () {
      if (current().id !== id) return;
      playing = true;
      lastError = '';
      emit();
    });
    el.addEventListener('play', function () {
      if (current().id !== id) return;
      playing = true;
      emit();
    });
    el.addEventListener('canplay', function () {
      if (current().id !== id) return;
      emit();
    });
    el.addEventListener('pause', function () {
      if (current().id !== id) return;
      playing = false;
      emit();
    });
    el.addEventListener('ended', function () {
      if (current().id !== id) return;
      advance();
    });
    el.addEventListener('error', function () {
      if (current().id !== id) return;
      playing = false;
      lastError = '音频加载失败';
      emit();
    });
  }

  // 后台下载成 Blob：点歌时不用等网络（用 blob URL）
  function warmTrack(t) {
    if (!t || blobUrls[t.id] || warming[t.id]) return;
    warming[t.id] = true;
    fetch(t.src)
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.blob();
      })
      .then(function (b) {
        blobUrls[t.id] = URL.createObjectURL(b);
      })
      .catch(function () {})
      .then(function () {
        delete warming[t.id];
      });
  }

  // 页面空闲后，一首一首把剩下的歌都下好（不抢当前播放的）
  function warmAll() {
    if (warmRunning) return;
    warmRunning = true;
    var i = 1;
    function next() {
      if (i >= allTracks.length) {
        warmRunning = false;
        return;
      }
      var t = allTracks[(trackIndex + i) % allTracks.length];
      i++;
      // 只后台预热内置的 8 首；自己导入的歌（尤其大文件 / 外链）不主动整首下载，
      // 否则会把带宽占满，反而点它的时候一直不播。
      if (!t || !t.builtin || blobUrls[t.id] || warming[t.id]) {
        setTimeout(next, 120);
        return;
      }
      warming[t.id] = true;
      fetch(t.src)
        .then(function (r) { return r.ok ? r.blob() : null; })
        .then(function (b) { if (b) blobUrls[t.id] = URL.createObjectURL(b); })
        .catch(function () {})
        .then(function () {
          delete warming[t.id];
          setTimeout(next, 150);
        });
    }
    next();
  }

  // V1.7.2：其余 7 首（约 13 MB）不再一打开页面就偷偷下 —— 慢网会把首屏脚本堵死。
  // 等用户真的开始听歌（play 成功）之后，再晚 3 秒一首一首慢慢下；省流模式直接不下。
  var warmAllStarted = false;
  function startWarmAll() {
    if (warmAllStarted) return;
    try {
      var conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if (conn && conn.saveData) return;
    } catch (e) { /* ignore */ }
    warmAllStarted = true;
    setTimeout(function () {
      try { warmAll(); } catch (e) { /* ignore */ }
    }, 3000);
  }

  // 每首歌自己的 <audio>（不换 src）
  function getPlayer(t) {
    if (!t) return null;
    var el = players[t.id];
    if (el) return el;
    el = new Audio();
    el.preload = t.builtin ? 'auto' : 'metadata';
    el.src = blobUrls[t.id] || t.src;
    setElVolume(el, effectiveVolume());
    players[t.id] = el;
    bindPlayer(el, t.id);
    try {
      el.load();
    } catch (e) {
      /* ignore */
    }
    return el;
  }

  function pauseOthers(keepId) {
    Object.keys(players).forEach(function (id) {
      if (id === keepId) return;
      try {
        players[id].pause();
      } catch (e) {
        /* ignore */
      }
    });
  }

  // 开始播这一首后，顺手让下一首开始在后台缓冲（不播）
  function prefetchNext() {
    var i = allTracks.indexOf(current());
    if (i < 0 || !allTracks.length) return;
    var next = allTracks[(i + 1) % allTracks.length];
    if (!next || players[next.id]) return;
    try {
      getPlayer(next);
    } catch (e) {
      /* ignore */
    }
  }

  function advance() {
    if (!allTracks.length) return;
    trackIndex = (trackIndex + 1) % allTracks.length;
    saveTrack();
    playing = false;
    emit();
    play();
  }

  function play() {
    if (!supported) return Promise.resolve(false);
    var t = current();
    var el = getPlayer(t);
    if (!el) return Promise.resolve(false);
    pauseOthers(t.id);
    wantPlaying = true;
    setElVolume(el, effectiveVolume());
    var r;
    try {
      r = el.play();
    } catch (e) {
      lastError = (e && e.message) || '播放失败';
      return Promise.resolve(false);
    }
    if (r && typeof r.then === 'function') {
      return r.then(function () {
        playing = true;
        wantPlaying = true;
        muted = false;
        lastError = '';
        saveMuted();
        emit();
        startWarmAll();
        return true;
      }).catch(function (err) {
        playing = false;
        lastError = (err && (err.name || err.message)) || '被浏览器拦住了';
        emit();
        return false;
      });
    }
    playing = true;
    wantPlaying = true;
    muted = false;
    lastError = '';
    saveMuted();
    emit();
    startWarmAll();
    return Promise.resolve(true);
  }

  function pause() {
    var el = players[current().id];
    if (el) el.pause();
    playing = false;
    wantPlaying = false;
    muted = true;
    saveMuted();
    emit();
  }

  // 切歌并立刻在"点击的同一个调用栈"里开始播放
  function playTrack(id) {
    var i = allTracks.findIndex(function (t) {
      return t.id === id;
    });
    if (i >= 0 && i !== trackIndex) {
      pauseOthers('');
      trackIndex = i;
      saveTrack();
      emit();
    }
    return play();
  }

  // 只是切页面时停一下，不记成"用户手动暂停"
  function suspend() {
    var el = players[current().id];
    if (el) el.pause();
    playing = false;
    wantPlaying = false;
    emit();
  }

  function toggle() {
    if (playing) {
      pause();
      return Promise.resolve(false);
    }
    return play();
  }

  // 一致化的 enabled API（与 Sfx.enabled / setEnabled / isEnabled 对齐）
  function setEnabled(on) {
    if (on) return play();
    pause();
    return Promise.resolve(false);
  }

  function isEnabled() {
    return !muted;
  }

  function tryAutoplay() {
    if (muted) return Promise.resolve(false);
    return play();
  }

  function setTrack(id) {
    var i = allTracks.findIndex(function (t) {
      return t.id === id;
    });
    if (i < 0) return Promise.resolve(current().id);
    var wasPlaying = playing || wantPlaying;
    if (i === trackIndex) {
      return wasPlaying ? play().then(function () { return current().id; }) : Promise.resolve(current().id);
    }
    pauseOthers('');
    trackIndex = i;
    saveTrack();
    emit();
    if (wasPlaying) {
      return play().then(function () {
        return current().id;
      });
    }
    return Promise.resolve(current().id);
  }

  function nextTrack() {
    var i = (trackIndex + 1) % allTracks.length;
    return setTrack(allTracks[i].id);
  }

  function prevTrack() {
    if (!allTracks.length) return Promise.resolve(current().id);
    var i = (trackIndex - 1 + allTracks.length) % allTracks.length;
    return setTrack(allTracks[i].id);
  }

  // 停止播放（与 pause 相同，但语义上给"停止"按钮用；不改变当前选中的曲目）
  function stop() {
    pause();
  }

  function onChange(fn) {
    listeners.push(fn);
    try {
      fn(state());
    } catch (e) {
      /* ignore */
    }
  }

  // ---------------- 我的歌单 ----------------
  function openDB() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) return reject(new Error('no indexedDB'));
      var req = indexedDB.open('xmas_music_v1', 1);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains('files')) db.createObjectStore('files', { keyPath: 'id' });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function dbAll() {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction('files', 'readonly');
        var req = tx.objectStore('files').getAll();
        req.onsuccess = function () { resolve(req.result || []); };
        req.onerror = function () { reject(req.error); };
      });
    });
  }

  function dbPut(item) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction('files', 'readwrite');
        tx.objectStore('files').put(item);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }

  function dbDelete(id) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction('files', 'readwrite');
        tx.objectStore('files').delete(id);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }

  function loadUrls() {
    try {
      return JSON.parse(localStorage.getItem(KEY_URLS) || '[]') || [];
    } catch (e) {
      return [];
    }
  }

  function saveUrls(list) {
    try {
      localStorage.setItem(KEY_URLS, JSON.stringify(list));
    } catch (e) {
      /* ignore */
    }
  }

  function rebuildAll() {
    allTracks = TRACKS.concat(custom);
    var saved = '';
    try {
      saved = localStorage.getItem(KEY_TRACK) || '';
    } catch (e) {
      /* ignore */
    }
    var i = allTracks.findIndex(function (t) { return t.id === saved; });
    trackIndex = i >= 0 ? i : 0;
  }

  var customLoaded = false;

  function loadCustom() {
    if (customLoaded) return Promise.resolve(custom);
    customLoaded = true;
    var filesPromise = dbAll().catch(function () { return []; });
    return filesPromise.then(function (rows) {
      var list = [];
      rows.forEach(function (r) {
        if (!r || !r.blob) return;
        try {
          list.push({
            id: r.id,
            name: r.name || '我的音乐',
            desc: '我导入的 · ' + (r.name || ''),
            src: URL.createObjectURL(r.blob),
            builtin: false,
            custom: true
          });
        } catch (e) {
          /* ignore */
        }
      });
      loadUrls().forEach(function (u) {
        if (!u || !u.url) return;
        list.push({
          id: u.id,
          name: u.name || '链接音乐',
          desc: u.url,
          src: u.url,
          builtin: false,
          custom: true,
          link: true
        });
      });
      custom = list;
      rebuildAll();
      emit();
      return custom;
    });
  }

  function addFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    var added = [];
    return files.reduce(function (chain, f) {
      return chain.then(function () {
        if (!f || !/^(audio|video)\//.test(f.type || '') && !/\.(mp3|m4a|aac|wav|ogg|flac|mp4|mov|m4v|webm)$/i.test(f.name || '')) return;
        var id = 'file_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
        return dbPut({ id: id, name: f.name.replace(/\.[^.]+$/, ''), blob: f, addedAt: Date.now() }).then(function () {
          added.push(id);
        });
      });
    }, Promise.resolve()).then(function () {
      customLoaded = false;
      return loadCustom();
    }).then(function () {
      return added;
    });
  }

  function addUrl(url, name) {
    var u = String(url || '').trim();
    if (!/^https?:\/\//i.test(u)) return Promise.reject(new Error('链接要以 http 开头'));
    var list = loadUrls();
    list.push({
      id: 'url_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7),
      name: String(name || '').trim() || '链接音乐',
      url: u
    });
    saveUrls(list);
    customLoaded = false;
    return loadCustom();
  }

  // 粘贴抖音 / 快手分享链接 → 云端解析出视频地址 → 加进歌单（当背景音播）
  function addVideoLink(text) {
    var m = String(text || '').match(/https?:\/\/[^\s"'<>，。]+/);
    if (!m) return Promise.reject(new Error('先粘贴一条抖音 / 快手分享链接'));
    var u = m[0];
    if (!/(douyin\.com|iesdouyin\.com|kuaishou\.com|chenzhongtech\.com|gifshow\.com)/i.test(u)) {
      return Promise.reject(new Error('只支持抖音 / 快手链接'));
    }
    var cfg = window.CLOUD || {};
    var base = cfg.supabaseUrl || 'https://eqbutzdxkhcrtpvvszyr.supabase.co';
    var key = cfg.supabaseAnonKey || 'sb_publishable_t1lEt92VHAbbsb6YCdsiBA_0M_hfpXC';
    return fetch(base + '/functions/v1/tree', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: key, Authorization: 'Bearer ' + key },
      body: JSON.stringify({ path: 'resolveVideo', method: 'POST', body: { url: u } })
    })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res || !res.ok || !res.videoUrl) throw new Error((res && res.msg) || '没解析出来，换个链接试试');
        var list = loadUrls();
        list.push({
          id: 'vid_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7),
          name: String(res.title || '视频背景音').slice(0, 20),
          url: res.videoUrl
        });
        saveUrls(list);
        customLoaded = false;
        return loadCustom();
      });
  }

  function removeCustom(id) {
    var t = custom.find(function (x) { return x.id === id; });
    if (!t) return Promise.resolve();
    if (t.link) {
      saveUrls(loadUrls().filter(function (u) { return u.id !== id; }));
      customLoaded = false;
      return loadCustom();
    }
    return dbDelete(id).then(function () {
      try { URL.revokeObjectURL(t.src); } catch (e) { /* ignore */ }
    }).then(function () {
      customLoaded = false;
      return loadCustom();
    });
  }

  // 切到后台就停，回来时如果之前是播放状态就继续
  var resumeAfterHidden = false;
  document.addEventListener('visibilitychange', function () {
    var el = players[current().id];
    if (document.hidden && playing) {
      resumeAfterHidden = true;
      if (el) el.pause();
    } else if (!document.hidden && resumeAfterHidden) {
      resumeAfterHidden = false;
      play();
    }
  });

  function init() {
    var saved = '';
    try {
      saved = localStorage.getItem(KEY_TRACK) || '';
    } catch (e) {
      /* ignore */
    }
    var i = TRACKS.findIndex(function (t) { return t.id === saved; });
    if (i >= 0) trackIndex = i;
    loadCustom();
    // V1.7.2：歌有 1–3 MB，一打开页面就下载会把慢网的首屏脚本全堵住（实测 app.js 要 13 秒）。
    // 所以先不下载：等用户第一次点屏幕/按键（要听歌了），或者页面 load 4 秒之后，
    // 才把当前这首准备好；其余的等真的开始播了再由 startWarmAll() 慢慢下。
    var kicked = false;
    function kick() {
      if (kicked) return;
      kicked = true;
      try { getPlayer(current()); } catch (e) { /* ignore */ }
    }
    if (document.readyState === 'complete') setTimeout(kick, 4000);
    else window.addEventListener('load', function () { setTimeout(kick, 4000); });
    var gestureKick = function () {
      document.removeEventListener('pointerdown', gestureKick, true);
      document.removeEventListener('keydown', gestureKick, true);
      kick();
    };
    try {
      document.addEventListener('pointerdown', gestureKick, true);
      document.addEventListener('keydown', gestureKick, true);
    } catch (e) { /* ignore */ }
  }

  init();

  window.MusicBox = {
    tracks: TRACKS,
    allTracks: function () { return allTracks.slice(); },
    play: play,
    pause: pause,
    toggle: toggle,
    setEnabled: setEnabled,
    isEnabled: isEnabled,
    setVolume: setVolume,
    getVolume: getVolume,
    getEffectiveVolume: effectiveVolume,
    duck: duck,
    unduck: unduck,
    isDucking: isDucking,
    tryAutoplay: tryAutoplay,
    setTrack: setTrack,
    playTrack: playTrack,
    suspend: suspend,
    nextTrack: nextTrack,
    prevTrack: prevTrack,
    stop: stop,
    onChange: onChange,
    current: current,
    isPlaying: function () { return playing; },
    isMuted: function () { return muted; },
    isSupported: function () { return supported; },
    state: state,
    loadCustom: loadCustom,
    addFiles: addFiles,
    addUrl: addUrl,
    addVideoLink: addVideoLink,
    removeCustom: removeCustom,
    credit: CREDIT
  };

  // 只读属性：MusicBox.enabled === !MusicBox.isMuted()
  try {
    Object.defineProperty(window.MusicBox, 'enabled', {
      get: function () { return !muted; },
      enumerable: true
    });
  } catch (e) {
    /* ignore */
  }
})();
