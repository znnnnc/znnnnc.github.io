/**
 * 圣诞背景音乐播放器
 *
 * - 内置 8 首真实的圣诞颂歌录音（Kevin MacLeod / incompetech.com，CC BY 4.0）
 * - 支持导入自己的歌单：本地音频文件（存 IndexedDB）或音频直链
 * - 同一时间只播一首；切歌 / 暂停 / 播放都走同一个 <audio>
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
  var audio = null;
  var listeners = [];
  var playing = false;
  var wantPlaying = false;
  var muted = false;
  var allTracks = TRACKS.slice();
  var trackIndex = 0;
  var custom = [];
  var currentSrc = '';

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
      tracks: allTracks.slice()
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

  // 两个 <audio> 轮着用：一个在放，另一个提前把下一首载进来 → 放完直接接力，不空档
  var spare = null;

  function bindAudio(el) {
    el.addEventListener('play', function () {
      if (el !== audio) return;
      playing = true;
      emit();
    });
    el.addEventListener('playing', function () {
      if (el !== audio) return;
      playing = true;
      emit();
    });
    el.addEventListener('pause', function () {
      if (el !== audio) return;
      playing = false;
      emit();
    });
    el.addEventListener('ended', function () {
      if (el !== audio) return;
      onEnded();
    });
    el.addEventListener('error', function () {
      if (el !== audio) return;
      playing = false;
      emit();
    });
  }

  function ensureAudio() {
    if (!supported || audio) return;
    audio = new Audio();
    spare = new Audio();
    audio.preload = 'auto';
    spare.preload = 'auto';
    bindAudio(audio);
    bindAudio(spare);
  }

  function setSrc(t) {
    ensureAudio();
    if (!audio || !t) return;
    if (currentSrc === t.src) return;
    currentSrc = t.src;
    audio.pause();
    audio.src = t.src;
    audio.load();
  }

  // 把下一首悄悄塞进备用播放器（不发声）
  function preloadNext() {
    ensureAudio();
    if (!spare || !allTracks.length) return;
    var next = allTracks[(trackIndex + 1) % allTracks.length];
    if (!next || next.src === currentSrc) return;
    if (spare.getAttribute('data-preload') === next.src) return;
    spare.setAttribute('data-preload', next.src);
    try {
      spare.src = next.src;
      spare.load();
    } catch (e) {
      /* ignore */
    }
  }

  function onEnded() {
    if (!allTracks.length) return;
    var nextIdx = (trackIndex + 1) % allTracks.length;
    var next = allTracks[nextIdx];
    var pre = spare;

    // 备用播放器已经预载好下一首 → 直接换过来播，不用等网络
    if (pre && pre.getAttribute('data-preload') === next.src && pre.readyState >= 2) {
      var old = audio;
      try { old.pause(); } catch (e) { /* ignore */ }
      audio = pre;
      spare = old;
      trackIndex = nextIdx;
      currentSrc = next.src;
      saveTrack();
      try { audio.currentTime = 0; } catch (e) { /* ignore */ }
      var p = audio.play();
      if (p && p.catch) p.catch(function () {});
      playing = true;
      wantPlaying = true;
      emit();
      preloadNext();
      return;
    }

    // 没预载成功 → 走老路：切到下一首再播
    trackIndex = nextIdx;
    currentSrc = '';
    saveTrack();
    emit();
    play().then(preloadNext);
  }

  function play() {
    if (!supported) return Promise.resolve(false);
    ensureAudio();
    var t = current();
    setSrc(t);
    var r;
    try {
      r = audio.play();
    } catch (e) {
      return Promise.resolve(false);
    }
    if (r && typeof r.then === 'function') {
      return r.then(function () {
        playing = true;
        wantPlaying = true;
        muted = false;
        saveMuted();
        emit();
        preloadNext();
        return true;
      }).catch(function () {
        playing = false;
        emit();
        return false;
      });
    }
    playing = true;
    wantPlaying = true;
    muted = false;
    saveMuted();
    emit();
    preloadNext();
    return Promise.resolve(true);
  }

  function pause() {
    if (audio) audio.pause();
    playing = false;
    wantPlaying = false;
    muted = true;
    saveMuted();
    emit();
  }

  // 切歌并立刻在"点击的同一个调用栈"里开始播放
  // （iOS / 微信要求 audio.play() 必须发生在用户点击的同步流程里，不能等 Promise）
  function playTrack(id) {
    var i = allTracks.findIndex(function (t) {
      return t.id === id;
    });
    if (i >= 0 && i !== trackIndex) {
      if (audio) audio.pause();
      trackIndex = i;
      currentSrc = '';
      saveTrack();
      emit();
    }
    return play();
  }

  // 只是切页面时停一下，不记成"用户手动暂停"
  function suspend() {
    if (audio) audio.pause();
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
    if (audio) audio.pause();
    trackIndex = i;
    currentSrc = '';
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
      // 链接类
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
    } else {
      return dbDelete(id).then(function () {
        try { URL.revokeObjectURL(t.src); } catch (e) { /* ignore */ }
      }).then(function () {
        customLoaded = false;
        return loadCustom();
      });
    }
    customLoaded = false;
    return loadCustom();
  }

  // 切到后台就停，回来时如果之前是播放状态就继续
  var resumeAfterHidden = false;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && playing) {
      resumeAfterHidden = true;
      if (audio) audio.pause();
    } else if (!document.hidden && resumeAfterHidden) {
      resumeAfterHidden = false;
      play();
    }
  });

  function init() {
    ensureAudio();
    var saved = '';
    try {
      saved = localStorage.getItem(KEY_TRACK) || '';
    } catch (e) {
      /* ignore */
    }
    var i = TRACKS.findIndex(function (t) { return t.id === saved; });
    if (i >= 0) trackIndex = i;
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
