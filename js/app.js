/**
 * 圣诞树留言 · 网页版前端
 * 纯原生 JS，没有构建步骤。路由用 hash：#/ / #/t/<id> / #/about
 */
(function () {
  'use strict';

  var app = document.getElementById('app');
  var devPanel = document.getElementById('devPanel');
  var devModeEl = document.getElementById('devMode');
  var devRevealEl = document.getElementById('devReveal');
  var devClockEl = document.getElementById('devClock');
  var devPreviewEl = document.getElementById('devPreview');
  var devOpenBtn = document.getElementById('devOpen');
  var toastWrap = document.getElementById('toastWrap');

  var HATS = {
    classic: { name: '经典红帽', body: '#d7414b', body2: '#9e2530', pom: '#fffdf8', shape: 'hat' },
    mint: { name: '薄荷小帽', body: '#3ecf9c', body2: '#1f9b72', pom: '#f4fffb', shape: 'hat' },
    berry: { name: '莓果小帽', body: '#e86a9a', body2: '#b03a6a', pom: '#fff6fa', shape: 'hat' },
    gold: { name: '金色王冠', body: '#f0c069', body2: '#c08c35', pom: '#fff8e6', shape: 'hat' },
    star: { name: '顶一颗星星', body: '#f7cf7a', body2: '#d99c33', pom: '#fff3c9', shape: 'star' },
    bow: { name: '蝴蝶结', body: '#e05a6b', body2: '#a32f42', pom: '#ffe9ee', shape: 'bow' },
    none: { name: '什么都不戴', body: '#9aa7b4', body2: '#66727e', pom: '#ffffff', shape: 'none' }
  };

  // 挂饰落点（和树形对应）
  var SLOTS = [
    [50, 45], [40, 49], [61, 51], [31, 57], [50, 58], [70, 60],
    [38, 67], [57, 69], [67, 74], [28, 74], [48, 75]
  ];

  var view = {
    route: '',
    treeId: '',
    tree: null,
    payload: null,
    countdownTimer: null,
    owned: false,
    devOwned: false,
    form: {
      content: '',
      nickname: '',
      ornament: 'bauble',
      image: '',
      visibility: 'public',
      anonymous: false
    },
    lastSent: null,
    letterSeen: false
  };

  // ------------------------------------------------------------ 基础工具
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function pad(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function fmtFull(ts) {
    var d = new Date(ts);
    return d.getMonth() + 1 + '月' + d.getDate() + '日 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function fmtClock(ts) {
    var d = new Date(ts);
    return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }

  function fromNow(ts) {
    var diff = Date.now() - ts;
    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return Math.floor(diff / 60000) + ' 分钟前';
    if (diff < 86400000) return Math.floor(diff / 3600000) + ' 小时前';
    var d = new Date(ts);
    return d.getMonth() + 1 + ' 月 ' + d.getDate() + ' 日';
  }

  function breakdown(ms) {
    var left = Math.max(0, ms);
    return {
      days: Math.floor(left / 86400000),
      hours: Math.floor((left % 86400000) / 3600000),
      minutes: Math.floor((left % 3600000) / 60000),
      seconds: Math.floor((left % 60000) / 1000)
    };
  }

  function initialOf(name) {
    return String(name || '?').slice(0, 1);
  }

  function toast(msg, ms) {
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    toastWrap.appendChild(el);
    setTimeout(function () {
      el.classList.add('out');
      setTimeout(function () {
        el.remove();
      }, 320);
    }, ms || 2200);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () {
        return fallbackCopy(text);
      });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch (e) {
      /* ignore */
    }
    ta.remove();
  }

  function readNickname() {
    try {
      return window.localStorage.getItem('xmas_web_nick') || '';
    } catch (e) {
      return '';
    }
  }

  function saveNickname(name) {
    try {
      window.localStorage.setItem('xmas_web_nick', String(name || '').slice(0, Store.LIMITS.maxNickname));
    } catch (e) {
      /* ignore */
    }
  }

  // 主人身份令牌只放在自己的地址栏里，分享出去的是不带令牌的干净链接
  function keepOwnerInHash(id) {
    var token = Store.ownerToken(id);
    if (!token) return;
    var want = '#/t/' + id + '?owner=' + token;
    if (location.hash !== want) {
      try {
        history.replaceState(null, '', location.pathname + location.search + want);
      } catch (e) {
        /* ignore */
      }
    }
  }

  function shareUrl(id) {
    var base = (Store.state && Store.state.publicUrl ? String(Store.state.publicUrl) : '').replace(/\/+$/, '');
    if (base) return base + '/#/t/' + id;
    return location.origin + location.pathname + '#/t/' + id;
  }

  function isLocalAddress() {
    return /^(localhost|127\.|0\.0\.0\.0|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname);
  }

  // ------------------------------------------------------------ 雪
  // 彩灯串：沿顶部一条微微下垂的弧线排 18 颗灯泡
  function makeLights() {
    var holder = document.getElementById('lights');
    if (!holder || holder.childElementCount) return;
    var frag = document.createDocumentFragment();
    var palette = ['#ffe3a3', '#ffb3b8', '#9fe8c8', '#a9d4ff', '#ffd166'];
    for (var i = 0; i < 18; i++) {
      var p = i / 17;
      var bulb = document.createElement('i');
      bulb.className = 'bulb';
      bulb.style.left = (4 + p * 92).toFixed(2) + '%';
      bulb.style.top = (Math.sin(p * Math.PI) * 26 + 2).toFixed(1) + 'px';
      bulb.style.background = palette[i % palette.length];
      bulb.style.boxShadow = '0 0 14px ' + palette[i % palette.length];
      bulb.style.animationDelay = (i * 0.23).toFixed(2) + 's';
      frag.appendChild(bulb);
    }
    holder.appendChild(frag);
  }

  // 光斑：慢慢往上飘的暖色散景
  function makeBokeh() {
    var holder = document.getElementById('bokeh');
    if (!holder || holder.childElementCount) return;
    var frag = document.createDocumentFragment();
    var palette = ['rgba(245,207,143,.55)', 'rgba(111,227,180,.42)', 'rgba(226,85,91,.35)', 'rgba(169,212,255,.4)'];
    for (var i = 0; i < 16; i++) {
      var b = document.createElement('i');
      var size = (Math.random() * 26 + 8).toFixed(0);
      b.style.left = (Math.random() * 100).toFixed(2) + '%';
      b.style.top = (Math.random() * 78 + 8).toFixed(2) + '%';
      b.style.width = size + 'px';
      b.style.height = size + 'px';
      b.style.background = palette[i % palette.length];
      b.style.animationDelay = (Math.random() * 20).toFixed(1) + 's';
      b.style.animationDuration = (Math.random() * 16 + 16).toFixed(1) + 's';
      frag.appendChild(b);
    }
    holder.appendChild(frag);
  }

  function makeSnow() {
    var holder = document.getElementById('snow');
    if (!holder || holder.childElementCount) return;
    var frag = document.createDocumentFragment();
    for (var i = 0; i < 52; i++) {
      var flake = document.createElement('i');
      var size = (Math.random() * 3 + 1.5).toFixed(1);
      flake.style.left = (Math.random() * 100).toFixed(2) + '%';
      flake.style.width = size + 'px';
      flake.style.height = size + 'px';
      flake.style.opacity = (Math.random() * 0.5 + 0.3).toFixed(2);
      flake.style.animationDelay = (Math.random() * 14).toFixed(1) + 's';
      flake.style.animationDuration = (Math.random() * 14 + 8).toFixed(1) + 's';
      if (Math.random() > 0.75) flake.style.filter = 'blur(1px)';
      frag.appendChild(flake);
    }
    holder.appendChild(frag);
  }

  // ------------------------------------------------------------ 圣诞树 SVG
  function starsSvg(uid) {
    var cx = 160;

    // 一层「松枝」：顶部尖、两侧下垂、底部带波浪
    function tier(apexY, halfW, bottomY, sag) {
      var y1 = apexY + (bottomY - apexY) * 0.42;
      var y2 = apexY + (bottomY - apexY) * 0.78;
      return (
        'M' + cx + ' ' + apexY +
        ' C' + (cx + halfW * 0.30) + ' ' + y1 + ', ' + (cx + halfW * 0.72) + ' ' + y2 + ', ' + (cx + halfW) + ' ' + bottomY +
        ' Q' + (cx + halfW * 0.62) + ' ' + (bottomY + sag) + ', ' + (cx + halfW * 0.24) + ' ' + (bottomY + sag * 0.35) +
        ' Q' + cx + ' ' + (bottomY + sag * 1.05) + ', ' + (cx - halfW * 0.24) + ' ' + (bottomY + sag * 0.35) +
        ' Q' + (cx - halfW * 0.62) + ' ' + (bottomY + sag) + ', ' + (cx - halfW) + ' ' + bottomY +
        ' C' + (cx - halfW * 0.72) + ' ' + y2 + ', ' + (cx - halfW * 0.30) + ' ' + y1 + ', ' + cx + ' ' + apexY + ' Z'
      );
    }

    // 同一层的积雪：沿底边一条薄薄的亮面
    function snow(halfW, bottomY, sag) {
      return (
        'M' + (cx - halfW * 0.92) + ' ' + (bottomY - 4) +
        ' Q' + (cx - halfW * 0.5) + ' ' + (bottomY + sag * 0.8) + ', ' + cx + ' ' + (bottomY + sag * 0.2) +
        ' Q' + (cx + halfW * 0.5) + ' ' + (bottomY + sag * 0.8) + ', ' + (cx + halfW * 0.92) + ' ' + (bottomY - 4) +
        ' Q' + (cx + halfW * 0.55) + ' ' + (bottomY + sag * 0.15) + ', ' + cx + ' ' + (bottomY - 10) +
        ' Q' + (cx - halfW * 0.55) + ' ' + (bottomY + sag * 0.15) + ', ' + (cx - halfW * 0.92) + ' ' + (bottomY - 4) + ' Z'
      );
    }

    var tiers = [
      { apex: 56, half: 58, bottom: 138, sag: 10, fill: 't1' },
      { apex: 96, half: 86, bottom: 196, sag: 12, fill: 't2' },
      { apex: 142, half: 112, bottom: 252, sag: 13, fill: 't3' },
      { apex: 190, half: 126, bottom: 310, sag: 14, fill: 't4' },
      { apex: 240, half: 144, bottom: 364, sag: 15, fill: 't5' }
    ];

    var back = '';
    var front = '';
    var lights = '';
    tiers.forEach(function (t, idx) {
      back += '<path d="' + tier(t.apex - 6, t.half + 7, t.bottom + 5, t.sag) + '" fill="#0d3b2d" opacity="0.55"/>';
      front += '<path d="' + tier(t.apex, t.half, t.bottom, t.sag) + '" fill="url(#' + t.fill + uid + ')"/>';
      front += '<path d="' + snow(t.half * 0.86, t.bottom, t.sag) + '" fill="#e8f6f0" opacity="0.3"/>';
      // 枝条纹理
      for (var k = -1; k <= 1; k++) {
        var x1 = cx + k * t.half * 0.32;
        var y1 = t.apex + (t.bottom - t.apex) * 0.55;
        front += '<path d="M' + x1 + ' ' + y1 + ' q' + (k * 16 + 8) + ' ' + ((t.bottom - y1) * 0.6) + ' ' + (k * 30 + 18) + ' ' + ((t.bottom - y1) * 0.95) + '" stroke="#0f4a37" stroke-width="1.6" fill="none" opacity="0.25"/>';
      }
      // 每层挂几颗小灯
      var lamp = [0.22, 0.5, 0.78];
      lamp.forEach(function (pos, li) {
        var lx = cx + (pos - 0.5) * t.half * 1.5;
        var ly = t.bottom - 14 - (li % 2) * 8;
        lights += '<circle cx="' + lx.toFixed(1) + '" cy="' + ly + '" r="2.4" fill="#ffe4a8" opacity="0.9"/>';
        lights += '<circle cx="' + lx.toFixed(1) + '" cy="' + ly + '" r="6" fill="url(#glow' + uid + ')" opacity="0.5"/>';
      });
    });

    // 彩带：从上往下绕
    var garland =
      'M160 84 C120 112, 202 132, 160 168 C118 202, 204 224, 160 258 C116 292, 206 312, 160 344';

    return (
      '' +
      '<defs>' +
      '<radialGradient id="star' + uid + '" cx="50%" cy="50%" r="50%">' +
      '<stop offset="0%" stop-color="#fff8dc"/><stop offset="55%" stop-color="#ffe093"/><stop offset="100%" stop-color="#f0b74f"/>' +
      '</radialGradient>' +
      '<linearGradient id="t1' + uid + '" x1="0" y1="0" x2="0.3" y2="1">' +
      '<stop offset="0%" stop-color="#4cc394"/><stop offset="100%" stop-color="#2a9068"/></linearGradient>' +
      '<linearGradient id="t2' + uid + '" x1="0" y1="0" x2="0.3" y2="1">' +
      '<stop offset="0%" stop-color="#43ba8b"/><stop offset="100%" stop-color="#248261"/></linearGradient>' +
      '<linearGradient id="t3' + uid + '" x1="0" y1="0" x2="0.3" y2="1">' +
      '<stop offset="0%" stop-color="#3aac80"/><stop offset="100%" stop-color="#1f7457"/></linearGradient>' +
      '<linearGradient id="t4' + uid + '" x1="0" y1="0" x2="0.3" y2="1">' +
      '<stop offset="0%" stop-color="#339b74"/><stop offset="100%" stop-color="#1a684e"/></linearGradient>' +
      '<linearGradient id="t5' + uid + '" x1="0" y1="0" x2="0.3" y2="1">' +
      '<stop offset="0%" stop-color="#2c8c69"/><stop offset="100%" stop-color="#145b44"/></linearGradient>' +
      '<linearGradient id="trunk' + uid + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#8a5a3b"/><stop offset="100%" stop-color="#5b3a26"/></linearGradient>' +
      '<radialGradient id="glow' + uid + '" cx="50%" cy="50%" r="50%">' +
      '<stop offset="0%" stop-color="#ffd894" stop-opacity="0.9"/><stop offset="100%" stop-color="#ffd894" stop-opacity="0"/></radialGradient>' +
      '</defs>' +
      '<ellipse cx="160" cy="382" rx="120" ry="16" fill="#02120c" opacity="0.5"/>' +
      '<ellipse cx="160" cy="376" rx="86" ry="10" fill="url(#glow' + uid + ')" opacity="0.5"/>' +
      '<rect x="146" y="342" width="28" height="42" rx="6" fill="url(#trunk' + uid + ')"/>' +
      back +
      front +
      '<path d="' + garland + '" stroke="#f5cf8f" stroke-width="1.8" fill="none" opacity="0.35" stroke-linecap="round"/>' +
      lights +
      '<g fill="#eaf7ff" opacity="0.35">' +
      '<circle cx="118" cy="150" r="1.6"/><circle cx="206" cy="210" r="1.4"/>' +
      '<circle cx="104" cy="266" r="1.8"/><circle cx="222" cy="300" r="1.4"/>' +
      '</g>'
    );
  }

  function topperHtml(hat, uid, clickable) {
    var h = HATS[hat] || HATS.classic;
    var act = clickable ? ' data-act="open-hat"' : '';
    var title = clickable ? '换个树顶装饰' : h.name;

    if (h.shape === 'star') {
      var pts = [];
      for (var s = 0; s < 10; s++) {
        var ang = -Math.PI / 2 + (s * Math.PI) / 5;
        var rad = s % 2 === 0 ? 46 : 19;
        pts.push((50 + Math.cos(ang) * rad).toFixed(1) + ',' + (48 + Math.sin(ang) * rad).toFixed(1));
      }
      return (
        '<div class="topper topper-star"' + act + ' title="' + title + '">' +
        '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">' +
        '<defs><radialGradient id="tp' + uid + '" cx="42%" cy="38%" r="62%">' +
        '<stop offset="0%" stop-color="#fffdf0"/><stop offset="55%" stop-color="#ffdf9a"/><stop offset="100%" stop-color="#e8ae46"/>' +
        '</radialGradient></defs>' +
        '<polygon points="' + pts.join(' ') + '" fill="url(#tp' + uid + ')" stroke="#f6dca0" stroke-width="1.5"/>' +
        '<circle cx="50" cy="48" r="7" fill="#fff8dd" opacity="0.8"/>' +
        '</svg>' +
        '</div>'
      );
    }

    if (h.shape === 'bow') {
      return (
        '<div class="topper topper-bow"' + act + ' title="' + title + '">' +
        '<svg viewBox="0 0 120 110" xmlns="http://www.w3.org/2000/svg">' +
        '<path d="M60 30 C36 8, 8 12, 12 34 C16 54, 42 50, 60 34 Z" fill="' + h.body + '"/>' +
        '<path d="M60 30 C84 8, 112 12, 108 34 C104 54, 78 50, 60 34 Z" fill="' + h.body + '"/>' +
        '<path d="M60 34 C50 56, 42 82, 30 104 C46 96, 58 74, 60 50 Z" fill="' + h.body2 + '"/>' +
        '<path d="M60 34 C70 56, 78 82, 90 104 C74 96, 62 74, 60 50 Z" fill="' + h.body2 + '"/>' +
        '<circle cx="60" cy="32" r="9" fill="' + h.pom + '"/>' +
        '</svg>' +
        '</div>'
      );
    }

    return '';
  }

  function hatSvg(hat, uid) {
    var h = HATS[hat] || HATS.classic;

    if (h.shape === 'none') return '';

    if (h.shape === 'star') {
      var pts = [];
      for (var s = 0; s < 10; s++) {
        var ang = -Math.PI / 2 + (s * Math.PI) / 5;
        var rad = s % 2 === 0 ? 58 : 24;
        pts.push((150 + Math.cos(ang) * rad).toFixed(1) + ',' + (158 + Math.sin(ang) * rad).toFixed(1));
      }
      return (
        '<defs><radialGradient id="ts' + uid + '" cx="45%" cy="40%" r="60%">' +
        '<stop offset="0%" stop-color="#fffbe8"/><stop offset="55%" stop-color="#ffdf9a"/><stop offset="100%" stop-color="#e8ae46"/>' +
        '</radialGradient></defs>' +
        '' +
        '<polygon points="' + pts.join(' ') + '" fill="url(#ts' + uid + ')" stroke="#f6dca0" stroke-width="2"/>' +
        '<circle cx="150" cy="158" r="9" fill="#fff7dd" opacity="0.75"/>'
      );
    }

    if (h.shape === 'bow') {
      return (
        '<path d="M150 158 C118 128, 86 132, 92 158 C96 178, 126 176, 150 160 Z" fill="' + h.body + '"/>' +
        '<path d="M150 158 C182 128, 214 132, 208 158 C204 178, 174 176, 150 160 Z" fill="' + h.body + '"/>' +
        '<path d="M150 160 C136 182, 128 202, 120 216 C132 212, 146 196, 150 176 Z" fill="' + h.body2 + '"/>' +
        '<path d="M150 160 C164 182, 172 202, 180 216 C168 212, 154 196, 150 176 Z" fill="' + h.body2 + '"/>' +
        '<circle cx="150" cy="158" r="12" fill="' + h.pom + '"/>'
      );
    }

    return '' +
      '<defs>' +
      '<linearGradient id="hb' + uid + '" x1="0.1" y1="0" x2="0.9" y2="1">' +
      '<stop offset="0%" stop-color="' + h.body + '"/><stop offset="100%" stop-color="' + h.body2 + '"/></linearGradient>' +
      '<linearGradient id="br' + uid + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#fffdf8"/><stop offset="100%" stop-color="#efe6d6"/></linearGradient>' +
      '</defs>' +
      // 帽身：圆润的锥形，稳稳盖在树尖上
      '<path d="M72 246 C72 170 102 120 150 100 C198 120 228 170 228 246 Z" fill="url(#hb' + uid + ')"/>' +
      // 垂下来的帽尖（一条圆头的粗线，最后收进绒球）
      '<path d="M150 104 C188 94 216 116 226 150 C234 178 228 196 242 204" fill="none" stroke="url(#hb' + uid + ')" stroke-width="30" stroke-linecap="round"/>' +
      // 高光
      '<path d="M96 224 C98 180 116 146 146 126" fill="none" stroke="#ffffff" stroke-width="10" stroke-linecap="round" opacity="0.18"/>' +
      // 绒球
      '<circle cx="248" cy="206" r="17" fill="' + h.pom + '"/>' +
      '<circle cx="242" cy="200" r="5" fill="#ffffff" opacity="0.8"/>' +
      // 帽檐
      '<rect x="52" y="234" width="196" height="38" rx="19" fill="url(#br' + uid + ')"/>' +
      '<rect x="70" y="250" width="70" height="6" rx="3" fill="#e6dcc9" opacity="0.6"/>';
  }

  /**
   * 圣诞树场景
   * @param {object} opts { hat, ornaments: [{id, ornament}], uid, clickableHat }
   */
  function treeScene(opts) {
    var uid = opts.uid || 'a';
    var hat = opts.hat || 'classic';
    var list = (opts.ornaments || []).slice(0, SLOTS.length);
    var orns = list
      .map(function (o, i) {
        var slot = SLOTS[i];
        var info = Store.ornamentOf(o.key || o.ornament);
        var real = !!o.id;
        var mid = real ? ' data-mid="' + esc(o.id) + '"' : '';
        var act = real ? ' data-act="open-message"' : '';
        return (
          '<span class="orn orn-shape-' + info.shape + '" style="left:' + slot[0] + '%;top:' + slot[1] + '%;animation-delay:' + (i * 0.15).toFixed(2) + 's"' + mid + act + ' title="' + (real ? '点一下看看' : '你即将挂上的礼物') + '">' +
          '<b class="orn-ball"><span>' + info.emoji + '</span></b>' +
          '</span>'
        );
      })
      .join('');

    return (
      '<div class="scene">' +
      '<div class="scene-glow"></div>' +
      '<div class="tree-stage">' +
      // 树尖装饰：星星 / 蝴蝶结（贴在树尖），圣诞帽在下面单独画
      topperHtml(hat, uid, opts.hatClick) +
      // 圣诞树
      '<div class="tree-body">' +
      '<svg class="tree-svg" viewBox="0 0 320 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="圣诞树">' +
      starsSvg(uid) +
      '</svg>' +
      '<div class="gifts">' +
      '<span class="gift gift-a"></span><span class="gift gift-b"></span><span class="gift gift-c"></span>' +
      '</div>' +
      '</div>' +
      // 圣诞帽（盖在树尖上）
      ((HATS[hat] || HATS.classic).shape === 'hat'
        ? '<div class="hat hat-click" data-act="' + (opts.hatClick ? 'open-hat' : '') + '" title="' + (opts.hatClick ? '换个树顶装饰' : HATS[hat].name) + '">' +
          '<svg viewBox="30 84 244 200" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">' +
          hatSvg(hat, uid) +
          '</svg>' +
          '</div>'
        : '') +
      '<div class="ornaments">' + orns + '</div>' +
      '</div>' +
      '</div>'
    );
  }

  // ------------------------------------------------------------ 共享组件
  function countdownHtml(payload) {
    var left = Store.revealAtOf(payload.tree) - Store.now();
    var t = breakdown(left);
    var soon = left < 3600000;
    return (
      '<div class="countdown' + (soon ? ' cd-soon' : '') + '" data-countdown>' +
      cdItem(t.days, '天') + '<span class="cd-sep">:</span>' +
      cdItem(t.hours, '时') + '<span class="cd-sep">:</span>' +
      cdItem(t.minutes, '分') + '<span class="cd-sep">:</span>' +
      cdItem(t.seconds, '秒') +
      '</div>'
    );
  }

  function cdItem(num, label) {
    return (
      '<div class="cd-item"><span class="cd-num">' + pad(Math.max(0, num)) + '</span>' +
      '<span class="cd-label">' + label + '</span></div>'
    );
  }

  function statsHtml(stats, mode) {
    var s = stats || { count: 0, chars: 0, friendCount: 0, friends: [] };
    var friends = (s.friends || [])
      .map(function (f) {
        return (
          '<div class="friend">' +
          '<span class="friend-avatar' + (f.anonymous || f.name === '匿名朋友' ? ' is-anon' : '') + '">' +
          (f.anonymous || f.name === '匿名朋友' ? '🎭' : esc(initialOf(f.name))) +
          '</span>' +
          '<span class="friend-name">' + esc(f.name) + (f.count > 1 ? ' <em style="font-style:normal;color:#7d93a7">· ' + f.count + ' 条</em>' : '') + '</span>' +
          '<span class="friend-count">' + f.chars + ' 字</span>' +
          '</div>'
        );
      })
      .join('');

    var empty = !friends
      ? '<p class="stats-empty">' + (mode === 'owner' ? '树上还空着，把链接发给朋友吧' : '还没有人留言，你可以做第一个') + '</p>'
      : '';

    return (
      '<section class="stats">' +
      '<div class="stats-head">' +
      '<span class="stats-title">树上的悄悄话<em>' + (mode === 'owner' ? '等平安夜拆开' : '内容保密中') + '</em></span>' +
      '<span class="stats-nums"><b>' + s.friendCount + '</b> 位朋友 · <b>' + s.chars + '</b> 字 · <b>' + s.count + '</b> 份</span>' +
      '</div>' +
      '<div class="stats-friends">' + friends + '</div>' +
      empty +
      '<p class="stats-foot">🔒 ' +
      (mode === 'owner' ? '内容会在平安夜八点，一次读给你' : '写了什么，ta 会在平安夜八点看到；现在只能看到谁写了多少字') +
      '</p>' +
      '</section>'
    );
  }

  function inviteHtml(payload) {
    var url = shareUrl(payload.tree.id);
    return (
      '<div class="invite">' +
      '<button class="btn btn-gold btn-block" data-act="share" type="button">✉️ 邀请朋友来留言</button>' +
      '<div class="invite-row">' +
      '<button class="btn btn-ghost" data-act="share" type="button">分享 / 二维码</button>' +
      '<button class="btn btn-ghost" data-act="preview-guest" type="button">看看朋友看到的</button>' +
      '</div>' +
      '<p class="link-preview" title="' + esc(url) + '">' + esc(url) + '</p>' +
      '</div>'
    );
  }

  function welcomeHtml() {
    return (
      '<div class="welcome">' +
      '<div class="welcome-tree">' +
      '<span class="welcome-star">✦</span>' +
      '<span class="welcome-tier t1"></span><span class="welcome-tier t2"></span><span class="welcome-tier t3"></span>' +
      '<span class="welcome-trunk"></span>' +
      '</div>' +
      '<h1>种一棵只属于你的圣诞树</h1>' +
      '<p>邀请朋友来挂礼物、留句话\n平安夜八点，一起拆开</p>' +
      '<button class="btn btn-gold" data-act="plant" type="button">🎄 开始种树</button>' +
      '<p class="welcome-foot">不要钱 · 不卖花 · 纯粹为爱发电</p>' +
      '</div>'
    );
  }

  function ownerTreeCard(payload) {
    var tree = payload.tree;
    var locked = payload.locked;
    var stats = statsHtml(payload.stats, 'owner');

    return (
      '<div class="layout">' +
      '<div class="main">' +
      '<section class="hero">' +
      '<p class="hero-hello">' + (locked ? '还在等平安夜' : '平安夜到了') + '</p>' +
      '<h1 class="hero-name">' + esc(tree.ownerName) + '<small>的圣诞树</small></h1>' +
      '<span class="hero-tag"><i></i>' + (locked ? '正在收集冬天的悄悄话' : '留言已开启') + '</span>' +
      treeScene({ hat: tree.hat, ornaments: payload.ornaments, uid: 'own', hatClick: true }) +
      '<div class="hero-actions">' +
      '<button class="chip" data-act="open-hat" type="button">🎄 树顶装饰</button>' +
      '<button class="chip" data-act="share" type="button">📤 分享 / 二维码</button>' +
      '</div>' +
      '</section>' +
      (!locked ? revealLettersHtml(payload) : '') +
      '<p class="hero-footnote">' +
      (locked ? '朋友会看到：谁写了多少字。内容留到平安夜八点。' : '这些都是朋友留给你的，慢慢看。') +
      '</p>' +
      '</div>' +
      '<div class="side">' +
      (locked
        ? '<section class="card glass">' +
          '<div class="lock-head">' +
          '<span class="lock-icon">🔒</span>' +
          '<div class="lock-titles"><b class="lock-title">留言将在平安夜开启</b>' +
          '<span class="lock-sub">' + fmtFull(Store.revealAtOf(tree)) + ' · 等你亲手拆开</span></div>' +
          '</div>' +
          countdownHtml(payload) +
          stats +
          inviteHtml(payload) +
          '</section>'
        : '<section class="card glass">' +
          '<div class="lock-head">' +
          '<span class="lock-icon">🎉</span>' +
          '<div class="lock-titles"><b class="lock-title">平安夜快乐，留言已经打开</b>' +
          '<span class="lock-sub">一共 ' + payload.stats.count + ' 份悄悄话，慢慢看</span></div>' +
          '</div>' +
          stats +
          inviteHtml(payload) +
          '</section>') +
      '</div>' +
      '</div>'
    );
  }

  function revealLettersHtml(payload) {
    var items = payload.messages || [];
    var head =
      '<div class="reveal-head"><span class="reveal-title">平安夜的信</span></div>';
    if (!items.length) {
      return head + '<div class="empty-letters"><b>🍃</b>树上还安安静静的，把链接发给朋友，让 ta 来挂第一份礼物</div>';
    }
    var letters = items
      .map(function (m, i) {
        var santa = /圣诞老人/.test(m.nickname);
        var anonLetter = m.anonymous || m.nickname === '匿名朋友';
        return (
          '<article class="letter glass" style="animation-delay:' + (i * 0.08).toFixed(2) + 's">' +
          '<div class="letter-top">' +
          '<span class="letter-avatar' + (anonLetter ? ' is-anon' : '') + '">' + (anonLetter ? '🎭' : esc(initialOf(m.nickname))) + '</span>' +
          '<div class="letter-meta"><span class="letter-name">' + esc(m.nickname) +
          (santa ? '<span class="letter-badge">圣诞老人</span>' : '') + '</span>' +
          '<span class="letter-time">' + fromNow(m.createdAt) + '</span></div>' +
          '<span class="letter-orn">' + esc(m.ornament || '⭐️') + '</span>' +
          '</div>' +
          '<p class="letter-content">' + esc(m.content) + '</p>' +
          '<div class="letter-foot"><span>挂在你的圣诞树上</span><span>🎄</span></div>' +
          '</article>'
        );
      })
      .join('');
    return head + '<div class="letters">' + letters + '</div>';
  }

  function guestTreeHtml(payload) {
    var tree = payload.tree;
    var revealed = payload.revealed;
    var f = view.form;

    if (revealed) {
      return (
        '<div class="layout"><div class="main">' +
        '<section class="hero">' +
        '<p class="hero-hello">平安夜到了</p>' +
        '<h1 class="hero-name">' + esc(tree.ownerName) + '<small>的圣诞树</small></h1>' +
        '<span class="hero-tag"><i></i>留言已经打开</span>' +
        treeScene({ hat: tree.hat, ornaments: payload.ornaments, uid: 'guest' }) +
        '</section>' +
        statsHtml(payload.stats, 'guest') +
        '<div class="about-back"><a class="btn btn-ghost btn-block" href="#/">也去种一棵自己的树</a></div>' +
        '</div></div>'
      );
    }

    var ornPicker = Store.ORNAMENTS.map(function (o) {
      var on = f.ornament === o.key ? ' is-on' : '';
      return (
        '<button class="orn-opt orn-shape-' + o.shape + on + '" data-act="orn" data-orn="' + o.key + '" type="button" title="' + o.name + '">' +
        '<span class="orn-opt-emoji">' + o.emoji + '</span>' +
        '<span class="orn-opt-name">' + o.name + '</span>' +
        '</button>'
      );
    }).join('');

    return (
      '<div class="layout">' +
      '<div class="main">' +
      '<section class="hero">' +
      '<p class="hero-hello">有人邀请你来挂一份礼物</p>' +
      '<h1 class="hero-name">' + esc(tree.ownerName) + '<small>的圣诞树</small></h1>' +
      '<span class="hero-tag"><i></i>' + esc(tree.treeName) + '</span>' +
      treeScene({ hat: tree.hat, ornaments: payload.ornaments.concat([{ key: f.ornament }]), uid: 'guest' }) +
      '<div class="hero-actions"><button class="chip is-on" data-act="focus-form" type="button">✍️ 写下你的那句话</button></div>' +
      '</section>' +
      '</div>' +
      '<div class="side">' +
      '<section class="card glass">' +
      statsHtml(payload.stats, 'guest') +
      '<div class="about-back"><a class="btn btn-ghost btn-block" href="#/">也去种一棵自己的树</a></div>' +
      '</section>' +
      '</div>' +
      '</div>' +
      '<section class="card glass" id="writeCard">' +
      '<div class="form-head"><b class="form-title">给 ' + esc(tree.ownerName) + ' 留句话</b>' +
      '<span class="form-sub">ta 要到平安夜八点才能看到</span></div>' +
      '<div class="textarea-wrap">' +
      '<textarea class="msg-input" id="msgInput" maxlength="' + Store.LIMITS.maxContent + '" placeholder="想对 ta 说点什么？&#10;可以是一句祝福、一个约定，或者今年没敢说出口的话。">' + esc(f.content) + '</textarea>' +
      '<span class="counter" id="msgCounter">' + (f.content.length || 0) + '<small>/' + Store.LIMITS.maxContent + '</small></span>' +
      '</div>' +
      '<div class="field"><span class="field-label">挑一份挂到树上的礼物</span>' +
      '<div class="orn-picker">' + ornPicker + '</div></div>' +
      '<div class="field"><label class="field-label" for="nickInput">你的名字</label>' +
      '<input class="field-input" id="nickInput" maxlength="' + Store.LIMITS.maxNickname + '" value="' + esc(f.nickname) + '" placeholder="让 ta 知道是谁留的" autocomplete="nickname"></div>' +
      // 配图
      '<div class="field"><span class="field-label">配一张图（可选）</span>' +
      (f.image
        ? '<div class="upload has-img"><img src="' + esc(f.image) + '" alt="配图"><button class="upload-del" data-act="rm-image" type="button" aria-label="删掉图片">✕</button></div>'
        : '<label class="upload-add"><input type="file" id="imgInput" accept="image/*" hidden><span>＋ 选一张照片</span><small>支持 jpg / png，自动压缩后上传</small></label>') +
      '</div>' +
      // 可见性
      '<label class="vis-row" for="visOwner">' +
      '<input type="checkbox" id="visOwner"' + (f.visibility === 'owner' ? ' checked' : '') + '>' +
      '<span class="vis-icon">🔒</span>' +
      '<span class="vis-text"><b>只给树主人看</b><small>勾上之后，别人点开这份礼物只看得到「私密留言」</small></span>' +
      '</label>' +
      '<label class="vis-row" for="anonCheck">' +
      '<input type="checkbox" id="anonCheck"' + (f.anonymous ? ' checked' : '') + '>' +
      '<span class="vis-icon">🎭</span>' +
      '<span class="vis-text"><b>匿名留言</b><small>树上只显示「匿名朋友」；真名只有树主人本人在后台能查到</small></span>' +
      '</label>' +
      '<button class="btn btn-gold send-btn" data-act="send" type="button">把这句话挂上树</button>' +
      '<p class="privacy-note">留言只有 ' + esc(tree.ownerName) + ' 本人在平安夜八点后能看到<br>不需要付费，也不会公开</p>' +
      '</section>'
    );
  }

  function doneHtml() {
    var payload = view.payload;
    var sent = view.lastSent || { ornament: view.form.ornament, nickname: view.form.nickname };
    var sentInfo = Store.ornamentOf(sent.ornament);
    return (
      '<div class="layout"><div class="main">' +
      '<div class="done">' +
      treeScene({ hat: payload.tree.hat, ornaments: payload.ornaments, uid: 'done' }) +
      '<div class="done-badge">✓</div>' +
      '<h1 class="done-title">挂上去了</h1>' +
      '<p class="done-desc">你的' + sentInfo.emoji + ' 已经挂在' + esc(payload.tree.ownerName) + '的树上了。\n平安夜八点，ta 会亲手拆开。</p>' +
      '</div>' +
      statsHtml(payload.stats, 'guest') +
      '<div class="done-actions">' +
      '<a class="btn btn-gold" href="#/">也去种一棵我的树</a>' +
      '<button class="btn btn-ghost" data-act="write-again" type="button">还想再说一句</button>' +
      '</div>' +
      '</div></div>'
    );
  }

  function aboutHtml() {
    return (
      '<div class="about">' +
      '<h1>怎么玩</h1>' +
      '<p class="about-lead">一棵树，几句话，等到平安夜八点。</p>' +
      '<div class="steps">' +
      '<div class="step"><span class="step-num"></span><div class="step-body"><b>种一棵树</b><span>留个名字，给树起个名字，挑一顶圣诞帽。</span></div></div>' +
      '<div class="step"><span class="step-num"></span><div class="step-body"><b>把链接发给朋友</b><span>朋友打开链接，挑一份礼物挂在树上，再写一句话。不用注册，不用登录。</span></div></div>' +
      '<div class="step"><span class="step-num"></span><div class="step-body"><b>看着礼物慢慢变多</b><span>你能看到几位朋友、一共写了多少字，但看不到内容。朋友也只看得到这些。</span></div></div>' +
      '<div class="step"><span class="step-num"></span><div class="step-body"><b>平安夜八点，一起拆开</b><span>时间由服务器说了算，改手机时间没用。到点自动开锁，留言一封封展开。</span></div></div>' +
      '</div>' +
      '<div class="about-notes"><b>关于这个小东西</b><br>不收钱，没有广告，不卖你的数据。名字是朋友自己填的，没有头像、没有手机号、没有定位。留言只有树主人能在平安夜八点后看到。<br><br>如果你是自己部署的，数据就存在你自己的服务器上。</div>' +
      '<div class="about-back"><a class="btn btn-ghost btn-block" href="#/">回到我的树</a></div>' +
      '</div>'
    );
  }

  // ------------------------------------------------------------ 页面渲染
  function render() {
    stopCountdown();
    removeGuestBar();
    var route = view.route;

    if (route === 'about') {
      app.innerHTML = aboutHtml();
      setMusicEnabled(true);
      return;
    }

    if (route === 'load-fail') {
      app.innerHTML =
        '<div class="empty-letters" style="margin-top:60px"><b>🌲</b>' +
        esc(view.error || '这棵树暂时打不开') +
        '<div class="about-back"><a class="btn btn-ghost btn-block" href="#/">回首页</a></div></div>';
      return;
    }

    if (route === 'home') {
      var payload = view.payload;
      if (!payload) {
        app.innerHTML = welcomeHtml();
        setMusicEnabled(false);
        return;
      }
      keepOwnerInHash(payload.tree.id);
      app.innerHTML = ownerTreeCard(payload);
      startCountdown(payload);
      setMusicEnabled(true);
      maybeCelebrate(payload);
      return;
    }

    if (route === 'guest') {
      if (!view.payload) {
        app.innerHTML = welcomeHtml();
        return;
      }
      // 自己点开自己的分享链接：当成主人视角
      if (view.payload.isOwner) {
        keepOwnerInHash(view.payload.tree.id);
        app.innerHTML = ownerTreeCard(view.payload);
        startCountdown(view.payload);
        setMusicEnabled(true);
        maybeCelebrate(view.payload);
        return;
      }
      if (view.payload.revealed) {
        app.innerHTML = guestTreeHtml(view.payload);
        setMusicEnabled(true);
        addGuestBar();
        return;
      }
      if (view.stage === 'done' && view.lastSent) {
        app.innerHTML = doneHtml();
        setMusicEnabled(true);
        return;
      }
      app.innerHTML = guestTreeHtml(view.payload);
      bindForm();
      setMusicEnabled(true);
      addGuestBar();
      return;
    }
  }

  function setMusicEnabled(on) {
    // 有树/留言页才放音乐，欢迎页和「怎么玩」静音
    if (!on) {
      MusicBox.pause();
      return;
    }
    MusicBox.tryAutoplay();
  }

  // ------------------------------------------------------------ 倒计时
  function stopCountdown() {
    if (view.countdownTimer) {
      clearInterval(view.countdownTimer);
      view.countdownTimer = null;
    }
  }

  function startCountdown(payload) {
    var el = document.querySelector('[data-countdown]');
    if (!el) return;
    if (Store.revealAtOf(payload.tree) <= Store.now()) return;
    var tick = function () {
      var left = Store.revealAtOf(payload.tree) - Store.now();
      if (left <= 0) {
        stopCountdown();
        // 到点了，只刷新一次；没拿到数据前不要反复触发
        if (payload && !view.refreshPromise) {
          view.revealRefreshed = view.revealRefreshed || {};
          var id = payload.tree.id;
          if (!view.revealRefreshed[id]) {
            view.revealRefreshed[id] = true;
            loadRoute(true);
          }
        }
        return;
      }
      var nodes = el.querySelectorAll('.cd-num');
      var t = breakdown(left);
      if (nodes.length === 4) {
        nodes[0].textContent = pad(t.days);
        nodes[1].textContent = pad(t.hours);
        nodes[2].textContent = pad(t.minutes);
        nodes[3].textContent = pad(t.seconds);
      }
    };
    tick();
    view.countdownTimer = setInterval(tick, 1000);
  }

  function maybeCelebrate(payload) {
    if (!payload.revealed || !payload.isOwner) return;
    if (view.celebratedFor === payload.tree.id) return;
    view.celebratedFor = payload.tree.id;
    Store.markRead(payload.tree.id).catch(function () {});
    toast('平安夜快乐，留言已经为你打开 🎄', 2600);
  }

  // ------------------------------------------------------------ 表单
  function bindForm() {
    var input = document.getElementById('msgInput');
    var nick = document.getElementById('nickInput');
    var counter = document.getElementById('msgCounter');

    if (input) {
      input.addEventListener('input', function () {
        var v = input.value.slice(0, Store.LIMITS.maxContent);
        if (v !== input.value) input.value = v;
        view.form.content = v;
        if (counter) {
          counter.innerHTML = v.length + '<small>/' + Store.LIMITS.maxContent + '</small>';
          counter.classList.toggle('full', v.length >= Store.LIMITS.maxContent);
        }
      });
      input.addEventListener('paste', function (e) {
        var text = e.clipboardData && e.clipboardData.getData('text');
        if (text && text.length > Store.LIMITS.maxContent) {
          e.preventDefault();
          input.value = text.slice(0, Store.LIMITS.maxContent);
          input.dispatchEvent(new Event('input'));
        }
      });
    }
    if (nick) {
      nick.addEventListener('input', function () {
        view.form.nickname = nick.value.slice(0, Store.LIMITS.maxNickname);
        saveNickname(view.form.nickname);
      });
    }

    var file = document.getElementById('imgInput');
    if (file) {
      file.addEventListener('change', function () {
        var f = file.files && file.files[0];
        if (!f) return;
        if (!/^image\//.test(f.type)) {
          toast('只能选图片哦');
          return;
        }
        if (f.size > 60 * 1024 * 1024) {
          toast('这张图超过 60MB 了，换一张吧');
          return;
        }
        toast('正在处理图片…');
        compressImage(f)
          .then(function (dataUrl) {
            view.form.image = dataUrl;
            render();
            setTimeout(bindForm, 0);
            toast('图片准备好啦');
          })
          .catch(function (err) {
            toast(err && err.message === 'decode' ? '这张图格式不支持（比如 HEIC），换一张或截图再传' : '这张图没处理成功，换一张试试');
          });
      });
    }

    var vis = document.getElementById('visOwner');
    if (vis) {
      vis.addEventListener('change', function () {
        view.form.visibility = vis.checked ? 'owner' : 'public';
      });
    }

    var anon = document.getElementById('anonCheck');
    var nickInput = document.getElementById('nickInput');
    function syncAnon() {
      if (!nickInput) return;
      nickInput.disabled = false;
      nickInput.placeholder = view.form.anonymous ? '你的名字（不会显示在树上）' : '让 ta 知道是谁留的';
    }
    if (anon) {
      anon.addEventListener('change', function () {
        view.form.anonymous = anon.checked;
        syncAnon();
      });
      syncAnon();
    }
  }

  function submitMessage(btn) {
    var payload = view.payload;
    if (!payload) return;
    var content = (view.form.content || '').trim();
    var nickname = (view.form.nickname || '').trim();
    if (content.length < Store.LIMITS.minContent) {
      toast('再多写两个字吧');
      var input = document.getElementById('msgInput');
      if (input) input.focus();
      return;
    }
    if (!nickname) {
      toast('留个名字吧（匿名只是不显示在树上）');
      var nick = document.getElementById('nickInput');
      if (nick) nick.focus();
      return;
    }
    btn.disabled = true;
    btn.textContent = view.form.image ? '正在上传图片…' : '正在挂到树上…';

    var upload = Promise.resolve({ url: view.form.image || '' });
    if (view.form.image && view.form.image.indexOf('data:') === 0 && Store.state.mode === 'api') {
      upload = Store.uploadImage(payload.tree.id, view.form.image).then(function (res) {
        return { url: res.url };
      });
    }

    upload
      .then(function (img) {
        btn.textContent = '正在挂到树上…';
        return Store.postMessage({
          treeId: payload.tree.id,
          content: content,
          nickname: nickname,
          ornament: view.form.ornament,
          image: img.url,
          visibility: view.form.visibility,
          anonymous: !!view.form.anonymous
        });
      })
      .then(function (res) {
        view.lastSent = {
          ornament: view.form.ornament,
          nickname: nickname,
          image: view.form.image,
          visibility: view.form.visibility
        };
        saveNickname(nickname);
        view.form.image = '';
        view.stage = 'done';
        return refreshTree().then(function () {
          view.stage = 'done';
          render();
          window.scrollTo({ top: 0, behavior: 'smooth' });
          toast('挂上去了，谢谢你 🎄');
        });
      })
      .catch(function (err) {
        btn.disabled = false;
        btn.textContent = '把这句话挂上树';
        toast(err.message || '没挂上去，稍后再试');
      });
  }

  // ------------------------------------------------------------ 弹层
  function openPanel(html) {
    closePanel();
    if (devPanel) devPanel.hidden = true;
    var mask = document.createElement('div');
    mask.className = 'panel-mask';
    mask.innerHTML = '<div class="panel" role="dialog" aria-modal="true">' + html + '</div>';
    document.body.appendChild(mask);
    mask.addEventListener('click', function (e) {
      if (e.target === mask) closePanel();
    });
    return mask;
  }

  function closePanel() {
    var old = document.querySelector('.panel-mask');
    if (old) old.remove();
    if (devPanel && devEnabled()) devPanel.hidden = false;
  }

  function openPlantPanel() {
    var state = { name: '', treeName: '', hat: 'classic' };
    var hatGrid = Object.keys(HATS)
      .map(function (key) {
        var h = HATS[key];
        return (
          '<button class="hat-opt' + (key === state.hat ? ' is-on' : '') + '" data-hat="' + key + '" type="button">' +
          '<span class="hat-dot hat-dot-' + (h.shape || 'hat') + '" style="background:linear-gradient(140deg,' + h.body + ',' + h.body2 + ')">' +
          (h.shape === 'star' ? '★' : h.shape === 'bow' ? '🎀' : h.shape === 'none' ? '∅' : '') + '</span>' +
          '<span class="hat-name">' + h.name + '</span></button>'
        );
      })
      .join('');

    openPanel(
      '<div class="panel-head"><span class="panel-title">种一棵圣诞树</span>' +
      '<button class="panel-close" data-close type="button" aria-label="关闭">✕</button></div>' +
      '<p class="panel-desc">树只属于你。朋友来留言、挂上礼物，平安夜八点你才能看见它们。</p>' +
      '<div class="field"><label class="field-label" for="plantName">你的名字</label>' +
      '<input class="field-input" id="plantName" maxlength="12" placeholder="朋友会看到这个名字" autocomplete="name"></div>' +
      '<div class="field"><label class="field-label" for="plantTree">给树起个名字 <span style="color:#7d93a7">（选填）</span></label>' +
      '<input class="field-input" id="plantTree" maxlength="16" placeholder="比如：二零二六的冬天"></div>' +
      '<div class="field"><span class="field-label">先戴一顶帽子</span><div class="hat-grid">' + hatGrid + '</div></div>' +
      '<button class="btn btn-gold btn-block" data-plant-submit type="button" style="margin-top:20px">种下它</button>'
    );

    var nameInput = document.getElementById('plantName');
    var treeInput = document.getElementById('plantTree');
    var submit = document.querySelector('[data-plant-submit]');
    if (nameInput) {
      setTimeout(function () {
        nameInput.focus();
      }, 60);
      nameInput.addEventListener('input', function () {
        state.name = nameInput.value;
      });
      nameInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') doPlant();
      });
    }
    if (treeInput) {
      treeInput.addEventListener('input', function () {
        state.treeName = treeInput.value;
      });
    }

    var panel = document.querySelector('.panel-mask');
    panel.addEventListener('click', function (e) {
      var close = e.target.closest('[data-close]');
      if (close) closePanel();
      var hatBtn = e.target.closest('[data-hat]');
      if (hatBtn) {
        state.hat = hatBtn.getAttribute('data-hat');
        panel.querySelectorAll('[data-hat]').forEach(function (b) {
          b.classList.toggle('is-on', b === hatBtn);
        });
      }
      if (e.target.closest('[data-plant-submit]')) doPlant();
    });

    function doPlant() {
      var name = (state.name || '').trim();
      if (!name) {
        toast('先留个名字吧');
        if (nameInput) nameInput.focus();
        return;
      }
      submit.disabled = true;
      submit.textContent = '正在种树…';
      Store.createTree({ ownerName: name, treeName: state.treeName, hat: state.hat })
        .then(function (data) {
          closePanel();
          toast('种好啦 🎄');
          var t = Store.ownerToken(data.tree.id);
          location.hash = '#/t/' + data.tree.id + (t ? '?owner=' + t : '');
          loadRoute(true);
        })
        .catch(function (err) {
          submit.disabled = false;
          submit.textContent = '种下它';
          toast(err.message || '种树失败');
        });
    }
  }

  function openHatPanel(tree) {
    var grid = Object.keys(HATS)
      .map(function (key) {
        var h = HATS[key];
        return (
          '<button class="hat-opt' + (key === tree.hat ? ' is-on' : '') + '" data-hat="' + key + '" type="button">' +
          '<span class="hat-dot hat-dot-' + (h.shape || 'hat') + '" style="background:linear-gradient(140deg,' + h.body + ',' + h.body2 + ')">' +
          (h.shape === 'star' ? '★' : h.shape === 'bow' ? '🎀' : h.shape === 'none' ? '∅' : '') + '</span>' +
          '<span class="hat-name">' + h.name + '</span></button>'
        );
      })
      .join('');
    openPanel(
      '<div class="panel-head"><span class="panel-title">树顶放什么？</span>' +
      '<button class="panel-close" data-close type="button" aria-label="关闭">✕</button></div>' +
      '<p class="panel-desc">圣诞帽、星星、蝴蝶结，或者什么都不戴——朋友来的时候都会看见。</p>' +
      '<div class="hat-grid">' + grid + '</div>'
    );
    var panel = document.querySelector('.panel-mask');
    panel.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) return closePanel();
      var btn = e.target.closest('[data-hat]');
      if (!btn) return;
      var key = btn.getAttribute('data-hat');
      if (key === tree.hat) {
        closePanel();
        toast('已经是这顶啦');
        return;
      }
      Store.setHat(tree.id, key)
        .then(function () {
          closePanel();
          toast('圣诞帽戴好啦');
          return refreshTree().then(render);
        })
        .catch(function (err) {
          toast(err.message || '换帽子失败');
        });
    });
  }

  // ------------------------------------------------------------ 二维码
  function makeQr(text) {
    var qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    return qr;
  }

  function drawQr(ctx, qr, x, y, size) {
    var n = qr.getModuleCount();
    var cell = size / n;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = '#0a1520';
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (qr.isDark(r, c)) {
          ctx.fillRect(x + c * cell, y + r * cell, Math.ceil(cell) + 0.5, Math.ceil(cell) + 0.5);
        }
      }
    }
  }

  function shareLink() {
    var payload = view.payload;
    if (!payload) return '';
    return shareUrl(payload.tree.id);
  }

  // 访客页底部的「入口」：分享 / 自己种一棵
  function removeGuestBar() {
    var old = document.getElementById('guestBar');
    if (old) old.remove();
    document.body.classList.remove('has-guest-bar');
  }

  function addGuestBar() {
    if (document.getElementById('guestBar')) return;
    var bar = document.createElement('div');
    bar.id = 'guestBar';
    bar.className = 'guest-bar';
    bar.innerHTML =
      '<button class="gb-btn gb-share" data-act="share" type="button">📤 分享 / 二维码</button>' +
      '<a class="gb-btn gb-own" href="#/">🎄 我也种一棵</a>';
    document.body.appendChild(bar);
    document.body.classList.add('has-guest-bar');
  }

  function openSharePanel() {
    var payload = view.payload;
    if (!payload) return;
    var url = shareLink();
    var pub = (Store.state && Store.state.publicUrl) || '';
    var localOnly = isLocalAddress() && !pub;
    var notice = '';
    if (localOnly) {
      notice =
        '<div class="share-warn">⚠️ 这个地址（localhost / 局域网）只有你自己的电脑能打开。<br>' +
        '想让朋友打开：先双击项目里的 <b>开临时公网链接.cmd</b>，用它给出的公网地址打开网页，再来这里分享。</div>';
    } else if (pub && isLocalAddress()) {
      notice =
        '<div class="share-ok">✓ 分享链接已自动换成公网地址：<br><b>' + esc(pub) + '</b></div>';
    }

    openPanel(
      '<div class="panel-head"><span class="panel-title">把这棵树发给朋友</span>' +
      '<button class="panel-close" data-close type="button" aria-label="关闭">✕</button></div>' +
      notice +
      '<p class="panel-desc">朋友扫码或打开链接，就能挑一份礼物、留一句话。不用注册，不用登录。</p>' +
      '<div class="qr-preview"><canvas id="qrPreview" width="320" height="320"></canvas></div>' +
      '<p class="qr-caption">微信扫一扫，直接进这棵树</p>' +
      '<button class="btn btn-gold btn-block" data-save-card type="button">🖼 保存二维码图片</button>' +
      '<div class="share-link"><input readonly value="' + esc(url) + '" id="shareInput">' +
      '<button class="btn btn-ghost" data-copy type="button">复制</button></div>' +
      '<p class="share-hint">保存下来的图片可以直接发朋友圈 / 发群，朋友微信里长按识别或扫一扫就能打开。</p>'
    );

    var cv = document.getElementById('qrPreview');
    if (cv && window.qrcode) {
      try {
        drawQr(cv.getContext('2d'), makeQr(url), 0, 0, 320);
      } catch (e) {
        console.warn('QR 生成失败', e);
      }
    }

    var panel = document.querySelector('.panel-mask');
    panel.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) return closePanel();
      if (e.target.closest('[data-copy]')) {
        copyText(url).then(function () {
          toast('链接已复制，去粘贴给朋友吧');
        });
        return;
      }
      if (e.target.closest('[data-save-card]')) {
        var saveBtn = e.target.closest('[data-save-card]');
        if (saveBtn.disabled) return;
        var oldLabel = saveBtn.textContent;
        saveBtn.disabled = true;
        saveBtn.textContent = '正在生成…';
        setTimeout(function () {
          try {
            saveShareCard(url);
          } finally {
            saveBtn.disabled = false;
            saveBtn.textContent = oldLabel;
          }
        }, 60);
      }
    });
    var input = document.getElementById('shareInput');
    if (input) {
      input.addEventListener('focus', function () {
        input.select();
      });
    }
  }

  function downloadBlob(blob) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '圣诞树-扫码入口.png';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 1000);
  }

  // 手机上：显示大图 + 长按保存（微信 / Safari / Chrome 都支持）
  function showSaveSheet(dataUrl) {
    var url = dataUrl;
    var mask = document.createElement('div');
    mask.className = 'save-sheet';
    mask.innerHTML =
      '<div class="save-sheet-inner">' +
      '<img class="save-sheet-img" src="' + url + '" alt="圣诞树邀请卡">' +
      '<p class="save-sheet-tip">长按上面这张图 → 选择「保存图片 / 存储到相册」</p>' +
      '<div class="save-sheet-actions">' +
      '<button class="btn btn-gold" data-sheet-share type="button">分享 / 存储</button>' +
      '<button class="btn btn-ghost" data-sheet-close type="button">关闭</button>' +
      '</div>' +
      '<p class="save-sheet-note">微信里长按图片即可保存；iPhone 会存到「照片」。</p>' +
      '</div>';

    function close() {
      mask.remove();
    }

    mask.addEventListener('click', function (e) {
      if (e.target === mask || e.target.closest('[data-sheet-close]')) return close();
      if (e.target.closest('[data-sheet-share]')) {
        var file = null;
        try {
          file = new File([dataUrlToBlob(dataUrl)], '圣诞树-扫码入口.png', { type: 'image/png' });
        } catch (err) {
          file = null;
        }
        if (navigator.canShare && file && navigator.canShare({ files: [file] })) {
          navigator
            .share({ files: [file], title: '来我的圣诞树挂个礼物吧' })
            .catch(function () {});
        } else {
          toast('长按图片就能保存到相册');
        }
      }
    });

    document.body.appendChild(mask);
  }

  // 保存一张「扫码入口」卡片：树 + 树上真实挂着的礼物 + 二维码
  function saveShareCard(url) {
    var payload = view.payload;
    var tree = payload ? payload.tree : null;
    var stats = (payload && payload.stats) || {};
    var orns = (payload && payload.ornaments) || [];

    var W = 1080;
    var H = 1440;
    var S = 2; // 2 倍超采样（2160×2880），生成更快
    var canvas = document.createElement('canvas');
    canvas.width = W * S;
    canvas.height = H * S;
    var ctx = canvas.getContext('2d');
    ctx.scale(S, S);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(x, y, w, h, r);
      } else {
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
      }
    }

    // ---------- 夜空 ----------
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#081d2f');
    bg.addColorStop(0.45, '#061422');
    bg.addColorStop(1, '#03080f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 极光
    var aurora = ctx.createRadialGradient(300, 120, 40, 300, 120, 620);
    aurora.addColorStop(0, 'rgba(64, 199, 148, 0.20)');
    aurora.addColorStop(0.55, 'rgba(80, 140, 220, 0.10)');
    aurora.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aurora;
    ctx.fillRect(0, 0, W, 620);

    // 星星（固定随机种子，避免每次不一样）
    var seed = 20261224;
    function rnd() {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    }
    for (var i = 0; i < 190; i++) {
      var sx = rnd() * W;
      var sy = rnd() * H * 0.72;
      var sr = rnd() * 1.4 + 0.5;
      ctx.globalAlpha = 0.25 + rnd() * 0.7;
      ctx.fillStyle = '#eaf5ff';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 月亮
    var mx = 872;
    var my = 196;
    var moonGlow = ctx.createRadialGradient(mx, my, 20, mx, my, 170);
    moonGlow.addColorStop(0, 'rgba(248, 236, 200, 0.30)');
    moonGlow.addColorStop(1, 'rgba(248, 236, 200, 0)');
    ctx.fillStyle = moonGlow;
    ctx.fillRect(mx - 180, my - 180, 360, 360);
    ctx.fillStyle = '#f8ecc8';
    ctx.beginPath();
    ctx.arc(mx, my, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#081d2f';
    ctx.beginPath();
    ctx.arc(mx - 30, my - 22, 56, 0, Math.PI * 2);
    ctx.fill();

    // ---------- 标题 ----------
    ctx.fillStyle = '#f6fafd';
    ctx.font = '700 60px "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';
    ctx.fillText('来我的圣诞树挂个礼物吧', W / 2, 128);
    ctx.fillStyle = '#9fb6c9';
    ctx.font = '400 28px "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';
    ctx.fillText('平安夜八点，一起拆开', W / 2, 178);

    // ---------- 树 ----------
    var cx = W / 2;
    var treeTop = 300;
    var treeBottom = 884;

    // 树后的光
    var glow = ctx.createRadialGradient(cx, 700, 60, cx, 700, 420);
    glow.addColorStop(0, 'rgba(74, 222, 165, 0.14)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 430, 320, 860, 760);

    function tier(apexY, halfW, bottomY, top, bottom, sag) {
      var g = ctx.createLinearGradient(cx - halfW * 0.4, apexY, cx + halfW * 0.4, bottomY);
      g.addColorStop(0, top);
      g.addColorStop(1, bottom);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx, apexY);
      ctx.bezierCurveTo(
        cx + halfW * 0.3, apexY + (bottomY - apexY) * 0.42,
        cx + halfW * 0.72, apexY + (bottomY - apexY) * 0.78,
        cx + halfW, bottomY
      );
      ctx.quadraticCurveTo(cx + halfW * 0.6, bottomY + sag, cx + halfW * 0.2, bottomY + sag * 0.35);
      ctx.quadraticCurveTo(cx, bottomY + sag * 1.05, cx - halfW * 0.2, bottomY + sag * 0.35);
      ctx.quadraticCurveTo(cx - halfW * 0.6, bottomY + sag, cx - halfW, bottomY);
      ctx.bezierCurveTo(
        cx - halfW * 0.72, apexY + (bottomY - apexY) * 0.78,
        cx - halfW * 0.3, apexY + (bottomY - apexY) * 0.42,
        cx, apexY
      );
      ctx.closePath();
      ctx.fill();

      // 积雪
      var sw = halfW * 0.84;
      ctx.fillStyle = 'rgba(232, 246, 240, 0.28)';
      ctx.beginPath();
      ctx.moveTo(cx - sw, bottomY - 6);
      ctx.quadraticCurveTo(cx - sw * 0.5, bottomY + sag * 0.7, cx, bottomY + sag * 0.2);
      ctx.quadraticCurveTo(cx + sw * 0.5, bottomY + sag * 0.7, cx + sw, bottomY - 6);
      ctx.quadraticCurveTo(cx + sw * 0.5, bottomY + sag * 0.1, cx, bottomY - 12);
      ctx.quadraticCurveTo(cx - sw * 0.5, bottomY + sag * 0.1, cx - sw, bottomY - 6);
      ctx.closePath();
      ctx.fill();
    }

    tier(300, 112, 448, '#4cc394', '#2a9068', 8);
    tier(378, 152, 566, '#43ba8b', '#248261', 9);
    tier(468, 192, 690, '#3aac80', '#1f7457', 10);
    tier(568, 232, 800, '#339b74', '#1a684e', 11);
    tier(676, 268, 884, '#2c8c69', '#145b44', 12);

    // 树干
    ctx.fillStyle = '#7a5236';
    ctx.fillRect(cx - 30, 878, 60, 60);

    // ---------- 树尖装饰（和页面上的选择一致）----------
    var hatKey = (tree && tree.hat) || 'classic';
    function starShape(stcx, stcy, outer) {
      ctx.beginPath();
      for (var k = 0; k < 10; k++) {
        var ang = -Math.PI / 2 + (k * Math.PI) / 5;
        var rad = k % 2 === 0 ? outer : outer * 0.42;
        var px = stcx + Math.cos(ang) * rad;
        var py = stcy + Math.sin(ang) * rad;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }

    if (hatKey === 'star') {
      ctx.save();
      ctx.shadowColor = 'rgba(245, 207, 143, 0.9)';
      ctx.shadowBlur = 30;
      ctx.fillStyle = '#f7d79b';
      starShape(cx, treeTop - 26, 40);
      ctx.fill();
      ctx.restore();
    } else if (hatKey === 'bow') {
      ctx.save();
      ctx.fillStyle = '#e05a6b';
      // 两个环
      ctx.beginPath();
      ctx.ellipse(cx - 34, treeTop - 18, 32, 22, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + 34, treeTop - 18, 32, 22, 0.25, 0, Math.PI * 2);
      ctx.fill();
      // 飘带
      ctx.fillStyle = '#a32f42';
      ctx.beginPath();
      ctx.moveTo(cx - 6, treeTop - 8);
      ctx.quadraticCurveTo(cx - 26, treeTop + 60, cx - 46, treeTop + 96);
      ctx.quadraticCurveTo(cx - 22, treeTop + 74, cx - 2, treeTop + 10);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + 6, treeTop - 8);
      ctx.quadraticCurveTo(cx + 26, treeTop + 60, cx + 46, treeTop + 96);
      ctx.quadraticCurveTo(cx + 22, treeTop + 74, cx + 2, treeTop + 10);
      ctx.closePath();
      ctx.fill();
      // 结
      ctx.fillStyle = '#ffe9ee';
      ctx.beginPath();
      ctx.arc(cx, treeTop - 12, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (hatKey !== 'none') {
      // 圣诞帽
      ctx.save();
      var hatGrad = ctx.createLinearGradient(cx - 60, 0, cx + 60, 0);
      hatGrad.addColorStop(0, '#d7414b');
      hatGrad.addColorStop(1, '#9e2530');
      ctx.fillStyle = hatGrad;
      ctx.beginPath();
      ctx.moveTo(cx - 58, treeTop - 6);
      ctx.quadraticCurveTo(cx - 50, treeTop - 86, cx + 10, treeTop - 96);
      ctx.quadraticCurveTo(cx + 62, treeTop - 104, cx + 74, treeTop - 66);
      ctx.quadraticCurveTo(cx + 20, treeTop - 52, cx + 6, treeTop - 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fffdf8';
      ctx.beginPath();
      ctx.ellipse(cx + 78, treeTop - 62, 15, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(cx - 64, treeTop - 16, 74, 24, 12);
      ctx.fill();
      ctx.restore();
    }

    // 树上的小灯
    var lights = [
      [0.40, 0.50], [0.60, 0.50], [0.36, 0.60], [0.64, 0.60],
      [0.30, 0.70], [0.50, 0.70], [0.70, 0.70],
      [0.26, 0.80], [0.44, 0.80], [0.62, 0.80], [0.76, 0.80],
      [0.34, 0.88], [0.54, 0.88], [0.72, 0.88]
    ];
    for (var li = 0; li < lights.length; li++) {
      var lx = cx + (lights[li][0] - 0.5) * 700;
      var ly = treeTop + lights[li][1] * (treeBottom - treeTop);
      ctx.save();
      ctx.shadowColor = 'rgba(245, 207, 143, 0.95)';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#f7d79b';
      ctx.beginPath();
      ctx.arc(lx, ly, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 金色彩带
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 207, 143, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, treeTop + 30);
    ctx.bezierCurveTo(cx - 60, treeTop + 120, cx + 70, treeTop + 180, cx + 10, treeTop + 250);
    ctx.bezierCurveTo(cx - 50, treeTop + 320, cx + 60, treeTop + 380, cx, treeTop + 470);
    ctx.stroke();
    ctx.restore();

    // ---------- 树上真实挂着的礼物 ----------
    var SLOT_MAP = [
      [50, 45], [40, 49], [61, 51], [31, 57], [50, 58], [70, 60],
      [38, 67], [57, 69], [67, 74], [28, 74], [48, 75]
    ];
    var shown = orns.slice(0, 11);
    for (var oi = 0; oi < shown.length; oi++) {
      var slot = SLOT_MAP[oi] || [50, 60];
      var ox = cx + ((slot[0] - 50) / 50) * 250;
      var oy = 430 + ((slot[1] - 45) / 30) * 400;
      var info = Store.ornamentOf(shown[oi].key) || { emoji: '🎁' };

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      ctx.font = '42px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(info.emoji, ox, oy);
      ctx.restore();

      // 挂绳
      ctx.strokeStyle = 'rgba(255, 240, 210, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ox, oy - 26);
      ctx.lineTo(ox, oy - 40);
      ctx.stroke();
    }

    // 没有礼物时，画一条提示
    if (!shown.length) {
      ctx.fillStyle = 'rgba(230, 242, 250, 0.62)';
      ctx.font = '400 26px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText('第一份礼物，等你来挂', cx, 640);
    }

    // ---------- 统计 ----------
    var count = (stats && stats.count) || 0;
    ctx.fillStyle = count ? '#cfe9dd' : 'rgba(200, 220, 235, 0.6)';
    ctx.font = '400 24px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(
      count ? '已经有 ' + count + ' 份礼物挂在树上' : '还没有人留言，做第一个吧',
      cx,
      count ? 930 : 930
    );

    // ---------- 氛围：飘雪 ----------
    for (var sn = 0; sn < 110; sn++) {
      var sx2 = rnd() * W;
      var sy2 = rnd() * H;
      var sr2 = rnd() * 2.2 + 0.6;
      ctx.globalAlpha = 0.15 + rnd() * 0.55;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx2, sy2, sr2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // ---------- 氛围：暖色光斑 ----------
    var bokeh = [
      [120, 980, 60, 'rgba(245,207,143,0.10)'],
      [900, 720, 74, 'rgba(111,227,180,0.09)'],
      [980, 1180, 52, 'rgba(245,207,143,0.10)'],
      [180, 620, 48, 'rgba(169,212,255,0.08)']
    ];
    bokeh.forEach(function (b) {
      var g2 = ctx.createRadialGradient(b[0], b[1], 2, b[0], b[1], b[2]);
      g2.addColorStop(0, b[3]);
      g2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g2;
      ctx.beginPath();
      ctx.arc(b[0], b[1], b[2], 0, Math.PI * 2);
      ctx.fill();
    });

    // ---------- 氛围：金色内边框 ----------
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 207, 143, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(26, 26, W - 52, H - 52, 26);
    ctx.stroke();
    ctx.restore();

    // ---------- 氛围：Merry Christmas ----------
    ctx.fillStyle = 'rgba(245, 207, 143, 0.75)';
    ctx.font = '600 20px Georgia, "Times New Roman", serif';
    ctx.letterSpacing = '5px';
    ctx.fillText('MERRY CHRISTMAS', W / 2, 214);
    ctx.letterSpacing = '0px';

    // ---------- 二维码卡片 ----------
    var qrBoxW = 404;
    var qrBoxH = 412;
    var boxX = (W - qrBoxW) / 2;
    var boxY = 960;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 16;
    ctx.fillStyle = '#ffffff';
    roundRect(boxX, boxY, qrBoxW, qrBoxH, 34);
    ctx.fill();
    ctx.restore();

    // 二维码：按整数模块画，保证锐利
    var qr = makeQr(url);
    var n = qr.getModuleCount();
    var quiet = 14;
    var areaH = qrBoxH - 92;              // 给底部文字留 92
    var avail = Math.min(qrBoxW - quiet * 2, areaH - quiet * 2);
    var cell = Math.max(3, Math.floor(avail / n));
    var qrSize = cell * n;
    var qrX = boxX + Math.round((qrBoxW - qrSize) / 2);
    var qrY = boxY + quiet + Math.round((areaH - quiet * 2 - qrSize) / 2);

    ctx.fillStyle = '#0a1520';
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (qr.isDark(r, c)) {
          ctx.fillRect(qrX + c * cell, qrY + r * cell, cell, cell);
        }
      }
    }

    ctx.fillStyle = '#3c4a56';
    ctx.font = '500 24px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('微信扫一扫 · 长按识别', W / 2, boxY + qrBoxH - 26);

    // ---------- 底部 ----------
    ctx.fillStyle = 'rgba(170, 192, 208, 0.85)';
    ctx.font = '400 24px "PingFang SC", "Microsoft YaHei", sans-serif';
    var label = tree ? tree.ownerName + ' 的圣诞树' : '圣诞树留言';
    ctx.fillText(label, W / 2, H - 34);

    var dataUrl;
    try {
      dataUrl = canvas.toDataURL('image/png');
    } catch (e) {
      return toast('图片没生成成功，换个浏览器试试');
    }
    if (!dataUrl || dataUrl.length < 1000) return toast('图片没生成成功，换个浏览器试试');

    var ua = navigator.userAgent || '';
    var isMobile =
      /Mobi|Android|iPhone|iPad|iPod|MicroMessenger|WeChat/i.test(ua) ||
      (navigator.maxTouchPoints > 1 && window.innerWidth < 900);

    if (isMobile) {
      showSaveSheet(dataUrl);
    } else {
      downloadBlob(dataUrlToBlob(dataUrl));
      toast('图片已保存到「下载」文件夹');
    }
  }

  function dataUrlToBlob(dataUrl) {
    var parts = dataUrl.split(',');
    var mime = (parts[0].match(/:(.*?);/) || [])[1] || 'image/png';
    var bin = atob(parts[1]);
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  // ------------------------------------------------------------ 数据
  function parseHash() {
    var raw = location.hash.replace(/^#\/?/, '');
    var qIndex = raw.indexOf('?');
    var pathPart = qIndex >= 0 ? raw.slice(0, qIndex) : raw;
    var query = qIndex >= 0 ? raw.slice(qIndex + 1) : '';
    var segments = pathPart.split('/').filter(Boolean);
    var params = new URLSearchParams(query);

    if (!segments.length) return { route: 'home', treeId: '', owner: false };
    if (segments[0] === 'about') return { route: 'about', treeId: '', owner: false };
    if (segments[0] === 't' && segments[1]) {
      var ownerParam = params.get('owner') || '';
      return {
        route: 'guest',
        treeId: segments[1],
        owner: ownerParam
      };
    }
    return { route: 'home', treeId: '', owner: false };
  }

  function refreshTree() {
    var id = view.treeId;
    if (!id) return Promise.resolve(null);
    if (view.refreshPromise) return view.refreshPromise;
    view.refreshPromise = Store.getTree(id)
      .then(function (payload) {
        // 本地调试用的"立即开启"：只影响当前浏览器
        var dev = Store.revealAtOf(payload.tree);
        if (dev <= Store.now() && !payload.revealed) {
          payload.revealed = true;
          payload.locked = false;
          payload.tree = Object.assign({}, payload.tree, { revealAt: dev });
        } else if (dev < payload.tree.revealAt) {
          payload.tree = Object.assign({}, payload.tree, { revealAt: dev });
        }
        if (payload.isOwner) view.owned = true;
        view.payload = payload;
        view.tree = payload.tree;
        view.refreshPromise = null;
        return payload;
      })
      .catch(function (err) {
        view.refreshPromise = null;
        if (err.code === 404) {
          if (view.owned) {
            Store.forgetTree(id);
            view.owned = false;
          }
          view.payload = null;
        } else {
          view.error = err.message;
        }
        return null;
      });
    return view.refreshPromise;
  }

  function loadRoute(force) {
    var parsed = parseHash();
    // 链接里带了主人令牌（换域名/换隧道后仍能认回自己的树）
    if (parsed.owner && parsed.treeId && String(parsed.owner).length > 8) {
      Store.rememberTree(parsed.treeId, parsed.owner);
    }
    var sameTree = parsed.route === view.route && parsed.treeId === view.treeId;
    if (!force && sameTree) {
      render();
      return;
    }
    var token = (view.navToken = (view.navToken || 0) + 1);
    view.route = parsed.route;
    view.treeId = parsed.treeId;
    view.stage = '';
    view.payload = null;
    view.tree = null;
    view.refreshPromise = null;
    view.form.content = '';
    view.form.nickname = view.form.nickname || readNickname();
    view.form.ornament = view.form.ornament || '⭐️';
    closePanel();
    updateDevPanel();

    if (parsed.route === 'about') {
      render();
      return;
    }

    if (parsed.route === 'home') {
      view.navigating = true;
      // 走到首页：取我最近种的那棵树
      var mine = Store.myTrees().sort(function (a, b) {
        return b.at - a.at;
      });
      if (!mine.length) {
        view.payload = null;
        render();
        return;
      }
      view.treeId = mine[0].id;
      view.owned = true;
      view.refreshPromise = null;
      app.innerHTML = '<div class="boot"><div class="spin"></div><p>正在把树搬进雪地里…</p></div>';
      refreshTree().then(function (payload) {
        if (token !== view.navToken) return;
        view.navigating = false;
        updateDevPanel();
        if (!payload) {
          if (view.payload) {
            render();
            return;
          }
          view.route = 'home';
          view.payload = null;
          render();
          return;
        }
        render();
      });
      return;
    }

    // 单棵树
    view.navigating = true;
    app.innerHTML = '<div class="boot"><div class="spin"></div><p>正在走近这棵圣诞树…</p></div>';
    refreshTree().then(function (payload) {
      if (token !== view.navToken) return;
      view.navigating = false;
      updateDevPanel();
      if (!payload) {
        if (view.payload) {
          render();
          return;
        }
        view.route = 'load-fail';
        render();
        return;
      }
      // 如果链接带 owner=1 但不是主人，静默去掉
      if (view.owned && !payload.isOwner) {
        // 本地 token 不匹配（比如换了浏览器），当访客处理
        view.owned = false;
      }
      render();
    });
  }


  // ------------------------------------------------------------ 图片处理
  // 把任意大图压到 ≤1.6MB，最长边 1600
  function compressImage(file) {
    function drawAndEncode(img, maxSide, quality) {
      var w = img.width || img.naturalWidth;
      var h = img.height || img.naturalHeight;
      var scale = Math.min(1, maxSide / Math.max(w, h));
      var cw = Math.max(1, Math.round(w * scale));
      var ch = Math.max(1, Math.round(h * scale));
      var canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#0b1622';
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(img, 0, 0, cw, ch);
      return canvas.toDataURL('image/jpeg', quality);
    }

    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = reject;
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () {
          reject(new Error('decode'));
        };
        img.onload = function () {
          try {
            // 三轮：边长逐渐缩小，质量逐渐降低，直到 < 1.6MB
            var passes = [
              [1600, 0.86],
              [1400, 0.8],
              [1200, 0.72],
              [1000, 0.64]
            ];
            var url = '';
            for (var i = 0; i < passes.length; i++) {
              url = drawAndEncode(img, passes[i][0], passes[i][1]);
              if (url.length * 0.75 <= 1.6 * 1024 * 1024) break;
            }
            resolve(url);
          } catch (e) {
            reject(e);
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // ------------------------------------------------------------ 点开礼物看留言
  function openMessageModal(mid) {
    var payload = view.payload;
    if (!payload) return;
    var meta = (payload.ornaments || []).find(function (o) {
      return o.id === mid;
    }) || {};
    var info = Store.ornamentOf(meta.key || meta.ornament || 'star');
    var revealed = payload.revealed;
    var head =
      '<div class="panel-head"><span class="panel-title">挂在树上的礼物</span>' +
      '<button class="panel-close" data-close type="button" aria-label="关闭">✕</button></div>';

    if (!revealed) {
      openPanel(
        head +
        '<div class="msg-modal">' +
        '<div class="msg-orn orn-shape-' + info.shape + '"><b class="orn-ball"><span>' + info.emoji + '</span></b></div>' +
        '<div class="msg-blur-card">' +
        '<p class="msg-blur-text">这是朋友写给你的一句话，嘘——先别偷看。它可能很长，也可能只有三个字。平安夜八点，灯一亮就会显影。</p>' +
        '<div class="msg-lock"><span>🔒</span><b>平安夜 20:00 开启</b></div>' +
        '</div>' +
        '<p class="msg-hint">到点之后，点树上的任意一份礼物，就能拆开那一句话。</p>' +
        '</div>'
      );
      return;
    }

    openPanel(
      head +
      '<div class="msg-modal" id="msgModal"><div class="msg-loading"><span class="spin"></span>正在拆开…</div></div>'
    );

    Store.getMessage(payload.tree.id, mid)
      .then(function (res) {
        var m = res.message;
        var box = document.getElementById('msgModal');
        if (!box) return;
        var mine = payload.isOwner;
        var orn = Store.ornamentOf(m.ornament);
        var badge = m.visibility === 'owner' ? '<span class="msg-badge">🔒 只给树主人</span>' : '';
        var img = m.image
          ? '<div class="msg-image"><img src="' + esc(m.image) + '" alt="留言配图" data-act="zoom-image" data-src="' + esc(m.image) + '"></div>'
          : '';
        box.innerHTML =
          '<div class="msg-orn orn-shape-' + orn.shape + '"><b class="orn-ball"><span>' + orn.emoji + '</span></b></div>' +
          '<div class="msg-head">' +
          '<span class="msg-avatar' + (m.anonymous || m.nickname === '匿名朋友' ? ' is-anon' : '') + '">' + (m.anonymous || m.nickname === '匿名朋友' ? '🎭' : esc(String(m.nickname).slice(0, 1))) + '</span>' +
          '<div class="msg-who"><b>' + esc(m.nickname) + '</b>' + badge +
          '<small>' + fromNow(m.createdAt) + '</small></div>' +
          '</div>' +
          img +
          '<p class="msg-content">' + esc(m.content) + '</p>' +
          (mine
            ? '<button class="btn btn-ghost btn-block msg-save" data-act="save-blur" data-mid="' + esc(m.id) + '" type="button">🖼 保存一张「打码」卡片</button>'
            : '') +
          '<p class="msg-hint">' + (mine ? '打码卡片只会露出马赛克，适合先发个朋友圈预告。' : '这句话是 ' + esc(payload.tree.ownerName) + ' 的，ta 会在平安夜读到。') + '</p>';
      })
      .catch(function (err) {
        var box = document.getElementById('msgModal');
        if (!box) return;
        var reason = err.reason || '';
        box.innerHTML =
          '<div class="msg-blur-card">' +
          '<p class="msg-blur-text">' + esc(err.message || '这份礼物暂时打不开') + '</p>' +
          '<div class="msg-lock"><span>' + (reason === 'PRIVATE' ? '🔒' : '🎄') + '</span><b>' +
          (reason === 'PRIVATE' ? '这是只给树主人的悄悄话' : '平安夜八点再来看') +
          '</b></div></div>';
      });
  }

  // 点图片放大
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act="zoom-image"]');
    if (!el) return;
    openPanel(
      '<div class="panel-head"><span class="panel-title">附图</span>' +
      '<button class="panel-close" data-close type="button" aria-label="关闭">✕</button></div>' +
      '<div class="zoom-wrap"><img src="' + esc(el.getAttribute('data-src')) + '" alt=""></div>'
    );
  });

  // ------------------------------------------------------------ 打码卡片
  function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    var line = '';
    var lines = [];
    for (var i = 0; i < text.length; i++) {
      var test = line + text[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = text[i];
        if (lines.length >= maxLines) break;
      } else {
        line = test;
      }
    }
    if (lines.length < maxLines) lines.push(line);
    lines.forEach(function (l, idx) {
      ctx.fillText(l, x, y + idx * lineHeight);
    });
    return y + lines.length * lineHeight;
  }

  function saveBlurredCard(mid) {
    var payload = view.payload;
    if (!payload) return;
    Store.getMessage(payload.tree.id, mid)
      .then(function (res) {
        var m = res.message;
        var W = 1080;
        var H = 1350;
        var canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        var ctx = canvas.getContext('2d');

        // 夜空
        var g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#0a1c2b');
        g.addColorStop(0.55, '#071523');
        g.addColorStop(1, '#040a12');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        for (var i = 0; i < 160; i++) {
          var x = Math.random() * W;
          var y = Math.random() * H * 0.6;
          ctx.globalAlpha = Math.random() * 0.7 + 0.2;
          ctx.fillStyle = '#eaf5ff';
          ctx.fillRect(x, y, 2, 2);
        }
        ctx.globalAlpha = 1;

        // 月亮
        ctx.fillStyle = '#f8ecc8';
        ctx.beginPath();
        ctx.arc(W - 190, 180, 62, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0a1c2b';
        ctx.beginPath();
        ctx.arc(W - 222, 158, 58, 0, Math.PI * 2);
        ctx.fill();

        // 标题
        ctx.fillStyle = '#f3f7fa';
        ctx.font = 'bold 60px "Microsoft YaHei", sans-serif';
        ctx.fillText('平安夜的信', 80, 150);
        ctx.fillStyle = '#f5cf8f';
        ctx.font = '28px "Microsoft YaHei", sans-serif';
        ctx.fillText('来自 ' + payload.tree.ownerName + ' 的圣诞树', 80, 205);

        // 卡片
        var cx = 70;
        var cy = 270;
        var cw = W - 140;
        var ch = H - 420;
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(cx, cy, cw, ch, 36);
        ctx.fill();
        ctx.stroke();

        // 留言人
        ctx.fillStyle = '#eaf5ff';
        ctx.font = '30px "Microsoft YaHei", sans-serif';
        ctx.fillText('✉️  ' + m.nickname, cx + 40, cy + 66);
        ctx.fillStyle = '#7d93a7';
        ctx.font = '22px "Microsoft YaHei", sans-serif';
        ctx.fillText(fromNow(m.createdAt), cx + 40, cy + 104);

        // 正文（先正常画，后面再来打码）
        var textY = cy + 180;
        ctx.fillStyle = '#e8f1f7';
        ctx.font = '34px "Microsoft YaHei", sans-serif';
        var endY = wrapText(ctx, m.content, cx + 40, textY, cw - 80, 56, 6);

        // 只给主人的标记
        if (m.visibility === 'owner') {
          ctx.fillStyle = 'rgba(245,207,143,0.9)';
          ctx.font = '22px "Microsoft YaHei", sans-serif';
          ctx.fillText('🔒 只给树主人看', cx + 40, endY + 40);
        }

        // 打码：把正文区域压到很小再放大，形成马赛克
        var bx = cx + 30;
        var by = textY - 44;
        var bw = cw - 60;
        var bh = Math.max(120, endY - textY + 80);
        var small = document.createElement('canvas');
        small.width = Math.max(8, Math.round(bw / 16));
        small.height = Math.max(6, Math.round(bh / 16));
        var sctx = small.getContext('2d');
        sctx.drawImage(canvas, bx, by, bw, bh, 0, 0, small.width, small.height);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(small, 0, 0, small.width, small.height, bx, by, bw, bh);
        ctx.imageSmoothingEnabled = true;

        // 底部
        ctx.fillStyle = '#7d93a7';
        ctx.font = '24px "Microsoft YaHei", sans-serif';
        ctx.fillText('打码版 · 内容留到平安夜八点', 80, H - 96);
        ctx.fillStyle = '#f5cf8f';
        ctx.font = '24px "Microsoft YaHei", sans-serif';
        ctx.fillText('🎄 圣诞树留言', 80, H - 56);

        canvas.toBlob(function (blob) {
          if (!blob) return toast('这张图没生成成功');
          var a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = '圣诞树-打码留言-' + (m.nickname || 'friend') + '.png';
          document.body.appendChild(a);
          a.click();
          setTimeout(function () {
            URL.revokeObjectURL(a.href);
            a.remove();
          }, 1000);
          toast('已保存到「下载」文件夹');
        }, 'image/png');
      })
      .catch(function (err) {
        toast(err.message || '生成失败');
      });
  }

  // ------------------------------------------------------------ 事件
  document.addEventListener('click', function (e) {
    var actEl = e.target.closest('[data-act]');
    if (!actEl) return;
    var act = actEl.getAttribute('data-act');

    if (act === 'plant') return openPlantPanel();
    if (act === 'open-hat') {
      if (view.payload && view.payload.isOwner) openHatPanel(view.payload.tree);
      return;
    }
    if (act === 'share') return openSharePanel();
    if (act === 'copy') {
      if (!view.payload) return;
      copyText(shareUrl(view.payload.tree.id)).then(function () {
        toast('链接已复制，去粘贴给朋友吧');
      });
      return;
    }
    if (act === 'preview-guest') {
      if (!view.payload) return;
      var url = shareUrl(view.payload.tree.id);
      window.open(url, '_blank');
      return;
    }
    if (act === 'open-message') {
      var mid = actEl.getAttribute('data-mid');
      if (mid) openMessageModal(mid);
      return;
    }
    if (act === 'rm-image') {
      view.form.image = '';
      render();
      setTimeout(bindForm, 0);
      return;
    }
    if (act === 'save-blur') {
      var bm = actEl.getAttribute('data-mid');
      if (bm) saveBlurredCard(bm);
      return;
    }
    if (act === 'orn') {
      view.form.ornament = actEl.getAttribute('data-orn');
      // 只更新挂饰和选中态，不整页重绘，避免输入框丢焦点
      document.querySelectorAll('.orn-opt').forEach(function (b) {
        b.classList.toggle('is-on', b.getAttribute('data-orn') === view.form.ornament);
      });
      var scene = document.querySelector('.scene .ornaments');
      if (scene && view.payload) {
        var list = (view.payload.ornaments || []).concat([{ key: view.form.ornament }]);
        scene.innerHTML = list
          .slice(0, SLOTS.length)
          .map(function (o, i) {
            var info = Store.ornamentOf(o.key || o.ornament);
            return (
              '<span class="orn orn-shape-' + info.shape + '" style="left:' + SLOTS[i][0] + '%;top:' + SLOTS[i][1] + '%;animation-delay:' + (i * 0.15).toFixed(2) + 's">' +
              '<b class="orn-ball"><span>' + info.emoji + '</span></b></span>'
            );
          })
          .join('');
      }
      return;
    }
    if (act === 'focus-form') {
      var card = document.getElementById('writeCard');
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(function () {
          var input = document.getElementById('msgInput');
          if (input) input.focus();
        }, 380);
      }
      return;
    }
    if (act === 'send') return submitMessage(actEl);
    if (act === 'write-again') {
      view.stage = '';
      view.form.content = '';
      refreshTree().then(function () {
        render();
      });
      return;
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closePanel();
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && view.route === 'guest') {
      var btn = document.querySelector('[data-act="send"]');
      if (btn) submitMessage(btn);
    }
  });

  window.addEventListener('hashchange', function () {
    loadRoute();
  });

  // ------------------------------------------------------------ 调试面板
  function devEnabled() {
    var q = new URLSearchParams(location.search);
    if (q.get('dev') === '1') return true;
    return /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  }

  function updateDevPanel() {
    if (!devEnabled()) {
      devPanel.hidden = true;
      return;
    }
    devPanel.hidden = false;
    if (!devPanel.dataset.init) {
      devPanel.dataset.init = '1';
      devPanel.classList.add('is-collapsed');
    }
    devModeEl.textContent =
      Store.state.mode === 'api' ? '已连后端' : Store.state.mode === 'cloud' ? '已连云端' : '本地演示模式';
    if (!view.payload) {
      devRevealEl.textContent = '—';
      devClockEl.textContent = fmtClock(Store.now());
      if (devPreviewEl) devPreviewEl.textContent = '—';
      devOpenBtn.disabled = true;
      return;
    }
    var devNow = Store.revealAtOf(view.payload.tree);
    var isPreview = devNow <= Store.now() && view.payload.tree.revealAt > Store.now();
    devRevealEl.textContent = fmtFull(view.payload.tree.revealAt);
    devClockEl.textContent = fmtClock(Store.now());
    if (devPreviewEl) devPreviewEl.textContent = isPreview ? '提前开启中' : '真实时间';
    devOpenBtn.disabled = false;
    devOpenBtn.textContent = view.payload.revealed ? '恢复真实时间（回到锁定）' : '立即预览「平安夜八点」';
  }

  setInterval(function () {
    if (devPanel.hidden || !view.payload) return;
    devClockEl.textContent = fmtClock(Store.now());
  }, 1000);

  if (devEnabled()) {
    devPanel.hidden = false;
  }

  document.getElementById('devClose').addEventListener('click', function () {
    devPanel.hidden = true;
  });

  var devHead = devPanel.querySelector('.dev-head');
  if (devHead) {
    devHead.addEventListener('click', function (e) {
      if (e.target.closest('#devClose')) return;
      devPanel.classList.toggle('is-collapsed');
    });
    devHead.style.cursor = 'pointer';
    devHead.title = '点击展开 / 收起';
  }

  devOpenBtn.addEventListener('click', function () {
    if (!view.payload) return;
    var id = view.payload.tree.id;
    view.revealRefreshed = view.revealRefreshed || {};
    delete view.revealRefreshed[id];
    if (view.payload.revealed) {
      Store.clearReveal(id);
      toast('已回到「还没到平安夜」');
    } else {
      Store.markRevealed(id);
      toast('已把时间拨到平安夜八点 🎄');
    }
    // 本地预览：直接把当前 payload 的时间拨过去，再拉一次数据（正文服务端会给）
    var wasRevealed = !!view.payload.revealed;
    view.payload = Object.assign({}, view.payload, {
      revealed: !wasRevealed,
      locked: wasRevealed
    });
    view.payload.tree = Object.assign({}, view.payload.tree, {
      revealAt: Store.revealAtOf(view.payload.tree)
    });
    render();
    updateDevPanel();
    refreshTree().then(function (payload) {
      if (!payload) return;
      view.payload = payload;
      render();
      updateDevPanel();
    });
  });

  // ------------------------------------------------------------ 音乐
  var musicBtn = document.getElementById('musicBtn');
  var musicDisc = document.getElementById('musicDisc');
  var musicOff = document.getElementById('musicOff');

  MusicBox.onChange(function (s) {
    musicBtn.classList.toggle('on', s.playing);
    musicBtn.setAttribute('aria-pressed', s.playing ? 'true' : 'false');
    musicBtn.title = s.playing ? '正在播放：' + s.track.name : '背景音乐';
    musicOff.hidden = s.playing;
    if (!s.supported) musicBtn.title = '这个浏览器不支持 WebAudio';
  });

  musicBtn.addEventListener('click', function () {
    openMusicPanel();
  });

  function openMusicPanel() {
    var st = MusicBox.state();
    var rows = MusicBox.tracks
      .map(function (t) {
        var on = st.track.id === t.id ? ' is-on' : '';
        return (
          '<button class="track-row' + on + '" data-track="' + t.id + '" type="button">' +
          '<span class="track-check">' + (st.track.id === t.id ? '✓' : '') + '</span>' +
          '<span class="track-meta"><b>' + t.name + '</b><small>' + t.desc + '</small></span>' +
          '<span class="track-play">' + (st.track.id === t.id && st.playing ? '❚❚' : '▶') + '</span>' +
          '</button>'
        );
      })
      .join('');

    openPanel(
      '<div class="panel-head"><span class="panel-title">圣诞音乐</span>' +
      '<button class="panel-close" data-close type="button" aria-label="关闭">✕</button></div>' +
      '<p class="panel-desc">都是现场合成的，没有音频文件。换一首试试？</p>' +
      '<div class="track-list">' + rows + '</div>' +
      '<button class="btn btn-ghost btn-block" data-music-off type="button">' +
      (st.playing ? '暂停音乐' : '播放音乐') +
      '</button>' +
      '<p class="msg-hint">浏览器要求先点一下页面才能出声，点过就会记住。</p>'
    );

    var panel = document.querySelector('.panel-mask');
    panel.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) return closePanel();
      var row = e.target.closest('[data-track]');
      if (row) {
        var id = row.getAttribute('data-track');
        MusicBox.setTrack(id).then(function () {
          return MusicBox.play();
        }).then(function () {
          refreshMusicPanel();
        });
        return;
      }
      if (e.target.closest('[data-music-off]')) {
        MusicBox.toggle().then(function () {
          refreshMusicPanel();
        });
      }
    });
  }

  // 只更新面板里的文字和图标，不重新打开面板（避免闪一下、页面跳动）
  function refreshMusicPanel() {
    var mask = document.querySelector('.panel-mask');
    if (!mask) return;
    var st = MusicBox.state();
    Array.prototype.forEach.call(mask.querySelectorAll('.track-row'), function (row) {
      var id = row.getAttribute('data-track');
      var isCur = st.track.id === id;
      row.classList.toggle('is-on', isCur);
      var check = row.querySelector('.track-check');
      if (check) check.textContent = isCur ? '✓' : '';
      var play = row.querySelector('.track-play');
      if (play) play.textContent = isCur && st.playing ? '❚❚' : '▶';
    });
    var btn = mask.querySelector('[data-music-off]');
    if (btn) btn.textContent = st.playing ? '暂停音乐' : '播放音乐';
  }

  // 浏览器要求用户先有交互：第一次点击页面任意位置时尝试播放
  var unlockedAudio = false;
  document.addEventListener(
    'pointerdown',
    function () {
      if (unlockedAudio) return;
      unlockedAudio = true;
      if (view.route === 'home' || view.route === 'guest') {
        MusicBox.tryAutoplay();
      }
    },
    { once: true }
  );

  // ------------------------------------------------------------ 启动
  // 方便调试：页面里可以直接查看/改状态
  window.__xmas = { view: view, store: Store };

  function boot() {
    // Netlify 免费版右下角有水印，给底部留出空间，避免挡住按钮
    try {
      if (/\.netlify\.app$/i.test(location.hostname)) {
        document.body.classList.add('has-netlify-badge');
      }
    } catch (e) {
      /* ignore */
    }
    makeSnow();
    makeLights();
    makeBokeh();
    view.form.nickname = readNickname();
    // 别人刚留了新言 / 从别的标签页回来时，安静地更新一下数字
    var syncSoon = null;
    function gentleSync() {
      if (!view.treeId || view.navigating || view.refreshPromise) return;
      if (view.stage === 'done') return;
      clearTimeout(syncSoon);
      syncSoon = setTimeout(function () {
        if (!view.treeId || view.navigating) return;
        refreshTree().then(function (payload) {
          if (!payload) return;
          if (!view.payload) return;
          var container = document.querySelector('.stats');
          if (!container) return;
          var mode = payload.isOwner ? 'owner' : 'guest';
          var wrap = document.createElement('div');
          wrap.innerHTML = statsHtml(payload.stats, mode);
          container.replaceWith(wrap.firstElementChild);
          var nums = document.querySelector('.stats-nums');
          if (nums) {
            nums.innerHTML =
              '<b>' + payload.stats.friendCount + '</b> 位朋友 · <b>' + payload.stats.chars + '</b> 字 · <b>' + payload.stats.count + '</b> 份';
          }
        });
      }, 600);
    }
    Store.subscribe(gentleSync);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') gentleSync();
    });
    Store.init().then(function () {
      // 简单的访问统计（后台看用量）
      try {
        var m = /#\/t\/([a-z0-9]+)/i.exec(location.hash || '');
        Store.track({ path: (location.hash || '/').slice(0, 60), treeId: m ? m[1] : '' });
      } catch (e) {
        /* ignore */
      }
      loadRoute(true);
      updateDevPanel();
      if (Store.state.mode === 'local') {
        setTimeout(function () {
          toast('没连上后端，现在是本地演示模式（数据存在浏览器里）', 3600);
        }, 600);
      }
    });
  }

  boot();
})();
