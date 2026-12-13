/**
 * 圣诞背景音乐 · 纯 WebAudio 实时合成
 * 三首曲子：铃铛小曲 / 平安夜 / 雪橇铃
 *
 * 这一版重点解决：
 *  1. 切歌 / 暂停时不会有残留音符继续响（不会"两首一起响"）
 *  2. 主输出加了压缩器 + 限幅，不会爆音
 *  3. 所有音符都有淡入淡出，不会"咔哒"响
 *  4. 切歌只重建一次调度器，不会叠加定时器
 */
(function () {
  'use strict';

  var NOTE = {
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
    C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, B5: 987.77,
    C6: 1046.5
  };

  var TRACKS = [
    {
      id: 'bell',
      name: '铃铛小曲',
      desc: '原创 · 清脆的铃铛',
      bpm: 132,
      beats: 33,
      melody: [
        [0, 'D5', 1], [1, 'D5', 1], [2, 'D5', 2],
        [3, 'D5', 1], [4, 'D5', 1], [5, 'D5', 2],
        [7, 'D5', 1], [8, 'G5', 1], [9, 'D5', 1], [10, 'B4', 1], [11, 'G4', 1],
        [12, 'D5', 1], [13, 'D5', 1], [14, 'D5', 2],
        [16, 'E5', 1], [17, 'E5', 1], [18, 'E5', 2],
        [20, 'E5', 1], [21, 'D5', 1], [22, 'D5', 2],
        [24, 'D5', 1], [25, 'B4', 1], [26, 'G4', 1], [27, 'A4', 2],
        [29, 'D4', 2], [31, 'D5', 1], [32, 'D5', 1]
      ],
      pads: [
        [0.5, ['D4', 'A4']], [4.5, ['B4', 'F#4']], [8.5, ['G4', 'D5']], [12.5, ['D4', 'A4']],
        [16.5, ['D4', 'A4']], [20.5, ['G4', 'D5']], [24.5, ['D4', 'A4']], [28.5, ['D4', 'A4']]
      ],
      repeats: 2
    },
    {
      id: 'silent',
      name: '平安夜',
      desc: 'Silent Night · 温柔的八音盒',
      bpm: 76,
      beats: 48,
      melody: [
        [0, 'G4', 2], [2, 'A4', 1],
        [3, 'G4', 3],
        [6, 'E4', 3],
        [9, 'G4', 2], [11, 'A4', 1],
        [12, 'G4', 3],
        [15, 'E4', 3],
        [18, 'D5', 2], [20, 'D5', 1],
        [21, 'B4', 3],
        [24, 'C5', 2], [26, 'C5', 1],
        [27, 'G4', 3],
        [30, 'A4', 2], [32, 'A4', 1],
        [33, 'C5', 3],
        [36, 'B4', 2], [38, 'A4', 1],
        [39, 'G4', 3],
        [42, 'A4', 2], [44, 'A4', 1],
        [45, 'C5', 3]
      ],
      pads: [
        [0, ['C4', 'G4']], [6, ['C4', 'G4']], [12, ['C4', 'G4']], [18, ['G4', 'D5']],
        [24, ['A4', 'E5']], [30, ['F4', 'C5']], [36, ['G4', 'D5']], [42, ['F4', 'C5']]
      ],
      repeats: 2
    },
    {
      id: 'jingle',
      name: '雪橇铃',
      desc: 'Jingle Bells · 轻快的铃铛',
      bpm: 118,
      beats: 32,
      melody: [
        [0, 'E4', 1], [1, 'E4', 1], [2, 'E4', 2],
        [4, 'E4', 1], [5, 'E4', 1], [6, 'E4', 2],
        [8, 'E4', 1], [9, 'G4', 1], [10, 'C4', 1.5], [11.5, 'D4', 0.5], [12, 'E4', 4],
        [16, 'F4', 1], [17, 'F4', 1], [18, 'F4', 1.5], [19.5, 'F4', 0.5],
        [20, 'F4', 1], [21, 'E4', 1], [22, 'E4', 1], [23, 'E4', 1],
        [24, 'E4', 1], [25, 'D4', 1], [26, 'D4', 1], [27, 'E4', 1],
        [28, 'D4', 2], [30, 'G4', 2]
      ],
      pads: [
        [0, ['C4', 'G4']], [8, ['C4', 'G4']], [16, ['F4', 'C5']], [24, ['G4', 'D5']]
      ],
      repeats: 2
    }
  ];

  var KEY_TRACK = 'xmas_web_track';
  var KEY_OFF = 'xmas_web_music_off';

  var ctx = null;
  var master = null;
  var timer = null;
  var loopStart = 0;
  var muted = readOff();
  var playing = false;
  var supported = typeof window.AudioContext !== 'undefined' || typeof window.webkitAudioContext !== 'undefined';
  var listeners = [];
  var trackIndex = readTrack();
  var voices = new Set();
  var generation = 0;
  var MAX_VOICES = 96;
  var wantPlaying = false;
  var startPromise = null;

  function readOff() {
    try {
      return window.localStorage.getItem(KEY_OFF) === '1';
    } catch (e) {
      return false;
    }
  }

  function writeOff(v) {
    try {
      window.localStorage.setItem(KEY_OFF, v ? '1' : '0');
    } catch (e) {
      /* ignore */
    }
  }

  function readTrack() {
    try {
      var id = window.localStorage.getItem(KEY_TRACK);
      var i = TRACKS.findIndex(function (t) {
        return t.id === id;
      });
      return i >= 0 ? i : 0;
    } catch (e) {
      return 0;
    }
  }

  function writeTrack(i) {
    try {
      window.localStorage.setItem(KEY_TRACK, TRACKS[i].id);
    } catch (e) {
      /* ignore */
    }
  }

  function track() {
    return TRACKS[trackIndex];
  }

  function state() {
    return { playing: playing, muted: muted, supported: supported, track: track() };
  }

  function emit() {
    var st = state();
    listeners.forEach(function (fn) {
      try {
        fn(st);
      } catch (e) {
        /* ignore */
      }
    });
  }

  function ensureCtx() {
    if (ctx) return ctx;
    if (!supported) return null;
    var Ctor = window.AudioContext || window.webkitAudioContext;
    try {
      ctx = new Ctor();
    } catch (e) {
      supported = false;
      return null;
    }

    master = ctx.createGain();
    master.gain.value = 0.9;

    // 限幅 + 压缩：避免多音符叠加时爆音
    try {
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -20;
      comp.knee.value = 24;
      comp.ratio.value = 8;
      comp.attack.value = 0.004;
      comp.release.value = 0.22;

      var tone = ctx.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = 6200;
      tone.Q.value = 0.4;

      master.connect(comp);
      comp.connect(tone);
      tone.connect(ctx.destination);
    } catch (e) {
      master.connect(ctx.destination);
    }
    return ctx;
  }

  function register(osc, gain) {
    var voice = { osc: osc, gain: gain };
    voices.add(voice);
    osc.onended = function () {
      voices.delete(voice);
      try {
        gain.disconnect();
      } catch (e) {
        /* ignore */
      }
    };
    if (voices.size > MAX_VOICES) {
      var first = voices.values().next().value;
      if (first) stopVoice(first, 0.01);
    }
  }

  function stopVoice(voice, fade) {
    if (!voice) return;
    var now = ctx ? ctx.currentTime : 0;
    try {
      if (voice.gain) {
        voice.gain.gain.cancelScheduledValues(now);
        voice.gain.gain.setValueAtTime(Math.max(0.0001, voice.gain.gain.value), now);
        voice.gain.gain.exponentialRampToValueAtTime(0.0001, now + (fade || 0.06));
      }
      voice.osc.stop(now + (fade || 0.06) + 0.01);
    } catch (e) {
      /* 已经停了 */
    }
  }

  function stopAllVoices(fade) {
    voices.forEach(function (v) {
      stopVoice(v, fade);
    });
    voices.clear();
  }

  function bell(freq, dur, when, gain) {
    if (!ctx) return;
    var env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), when + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(0.25, dur));

    [[1, 1], [2.01, 0.18], [3.02, 0.05]].forEach(function (p) {
      var o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq * p[0];
      var pg = ctx.createGain();
      pg.gain.value = p[1];
      o.connect(pg);
      pg.connect(env);
      o.start(when);
      o.stop(when + Math.max(0.3, dur) + 0.05);
      register(o, pg);
    });

    env.connect(master);
    setTimeout(function () {
      try {
        env.disconnect();
      } catch (e) {
        /* ignore */
      }
    }, (Math.max(0.4, dur) + 1) * 1000);
  }

  function pad(freqs, dur, when) {
    if (!ctx) return;
    var env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(0.02, when + 0.6);
    env.gain.linearRampToValueAtTime(0.0001, when + dur);

    freqs.forEach(function (f) {
      [f, f / 2].forEach(function (freq, i) {
        var o = ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = freq;
        var pg = ctx.createGain();
        pg.gain.value = i === 0 ? 0.6 : 0.2;
        o.connect(pg);
        pg.connect(env);
        o.start(when);
        o.stop(when + dur + 0.08);
        register(o, pg);
      });
    });

    env.connect(master);
    setTimeout(function () {
      try {
        env.disconnect();
      } catch (e) {
        /* ignore */
      }
    }, (dur + 1) * 1000);
  }

  function schedule(startTime, gen) {
    var t = track();
    var beat = 60 / t.bpm;
    for (var rep = 0; rep < (t.repeats || 2); rep++) {
      var offset = rep * t.beats * beat;
      t.melody.forEach(function (n) {
        if (gen !== generation) return;
        var freq = NOTE[n[1]];
        if (!freq) return;
        bell(freq, Math.max(0.32, n[2] * beat * 0.85), startTime + offset + n[0] * beat, 0.11);
      });
      (t.pads || []).forEach(function (p) {
        if (gen !== generation) return;
        var barBeats = t.id === 'silent' ? 6 : 4;
        pad(
          p[1]
            .map(function (n) {
              return NOTE[n];
            })
            .filter(Boolean),
          barBeats * beat,
          startTime + offset + p[0] * beat
        );
      });
    }
  }

  function loopSeconds() {
    var t = track();
    return (t.beats * (t.repeats || 2) * 60) / t.bpm;
  }

  function tick() {
    if (!playing || !ctx) return;
    if (loopStart - ctx.currentTime < 0.4) {
      var gen = generation;
      var next = Math.max(loopStart + loopSeconds(), ctx.currentTime + 0.12);
      schedule(next, gen);
      loopStart = next;
    }
    clearTimeout(timer);
    timer = setTimeout(tick, 220);
  }

  function startLoop() {
    generation += 1;
    playing = true;
    stopAllVoices(0.05);
    loopStart = ctx.currentTime + 0.1;
    schedule(loopStart, generation);
    clearTimeout(timer);
    timer = setTimeout(tick, 220);
    emit();
  }

  function play() {
    if (muted || !supported) return Promise.resolve(false);
    if (!ensureCtx()) return Promise.resolve(false);
    wantPlaying = true;
    if (playing) return Promise.resolve(true);
    if (startPromise) return startPromise;

    // 有的浏览器 resume() 会一直挂着（尤其无音频设备时），最多等 1.2 秒就照常调度，
    // 这样不会出现"点了按钮却一直不响"。
    var resume = ctx.state === 'suspended' && ctx.resume ? ctx.resume() : Promise.resolve();
    startPromise = Promise.race([resume, new Promise(function (r) { setTimeout(r, 1200); })])
      .then(function () {
        startPromise = null;
        if (!wantPlaying) return false;
        startLoop();
        return true;
      })
      .catch(function () {
        startPromise = null;
        wantPlaying = false;
        emit();
        return false;
      });

    return startPromise;
  }

  function pause() {
    wantPlaying = false;
    playing = false;
    generation += 1;
    clearTimeout(timer);
    timer = null;
    stopAllVoices(0.08);
    emit();
  }

  function toggle() {
    if (playing) {
      muted = true;
      writeOff(true);
      pause();
      return Promise.resolve(false);
    }
    muted = false;
    writeOff(false);
    return play();
  }

  function tryAutoplay() {
    if (muted) {
      emit();
      return Promise.resolve(false);
    }
    return play().catch(function () {
      return false;
    });
  }

  function setTrack(id) {
    var i = TRACKS.findIndex(function (t) {
      return t.id === id;
    });
    if (i < 0) return Promise.resolve(track().id);
    var continuePlaying = wantPlaying || playing;
    if (i === trackIndex) {
      return continuePlaying ? play().then(function () { return track().id; }) : Promise.resolve(track().id);
    }
    pause();
    trackIndex = i;
    writeTrack(i);
    emit();
    if (continuePlaying) {
      return play().then(function () {
        return track().id;
      });
    }
    return Promise.resolve(track().id);
  }

  function nextTrack() {
    var i = (trackIndex + 1) % TRACKS.length;
    return setTrack(TRACKS[i].id);
  }

  function onChange(fn) {
    listeners.push(fn);
    fn(state());
  }

  // 切到后台就停，回来时如果之前是播放状态就继续
  var resumeAfterHidden = false;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && (playing || wantPlaying)) {
      resumeAfterHidden = true;
      pause();
    } else if (!document.hidden && resumeAfterHidden) {
      resumeAfterHidden = false;
      play();
    }
  });

  window.MusicBox = {
    tracks: TRACKS,
    play: play,
    pause: pause,
    toggle: toggle,
    tryAutoplay: tryAutoplay,
    setTrack: setTrack,
    nextTrack: nextTrack,
    onChange: onChange,
    current: track,
    isPlaying: function () {
      return playing;
    },
    isMuted: function () {
      return muted;
    },
    isSupported: function () {
      return supported;
    },
    state: state,
    _voices: function () {
      return voices.size;
    },
    _generation: function () {
      return generation;
    }
  };
})();
