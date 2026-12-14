/**
 * 圣诞背景音乐播放器 v3
 *
 * 微信 / iOS 的坑：同一个 <audio> 换 src 再 play 经常不出声（只认第一次激活的那个源）。
 * 现在改成「一首歌一个 Audio 实例」：每首歌有自己的播放器，点歌时直接调它的 play()，
 * 不换 src。
 *
 * - 内置 8 首真实的圣诞颂歌录音（Kevin MacLeod / incompetech.com，CC BY 4.0）
 * - 支持导入自己的歌单：本地音频文件（IndexedDB）或音频直链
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

  var supported = typeof window !== 'undefined' && typeof window.Audio !== 'undefined';
  var players = {}; // id -> Audio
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
      lastError: lastError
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

  function bindPlayer(el, id) {
    el.addEventListener('play', function () {
      if (current().id !== id) return;
      playing = true;
      emit();
    });
    el.addEventListener('playing', function () {
      if (current().id !== id) return;
      playing = true;
      emit();
    });
    el.addEventListener('pause', function () {
      if (current().id !== id) return;
      playing = false;
      emit();
    });
    el.addEventListener('ended', function () {
      if (current().id !== id) return;
      onEnded();
    });
    el.addEventListener('error', function () {
      if (current().id !== id) return;
      playing = false;
      lastError = '音频加载失败';
      emit();
    });
  }

  // 每首歌自己的播放器（只建一次，不换 src）
  function getPlayer(t) {
    if (!t) return null;
    var el = players[t.id];
    if (el) return el;
    el = new Audio();
    el.preload = 'metadata';
    el.src = t.src;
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

  function onEnded() {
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
    try { el.preload = 'auto'; } catch (e) { /* ignore */ }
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

  function tryAutoplay() {
    if (muted) return Promise.resolve(false);
    return play().catch(function () {
      return false;
    });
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
    // 删掉不存在的播放器
    Object.keys(players).forEach(function (id) {
      if (!allTracks.some(function (t) { return t.id === id; })) {
        try { players[id].pause(); } catch (e) { /* ignore */ }
        delete players[id];
      }
    });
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
    // 预先把内置曲目的播放器建好（只取元数据，不下载整首）
    TRACKS.forEach(function (t) {
      try { getPlayer(t); } catch (e) { /* ignore */ }
    });
    loadCustom();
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
    credit: CREDIT
  };
})();
