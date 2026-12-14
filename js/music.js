/**
 * 圣诞背景音乐播放器 v4 —— Web Audio 引擎
 *
 * 为什么重写：微信 / iOS 对 <audio> 换 src 卡得很死（上一版只弄得响一首）。
 * 现在用 AudioContext + AudioBuffer 播放：
 *   - 整首歌先 fetch → decodeAudioData 成 PCM 存内存，播放时用 BufferSource，不碰 <audio>
 *   - 在用户点屏幕/点歌的那一下同步 ctx.resume()，之后整个 AudioContext 就解锁了 → 接近自动播放
 *   - 上一首快放完时，下一首已经在内存里：结束的同一时刻开始下一首，中间不断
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

  var AC = window.AudioContext || window.webkitAudioContext;
  var supported = !!AC;

  var ctx = null;
  var master = null;
  var buffers = {};
  var pending = {};        // id -> Promise<AudioBuffer>
  var currentSource = null;
  var fallbackEl = null;   // 直链解码失败时用的 <audio>
  var startAtCtx = 0;
  var startOffset = 0;

  var listeners = [];
  var playing = false;
  var wantPlaying = false;
  var muted = false;
  var lastError = '';
  var loadingId = '';
  var allTracks = TRACKS.slice();
  var trackIndex = 0;
  var custom = [];

  try {
    muted = localStorage.getItem(KEY_MUTED) === '1';
  } catch (e) {
    /* ignore */
  }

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

  function state() {
    return {
      playing: playing,
      muted: muted,
      track: current(),
      supported: supported,
      tracks: allTracks.slice(),
      lastError: lastError,
      loading: !!loadingId && loadingId === current().id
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

  function ensureCtx() {
    if (!supported) return null;
    if (ctx) return ctx;
    try {
      ctx = new AC();
    } catch (e) {
      supported = false;
      return null;
    }
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    ctx.onstatechange = function () {
      if (ctx.state === 'running' && wantPlaying && !playing && !currentSource) {
        startNow();
      }
    };
    return ctx;
  }

  // ---------- 解码 ----------
  function ensureBuffer(t) {
    if (buffers[t.id]) return Promise.resolve(buffers[t.id]);
    if (pending[t.id]) return pending[t.id];
    var c = ensureCtx();
    if (!c) return Promise.reject(new Error('no audio context'));
    pending[t.id] = fetch(t.src)
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.arrayBuffer();
      })
      .then(function (ab) {
        return new Promise(function (resolve, reject) {
          var p;
          try {
            p = c.decodeAudioData(ab, resolve, reject);
          } catch (e) {
            reject(e);
            return;
          }
          if (p && typeof p.then === 'function') p.then(resolve, reject);
        });
      })
      .then(function (buf) {
        buffers[t.id] = buf;
        delete pending[t.id];
        return buf;
      })
      .catch(function (err) {
        delete pending[t.id];
        throw err;
      });
    return pending[t.id];
  }

  function prefetchNext(t) {
    var i = allTracks.indexOf(t);
    if (i < 0) return;
    var next = allTracks[(i + 1) % allTracks.length];
    if (!next || buffers[next.id] || pending[next.id]) return;
    ensureBuffer(next).catch(function () {});
  }

  // ---------- 播放 ----------
  function stopSource() {
    if (currentSource) {
      var s = currentSource;
      currentSource = null;
      try {
        s.onended = null;
        s.stop(0);
      } catch (e) {
        /* ignore */
      }
    }
    if (fallbackEl) {
      try {
        fallbackEl.onended = null;
        fallbackEl.pause();
      } catch (e) {
        /* ignore */
      }
      fallbackEl = null;
    }
  }

  function startBuffer(t) {
    var buf = buffers[t.id];
    if (!buf) return false;
    stopSource();
    var src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(master);
    var off = startOffset > 0 ? Math.min(startOffset, Math.max(0, buf.duration - 0.05)) : 0;
    src.start(0, off);
    currentSource = src;
    startAtCtx = ctx.currentTime;
    startOffset = off;
    playing = true;
    lastError = '';
    emit();
    src.onended = function () {
      if (currentSource !== src) return;
      currentSource = null;
      playing = false;
      startOffset = 0;
      advance();
    };
    prefetchNext(t);
    return true;
  }

  function fallbackPlay(t) {
    stopSource();
    var el = new Audio(t.src);
    fallbackEl = el;
    el.onended = function () {
      if (fallbackEl !== el) return;
      fallbackEl = null;
      playing = false;
      startOffset = 0;
      advance();
    };
    fallbackEl = el;
    var p;
    try {
      p = el.play();
    } catch (e) {
      lastError = '播放失败';
      return Promise.resolve(false);
    }
    playing = true;
    lastError = '';
    emit();
    prefetchNext(t);
    return Promise.resolve(p).then(function () { return true; }).catch(function (err) {
      playing = false;
      lastError = (err && (err.name || err.message)) || '被浏览器拦住了';
      emit();
      return false;
    });
  }

  function startNow() {
    var t = current();
    if (buffers[t.id]) {
      startBuffer(t);
      return Promise.resolve(true);
    }
    loadingId = t.id;
    lastError = '';
    emit();
    return ensureBuffer(t).then(function () {
      if (loadingId === t.id) loadingId = '';
      if (current().id === t.id && wantPlaying) {
        startBuffer(t);
      } else {
        emit();
      }
      return true;
    }).catch(function () {
      if (loadingId === t.id) loadingId = '';
      // 直链可能被跨域拦了：退回 <audio> 直接播（更宽松）
      if (t.link) return fallbackPlay(t);
      lastError = '音频载入失败';
      emit();
      return false;
    });
  }

  function advance() {
    if (!allTracks.length) return;
    trackIndex = (trackIndex + 1) % allTracks.length;
    startOffset = 0;
    saveTrack();
    emit();
    startNow();
  }

  function play() {
    var c = ensureCtx();
    if (!c) return Promise.resolve(false);
    wantPlaying = true;
    if (c.state === 'running') {
      return startNow();
    }
    try {
      c.resume();
    } catch (e) {
      /* ignore */
    }
    // ctx.onstatechange 会接着调 startNow()
    return Promise.resolve(true);
  }

  function pause() {
    var off = startOffset + (ctx && currentSource ? ctx.currentTime - startAtCtx : 0);
    var t = current();
    if (buffers[t.id]) {
      startOffset = Math.max(0, Math.min(off, buffers[t.id].duration - 0.05));
    } else {
      startOffset = 0;
    }
    stopSource();
    playing = false;
    wantPlaying = false;
    muted = true;
    saveMuted();
    emit();
  }

  function toggle() {
    if (playing) {
      pause();
      return Promise.resolve(false);
    }
    return play();
  }

  function tryAutoplay() {
    if (muted) return Promise.resolve(false);
    return play();
  }

  function playTrack(id) {
    var i = allTracks.findIndex(function (t) {
      return t.id === id;
    });
    if (i >= 0 && i !== trackIndex) {
      stopSource();
      trackIndex = i;
      startOffset = 0;
      saveTrack();
      emit();
    }
    return play();
  }

  function suspend() {
    stopSource();
    startOffset = 0;
    playing = false;
    wantPlaying = false;
    emit();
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
    stopSource();
    trackIndex = i;
    startOffset = 0;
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
        if (!f || !/^audio\//.test(f.type || '') && !/\.(mp3|m4a|aac|wav|ogg|flac)$/i.test(f.name || '')) return;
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

  function init() {
    var saved = '';
    try {
      saved = localStorage.getItem(KEY_TRACK) || '';
    } catch (e) {
      /* ignore */
    }
    var i = TRACKS.findIndex(function (t) { return t.id === saved; });
    if (i >= 0) trackIndex = i;
    if (supported) ensureCtx();
    loadCustom();
    // 页面空闲后，悄悄把当前这首先下好（点播放时就不用等）
    setTimeout(function () {
      try {
        if (!buffers[current().id]) ensureBuffer(current()).catch(function () {});
      } catch (e) { /* ignore */ }
    }, 1800);
  }

  init();

  window.MusicBox = {
    tracks: TRACKS,
    allTracks: function () { return allTracks.slice(); },
    play: play,
    pause: pause,
    toggle: toggle,
    tryAutoplay: tryAutoplay,
    setTrack: setTrack,
    playTrack: playTrack,
    suspend: suspend,
    nextTrack: nextTrack,
    onChange: onChange,
    current: current,
    isPlaying: function () { return playing; },
    isMuted: function () { return muted; },
    isSupported: function () { return supported; },
    state: state,
    loadCustom: loadCustom,
    addFiles: addFiles,
    addUrl: addUrl,
    removeCustom: removeCustom,
    credit: CREDIT,
    // 调试用
    _ctxState: function () { return ctx ? ctx.state : 'none'; }
  };
})();
