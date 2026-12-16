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

  var SCENES = {
    night: { name: '星夜雪松', desc: '现在的夜空' },
    cabin: { name: '温馨小屋', desc: '壁炉、木墙、窗外下雪' },
    snow: { name: '雪原', desc: '远山和雪丘' },
    aurora: { name: '极光雪原', desc: '绿色极光下的雪地' },
    village: { name: '圣诞小镇', desc: '远处屋顶的暖灯' }
  };

  var HATS = {
    classic: { name: '经典红帽', body: '#d7414b', body2: '#9e2530', pom: '#fffdf8', shape: 'hat' },
    mint: { name: '薄荷小帽', body: '#3ecf9c', body2: '#1f9b72', pom: '#f4fffb', shape: 'hat' },
    berry: { name: '莓果小帽', body: '#e86a9a', body2: '#b03a6a', pom: '#fff6fa', shape: 'hat' },
    gold: { name: '金色王冠', body: '#f0c069', body2: '#c08c35', pom: '#fff8e6', shape: 'hat' },
    star: { name: '顶一颗星星', body: '#f7cf7a', body2: '#d99c33', pom: '#fff3c9', shape: 'star' },
    bow: { name: '蝴蝶结', body: '#e05a6b', body2: '#a32f42', pom: '#ffe9ee', shape: 'bow' },
    heart: { name: '爱心', body: '#f28ba3', body2: '#d15d7a', pom: '#fff0f4', shape: 'heart' },
    halo: { name: '天使光环', body: '#ffe9a8', body2: '#e8c059', pom: '#fff6d8', shape: 'halo' },
    flake: { name: '雪花顶', body: '#dff2ff', body2: '#9fd0e8', pom: '#ffffff', shape: 'flake' },
    spire: { name: '金色尖顶', body: '#ffe0a0', body2: '#c99733', pom: '#fff6d8', shape: 'spire' },
    none: { name: '什么都不戴', body: '#9aa7b4', body2: '#66727e', pom: '#ffffff', shape: 'none' }
  };

  // 挂饰落点（和树形对应）
  var SLOTS = [
    [50, 45], [40, 49], [61, 51], [31, 57], [50, 58], [70, 60],
    [38, 67], [57, 69], [67, 74], [28, 74], [48, 75],
    [35, 82], [50, 83], [64, 81]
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
    letterSeen: false,
    plant: { name: '', treeName: '', hat: 'classic', submitting: false }
  };

  function freshPlantState() {
    return { name: '', treeName: '', hat: 'classic', submitting: false };
  }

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

  // V1.8.6：树主人最后上线（树页上显示一个相对时间；精确时间放 title）
  function lastSeenLine(tree) {
    var ts = Number((tree && tree.lastSeenAt) || 0);
    if (!ts) return '';
    return '<p class="hero-seen" title="最后上线时间：' + esc(fmtFull(ts)) + '">🕒 最后上线：' + esc(fromNow(ts)) + '</p>';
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
      }, 200);
    }, ms || 1900);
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
    if (base) return base + '/tree.html#/t/' + id;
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
    var snowCount = window.innerWidth < 860 ? 40 : 52;
    for (var i = 0; i < snowCount; i++) {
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
  // 树的可调参数：树形 / 树色 / 彩带
  var TREE_STYLES = {
    normal: { name: '标准', w: 1, h: 1 },
    slim: { name: '苗条', w: 0.84, h: 1.07 },
    full: { name: '丰满', w: 1.16, h: 0.95 }
  };

  var TREE_COLORS = {
    pine: {
      name: '松绿',
      stops: [['#4cc394', '#2a9068'], ['#43ba8b', '#248261'], ['#3aac80', '#1f7457'], ['#339b74', '#1a684e'], ['#2c8c69', '#145b44']]
    },
    forest: {
      name: '墨绿',
      stops: [['#2f8f6a', '#155a43'], ['#2a8261', '#12503c'], ['#257a5a', '#104635'], ['#20714f', '#0d3d2e'], ['#1b6846', '#0a3427']]
    },
    ice: {
      name: '冰蓝',
      stops: [['#7ad8d6', '#2f8f9c'], ['#6ccdcb', '#2a8291'], ['#5fc2c0', '#257686'], ['#53b7b5', '#20697a'], ['#48acaa', '#1b5d6d']]
    },
    silver: {
      name: '雪松',
      stops: [['#cfe6e2', '#8fb3ae'], ['#c3ded9', '#84a8a4'], ['#b7d6d1', '#7a9d99'], ['#abcec8', '#70928f'], ['#9fc6c0', '#668885']]
    }
  };

  var GARLANDS = {
    gold: { name: '金色彩带' },
    lights: { name: '暖色彩灯' },
    candy: { name: '糖果串' },
    snow: { name: '雪花串' },
    none: { name: '不挂彩带' }
  };

  function starsSvg(uid, styleKey, colorKey, garlandKey) {
    var cx = 160;
    var style = TREE_STYLES[styleKey] || TREE_STYLES.normal;
    var palette = TREE_COLORS[colorKey] || TREE_COLORS.pine;
    var garland = GARLANDS[garlandKey] ? garlandKey : 'gold';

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
      { apex: 56, half: 58, bottom: 138, sag: 10 },
      { apex: 96, half: 86, bottom: 196, sag: 12 },
      { apex: 142, half: 112, bottom: 252, sag: 13 },
      { apex: 190, half: 136, bottom: 310, sag: 14 },
      { apex: 240, half: 144, bottom: 364, sag: 15 }
    ];

    var defs = '<defs>';
    tiers.forEach(function (t, idx) {
      var c = palette.stops[idx] || palette.stops[0];
      defs += '<linearGradient id="t' + (idx + 1) + uid + '" x1="0" y1="0" x2="0.3" y2="1">' +
        '<stop offset="0%" stop-color="' + c[0] + '"/><stop offset="100%" stop-color="' + c[1] + '"/></linearGradient>';
    });
    defs += '<radialGradient id="glow' + uid + '" cx="50%" cy="50%" r="50%">' +
      '<stop offset="0%" stop-color="#ffd894" stop-opacity="0.9"/><stop offset="100%" stop-color="#ffd894" stop-opacity="0"/></radialGradient>';
    defs += '<radialGradient id="star' + uid + '" cx="50%" cy="50%" r="50%">' +
      '<stop offset="0%" stop-color="#fff8dc"/><stop offset="55%" stop-color="#ffe093"/><stop offset="100%" stop-color="#f0b74f"/></radialGradient>';
    defs += '</defs>';

    var back = '';
    var front = '';
    var lights = '';
    tiers.forEach(function (t, idx) {
      var apex = 400 - (400 - t.apex) * style.h;
      var bottom = 400 - (400 - t.bottom) * style.h;
      var half = t.half * style.w;
      back += '<path d="' + tier(apex - 6, half + 7, bottom + 5, t.sag) + '" fill="#0d3b2d" opacity="0.5"/>';
      front += '<path d="' + tier(apex, half, bottom, t.sag) + '" fill="url(#t' + (idx + 1) + uid + ')"/>';
      front += '<path d="' + snow(half * 0.86, bottom, t.sag) + '" fill="#e8f6f0" opacity="0.28"/>';
      for (var k = -1; k <= 1; k++) {
        var x1 = cx + k * half * 0.32;
        var y1b = apex + (bottom - apex) * 0.55;
        front += '<path d="M' + x1 + ' ' + y1b + ' q' + (k * 16 + 8) + ' ' + ((bottom - y1b) * 0.6) + ' ' + (k * 30 + 18) + ' ' + ((bottom - y1b) * 0.95) + '" stroke="#0f4a37" stroke-width="1.6" fill="none" opacity="0.22"/>';
      }
      [0.22, 0.5, 0.78].forEach(function (pos, li) {
        var lx = cx + (pos - 0.5) * half * 1.5;
        var ly = bottom - 14 - (li % 2) * 8;
        lights += '<circle cx="' + lx.toFixed(1) + '" cy="' + ly + '" r="2.4" fill="#ffe4a8" opacity="0.9"/>';
        lights += '<circle cx="' + lx.toFixed(1) + '" cy="' + ly + '" r="6" fill="url(#glow' + uid + ')" opacity="0.45"/>';
      });
    });

    var garlandSvg = '';
    var gpath = 'M160 84 C120 112, 202 132, 160 168 C118 202, 204 224, 160 258 C116 292, 206 312, 160 344';
    if (garland === 'gold') {
      garlandSvg = '<path d="' + gpath + '" stroke="#f5cf8f" stroke-width="1.8" fill="none" opacity="0.35" stroke-linecap="round"/>';
    } else if (garland === 'candy') {
      garlandSvg = '<path d="' + gpath + '" stroke="rgba(255,235,215,0.25)" stroke-width="2" fill="none"/>';
      [[150, 92], [176, 118], [142, 148], [184, 176], [148, 206], [188, 234], [152, 264], [184, 292], [158, 322]].forEach(function (p, idx) {
        var col = idx % 2 ? '#e8555f' : '#fff4e6';
        garlandSvg += '<ellipse cx="' + p[0] + '" cy="' + p[1] + '" rx="4.2" ry="3.2" fill="' + col + '" transform="rotate(' + (idx * 24) + ' ' + p[0] + ' ' + p[1] + ')"/>';
      });
    } else if (garland === 'snow') {
      garlandSvg = '<path d="' + gpath + '" stroke="rgba(220,240,255,0.22)" stroke-width="2" fill="none"/>';
      [[150, 92], [176, 120], [140, 150], [186, 178], [146, 208], [190, 236], [150, 268], [186, 296], [156, 326]].forEach(function (p) {
        garlandSvg += '<g stroke="#eaf8ff" stroke-width="1.2" opacity="0.9">' +
          '<line x1="' + (p[0] - 4) + '" y1="' + p[1] + '" x2="' + (p[0] + 4) + '" y2="' + p[1] + '"/>' +
          '<line x1="' + p[0] + '" y1="' + (p[1] - 4) + '" x2="' + p[0] + '" y2="' + (p[1] + 4) + '"/>' +
          '<line x1="' + (p[0] - 3) + '" y1="' + (p[1] - 3) + '" x2="' + (p[0] + 3) + '" y2="' + (p[1] + 3) + '"/>' +
          '<line x1="' + (p[0] - 3) + '" y1="' + (p[1] + 3) + '" x2="' + (p[0] + 3) + '" y2="' + (p[1] - 3) + '"/>' +
          '</g>';
      });
    } else if (garland === 'lights') {
      garlandSvg = '<path d="' + gpath + '" stroke="rgba(255,225,170,0.22)" stroke-width="2" fill="none"/>';
      var bulbs = [[150, 92], [176, 120], [140, 150], [186, 178], [146, 208], [190, 236], [150, 268], [186, 296], [156, 326]];
      bulbs.forEach(function (b, bi) {
        var col = ['#ffe3a3', '#ffb3b8', '#9fe8c8', '#a9d4ff'][bi % 4];
        garlandSvg += '<circle cx="' + b[0] + '" cy="' + b[1] + '" r="3.4" fill="' + col + '"/>';
        garlandSvg += '<circle cx="' + b[0] + '" cy="' + b[1] + '" r="8" fill="' + col + '" opacity="0.28"/>';
      });
    }

    return (
      '' + defs +
      '<ellipse cx="160" cy="382" rx="120" ry="16" fill="#02120c" opacity="0.5"/>' +
      '<ellipse cx="160" cy="376" rx="86" ry="10" fill="url(#glow' + uid + ')" opacity="0.5"/>' +
      '<rect x="146" y="342" width="28" height="42" rx="6" fill="#6b4630"/>' +
      back + front + garlandSvg + lights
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

    if (h.shape === 'heart') {
      return (
        '<div class="topper topper-heart"' + act + ' title="' + title + '">' +
        '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">' +
        '<defs><linearGradient id="ht' + uid + '" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0%" stop-color="#ffb0c4"/><stop offset="100%" stop-color="#e46b8a"/>' +
        '</linearGradient></defs>' +
        '<path d="M50 92 Q8 62 14 32 q6 -20 36 -6 q30 -14 36 6 q6 30 -36 60 Z" fill="url(#ht' + uid + ')" stroke="#fff" stroke-width="3"/>' +
        '<circle cx="38" cy="40" r="3" fill="#7a2a44"/><circle cx="62" cy="40" r="3" fill="#7a2a44"/>' +
        '<path d="M42 52 q8 6 16 0" stroke="#7a2a44" stroke-width="2.5" fill="none" stroke-linecap="round"/>' +
        '</svg>' +
        '</div>'
      );
    }

    if (h.shape === 'halo') {
      return (
        '<div class="topper topper-halo"' + act + ' title="' + title + '">' +
        '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">' +
        '<defs><linearGradient id="hl' + uid + '" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0%" stop-color="#fff6d8"/><stop offset="55%" stop-color="#ffd980"/><stop offset="100%" stop-color="#d8a63c"/>' +
        '</linearGradient></defs>' +
        '<ellipse cx="50" cy="52" rx="30" ry="10" fill="none" stroke="url(#hl' + uid + ')" stroke-width="8"/>' +
        '<ellipse cx="50" cy="52" rx="30" ry="10" fill="none" stroke="#fffdf0" stroke-width="2" opacity="0.85"/>' +
        '<circle cx="50" cy="28" r="3" fill="#fff6d8" opacity="0.9"/>' +
        '<circle cx="38" cy="34" r="2" fill="#fff6d8" opacity="0.6"/>' +
        '<circle cx="62" cy="34" r="2" fill="#fff6d8" opacity="0.6"/>' +
        '</svg>' +
        '</div>'
      );
    }

    if (h.shape === 'flake') {
      var arms = '';
      for (var a = 0; a < 6; a++) {
        var deg = a * 60;
        arms += '<g transform="rotate(' + deg + ' 50 50)">' +
          '<line x1="50" y1="50" x2="50" y2="12" stroke="#eaf8ff" stroke-width="3.4" stroke-linecap="round"/>' +
          '<line x1="50" y1="26" x2="42" y2="18" stroke="#cfeaf8" stroke-width="2.6" stroke-linecap="round"/>' +
          '<line x1="50" y1="26" x2="58" y2="18" stroke="#cfeaf8" stroke-width="2.6" stroke-linecap="round"/>' +
          '</g>';
      }
      return (
        '<div class="topper topper-flake"' + act + ' title="' + title + '">' +
        '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">' + arms +
        '<circle cx="50" cy="50" r="6" fill="#ffffff" opacity="0.9"/>' +
        '</svg>' +
        '</div>'
      );
    }

    if (h.shape === 'spire') {
      return (
        '<div class="topper topper-spire"' + act + ' title="' + title + '">' +
        '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">' +
        '<defs><linearGradient id="sp' + uid + '" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0%" stop-color="#fff2c8"/><stop offset="50%" stop-color="#ffd274"/><stop offset="100%" stop-color="#c99733"/>' +
        '</linearGradient></defs>' +
        '<path d="M50 8 L62 52 L38 52 Z" fill="url(#sp' + uid + ')"/>' +
        '<circle cx="50" cy="58" r="10" fill="url(#sp' + uid + ')"/>' +
        '<circle cx="46" cy="54" r="3" fill="#fffdf0" opacity="0.8"/>' +
        '</svg>' +
        '</div>'
      );
    }

    if (h.shape === 'bow') {
      // 蝴蝶结不戴在树顶，改成系在树的中上部（见 bowDecoHtml）
      return '';
    }

    return '';
  }

  // 蝴蝶结的图形（页面和卡片共用）
  function bowSvgBody() {
    var h = HATS.bow;
    return (
      '<path class="bow-tail bow-tail-l" d="M88 74 C74 120, 62 170, 52 236 C70 214, 82 168, 94 96 Z" fill="' + h.body2 + '"/>' +
      '<path class="bow-tail bow-tail-r" d="M112 74 C126 120, 138 170, 148 236 C130 214, 118 168, 106 96 Z" fill="' + h.body2 + '"/>' +
      '<path d="M100 66 C62 26, 14 32, 22 66 C28 96, 70 90, 100 72 Z" fill="' + h.body + '"/>' +
      '<path d="M100 66 C138 26, 186 32, 178 66 C172 96, 130 90, 100 72 Z" fill="' + h.body + '"/>' +
      '<circle cx="100" cy="66" r="13" fill="' + h.pom + '"/>'
    );
  }

  // 系在树中上部的蝴蝶结，两条飘带会随风摆
  function bowDecoHtml(hat, clickable) {
    var h = HATS[hat] || HATS.classic;
    if (h.shape !== 'bow') return '';
    var act = clickable ? ' data-act="open-hat"' : '';
    var title = clickable ? '换个树顶装饰' : '蝴蝶结';
    return (
      '<div class="bow-deco"' + act + ' title="' + title + '">' +
      '<svg viewBox="0 0 200 300" xmlns="http://www.w3.org/2000/svg">' +
      bowSvgBody() +
      '</svg>' +
      '</div>'
    );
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

  // ===== V1.5：雪地（雪人 + 小摆设）、雪地互动（雪球 / 热可可 / 烟花） =====
  var SF_SLOTS = [
    { l: 0, b: 0, w: 16 }, { l: 17, b: 1.5, w: 15.5 },
    { l: 34, b: 0, w: 16 }, { l: 51, b: 1.5, w: 15.5 },
    { l: 67.5, b: 0, w: 16 }, { l: 84, b: 0.5, w: 15.5 }
  ];
  var PLAY_COST = { ball: 5, cocoa: 10, wish: 20 };
  var playBusy = false;

  function playSfx(name) {
    try {
      if (typeof window.sfx === 'function') window.sfx(name);
    } catch (e) { /* 音效不可用时静默 */ }
  }

  function extrasOf(tree) {
    var x = tree && tree.extras && typeof tree.extras === 'object' ? tree.extras : {};
    var c = x.c && typeof x.c === 'object' ? x.c : {};
    var at = x.at && typeof x.at === 'object' ? x.at : {};
    var hang = Array.isArray(x.hang)
      ? x.hang.filter(function (k) { return typeof k === 'string' && k; })
      : [];
    return {
      sf: Array.isArray(x.sf) ? x.sf : [],
      hang: hang,
      c: { ball: Number(c.ball) || 0, cocoa: Number(c.cocoa) || 0, fw: Number(c.fw) || 0, wish: Number(c.wish) || 0 },
      at: { ball: Number(at.ball) || 0, cocoa: Number(at.cocoa) || 0, fw: Number(at.fw) || 0, wish: Number(at.wish) || 0 }
    };
  }

  // 合并服务端返回的 extras 片段，避免只返回一部分时把 hang / 互动计数冲掉
  function mergeExtras(tree, patch) {
    var cur = extrasOf(tree);
    var p = patch && typeof patch === 'object' ? patch : {};
    var pc = p.c && typeof p.c === 'object' ? p.c : null;
    var pat = p.at && typeof p.at === 'object' ? p.at : null;
    return {
      sf: Array.isArray(p.sf) ? p.sf : cur.sf,
      hang: Array.isArray(p.hang) ? p.hang.filter(function (k) { return typeof k === 'string' && k; }) : cur.hang,
      c: pc ? {
        ball: Number(pc.ball) || 0, cocoa: Number(pc.cocoa) || 0,
        fw: Number(pc.fw) || 0, wish: Number(pc.wish) || 0
      } : cur.c,
      at: pat ? {
        ball: Number(pat.ball) || 0, cocoa: Number(pat.cocoa) || 0,
        fw: Number(pat.fw) || 0, wish: Number(pat.wish) || 0
      } : cur.at
    };
  }

  // ===== V1.7.1：按需加载 =====
  // 首屏只等核心脚本（api / app / music / sfx / 挂饰美术）；教程、二维码、声音面板、雪地美术
  // 的地址写在 index.html 的 #lazyScripts 里（部署脚本会一起改 ?v=），用到时才加载。
  var lazyUrlCache = null;
  var lazyLoading = {};
  var LAZY_READY = {
    qrcode: function () { return typeof window.qrcode === 'function'; },
    tutorial: function () { return !!(window.XmasTutorial && window.XmasTutorial.open); },
    soundui: function () { return !!(window.SoundCenter && window.SoundCenter.init); },
    snowfield: function () { return !!window.SNOWFIELD_ART; }
  };
  function lazyUrl(name) {
    if (!lazyUrlCache) {
      lazyUrlCache = {};
      var el = document.getElementById('lazyScripts');
      if (el) {
        try { lazyUrlCache = JSON.parse(el.textContent || '{}') || {}; } catch (e) { lazyUrlCache = {}; }
      }
    }
    return lazyUrlCache[name] || '';
  }
  function loadScriptOnce(name) {
    return new Promise(function (resolve, reject) {
      var ready = LAZY_READY[name];
      if (ready && ready()) { resolve(); return; }
      var url = lazyUrl(name);
      if (!url) { reject(new Error('缺少脚本：' + name)); return; }
      var s = document.createElement('script');
      s.src = url;
      s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('加载失败：' + name)); };
      (document.head || document.documentElement).appendChild(s);
    });
  }
  function loadTutorialCss() {
    return new Promise(function (resolve) {
      if (document.querySelector('link[data-lazy="tutorial-css"]')) { resolve(); return; }
      var url = lazyUrl('tutorialCss');
      if (!url) { resolve(); return; }
      var l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = url;
      l.setAttribute('data-lazy', 'tutorial-css');
      var done = false;
      function fin() { if (done) return; done = true; resolve(); }
      l.onload = fin;
      l.onerror = fin;
      setTimeout(fin, 2500);
      (document.head || document.documentElement).appendChild(l);
    });
  }
  function ensureLazy(name) {
    if (lazyLoading[name]) return lazyLoading[name];
    var chain = name === 'qrcode' ? ['qrcode', 'qrcodeUtf8'] : (name === 'snowfield' ? ['snowfield', 'snowlively'] : [name]);
    var p = Promise.resolve();
    chain.forEach(function (n) { p = p.then(function () { return loadScriptOnce(n); }); });
    if (name === 'tutorial') p = p.then(loadTutorialCss);
    var out = p.then(function () { return true; });
    lazyLoading[name] = out;
    out.catch(function () { if (lazyLoading[name] === out) delete lazyLoading[name]; });
    return out;
  }
  function afterWindowLoad(fn, delay) {
    function run() { setTimeout(fn, delay || 0); }
    if (document.readyState === 'complete') run();
    else window.addEventListener('load', run);
  }

  function sfPropName(key) {
    var m = window.SNOWFIELD_ART && SNOWFIELD_ART.PROP_MAP ? SNOWFIELD_ART.PROP_MAP[key] : null;
    return (m && m.name) || key;
  }

  function snowfieldHtml(sf) {
    var list = (sf || []).slice(0, SF_SLOTS.length);
    var html = '';
    list.forEach(function (it, i) {
      if (!it || !it.t) return;
      var s = SF_SLOTS[i];
      var st = 'left:' + s.l + '%;bottom:' + s.b + '%;width:' + s.w + '%';
      if (it.t === 'snowman') {
        html += '<span class="sf sf-man" data-sl-snow="1" data-sfi="' + i + '" style="' + st + '"><canvas width="240" height="320"></canvas>' +
          (it.n ? '<em class="sf-name">' + esc(it.n) + '</em>' : '') + '</span>';
      } else if (window.SNOWFIELD_ART && SNOWFIELD_ART.PROP_MAP && SNOWFIELD_ART.PROP_MAP[it.t]) {
        html += '<span class="sf sf-prop sf-prop-' + esc(it.t) + '" data-sfi="' + i + '" style="' + st + '">' + SNOWFIELD_ART.PROP_MAP[it.t].svg + '</span>';
      }
    });
    return html ? '<div class="snowfield">' + html + '</div>' : '';
  }

  function mountSnowfield() {
    if (!view.payload || !view.payload.tree) return;
    var sf = extrasOf(view.payload.tree).sf;
    if (!window.SNOWFIELD_ART) {
      // V1.7.1：雪地美术按需加载；这棵树雪地上有东西时，载好再重画一次
      if (sf && sf.length) {
        ensureLazy('snowfield').then(function () {
          if (view.payload && view.payload.tree && extrasOf(view.payload.tree).sf.length) repaintScene();
        }).catch(function () {});
      }
      return;
    }
    document.querySelectorAll('.snowfield .sf-man').forEach(function (el) {
      var cv = el.querySelector('canvas');
      var idx = Number(el.getAttribute('data-sfi'));
      if (!cv || !sf[idx] || sf[idx].t !== 'snowman') return;
      el._slCfg = sf[idx].c || {};
      try { SNOWFIELD_ART.drawSnowman(cv, sf[idx].c || {}); } catch (e) {}
    });
    // V1.8.7：雪地里的雪人动起来（呼吸 / 眨眼 / 蹦跳 / 点一下有反应）
    var sfWrap = document.querySelector('.snowfield');
    if (sfWrap && window.SnowLively) { try { SnowLively.mount(sfWrap); } catch (e) {} }
  }

  function gameStateRaw() {
    try { return JSON.parse(localStorage.getItem('xmas_v11_state') || '{}') || {}; } catch (e) { return {}; }
  }

  function gameCoins() {
    var g = gameStateRaw();
    return typeof g.coins === 'number' && isFinite(g.coins) ? g.coins : 120;
  }

  // V1.6 修订：外面的顶栏也显示雪王币余额（和雪屋共用一个钱包）
  function updateCoinPill() {
    var el = document.getElementById('coinNum');
    if (el) el.textContent = String(gameCoins());
  }

  function spendGameCoins(n) {
    var g = gameStateRaw();
    var cur = typeof g.coins === 'number' && isFinite(g.coins) ? g.coins : 120;
    if (cur < n) return false;
    g.coins = cur - n;
    try { localStorage.setItem('xmas_v11_state', JSON.stringify(g)); } catch (e) { return false; }
    updateCoinPill();
    return true;
  }

  function refundGameCoins(n) {
    var g = gameStateRaw();
    var cur = typeof g.coins === 'number' && isFinite(g.coins) ? g.coins : 120;
    g.coins = cur + n;
    try { localStorage.setItem('xmas_v11_state', JSON.stringify(g)); } catch (e) {}
    updateCoinPill();
  }

  function snowPlayHtml(tree) {
    var ex = extrasOf(tree);
    return '<div class="snowplay" data-snowplay>' +
      '<div class="snowplay-top"><span>⛄ 雪地互动</span><span class="snowplay-coins" id="spCoins">' + gameCoins() + ' 雪王币</span></div>' +
      '<div class="snowplay-btns">' +
      '<button class="sp-btn" data-act="play" data-kind="ball" type="button">❄️ 扔雪球<small>5 雪王币</small></button>' +
      '<button class="sp-btn" data-act="play" data-kind="cocoa" type="button">☕ 送热可可<small>10 雪王币</small></button>' +
      '<button class="sp-btn" data-act="play" data-kind="wish" type="button">⭐ 许愿<small>20 雪王币</small></button>' +
      '</div>' +
      '<p class="snowplay-stat" id="spStat">' + snowPlayStatText(ex) + '</p>' +
      '</div>';
  }

  function snowPlayStatText(ex) {
    return '这里收到过 ' + ex.c.ball + ' 个雪球 · ' + ex.c.cocoa + ' 杯热可可 · ' + ex.c.wish + ' 个愿望';
  }

  function refreshSnowPlay() {
    updateCoinPill();
    if (!view.payload) return;
    var ex = extrasOf(view.payload.tree);
    var stat = document.getElementById('spStat');
    if (stat) stat.textContent = snowPlayStatText(ex);
    var co = document.getElementById('spCoins');
    if (co) co.textContent = gameCoins() + ' 雪王币';
  }

  // V1.8.5：从雪屋回来（bfcache 恢复 / 切回本页 / 别的标签页改了存档）时，
  // 雪地互动栏、我的雪屋收藏、小铺、挂饰、特效都要按最新存档立刻刷新。
  function refreshAfterGameReturn() {
    updateCoinPill();
    if (!view.payload) return;
    refreshSnowPlay();
    if (document.getElementById('sfPanelBody')) refreshSfPanel();
    if (document.getElementById('shopBody')) refreshShopBody();
    if (document.getElementById('hangBody')) refreshHangPanel();
    if (view.payload.tree) applyScene();
  }

  function spawnFx(kind) {
    var scene = document.querySelector('.scene');
    if (!scene) return;
    var layer = scene.querySelector('.sfx-layer');
    if (!layer) { layer = document.createElement('div'); layer.className = 'sfx-layer'; scene.appendChild(layer); }
    if (kind === 'ball') {
      scene.classList.add('scene-hit');
      setTimeout(function () { scene.classList.remove('scene-hit'); }, 700);
      for (var i = 0; i < 10; i++) {
        var s = document.createElement('i');
        s.className = 'sp-snow';
        s.textContent = '❄';
        s.style.setProperty('--dx', (Math.random() * 130 - 65).toFixed(0) + 'px');
        s.style.setProperty('--dy', (40 + Math.random() * 70).toFixed(0) + 'px');
        s.style.left = (36 + Math.random() * 28) + '%';
        s.style.top = (30 + Math.random() * 16) + '%';
        layer.appendChild(s);
        (function (el) { setTimeout(function () { el.remove(); }, 1000); })(s);
      }
    } else if (kind === 'cocoa') {
      var c = document.createElement('div');
      c.className = 'sp-cocoa';
      c.textContent = '☕ 一杯热可可，暖暖的';
      layer.appendChild(c);
      setTimeout(function () { c.remove(); }, 1700);
    } else if (kind === 'wish') {
      var w = document.createElement('div');
      w.className = 'sp-wish';
      w.innerHTML = '<span>⭐ 愿望已经送进平安夜的星空</span>';
      layer.appendChild(w);
      setTimeout(function () { w.remove(); }, 2200);
      var stars = ['✦', '✧', '⭐', '✨', '★'];
      for (var wi = 0; wi < 12; wi++) {
        (function (i) {
          var st = document.createElement('i');
          st.className = 'sp-star';
          st.textContent = stars[i % stars.length];
          st.style.left = (26 + Math.random() * 48) + '%';
          st.style.top = (30 + Math.random() * 24) + '%';
          st.style.setProperty('--sx', (Math.random() * 80 - 40).toFixed(0) + 'px');
          st.style.setProperty('--sy', (-(56 + Math.random() * 84)).toFixed(0) + 'px');
          st.style.animationDelay = (i * 0.07).toFixed(2) + 's';
          layer.appendChild(st);
          setTimeout(function () { st.remove(); }, 1900);
        })(wi);
      }
    } else if (kind === 'fw') {
      // 旧版「放烟花」仅保留给实时同步到的历史 fw 计数
      [0, 1, 2].forEach(function (j) {
        setTimeout(function () {
          var b = document.createElement('div');
          b.className = 'sp-fw';
          b.style.left = (28 + Math.random() * 44) + '%';
          b.style.top = (18 + Math.random() * 22) + '%';
          for (var k = 0; k < 16; k++) {
            var a = (Math.PI * 2 * k) / 16;
            var r = 26 + Math.random() * 30;
            var p = document.createElement('i');
            p.style.setProperty('--x', (Math.cos(a) * r).toFixed(1) + 'px');
            p.style.setProperty('--y', (Math.sin(a) * r).toFixed(1) + 'px');
            p.style.setProperty('--c', ['#ffd98a', '#ff9d8a', '#9fe0ff', '#c8ffd9', '#ffb3e6', '#fff2b0'][k % 6]);
            b.appendChild(p);
          }
          layer.appendChild(b);
          setTimeout(function () { b.remove(); }, 1100);
        }, j * 240);
      });
    }
  }

  function doPlay(kind) {
    if (!PLAY_COST[kind]) return;
    if (!view.payload || !view.treeId) return;
    if (playBusy) { toast('别急，上一份心意还在路上～'); return; }
    var cost = PLAY_COST[kind];
    if (gameCoins() < cost) { toast('雪王币不够了，去雪屋玩一局赚一点吧'); return; }
    if (!spendGameCoins(cost)) { toast('雪王币不够了，去雪屋玩一局赚一点吧'); return; }
    playBusy = true;
    refreshSnowPlay();
    holdSync(6000);
    var tree = view.payload.tree;
    Store.interact(tree.id, kind).then(function (res) {
      playBusy = false;
      if (res && res.extras) tree.extras = res.extras;
      else {
        var ex = extrasOf(tree);
        ex.c[kind] += 1; ex.at[kind] = Date.now();
        tree.extras = { sf: ex.sf, hang: ex.hang, c: ex.c, at: ex.at };
      }
      spawnFx(kind);
      playSfx(kind === 'wish' ? 'wish' : kind === 'ball' ? 'pop' : 'place');
      refreshSnowPlay();
      toast(kind === 'ball' ? '❄️ 雪球砸到树上啦' : kind === 'cocoa' ? '☕ 热可可送到啦' : '⭐ 愿望已经送到平安夜啦');
      holdSync(1500);
    }).catch(function (err) {
      playBusy = false;
      refundGameCoins(cost);
      refreshSnowPlay();
      toast((err && err.message) || '没送出去，稍后再试');
    });
  }

  var sfDraft = null;
  var hangDraft = [];

  function sfKey(it) {
    if (!it || !it.t) return '';
    if (it.t === 'snowman') return 'sm|' + (it.n || '小雪人') + '|' + JSON.stringify(it.c || {});
    return 'pr|' + it.t;
  }

  function sfLib() {
    var g = gameStateRaw();
    var out = [];
    (Array.isArray(g.snowlist) ? g.snowlist : []).forEach(function (m, i) {
      if (m && m.c) out.push({ t: 'snowman', n: m.n || '小雪人', c: m.c, _k: 'sm' + i });
    });
    (Array.isArray(g.props) ? g.props : []).forEach(function (k) {
      if (window.SNOWFIELD_ART && SNOWFIELD_ART.PROP_MAP && SNOWFIELD_ART.PROP_MAP[k]) out.push({ t: k, _k: 'pr' + k });
    });
    return out;
  }

  function drawSfPanelCanvases(root) {
    if (!window.SNOWFIELD_ART) return;
    root.querySelectorAll('canvas[data-sf]').forEach(function (cv) {
      var tag = cv.getAttribute('data-sf') || '';
      var cfg = null;
      if (tag.indexOf('d:') === 0) { var a = sfDraft[Number(tag.slice(2))]; cfg = a && a.c; }
      else { var b = sfLib()[Number(tag.slice(2))]; cfg = b && b.c; }
      if (cfg) { try { SNOWFIELD_ART.drawSnowman(cv, cfg); } catch (e) {} }
    });
  }

  function sfPanelBody() {
    var lib = sfLib();
    var now = sfDraft || [];
    var nowKeys = now.map(sfKey);
    var nowHtml = now.length
      ? now.map(function (it, i) {
          var nm = it.t === 'snowman' ? (it.n || '小雪人') : sfPropName(it.t);
          return '<button class="sfp-chip" data-sfp-rm="' + i + '" type="button" title="点一下取下来">' + esc(nm) + ' ✕</button>';
        }).join('')
      : '<p class="sfp-empty">雪地上还空着。从下面挑几样摆上去吧。</p>';
    var libHtml = lib.length
      ? lib.map(function (it, i) {
          var on = nowKeys.indexOf(sfKey(it)) >= 0;
          var nm = it.t === 'snowman' ? (it.n || '小雪人') : sfPropName(it.t);
          var art = it.t === 'snowman'
            ? '<canvas data-sf="l:' + i + '" width="120" height="160"></canvas>'
            : '<span class="sfp-prop">' + SNOWFIELD_ART.PROP_MAP[it.t].svg + '</span>';
          return '<button class="sfp-item' + (on ? ' is-on' : '') + '" data-sfp-pick="' + i + '" type="button">' +
            '<span class="sfp-art">' + art + '</span><span class="sfp-name">' + esc(nm) + '</span>' +
            (on ? '<span class="sfp-tag">已摆上</span>' : '') + '</button>';
        }).join('')
      : '<p class="sfp-empty">雪屋收藏还是空的。去雪屋（<a href="./">点这里</a>）堆雪人、逛雪堆商店，就能带回来布置啦。</p>';
    return '<div class="sfp-sec"><b>现在摆着的（' + now.length + ' / 6）</b><div class="sfp-now" id="sfpNow">' + nowHtml + '</div></div>' +
      '<div class="sfp-sec"><b>我的雪屋收藏</b><div class="sfp-lib" id="sfpLib">' + libHtml + '</div></div>' +
      '<div class="sfp-actions"><button class="btn btn-gold btn-block" id="sfpSave" type="button">保存雪地布置</button>' +
      '<button class="btn btn-ghost btn-block" data-sfp-shop type="button">🛒 去留言处小铺挑摆设</button>' +
      '<a class="btn btn-ghost btn-block" href="./">去雪屋堆雪人 / 赚雪王币</a></div>';
  }

  function refreshSfPanel() {
    var body = document.getElementById('sfPanelBody');
    if (!body) return;
    var html = sfPanelBody();
    if (body._sfHtml === html) return;   // 内容没变就别重建（不打断滚动）
    body._sfHtml = html;
    body.innerHTML = html;
    drawSfPanelCanvases(body);
  }

  function openSnowfieldPanel() {
    if (!view.payload || !view.payload.tree) return;
    if (!window.SNOWFIELD_ART) {
      ensureLazy('snowfield').then(function () { openSnowfieldPanel(); }).catch(function () { toast('雪地没加载出来，稍后再点一次'); });
      return;
    }
    sfDraft = extrasOf(view.payload.tree).sf.map(function (it) {
      if (it.t === 'snowman') return { t: 'snowman', n: it.n || '小雪人', c: JSON.parse(JSON.stringify(it.c || {})), p: it.p || 0 };
      return { t: it.t, p: it.p || 0 };
    });
    openPanel(
      '<div class="panel-head"><span class="panel-title">⛄ 雪地布置</span>' +
      '<button class="panel-close" data-close type="button" aria-label="关闭">✕</button></div>' +
      '<p class="panel-desc">把雪屋里堆的雪人、换来的小摆设摆到这棵树的雪地上，最多 6 样。摆好后，来这棵树的人都能看见，还能扔雪球、送热可可、许个愿。</p>' +
      '<div id="sfPanelBody">' + sfPanelBody() + '</div>'
    );
    var panel = document.querySelector('.panel-mask');
    if (!panel) return;
    drawSfPanelCanvases(panel);
    panel.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) return closePanel();
      if (e.target.closest('[data-sfp-shop]')) { closePanel(true); openShopPanel(); return; }

      var rm = e.target.closest('[data-sfp-rm]');
      if (rm) {
        sfDraft.splice(Number(rm.getAttribute('data-sfp-rm')), 1);
        refreshSfPanel();
        return;
      }
      var pick = e.target.closest('[data-sfp-pick]');
      if (pick) {
        var lib = sfLib();
        var it = lib[Number(pick.getAttribute('data-sfp-pick'))];
        if (!it) return;
        var k = sfKey(it);
        var at = -1;
        sfDraft.forEach(function (d, i) { if (sfKey(d) === k) at = i; });
        if (at >= 0) sfDraft.splice(at, 1);
        else {
          if (sfDraft.length >= 6) { toast('雪地上最多摆 6 样，先取下一件吧'); return; }
          if (it.t === 'snowman') sfDraft.push({ t: 'snowman', n: it.n, c: JSON.parse(JSON.stringify(it.c)), p: 0 });
          else sfDraft.push({ t: it.t, p: 0 });
        }
        refreshSfPanel();
        return;
      }
      if (e.target.closest('#sfpSave')) {
        var btn = e.target.closest('#sfpSave');
        if (btn.disabled) return;
        btn.disabled = true;
        var items = sfDraft.map(function (it) {
          if (it.t === 'snowman') return { t: 'snowman', n: it.n || '小雪人', c: it.c || {}, p: it.p || 0 };
          return { t: it.t, p: it.p || 0 };
        });
        holdSync(6000);
        Store.setSnowfield(view.treeId, items).then(function (res) {
          view.payload.tree.extras = mergeExtras(view.payload.tree, res && res.extras ? res.extras : { sf: items });
          repaintScene();
          refreshSnowPlay();
          toast('雪地布置好啦');
          holdSync(1500);
          closePanel();
        }).catch(function (err) {
          btn.disabled = false;
          toast((err && err.message) || '没保存上，稍后再试');
        });
      }
    });
  }

  // ------------------------------------------------------------ 留言处小铺（主站留言处）
  function limitedOrnList() {
    return (Store.ORNAMENTS || []).filter(function (o) { return o && o.limited; });
  }

  function ownedShopState() {
    var g = gameStateRaw();
    return {
      g: g,
      coins: typeof g.coins === 'number' && isFinite(g.coins) ? g.coins : 120,
      props: Array.isArray(g.props) ? g.props : [],
      lorns: Array.isArray(g.limitedOrns) ? g.limitedOrns : []
    };
  }

  function shopBody() {
    var st = ownedShopState();
    var props = ((window.SNOWFIELD_ART && SNOWFIELD_ART.PROPS) || []).filter(function (p) { return !p.exclusive; });
    var propsHtml = props.map(function (p) {
      var owned = st.props.indexOf(p.key) >= 0;
      return '<div class="shop-item' + (owned ? ' is-owned' : '') + '">' +
        '<span class="shop-art shop-art-prop">' + (p.svg || '') + '</span>' +
        '<span class="shop-name">' + esc(p.name) + '</span>' +
        '<span class="shop-sub">' + esc(p.desc || '') + '</span>' +
        (owned
          ? '<span class="shop-owned">✓ 已拥有</span>'
          : '<button class="shop-buy' + (st.coins >= p.price ? '' : ' is-poor') + '" type="button" data-shop-buy="prop:' + esc(p.key) + '">' + p.price + ' 雪王币 购买</button>') +
        '</div>';
    }).join('');
    var lornsHtml = limitedOrnList().map(function (o) {
      var owned = st.lorns.indexOf(o.key) >= 0;
      var art = (window.ORNAMENT_ART || {})[o.key];
      return '<div class="shop-item shop-item-orn' + (owned ? ' is-owned' : '') + '">' +
        '<span class="shop-art shop-art-orn">' + (art ? '<span class="shop-orn-art">' + art + '</span>' : esc(o.emoji || '🎁')) + '</span>' +
        '<span class="shop-name">' + esc(o.name) + '</span>' +
        '<span class="shop-sub">雪屋限定挂饰</span>' +
        (owned
          ? '<span class="shop-owned">✓ 已拥有</span>'
          : '<button class="shop-buy' + (st.coins >= o.limited ? '' : ' is-poor') + '" type="button" data-shop-buy="lorn:' + esc(o.key) + '">' + o.limited + ' 雪王币 购买</button>') +
        '</div>';
    }).join('');
    return '<div class="shop-top"><span class="shop-coins">我的雪王币 <b id="shopCoins">' + st.coins + '</b></span>' +
      '<a class="shop-go" href="./">去雪屋赚雪王币 →</a></div>' +
      '<div class="shop-sec"><b>雪地摆设 <em>摆在树下雪地上（最多 6 样）</em></b><div class="shop-grid">' + propsHtml + '</div></div>' +
      '<div class="shop-sec"><b>限定挂饰 <em>留言或主人挂饰时可选</em></b><div class="shop-grid">' + lornsHtml + '</div></div>' +
      '<p class="shop-tip">留言处小铺只卖留言处用的摆设和挂饰；雪屋和圣诞树的用品去雪屋商店买。雪王币两边共用同一个钱包，买完立刻到账。</p>';
  }

  function refreshShopBody() {
    var el = document.getElementById('shopBody');
    if (!el) return;
    var html = shopBody();
    if (el._shopHtml === html) return;
    el._shopHtml = html;
    el.innerHTML = html;
  }

  function buyShopItem(kind, key) {
    var st = ownedShopState();
    var g = st.g;
    var price = 0;
    var name = '';
    if (kind === 'prop') {
      var pm = window.SNOWFIELD_ART && SNOWFIELD_ART.PROP_MAP ? SNOWFIELD_ART.PROP_MAP[key] : null;
      if (!pm) return false;
      if (st.props.indexOf(key) >= 0) { toast('这个摆设已经拥有啦'); return false; }
      price = Number(pm.price) || 0;
      name = pm.name || key;
      g.props = st.props.slice();
      g.props.push(key);
      g.limitedOrns = st.lorns.slice();
    } else if (kind === 'lorn') {
      var lo = null;
      limitedOrnList().forEach(function (o) { if (o.key === key) lo = o; });
      if (!lo) return false;
      if (st.lorns.indexOf(key) >= 0) { toast('这个挂饰已经拥有啦'); return false; }
      price = Number(lo.limited) || 0;
      name = lo.name || key;
      g.limitedOrns = st.lorns.slice();
      g.limitedOrns.push(key);
      g.props = st.props.slice();
    } else {
      return false;
    }
    if (st.coins < price) {
      playSfx('bad');
      toast('雪王币不够，去雪屋玩一局赚一点吧');
      return false;
    }
    // 只改 coins / props / limitedOrns，其它字段原样保留
    g.coins = st.coins - price;
    try {
      localStorage.setItem('xmas_v11_state', JSON.stringify(g));
    } catch (e) {
      toast('没买成，稍后再试');
      return false;
    }
    playSfx('coin');
    updateCoinPill();
    toast(kind === 'prop'
      ? '买到啦：' + name + ' · 去「⛄ 雪地」摆上它'
      : '解锁限定挂饰：' + name + ' · 去「🎀 挂饰」挂到树上');
    return true;
  }

  function openShopPanel() {
    if (!window.SNOWFIELD_ART) {
      ensureLazy('snowfield').then(function () { openShopPanel(); }).catch(function () { toast('小铺没加载出来，稍后再点一次'); });
      return;
    }
    openPanel(
      '<div class="panel-head"><span class="panel-title">🛒 留言处小铺</span>' +
      '<button class="panel-close" data-close type="button" aria-label="关闭">✕</button></div>' +
      '<p class="panel-desc">留言处用的雪地摆设、树上的限定挂饰都在这里卖，用雪王币就能买，买完马上能摆上树、挂上树。雪屋和圣诞树的用品，请去雪屋「❄ 雪堆 · 商店」买。</p>' +
      '<div id="shopBody" class="shop-body">' + shopBody() + '</div>'
    );
    var panel = document.querySelector('.panel-mask');
    if (!panel) return;
    panel.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) return closePanel();
      var buy = e.target.closest('[data-shop-buy]');
      if (!buy || buy.disabled) return;
      var raw = buy.getAttribute('data-shop-buy') || '';
      var cut = raw.indexOf(':');
      if (cut < 0) return;
      var kind = raw.slice(0, cut);
      var key = raw.slice(cut + 1);
      if (buyShopItem(kind, key)) {
        refreshShopBody();
        refreshSnowPlay();
      }
    });
  }

  // ------------------------------------------------------------ 主人无留言挂饰
  function hangBodyHtml() {
    var tree = view.payload && view.payload.tree;
    if (!tree) return '';
    var owned = ownedShopState().lorns;
    var normal = (Store.ORNAMENTS || []).filter(function (o) { return o && !o.limited; });
    var limited = (Store.ORNAMENTS || []).filter(function (o) { return o && o.limited && owned.indexOf(o.key) >= 0; });
    var msgCount = (view.payload.ornaments || []).filter(function (o) { return !ornIsHang(o); }).length;
    function itemHtml(o) {
      var on = hangDraft.indexOf(o.key) >= 0;
      var art = (window.ORNAMENT_ART || {})[o.key];
      return '<button class="hang-item' + (on ? ' is-on' : '') + '" data-hang-pick="' + esc(o.key) + '" type="button" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        '<span class="hang-art">' + (art || ('<span class="hang-emoji">' + o.emoji + '</span>')) + '</span>' +
        '<span class="hang-name">' + esc(o.name) + '</span>' +
        '<span class="hang-check" aria-hidden="true">✓</span>' +
        '</button>';
    }
    var limHtml = limited.length
      ? limited.map(itemHtml).join('')
      : '<p class="hang-empty">还没有限定挂饰，可以去「🛒 小铺」换一个。</p>';
    return '<div class="hang-top"><span>已挂 <b id="hangCount">' + hangDraft.length + '</b> / ' + Store.LIMITS.maxOrnaments + '</span>' +
      '<span class="hang-msg">留言挂饰 ' + msgCount + ' 个</span></div>' +
      '<p class="hang-note">和留言挂饰共用 ' + Store.LIMITS.maxOrnaments + ' 个树位，你挂的无留言挂饰优先显示；挂饰不带名字标签，只作为树的装饰。' +
      (msgCount + hangDraft.length > Store.LIMITS.maxOrnaments ? ' 现在共 ' + (msgCount + hangDraft.length) + ' 个，保存后超出的留言挂饰会暂时收起（留言仍在）。' : '') + '</p>' +
      '<div class="hang-sec"><b>我的限定挂饰</b><div class="hang-grid">' + limHtml + '</div></div>' +
      '<div class="hang-sec"><b>普通挂饰</b><div class="hang-grid">' + normal.map(itemHtml).join('') + '</div></div>' +
      '<div class="sfp-actions">' +
      '<button class="btn btn-gold btn-block" id="hangSave" type="button">保存挂饰</button>' +
      '<div class="hang-actions-row">' +
      '<button class="btn btn-ghost" id="hangClear" type="button">全部取下</button>' +
      '<button class="btn btn-ghost" id="hangCancel" type="button">取消</button>' +
      '</div></div>';
  }

  function refreshHangPanel() {
    var body = document.getElementById('hangBody');
    if (!body) return;
    var html = hangBodyHtml();
    if (body._hangHtml === html) return;
    body._hangHtml = html;
    body.innerHTML = html;
  }

  function openHangPanel(tree) {
    if (!tree) return;
    hangDraft = extrasOf(tree).hang.slice(0, Store.LIMITS.maxOrnaments);
    openPanel(
      '<div class="panel-head"><span class="panel-title">🎀 树上的挂饰</span>' +
      '<button class="panel-close" data-close type="button" aria-label="关闭">✕</button></div>' +
      '<p class="panel-desc">不用留言，也能挑喜欢的挂饰直接挂到树上。选好后点保存，来这棵树的朋友都能看到。</p>' +
      '<div id="hangBody" class="hang-body">' + hangBodyHtml() + '</div>'
    );
    var panel = document.querySelector('.panel-mask');
    if (!panel) return;
    panel.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) return closePanel();
      if (e.target.closest('#hangCancel')) return closePanel();
      if (e.target.closest('#hangClear')) {
        hangDraft = [];
        refreshHangPanel();
        return;
      }
      var pick = e.target.closest('[data-hang-pick]');
      if (pick) {
        var key = pick.getAttribute('data-hang-pick');
        var at = hangDraft.indexOf(key);
        if (at >= 0) hangDraft.splice(at, 1);
        else {
          if (hangDraft.length >= Store.LIMITS.maxOrnaments) {
            toast('树上最多挂 ' + Store.LIMITS.maxOrnaments + ' 个挂饰，先取下一个吧');
            return;
          }
          hangDraft.push(key);
        }
        refreshHangPanel();
        return;
      }
      if (e.target.closest('#hangSave')) {
        var btn = e.target.closest('#hangSave');
        if (btn.disabled) return;
        btn.disabled = true;
        btn.textContent = '保存中…';
        var keys = hangDraft.slice();
        holdSync(6000);
        Store.setHang(tree.id, keys).then(function (res) {
          var t = view.payload.tree;
          t.extras = mergeExtras(t, res && res.extras ? res.extras : { hang: keys });
          if (res && Array.isArray(res.ornaments)) {
            view.payload.ornaments = res.ornaments;
          } else {
            var keep = (view.payload.ornaments || [])
              .filter(function (o) { return !ornIsHang(o); })
              .slice(0, Math.max(0, Store.LIMITS.maxOrnaments - keys.length));
            view.payload.ornaments = keep.concat(keys.map(function (k, i) {
              return { id: 'hang-' + i, key: k, ornament: k, name: '' };
            }));
          }
          repaintScene();
          refreshSnowPlay();
          playSfx('place');
          toast(keys.length ? '挂饰挂好啦' : '树上的无留言挂饰都取下来了');
          holdSync(1500);
          closePanel();
        }).catch(function (err) {
          btn.disabled = false;
          btn.textContent = '保存挂饰';
          toast((err && err.message) || '没保存上，稍后再试');
        });
      }
    });
  }

  function ornIsHang(o) {
    return !!(o && o.id && String(o.id).indexOf('hang-') === 0);
  }

  // 访客选挂饰时：把预览挂饰放进树上（满 14 个时替换最后一个可替换的树位，避免把预览截掉）
  function withPreviewOrn(list, key) {
    var arr = (list || []).slice();
    if (!key) return arr;
    if (arr.length < SLOTS.length) {
      arr.push({ key: key });
      return arr;
    }
    for (var i = arr.length - 1; i >= 0; i--) {
      if (arr[i] && arr[i].id && !ornIsHang(arr[i])) {
        arr[i] = { key: key };
        return arr;
      }
    }
    arr[arr.length - 1] = { key: key };
    return arr;
  }

  function ornamentsHtml(list) {
    return (list || [])
      .slice(0, SLOTS.length)
      .map(function (o, i) {
        var slot = SLOTS[i];
        var key = o.key || o.ornament;
        var info = Store.ornamentOf(key);
        var hang = ornIsHang(o);
        var real = !!o.id && !hang;
        var mid = real ? ' data-mid="' + esc(o.id) + '"' : '';
        var act = real ? ' data-act="open-message"' : '';
        var art = (window.ORNAMENT_ART || {})[key];
        // 无留言挂饰（hang）与预览挂饰都不渲染名字标签，也不绑留言弹层
        var nm = !hang && o.name ? String(o.name) : '';
        var cls = 'orn orn-shape-' + info.shape + (real ? ' orn-real' : hang ? ' orn-hang' : ' orn-preview');
        var tip = real ? '点一下看看' : hang ? (info.name || '挂饰') : '你即将挂上的礼物';
        return (
          '<span class="' + cls + '" style="left:' + slot[0] + '%;top:' + slot[1] + '%;animation-delay:' + (i * 0.07).toFixed(2) + 's"' + mid + act + ' title="' + esc(tip) + '">' +
          '<b class="orn-ball' + (art ? ' orn-art' : '') + '">' + (art || ('<span>' + info.emoji + '</span>')) + '</b>' +
          (nm ? '<em class="orn-name">' + esc(nm) + '</em>' : '') +
          '</span>'
        );
      })
      .join('');
  }

  // cabin（雪屋）专属背景装饰：手绘 SVG，位于 .scene 内、树与挂饰之下，只有 cabin 场景渲染
  function cabinDecoHtml() {
    var wreath =
      '<span class="cdeco cdeco-wreath" aria-hidden="true"><svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
      '<circle cx="32" cy="30" r="18" fill="none" stroke="#1d5c3d" stroke-width="10"/>' +
      '<circle cx="32" cy="30" r="18" fill="none" stroke="#2f8f5d" stroke-width="6" stroke-dasharray="2 6" stroke-linecap="round"/>' +
      '<circle cx="32" cy="30" r="18" fill="none" stroke="#57b97f" stroke-width="2" stroke-dasharray="1 9" stroke-linecap="round"/>' +
      '<g fill="#d6363f"><circle cx="22" cy="14" r="2.4"/><circle cx="43" cy="19" r="2.2"/><circle cx="47" cy="35" r="2.4"/><circle cx="17" cy="34" r="2.2"/><circle cx="30" cy="48" r="2"/></g>' +
      '<g fill="#f4d58a"><circle cx="35" cy="15" r="1.6"/><circle cx="48" cy="27" r="1.6"/><circle cx="15" cy="26" r="1.6"/></g>' +
      '<path d="M32 46 L22 60 L32 55 L42 60 Z" fill="#c93a3a"/><circle cx="32" cy="48" r="2.6" fill="#f4d58a"/>' +
      '</svg></span>';
    var mistletoe =
      '<span class="cdeco cdeco-mistletoe" aria-hidden="true"><svg viewBox="0 0 48 70" xmlns="http://www.w3.org/2000/svg">' +
      '<path d="M24 0 V26" stroke="#c98a4b" stroke-width="2"/>' +
      '<path d="M24 26 C14 30 8 42 8 54 C18 52 24 42 24 26Z" fill="#2f8f5d"/>' +
      '<path d="M24 26 C34 30 40 42 40 54 C30 52 24 42 24 26Z" fill="#26784e"/>' +
      '<path d="M24 26 C20 32 22 40 24 44 C26 40 28 32 24 26Z" fill="#3fa468"/>' +
      '<g fill="#f6f1e4"><circle cx="20" cy="36" r="2.2"/><circle cx="28" cy="38" r="2"/><circle cx="24" cy="47" r="2.2"/><circle cx="16" cy="44" r="1.7"/><circle cx="32" cy="46" r="1.7"/></g>' +
      '</svg></span>';
    var calendar =
      '<span class="cdeco cdeco-cal" aria-hidden="true"><svg viewBox="0 0 64 78" xmlns="http://www.w3.org/2000/svg">' +
      '<rect x="3" y="6" width="58" height="68" rx="6" fill="#5a2a1e" stroke="#c98a4b" stroke-width="2"/>' +
      '<rect x="7" y="2" width="50" height="9" rx="3" fill="#1f6b46"/>' +
      '<g fill="#f3e2bd">' +
      '<rect x="9" y="17" width="12" height="12" rx="2"/><rect x="26" y="17" width="12" height="12" rx="2"/><rect x="43" y="17" width="12" height="12" rx="2"/>' +
      '<rect x="9" y="34" width="12" height="12" rx="2"/><rect x="26" y="34" width="12" height="12" rx="2"/><rect x="43" y="34" width="12" height="12" rx="2"/>' +
      '<rect x="9" y="51" width="12" height="12" rx="2"/><rect x="26" y="51" width="12" height="12" rx="2"/>' +
      '</g>' +
      '<rect x="43" y="51" width="12" height="12" rx="2" fill="#d6363f"/>' +
      '<text x="49" y="60" font-size="7" text-anchor="middle" fill="#fff5e0" font-family="Arial,sans-serif">24</text>' +
      '<path d="M14 17 l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3z" fill="#c98a4b" opacity=".8"/>' +
      '</svg></span>';
    var stockings =
      '<span class="cdeco cdeco-stockings" aria-hidden="true"><svg viewBox="0 0 72 76" xmlns="http://www.w3.org/2000/svg">' +
      '<path d="M0 9 H72" stroke="#c98a4b" stroke-width="2"/>' +
      '<g><path d="M16 10 L32 10 L32 44 Q32 56 22 58 Q10 60 10 48 Q10 40 16 36 Z" fill="#c93a3a"/>' +
      '<rect x="14" y="6" width="20" height="9" rx="3" fill="#f6f1e4"/>' +
      '<circle cx="26" cy="24" r="2" fill="#f6f1e4"/><circle cx="20" cy="30" r="2.4" fill="#f6f1e4"/><circle cx="26" cy="37" r="1.8" fill="#f6f1e4"/></g>' +
      '<g transform="translate(36 3)"><path d="M16 10 L32 10 L32 44 Q32 56 22 58 Q10 60 10 48 Q10 40 16 36 Z" fill="#2f8f5d"/>' +
      '<rect x="14" y="6" width="20" height="9" rx="3" fill="#f6f1e4"/>' +
      '<circle cx="25" cy="23" r="2" fill="#f6f1e4"/><circle cx="20" cy="31" r="2.3" fill="#f6f1e4"/><circle cx="27" cy="38" r="1.7" fill="#f6f1e4"/></g>' +
      '</svg></span>';
    var candle =
      '<svg viewBox="0 0 36 72" xmlns="http://www.w3.org/2000/svg">' +
      '<ellipse cx="18" cy="68" rx="15" ry="4" fill="#3a2418"/>' +
      '<rect x="11" y="30" width="14" height="38" rx="3" fill="#f6ecd2"/>' +
      '<rect x="11" y="30" width="14" height="8" rx="3" fill="#e8d5ae"/>' +
      '<ellipse cx="18" cy="25" rx="9" ry="6" fill="#ffcf6a" opacity=".22"/>' +
      '<path class="cdeco-flame" d="M18 8 Q24 18 20 26 Q18 30 15 26 Q11 18 18 8Z" fill="#ffcf6a"/>' +
      '<path d="M18 16 Q20.5 21 19 25 Q18 27 16.5 25 Q14.5 21 18 16Z" fill="#fff3c4"/>' +
      '</svg>';
    return wreath + mistletoe + calendar + stockings +
      '<span class="cdeco cdeco-candle cdeco-candle-l" aria-hidden="true">' + candle + '</span>' +
      '<span class="cdeco cdeco-candle cdeco-candle-r" aria-hidden="true">' + candle + '</span>';
  }

  function syncCabinDeco(sceneName) {
    var scEl = document.querySelector('.scene');
    if (!scEl) return;
    var deco = scEl.querySelector('.cabin-deco');
    if (sceneName === 'cabin') {
      if (deco) return;
      deco = document.createElement('div');
      deco.className = 'cabin-deco';
      deco.setAttribute('aria-hidden', 'true');
      deco.innerHTML = cabinDecoHtml();
      var stage = scEl.querySelector('.tree-stage');
      if (stage && stage.parentNode === scEl) scEl.insertBefore(deco, stage);
      else scEl.insertBefore(deco, scEl.firstChild);
    } else if (deco && deco.parentNode) {
      deco.parentNode.removeChild(deco);
    }
  }

  function treeScene(opts) {
    var uid = opts.uid || 'a';
    var hat = opts.hat || 'classic';
    var style = opts.style || 'normal';
    var color = opts.color || 'pine';
    var garland = opts.garland || 'gold';
    var sceneName = opts.scene || 'night';
    var orns = ornamentsHtml(opts.ornaments);

    return (
      '<div class="scene' + ((opts.snowfield && opts.snowfield.length) ? ' has-sf' : '') + '">' +
      '<div class="scene-glow"></div>' +
      (sceneName === 'cabin' ? '<div class="cabin-deco" aria-hidden="true">' + cabinDecoHtml() + '</div>' : '') +
      '<div class="tree-stage">' +
      // 树尖装饰：星星 / 蝴蝶结（贴在树尖），圣诞帽在下面单独画
      topperHtml(hat, uid, opts.hatClick) +
      // 圣诞树
      '<div class="tree-body">' +
      '<svg class="tree-svg" viewBox="0 0 320 400" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="圣诞树">' +
      starsSvg(uid, style, color, garland) +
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
      bowDecoHtml(hat, opts.hatClick) +
      '<div class="tree-skirt"></div>' +
      '<div class="tree-mound"></div>' +
      '<div class="ornaments">' + orns + '</div>' +
      snowfieldHtml(opts.snowfield) +
      '<div class="tree-ground"></div>' +
      '</div>' +
      '<div class="sfx-layer"></div>' +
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

  // V1.9：首页就是种树页面——进来直接填名字、选帽子、种下它
  function plantPageHtml() {
    var st = view.plant;
    var hatGrid = Object.keys(HATS)
      .map(function (key) {
        var h = HATS[key];
        return (
          '<button class="hat-opt' + (key === st.hat ? ' is-on' : '') + '" data-plant-hat="' + key + '" type="button" aria-pressed="' + (key === st.hat ? 'true' : 'false') + '">' +
          '<span class="hat-dot hat-dot-' + (h.shape || 'hat') + '" style="background:linear-gradient(140deg,' + h.body + ',' + h.body2 + ')">' +
          (h.shape === 'star' ? '★' : h.shape === 'bow' ? '🎀' : h.shape === 'none' ? '∅' : h.shape === 'halo' ? '◎' : h.shape === 'heart' ? '♥' : h.shape === 'flake' ? '❄' : h.shape === 'spire' ? '▲' : '') +
          '</span>' +
          '<span class="hat-name">' + h.name + '</span></button>'
        );
      })
      .join('');
    return (
      '<div class="plantpage">' +
      '<h1 class="pp-title">种一棵只属于你的圣诞树</h1>' +
      '<p class="pp-sub">邀请朋友来挂礼物、留句话<br>平安夜八点，一起拆开</p>' +
      '<div class="pp-scene" id="ppScene">' +
      treeScene({ hat: st.hat || 'classic', ornaments: [], uid: 'plant' }) +
      '</div>' +
      '<section class="card glass pp-card">' +
      '<div class="field"><label class="field-label" for="plantName">你的名字</label>' +
      '<input class="field-input" id="plantName" maxlength="12" placeholder="朋友会看到这个名字" autocomplete="name" value="' + esc(st.name) + '"></div>' +
      '<div class="field"><label class="field-label" for="plantTree">给树起个名字 <span style="color:#7d93a7">（选填）</span></label>' +
      '<input class="field-input" id="plantTree" maxlength="16" placeholder="比如：二零二六的冬天" value="' + esc(st.treeName) + '"></div>' +
      '<div class="field"><span class="field-label">先戴一顶帽子</span><div class="hat-grid">' + hatGrid + '</div></div>' +
      '<button class="btn btn-gold btn-block" data-act="plant-submit" type="button" style="margin-top:20px">种下它</button>' +
      '<p class="privacy-note" style="margin-top:14px">⚠️ 这里不会给你发微信或短信通知，<br>记得时不时回来看看有没有新留言。</p>' +
      '</section>' +
      '<p class="welcome-foot">不要钱 · 不卖花 · 纯粹为爱发电</p>' +
      '</div>'
    );
  }

  function bindPlantPage() {
    var nameInput = document.getElementById('plantName');
    var treeInput = document.getElementById('plantTree');
    if (nameInput) {
      nameInput.addEventListener('input', function () {
        view.plant.name = nameInput.value;
      });
      nameInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') doPlant();
      });
    }
    if (treeInput) {
      treeInput.addEventListener('input', function () {
        view.plant.treeName = treeInput.value;
      });
      treeInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') doPlant();
      });
    }
  }

  function pickPlantHat(key) {
    if (!HATS[key]) return;
    view.plant.hat = key;
    var opts = document.querySelectorAll('[data-plant-hat]');
    Array.prototype.forEach.call(opts, function (b) {
      var on = b.getAttribute('data-plant-hat') === key;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var sc = document.getElementById('ppScene');
    if (sc) sc.innerHTML = treeScene({ hat: key, ornaments: [], uid: 'plant' });
  }

  function focusPlantName() {
    var n = document.getElementById('plantName');
    if (n) {
      if (n.scrollIntoView) n.scrollIntoView({ block: 'center', behavior: 'smooth' });
      n.focus();
    }
  }

  function doPlant() {
    var st = view.plant;
    if (st.submitting) return;
    var name = (st.name || '').trim();
    if (!name) {
      toast('先留个名字吧');
      focusPlantName();
      return;
    }
    var btn = document.querySelector('[data-act="plant-submit"]');
    st.submitting = true;
    if (btn) {
      btn.disabled = true;
      btn.textContent = '正在种树…';
    }
    Store.createTree({ ownerName: name, treeName: (st.treeName || '').trim(), hat: st.hat || 'classic' })
      .then(function (data) {
        st.submitting = false;
        view.plant = freshPlantState();
        toast('种好啦 🎄');
        var t = Store.ownerToken(data.tree.id);
        location.hash = '#/t/' + data.tree.id + (t ? '?owner=' + t : '');
        loadRoute(true);
      })
      .catch(function (err) {
        st.submitting = false;
        if (btn) {
          btn.disabled = false;
          btn.textContent = '种下它';
        }
        toast(err.message || '种树失败');
      });
  }

  function ownerTreeCard(payload) {
    var tree = payload.tree;
    var locked = payload.locked;
    var msgCount = (payload.stats && payload.stats.count) || 0;

    return (
      '<div class="main owner-main">' +
      '<section class="hero">' +
      '<p class="hero-hello">' + (locked ? '还在等平安夜' : '平安夜到了') + '</p>' +
      '<h1 class="hero-name">' + esc(tree.ownerName) + '<small>的圣诞树</small></h1>' +
      '<span class="hero-tag"><i></i>' + (locked ? '正在收集冬天的悄悄话' : '留言已开启') + '</span>' + lastSeenLine(tree) +
      treeScene({ hat: tree.hat, ornaments: payload.ornaments, uid: 'own', hatClick: true, style: tree.treeStyle, color: tree.treeColor, garland: tree.garland, scene: tree.scene, snowfield: extrasOf(tree).sf }) +
      '<div class="hero-actions">' +
      '<button class="chip" data-act="open-hat" type="button">🎄 树顶装饰</button>' +
      '<button class="chip" data-act="open-settings" type="button">⚙️ 设置</button>' +
      '<button class="chip" data-act="open-diy" type="button">🎨 装扮</button>' +
      '<button class="chip" data-act="open-scene" type="button">🖼 背景</button>' +
      '<button class="chip" data-act="open-snowfield" type="button">⛄ 雪地</button>' +
      '<button class="chip" data-act="open-hang" type="button">🎀 挂饰</button>' +
      '<button class="chip" data-act="open-shop" type="button">🛒 小铺</button>' +
      '<button class="chip" data-act="share" type="button">📤 分享 / 二维码</button>' +
      '</div>' +
      '<div class="mailbox-row">' +
      '<button class="mailbox-btn" data-act="open-mailbox" type="button">' +
      '<span class="mb-ic">📬</span><span class="mb-name">留言箱</span>' +
      (msgCount ? '<span class="mb-count">' + msgCount + '</span>' : '') +
      '</button>' +
      '</div>' +
      snowPlayHtml(tree) +
      '</section>' +
      '<p class="hero-footnote">' +
      (locked ? '朋友会看到：谁写了多少字。内容留到平安夜八点。' : '这些都是朋友留给你的，慢慢看。') +
      '</p>' +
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
          '<article class="letter glass" style="animation-delay:' + (i * 0.05).toFixed(2) + 's">' +
          '<div class="letter-top">' +
          '<span class="letter-avatar' + (anonLetter ? ' is-anon' : '') + '">' + (anonLetter ? '🎭' : esc(initialOf(m.nickname))) + '</span>' +
          '<div class="letter-meta"><span class="letter-name">' + esc(m.nickname) +
          (santa ? '<span class="letter-badge">圣诞老人</span>' : '') + '</span>' +
          '<span class="letter-time">' + fromNow(m.createdAt) + '</span></div>' +
          '<span class="letter-orn" title="' + esc((Store.ornamentOf(m.ornament) || {}).name || '礼物') + '">' + ((window.ORNAMENT_ART || {})[Store.ornamentKey(m.ornament)] || (Store.ornamentOf(m.ornament) || {}).emoji || '🎁') + '</span>' +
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
        '<span class="hero-tag"><i></i>留言已经打开</span>' + lastSeenLine(tree) +
        treeScene({ hat: tree.hat, ornaments: payload.ornaments, uid: 'guest', style: tree.treeStyle, color: tree.treeColor, garland: tree.garland, scene: tree.scene, snowfield: extrasOf(tree).sf }) +
        snowPlayHtml(tree) +
        '</section>' +
        statsHtml(payload.stats, 'guest') +
        '<div class="about-back"><a class="btn btn-ghost btn-block" href="#/">也去种一棵自己的树</a></div>' +
        '</div></div>'
      );
    }

    // V1.5：雪屋限定挂饰——只有自己在雪屋换到了才能选
    var ownedLimited = (function () {
      try { var g = JSON.parse(localStorage.getItem('xmas_v11_state') || '{}'); return Array.isArray(g.limitedOrns) ? g.limitedOrns : []; } catch (e) { return []; }
    })();
    var ornPicker = Store.ORNAMENTS.map(function (o) {
      var locked = !!o.limited && ownedLimited.indexOf(o.key) < 0;
      var on = !locked && f.ornament === o.key ? ' is-on' : '';
      return (
        '<button class="orn-opt orn-shape-' + o.shape + on + (locked ? ' is-locked' : '') + '" data-act="orn" data-orn="' + o.key + '" type="button"' + (locked ? ' disabled' : '') + ' title="' + (locked ? o.name + ' · 雪屋限定，去雪屋的雪堆商店换' : o.name) + '">' +
        '<span class="orn-opt-emoji">' + ((window.ORNAMENT_ART || {})[o.key] || o.emoji) + '</span>' +
        '<span class="orn-opt-name">' + (locked ? '🔒 ' : '') + o.name + '</span>' +
        '</button>'
      );
    }).join('');

    return (
      '<div class="layout">' +
      '<div class="main">' +
      '<section class="hero">' +
      '<p class="hero-hello">有人邀请你来挂一份礼物</p>' +
      '<h1 class="hero-name">' + esc(tree.ownerName) + '<small>的圣诞树</small></h1>' +
      '<span class="hero-tag"><i></i>' + esc(tree.treeName) + '</span>' + lastSeenLine(tree) +
      treeScene({ hat: tree.hat, ornaments: withPreviewOrn(payload.ornaments, f.ornament), uid: 'guest', style: tree.treeStyle, color: tree.treeColor, garland: tree.garland, scene: tree.scene, snowfield: extrasOf(tree).sf }) +
      '<div class="hero-actions"><button class="chip is-on" data-act="focus-form" type="button">✍️ 写下你的那句话</button></div>' +
      snowPlayHtml(tree) +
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
      '<span class="vis-text"><b>匿名留言</b><small>树上只显示「匿名朋友」，不会显示是谁写的</small></span>' +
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
      treeScene({ hat: payload.tree.hat, ornaments: payload.ornaments, uid: 'done', style: payload.tree.treeStyle, color: payload.tree.treeColor, garland: payload.tree.garland, scene: payload.tree.scene, snowfield: extrasOf(payload.tree).sf }) +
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

  // V1.6：旧「怎么玩」静态页由教程组件替代
  function openTutorial(section) {
    if (!window.XmasTutorial) {
      // V1.7.1：教程脚本按需加载，载好再打开
      ensureLazy('tutorial').then(function () { openTutorial(section); }).catch(function () {
        toast('教程没加载出来，稍后再点一次');
      });
      return;
    }
    try {
      window.XmasTutorial.open(section ? { section: section } : undefined);
    } catch (e) {}
  }

  // ------------------------------------------------------------ 页面渲染
  // V1.9.1：底部加载进度条（tree.html 末尾内联脚本定义了 window.__treeLoad；没有就什么都不做）
  function treeLoadSet(v, label) { try { if (window.__treeLoad && window.__treeLoad.set) window.__treeLoad.set(v, label); } catch (e) {} }
  function treeLoadDone(label) { try { if (window.__treeLoad && window.__treeLoad.done) window.__treeLoad.done(label || '打开啦'); } catch (e) {} }
  function render() {
    try { renderCore(); } finally { treeLoadDone(view.route === 'load-fail' ? '加载出了点状况' : '打开啦'); }
  }
  function renderCore() {
    stopCountdown();
    removeGuestBar();
    applyScene();
    startLiveSync();
    var route = view.route;

    if (route === 'about') {
      openTutorial();
      view.route = 'home';
      view.payload = null;
      render();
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
        app.innerHTML = plantPageHtml();
        updateGameEntry();
        bindPlantPage();
        setMusicEnabled(false);
        return;
      }
      keepOwnerInHash(payload.tree.id);
      app.innerHTML = ownerTreeCard(payload);
      updateGameEntry();
      mountSnowfield();
      startCountdown(payload);
      setMusicEnabled(true);
      maybeCelebrate(payload);
      refreshOpenMailbox();
      return;
    }

    if (route === 'guest') {
      if (!view.payload) {
        app.innerHTML = plantPageHtml();
        updateGameEntry();
        bindPlantPage();
        return;
      }
      // 自己点开自己的分享链接：当成主人视角
      if (view.payload.isOwner) {
        keepOwnerInHash(view.payload.tree.id);
        app.innerHTML = ownerTreeCard(view.payload);
        updateGameEntry();
        mountSnowfield();
        startCountdown(view.payload);
        setMusicEnabled(true);
        maybeCelebrate(view.payload);
        refreshOpenMailbox();
        return;
      }
      if (view.payload.revealed) {
        app.innerHTML = guestTreeHtml(view.payload);
        updateGameEntry();
        mountSnowfield();
        setMusicEnabled(true);
        addGuestBar();
        return;
      }
      if (view.stage === 'done' && view.lastSent) {
        app.innerHTML = doneHtml();
        updateGameEntry();
        mountSnowfield();
        setMusicEnabled(true);
        return;
      }
      app.innerHTML = guestTreeHtml(view.payload);
      updateGameEntry();
      mountSnowfield();
      bindForm();
      setMusicEnabled(true);
      addGuestBar();
      return;
    }
  }

  function setMusicEnabled(on) {
    // 有树/留言页才放音乐，欢迎页和「怎么玩」静音
    if (!on) {
      // 只是离开树页，不记成"用户手动暂停"
      MusicBox.suspend();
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
        return refreshTree(true).then(function () {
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
    closePanel(true);
    if (devPanel) devPanel.hidden = true;
    var mask = document.createElement('div');
    mask.className = 'panel-mask';
    mask.innerHTML = '<div class="panel" role="dialog" aria-modal="true">' + html + '</div>';
    document.body.appendChild(mask);
    mask.addEventListener('click', function (e) {
      if (e.target === mask) closePanel();
    });
    // 下一帧再加 .is-open，触发「从下到上」弹出过渡
    if (window.requestAnimationFrame) {
      requestAnimationFrame(function () {
        if (mask.parentNode) mask.classList.add('is-open');
      });
    } else {
      mask.classList.add('is-open');
    }
    return mask;
  }

  function closePanel(immediate) {
    var old = document.querySelector('.panel-mask');
    if (old) {
      if (immediate === true || !old.classList.contains('is-open')) {
        old.remove();
      } else {
        old.classList.remove('is-open');
        old.classList.add('is-closing');
        setTimeout(function () {
          if (old.parentNode) old.remove();
        }, 160);
      }
    }
    if (devPanel && devEnabled()) devPanel.hidden = false;
  }

  // V1.9：留言箱——从页面侧栏收进一个独立小按钮，点开是弹层
  function mailboxPanelHtml(payload) {
    var tree = payload.tree;
    var locked = payload.locked;
    return (
      '<div class="panel-head"><span class="panel-title">📬 留言箱</span>' +
      '<button class="panel-close" data-close type="button" aria-label="关闭">✕</button></div>' +
      '<div class="mailbox-body" data-mailbox-panel>' +
      (locked
        ? '<div class="lock-head">' +
          '<span class="lock-icon">🔒</span>' +
          '<div class="lock-titles"><b class="lock-title">留言将在平安夜开启</b>' +
          '<span class="lock-sub">' + fmtFull(Store.revealAtOf(tree)) + ' · 等你亲手拆开</span></div>' +
          '</div>' +
          countdownHtml(payload) +
          statsHtml(payload.stats, 'owner') +
          inviteHtml(payload)
        : '<div class="lock-head">' +
          '<span class="lock-icon">🎉</span>' +
          '<div class="lock-titles"><b class="lock-title">平安夜快乐，留言已经打开</b>' +
          '<span class="lock-sub">一共 ' + payload.stats.count + ' 份悄悄话，慢慢看</span></div>' +
          '</div>' +
          statsHtml(payload.stats, 'owner') +
          revealLettersHtml(payload) +
          inviteHtml(payload)) +
      '</div>'
    );
  }

  function openMailboxPanel() {
    var payload = view.payload;
    if (!payload || !payload.isOwner) return;
    var mask = openPanel(mailboxPanelHtml(payload));
    mask.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) closePanel();
    });
    startCountdown(payload);
  }

  // 弹层开着时页面重新渲染（留言数变了、到点解锁）也跟着换新内容
  function refreshOpenMailbox() {
    var old = document.querySelector('.panel-mask [data-mailbox-panel]');
    if (!old) return;
    if (!view.payload || !view.payload.isOwner) return;
    var panel = old.closest('.panel');
    if (!panel) return;
    stopCountdown();
    panel.innerHTML = mailboxPanelHtml(view.payload);
    startCountdown(view.payload);
  }

  // 五套背景：全部用内联 SVG 画，缩放不糊
  var SCENE_ART = {
    night: '',
    cabin:
      '<svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">' +
      '<defs>' +
      '<linearGradient id="cbWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3a2416"/><stop offset="60%" stop-color="#24150c"/><stop offset="100%" stop-color="#170d07"/></linearGradient>' +
      '<linearGradient id="cbWin" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1d4462"/><stop offset="100%" stop-color="#0b2233"/></linearGradient>' +
      '<radialGradient id="cbFire" cx="50%" cy="60%" r="60%"><stop offset="0%" stop-color="#ffd27a" stop-opacity="0.95"/><stop offset="55%" stop-color="#ff8a3a" stop-opacity="0.55"/><stop offset="100%" stop-color="#ff8a3a" stop-opacity="0"/></radialGradient>' +
      '</defs>' +
      '<rect width="400" height="800" fill="url(#cbWall)"/>' +
      '<g stroke="#120a06" stroke-opacity="0.55" stroke-width="2">' +
      '<path d="M0 60H400M0 120H400M0 180H400M0 240H400M0 300H400M0 360H400M0 420H400M0 480H400M0 540H400M0 600H400M0 660H400M0 720H400"/>' +
      '</g>' +
      // 窗
      '<g>' +
      '<rect x="246" y="96" width="118" height="152" rx="6" fill="#3f2a1a"/>' +
      '<rect x="256" y="106" width="98" height="132" fill="url(#cbWin)"/>' +
      '<circle cx="322" cy="140" r="16" fill="#f6ecc8" opacity="0.9"/>' +
      '<circle cx="330" cy="134" r="14" fill="#123049" opacity="0.9"/>' +
      '<g fill="#eaf6ff" opacity="0.75">' +
      '<circle cx="272" cy="132" r="1.6"/><circle cx="292" cy="160" r="1.4"/><circle cx="312" cy="196" r="1.8"/><circle cx="340" cy="170" r="1.3"/><circle cx="266" cy="198" r="1.2"/>' +
      '</g>' +
      '<rect x="302" y="106" width="6" height="132" fill="#2a1a10"/>' +
      '<rect x="256" y="168" width="98" height="6" fill="#2a1a10"/>' +
      '<rect x="246" y="96" width="118" height="152" rx="6" fill="none" stroke="#5a3c26" stroke-width="8"/>' +
      '</g>' +
      // 壁炉
      '<g transform="translate(0,-50)">' +
      '<rect x="26" y="520" width="152" height="190" rx="8" fill="#3c2118"/>' +
      '<rect x="34" y="528" width="136" height="174" rx="6" fill="#2a1610"/>' +
      '<rect x="60" y="590" width="84" height="104" rx="34" fill="#0d0604"/>' +
      '<ellipse cx="102" cy="660" rx="78" ry="68" fill="url(#cbFire)"/>' +
      '<path d="M102 618 C112 640, 122 648, 116 668 C110 684, 92 684, 86 668 C80 650, 94 640, 102 618 Z" fill="#ffb25e" opacity="0.9"/>' +
      '<rect x="66" y="686" width="72" height="9" rx="4" fill="#5a3524"/>' +
      '<rect x="72" y="700" width="60" height="8" rx="4" fill="#4a2a1c"/>' +
      '</g>' +
      // 地板 + 地毯
      '<rect y="626" width="400" height="174" fill="#25150c"/>' +
      '<g stroke="#120a06" stroke-opacity="0.6" stroke-width="2"><path d="M0 652H400M0 682H400M0 712H400M0 742H400M0 772H400"/></g>' +
      '<ellipse cx="240" cy="700" rx="160" ry="34" fill="#6d2727" opacity="0.55"/>' +
      // 暖光
      '<rect width="400" height="800" fill="url(#cbFire)" opacity="0.18"/>' +
      // 挂着的袜子
      '<g transform="translate(206,300)">' +
      '<path d="M0 0 h22 v34 q0 12 -14 12 q-10 0 -10 -10 Z" fill="#c94a4a"/><path d="M0 0 h22 v8 h-22 Z" fill="#fff3e2"/>' +
      '</g>' +
      '<g transform="translate(244,296)">' +
      '<path d="M0 0 h22 v34 q0 12 -14 12 q-10 0 -10 -10 Z" fill="#3f8f6e"/><path d="M0 0 h22 v8 h-22 Z" fill="#fff3e2"/>' +
      '</g>' +
      '<path d="M196 292 q34 12 84 4" stroke="#f5c46a" stroke-width="2" fill="none" opacity="0.6"/>' +
      // 火星
      '<g fill="#ffb25e">' +
      '<circle cx="92" cy="640" r="2.2"><animate attributeName="cy" values="640;540" dur="3.4s" repeatCount="indefinite"/><animate attributeName="opacity" values="0.9;0" dur="3.4s" repeatCount="indefinite"/></circle>' +
      '<circle cx="108" cy="650" r="1.8"><animate attributeName="cy" values="650;570" dur="2.6s" begin="0.6s" repeatCount="indefinite"/><animate attributeName="opacity" values="0.8;0" dur="2.6s" begin="0.6s" repeatCount="indefinite"/></circle>' +
      '<circle cx="84" cy="660" r="1.5"><animate attributeName="cy" values="660;590" dur="3s" begin="1.2s" repeatCount="indefinite"/><animate attributeName="opacity" values="0.7;0" dur="3s" begin="1.2s" repeatCount="indefinite"/></circle>' +
      '</g>' +
      '</svg>',

    snow:
      '<svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">' +
      '<defs>' +
      '<linearGradient id="swSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#04121f"/><stop offset="55%" stop-color="#0e3350"/><stop offset="100%" stop-color="#2b7093"/></linearGradient>' +
      '<linearGradient id="swHill1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#9fd3ea"/><stop offset="100%" stop-color="#4b93b4"/></linearGradient>' +
      '<linearGradient id="swHill2" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#dff2ff"/><stop offset="100%" stop-color="#8fc2da"/></linearGradient>' +
      '</defs>' +
      '<rect width="400" height="800" fill="url(#swSky)"/>' +
      '<circle cx="312" cy="120" r="30" fill="#f7f0d6" opacity="0.95"/>' +
      '<circle cx="300" cy="112" r="26" fill="#0b2233" opacity="0.85"/>' +
      // 远山
      '<path d="M0 470 L90 360 L170 450 L250 340 L340 450 L400 400 L400 800 L0 800 Z" fill="#123a56" opacity="0.85"/>' +
      '<path d="M0 520 L80 440 L160 520 L240 420 L320 520 L400 470 L400 800 L0 800 Z" fill="url(#swHill1)" opacity="0.65"/>' +
      // 松树
      '<g fill="#0a2a30" opacity="0.85">' +
      '<path d="M70 520 L92 470 L114 520 Z"/><path d="M70 548 L96 492 L122 548 Z"/>' +
      '<path d="M320 500 L344 446 L368 500 Z"/><path d="M318 532 L346 470 L374 532 Z"/>' +
      '</g>' +
      // 雪丘
      '<path d="M0 660 Q100 600 200 650 T400 640 L400 800 L0 800 Z" fill="url(#swHill2)" opacity="0.95"/>' +
      '<path d="M0 720 Q120 680 240 720 T400 710 L400 800 L0 800 Z" fill="#eaf7ff" opacity="0.9"/>' +
      // 雪人
      '<g transform="translate(96,600)">' +
      '<circle cx="0" cy="26" r="24" fill="#ffffff" opacity="0.95"/>' +
      '<circle cx="0" cy="-8" r="17" fill="#ffffff" opacity="0.97"/>' +
      '<circle cx="0" cy="-32" r="12" fill="#ffffff"/>' +
      '<path d="M-14 -40 h28 l-4 -6 h-20 Z" fill="#22303c"/>' +
      '<circle cx="-4" cy="-35" r="1.6" fill="#22303c"/><circle cx="4" cy="-35" r="1.6" fill="#22303c"/>' +
      '<path d="M0 -31 l7 3 l-7 3 Z" fill="#f2994a"/>' +
      '<circle cx="0" cy="2" r="2" fill="#22303c"/><circle cx="0" cy="14" r="2" fill="#22303c"/>' +
      '</g>' +
      // 驯鹿剪影
      '<g fill="#0b2233" opacity="0.55" transform="translate(300,660) scale(0.9)">' +
      '<ellipse cx="0" cy="10" rx="22" ry="11"/>' +
      '<rect x="-18" y="16" width="4" height="16"/><rect x="10" y="16" width="4" height="16"/>' +
      '<path d="M-20 -2 q-10 -4 -14 -14 q10 2 14 10 Z"/>' +
      '<circle cx="-24" cy="-4" r="6"/>' +
      '<path d="M-24 -9 l-6 -10 M-24 -9 l6 -10 M-28 -14 l-8 -2 M-20 -14 l8 -2" stroke="#0b2233" stroke-width="2" fill="none"/>' +
      '</g>' +
      '</svg>',

    aurora:
      '<svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">' +
      '<defs>' +
      '<linearGradient id="auSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#040f1a"/><stop offset="60%" stop-color="#07202c"/><stop offset="100%" stop-color="#0a2a36"/></linearGradient>' +
      '<linearGradient id="auGreen" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3fe0a6" stop-opacity="0.55"/><stop offset="100%" stop-color="#3fe0a6" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="auPurple" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#8f7bff" stop-opacity="0.45"/><stop offset="100%" stop-color="#8f7bff" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="auStar" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff" stop-opacity="0"/><stop offset="100%" stop-color="#ffffff" stop-opacity="0.9"/></linearGradient><linearGradient id="auSnow" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#d8f1ff"/><stop offset="100%" stop-color="#79aec4"/></linearGradient>' +
      '</defs>' +
      '<rect width="400" height="800" fill="url(#auSky)"/>' +
      '<g fill="#eaf6ff">' +
      '<circle cx="50" cy="80" r="1.2"/><circle cx="140" cy="50" r="1"/><circle cx="220" cy="110" r="1.3"/><circle cx="330" cy="70" r="1"/><circle cx="370" cy="150" r="1.2"/><circle cx="90" cy="180" r="1"/>' +
      '</g>' +
      '<g filter="blur(18px)" opacity="0.9">' +
      '<path class="au-band" d="M-20 300 C60 120, 150 90, 220 240 C280 360, 340 200, 420 300 L420 40 L-20 40 Z" fill="url(#auGreen)"/>' +
      '<path d="M120 60 C200 10, 260 90, 340 40 L420 10 L420 260 C330 210, 250 250, 120 60 Z" fill="url(#auPurple)"/>' +
      '</g>' +
      '<path d="M0 620 Q90 560 190 610 T400 600 L400 800 L0 800 Z" fill="#0c2b34" opacity="0.9"/>' +
      '<path d="M0 690 Q130 640 260 690 T400 680 L400 800 L0 800 Z" fill="url(#auSnow)" opacity="0.85"/>' +
      '<g fill="#082229" opacity="0.9">' +
      '<path d="M60 640 L82 590 L104 640 Z"/><path d="M60 668 L86 612 L112 668 Z"/>' +
      '<path d="M300 630 L322 580 L344 630 Z"/>' +
      '</g>' +
      // 流星
      '<g opacity="0.85"><line x1="300" y1="150" x2="356" y2="204" stroke="url(#auStar)" stroke-width="2.4" stroke-linecap="round"/>' +
      '<circle cx="356" cy="204" r="3" fill="#ffffff"/></g>' +
      '</svg>',

    village:
      '<svg viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">' +
      '<defs>' +
      '<linearGradient id="vgSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#040d1b"/><stop offset="60%" stop-color="#0a1a2e"/><stop offset="100%" stop-color="#122c48"/></linearGradient>' +
      '<linearGradient id="vgSnow" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#e7f6ff"/><stop offset="100%" stop-color="#9cc3d8"/></linearGradient>' +
      '</defs>' +
      '<rect width="400" height="800" fill="url(#vgSky)"/>' +
      '<circle cx="316" cy="110" r="28" fill="#f7f0d6" opacity="0.95"/>' +
      '<circle cx="304" cy="102" r="24" fill="#0a1a2e" opacity="0.85"/>' +
      '<g fill="#eaf6ff" opacity="0.8"><circle cx="60" cy="70" r="1.2"/><circle cx="140" cy="110" r="1"/><circle cx="220" cy="60" r="1.3"/><circle cx="370" cy="190" r="1"/></g>' +
      // 屋顶
      '<g transform="translate(0,-70)">' +
      '<path d="M0 620 L60 540 L120 620 Z" fill="#152a44"/><rect x="26" y="612" width="70" height="70" fill="#12253c"/>' +
      '<path d="M96 640 L170 530 L244 640 Z" fill="#152a44"/><rect x="120" y="632" width="104" height="90" fill="#12253c"/>' +
      '<path d="M214 610 L280 520 L346 610 Z" fill="#152a44"/><rect x="240" y="604" width="86" height="80" fill="#12253c"/>' +
      '</g>' +
      // 窗
      '<g fill="#ffc46e" transform="translate(0,-70)">' +
      '<rect x="44" y="634" width="16" height="20" rx="2" opacity="0.9"/>' +
      '<rect x="78" y="634" width="16" height="20" rx="2" opacity="0.75"/>' +
      '<rect x="140" y="660" width="18" height="22" rx="2" opacity="0.95"/>' +
      '<rect x="186" y="660" width="18" height="22" rx="2" opacity="0.7"/>' +
      '<rect x="258" y="630" width="16" height="20" rx="2" opacity="0.85"/>' +
      '<rect x="292" y="630" width="16" height="20" rx="2" opacity="0.6"/>' +
      '</g>' +
      // 雪地
      '<path d="M0 726 Q100 700 200 726 T400 720 L400 800 L0 800 Z" fill="url(#vgSnow)" opacity="0.9"/>' +
      '<g fill="#0b2230" opacity="0.6"><path d="M30 700 L48 660 L66 700 Z"/><path d="M340 700 L358 656 L376 700 Z"/></g>' +
      '</svg>'
  };

  var liveTimer = null;
  var syncHoldUntil = 0;

  // 刚在本地改完，先屏蔽轮询一会儿（否则服务器还没写完，轮询读到的旧值会把界面拉回去）
  function holdSync(ms) {
    var until = Date.now() + (ms || 6000);
    if (until > syncHoldUntil) syncHoldUntil = until;
  }

  function stopLiveSync() {
    if (liveTimer) {
      clearInterval(liveTimer);
      liveTimer = null;
    }
  }

  // 后台改完，这边不刷新也能看到（3 秒一轮，只在页面可见时跑）
  function startLiveSync() {
    stopLiveSync();
    if (!view.treeId || !view.payload || !view.payload.tree) return;
    liveTimer = setInterval(function () {
      if (document.hidden) return;
      if (Date.now() < syncHoldUntil) return;
      Store.state(view.treeId)
        .then(function (res) {
          var t = res && res.tree;
          var cur = view.payload && view.payload.tree;
          if (!t || !cur) return;

          if ((t.messageCount || 0) !== (cur.messageCount || 0)) {
            refreshTree()
              .then(function () {
                var y = window.scrollY;
                render();
                window.scrollTo(0, y);
              })
              .catch(function () {});
            return;
          }

          var keys = ['hat', 'scene', 'treeStyle', 'treeColor', 'garland'];
          var changed = keys.some(function (k) { return t[k] !== cur[k]; });
          var renamed = t.ownerName !== cur.ownerName || t.treeName !== cur.treeName;

          if (changed) {
            keys.forEach(function (k) { cur[k] = t[k]; });
            repaintScene();
            applyScene();
          }
          if (renamed) {
            var y2 = window.scrollY;
            view.payload.tree.ownerName = t.ownerName;
            view.payload.tree.treeName = t.treeName;
            render();
            window.scrollTo(0, y2);
          }

          // V1.5：雪地布置 / 互动数同步
          var exOld = extrasOf(cur), exNew = extrasOf(t);
          if (JSON.stringify(exOld) !== JSON.stringify(exNew)) {
            var oldSf = JSON.stringify(exOld.sf), oldAt = exOld.at || {};
            var oldHang = JSON.stringify(exOld.hang);
            cur.extras = t.extras;
            if (JSON.stringify(exNew.sf) !== oldSf) { repaintScene(); }
            refreshSnowPlay();
            ['ball', 'cocoa', 'fw', 'wish'].forEach(function (k) {
              if ((exNew.at[k] || 0) > (oldAt[k] || 0)) spawnFx(k);
            });
            // 主人挂了/取了无留言挂饰：拉一次整棵树，更新 ornaments 再重画
            if (JSON.stringify(exNew.hang) !== oldHang) {
              refreshTree().then(function (p) {
                if (!p) return;
                repaintScene();
                refreshSnowPlay();
              });
            }
          }

          // V1.8.6：主人最后上线时间变了 → 只改那一行字
          if (Number(t.lastSeenAt || 0) !== Number(cur.lastSeenAt || 0)) {
            cur.lastSeenAt = t.lastSeenAt;
            var seenEl = document.querySelector('.hero-seen');
            if (seenEl) {
              seenEl.textContent = '🕒 最后上线：' + fromNow(t.lastSeenAt);
              seenEl.title = '最后上线时间：' + fmtFull(t.lastSeenAt);
            }
          }
        })
        .catch(function () {});
    }, window.innerWidth < 860 ? 6000 : 3000);
  }

  // ===== V1.1：圣诞树背景后面的游戏入口 =====
  // 室外背景 → 小雪屋；温馨小屋（cabin）→ 直接用背景自带的壁炉（透明热区，不另画壁炉）
  var GAME_ENTRY_SVG = '<svg viewBox="0 0 140 130" xmlns="http://www.w3.org/2000/svg">        <defs>          <linearGradient id="shRoof" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#cfe6f5"/></linearGradient>          <linearGradient id="shWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#b5523a"/><stop offset="100%" stop-color="#7d3220"/></linearGradient>        </defs>        <ellipse cx="70" cy="122" rx="62" ry="7" fill="#dff2ff" opacity=".75"/>        <rect x="26" y="58" width="88" height="58" rx="4" fill="url(#shWall)"/>        <polygon points="70,8 132,64 8,64" fill="#5c2618"/>        <polygon points="70,14 116,58 24,58" fill="url(#shRoof)"/>        <path d="M8 64 q8 10 16 0 q8 10 16 0 q8 10 16 0 q8 10 16 0 q8 10 16 0 q8 10 16 0 q8 10 16 0 q8 10 16 0 l0 9 h-128 Z" fill="#eef8ff"/>        <rect x="58" y="78" width="24" height="38" rx="3" fill="#4b2a1a"/>        <circle cx="76" cy="98" r="2.2" fill="#ffd980"/>        <rect x="36" y="76" width="16" height="16" rx="2" fill="#ffd980"/>        <rect x="88" y="76" width="16" height="16" rx="2" fill="#ffd980"/>        <path d="M44 76 v16 M36 84 h16 M96 76 v16 M88 84 h16" stroke="#4b2a1a" stroke-width="1.6"/>        <rect x="96" y="16" width="13" height="28" rx="2" fill="#4a2416"/>        <rect x="94" y="14" width="17" height="5" rx="2" fill="#eef8ff"/>        <circle class="sh-smoke" cx="103" cy="8" r="4" fill="#cfe0ee" opacity=".65"/>        <circle class="sh-smoke" cx="110" cy="-1" r="5" fill="#cfe0ee" opacity=".35"/>      </svg>';

  // V1.6：小雪屋可拖动（pointer events，阈值区分点击；位置按 .scene 比例存 localStorage）
  var HUT_POS_KEY = 'xmas_hut_pos_v16';

  function readHutPos() {
    try {
      var p = JSON.parse(localStorage.getItem(HUT_POS_KEY) || 'null');
      if (p && typeof p.x === 'number' && typeof p.y === 'number' && isFinite(p.x) && isFinite(p.y)) return p;
    } catch (e) {}
    return null;
  }

  function placeHut(el) {
    var sc = el && el.closest ? el.closest('.scene') : null;
    if (!sc) return;
    var sw = sc.clientWidth;
    var sh = sc.clientHeight;
    if (!sw || !sh) return;
    var w = el.offsetWidth || 0;
    var h = el.offsetHeight || 0;
    var p = readHutPos();
    var left, top;
    if (p) {
      left = p.x * sw;
      top = p.y * sh;
    } else {
      left = Math.round(sw * 0.02);
      top = Math.round(sh - h - sh * 0.03);
    }
    left = Math.max(0, Math.min(Math.max(0, sw - w), left));
    top = Math.max(0, Math.min(Math.max(0, sh - h), top));
    el.style.left = left + 'px';
    el.style.top = top + 'px';
    el.style.right = 'auto';
    el.style.bottom = 'auto';
  }

  function saveHutPos(el) {
    var sc = el && el.closest ? el.closest('.scene') : null;
    if (!sc) return;
    var sr = sc.getBoundingClientRect();
    var er = el.getBoundingClientRect();
    if (!sr.width || !sr.height) return;
    var x = Math.max(0, Math.min(1, (er.left - sr.left) / sr.width));
    var y = Math.max(0, Math.min(1, (er.top - sr.top) / sr.height));
    try { localStorage.setItem(HUT_POS_KEY, JSON.stringify({ x: x, y: y })); } catch (e) {}
  }

  // ===== V1.7：雪屋点击即进 · 暖场加速 =====
  // 之前：手指按在雪屋上稍微抖一下（位移 > 6px）就算拖动，松手后还会在 800ms 内吞掉 click，
  // 点了没反应、得等一会儿再点一次 → “点雪屋有时候很久才进”。
  // 现在：没真正拖动（位移 < 10px）一松手立刻进雪屋，不再依赖 click；
  // 真拖动了（≥ 10px）才吞掉松手后紧跟着的那一次 click，并在松手时保存位置。
  var GAME_DRAG_THRESHOLD = 10;    // px，低于它算手抖/点击
  var GAME_SWALLOW_CLICK_MS = 450; // 拖动松手后多久内吞掉随后的 click
  var GAME_DEDUPE_MS = 800;        // 同一个手势只导航一次

  function gameBuildStamp() {
    try {
      var s = document.querySelector('script[src*="app.js"]');
      var m = s && /[?&]v=([0-9a-z]+)/i.exec(s.getAttribute('src') || '');
      return m ? m[1] : '';
    } catch (e) {
      return '';
    }
  }

  // V1.9：雪屋是首页（./ = index.html）。部署脚本会把 ?v= 统一重写，预取 URL 与首页脚本、样式地址保持一致，才能命中 HTTP 缓存；hash 不参与缓存。
  function gameEntryUrl() {
    var sc = document.body.getAttribute('data-scene') || 'night';
    var stamp = gameBuildStamp();
    return './' + (stamp ? '?v=' + encodeURIComponent(stamp) : '?t=' + Date.now()) + '#scene=' + encodeURIComponent(sc);
  }

  function goGamePage() {
    window.location.href = gameEntryUrl();
  }

  // 雪屋首页专用、留言处没加载过的脚本（V1.9 起首页脚本也带 ?v=，预取时拼同一个 stamp）
  var GAME_PREFETCH_SCRIPTS = [
    './js/scene-art.js',
    './js/hat-art.js',
    './js/tree-art.js',
    './js/snowman-gallery.js',
    './js/pets-v16.js',
    './js/pets-lively.js'
  ];
  var gameWarmStarted = false;
  var gameWarmLinks = {};

  function gameConnection() {
    return navigator.connection || navigator.mozConnection || navigator.webkitConnection || null;
  }

  function prefetchAsset(url, as) {
    if (!url || gameWarmLinks[url]) return;
    gameWarmLinks[url] = true;
    var link = document.createElement('link');
    link.rel = 'prefetch';
    link.href = url;
    if (as) link.as = as;
    link.onerror = function () { if (link.parentNode) link.parentNode.removeChild(link); };
    (document.head || document.documentElement).appendChild(link);
  }

  function warmGameAssets(force) {
    if (gameWarmStarted || !document.head) return;
    var conn = gameConnection();
    if (conn && conn.saveData) return; // 省流模式：不预热
    if (!force && conn && /(^|-)2g$/.test(String(conn.effectiveType || ''))) return; // 很慢的网：等用户真碰雪屋再暖
    if (navigator.onLine === false) return;
    gameWarmStarted = true;

    // 1) 雪屋首页（./ = index.html）本身：页面里已有静态 <link rel=prefetch> 的话不重复补
    var hasGameLink = false;
    var links = document.querySelectorAll('link[rel="prefetch"]');
    for (var i = 0; i < links.length; i++) {
      if (/game\.html|\?v=/.test(links[i].getAttribute('href') || '')) { hasGameLink = true; break; }
    }
    if (!hasGameLink) {
      var stamp = gameBuildStamp();
      prefetchAsset('./' + (stamp ? '?v=' + encodeURIComponent(stamp) : ''), 'document');
    }

    // 2) 雪屋专用脚本：留言处已经加载过的不重复预取
    var loaded = {};
    var scripts = document.querySelectorAll('script[src]');
    for (var j = 0; j < scripts.length; j++) {
      var src = (scripts[j].getAttribute('src') || '').replace(/^\.\//, '').split('?')[0].split('#')[0];
      loaded[src] = true;
    }
    var pStamp = gameBuildStamp();
    for (var k = 0; k < GAME_PREFETCH_SCRIPTS.length; k++) {
      var u = GAME_PREFETCH_SCRIPTS[k];
      if (loaded[u.replace(/^\.\//, '')]) continue;
      prefetchAsset(u + (pStamp ? '?v=' + encodeURIComponent(pStamp) : ''), 'script');
    }
  }

  // 首屏稳定后（load + 6s 空闲）低优先级预热；不跟首屏抢带宽
  function scheduleGameWarm() {
    function kick() { if (document.visibilityState !== 'hidden') warmGameAssets(false); }
    function afterLoad() {
      setTimeout(function () {
        if (window.requestIdleCallback) {
          try { window.requestIdleCallback(kick, { timeout: 2500 }); return; } catch (e) {}
        }
        setTimeout(kick, 600);
      }, 6000);
    }
    if (document.readyState === 'complete') afterLoad();
    else window.addEventListener('load', afterLoad);
  }

  // 用户第一次碰屏幕/按键时立刻补上剩余预热（不依赖雪屋 pointerenter 是否触发）
  function bindGameWarmTriggers() {
    function onGesture() {
      document.removeEventListener('pointerdown', onGesture, true);
      document.removeEventListener('keydown', onGesture, true);
      document.removeEventListener('touchstart', onGesture, true);
      // V1.7.2：先让这一下点击自己的请求走完，900ms 后再偷偷预热雪屋（慢网下不抢带宽）
      setTimeout(function () { warmGameAssets(true); }, 900);
    }
    try {
      document.addEventListener('pointerdown', onGesture, true);
      document.addEventListener('keydown', onGesture, true);
      document.addEventListener('touchstart', onGesture, true);
    } catch (e) {
      document.addEventListener('pointerdown', onGesture);
      document.addEventListener('keydown', onGesture);
    }
  }

  function bindGameEntry(el) {
    if (el._hutBound) return;
    el._hutBound = true;
    var drag = null;
    var skipClickUntil = 0;
    var navigatedAt = 0;
    var navigating = false;

    function navigateOnce() {
      if (navigating) return;
      if (navigatedAt && Date.now() - navigatedAt < GAME_DEDUPE_MS) return;
      navigating = true;
      navigatedAt = Date.now();
      goGamePage();
    }

    // 从雪屋 back 回来（bfcache 恢复）时复位，保证回来还能再点
    window.addEventListener('pageshow', function () {
      navigating = false;
      navigatedAt = 0;
      skipClickUntil = 0;
      drag = null;
      el.classList.remove('is-pressing', 'is-dragging');
    });

    el.addEventListener('pointerenter', function () { warmGameAssets(true); });

    el.addEventListener('pointerdown', function (e) {
      if (e.button && e.button !== 0) return;
      if (e.isPrimary === false) return;
      if (drag) return;
      var sc = el.closest('.scene');
      if (!sc) return;
      var er = el.getBoundingClientRect();
      var sr = sc.getBoundingClientRect();
      drag = {
        id: e.pointerId,
        sx: e.clientX,
        sy: e.clientY,
        ox: er.left - sr.left,
        oy: er.top - sr.top,
        // 尺寸按下时量一次，move 时不再反复读布局
        sw: sc.clientWidth,
        sh: sc.clientHeight,
        w: el.offsetWidth,
        h: el.offsetHeight,
        moved: false
      };
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      el.classList.add('is-pressing');
      warmGameAssets(true);
    });

    el.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.sx;
      var dy = e.clientY - drag.sy;
      if (!drag.moved) {
        if (dx * dx + dy * dy < GAME_DRAG_THRESHOLD * GAME_DRAG_THRESHOLD) return; // 手抖不算拖
        drag.moved = true;
        el.classList.add('is-dragging');
      }
      if (e.cancelable) e.preventDefault();
      var left = Math.max(0, Math.min(Math.max(0, drag.sw - drag.w), drag.ox + dx));
      var top = Math.max(0, Math.min(Math.max(0, drag.sh - drag.h), drag.oy + dy));
      el.style.left = left + 'px';
      el.style.top = top + 'px';
      el.style.right = 'auto';
      el.style.bottom = 'auto';
    });

    el.addEventListener('touchmove', function (e) {
      if (drag && drag.moved && e.cancelable) e.preventDefault();
    }, { passive: false });

    function finish(e, cancelled) {
      if (!drag || e.pointerId !== drag.id) return;
      var d = drag;
      drag = null;
      try { el.releasePointerCapture(d.id); } catch (err) {}
      el.classList.remove('is-pressing');
      if (d.moved) {
        el.classList.remove('is-dragging');
        // 真拖过了：松手后短时间内吞掉浏览器补发的那一次 click，避免拖动结束误进雪屋
        skipClickUntil = Date.now() + GAME_SWALLOW_CLICK_MS;
        if (!cancelled) saveHutPos(el);
        return;
      }
      // 没拖动 = 点击：松手立刻进雪屋，不等 click，也不再被任何吞点击逻辑拖住
      if (!cancelled) navigateOnce();
    }
    el.addEventListener('pointerup', function (e) { finish(e, false); });
    el.addEventListener('pointercancel', function (e) { finish(e, true); });
    // 指针捕获被系统意外收走（切后台、系统手势）时复位，避免卡在按下态
    el.addEventListener('lostpointercapture', function (e) {
      if (drag && e.pointerId === drag.id) finish(e, true);
    });

    el.addEventListener('click', function (e) {
      // 拖完后的那一次 click（e.detail > 0 才是指针点出来的）吞掉
      if (skipClickUntil) {
        var within = Date.now() < skipClickUntil;
        skipClickUntil = 0;
        if (within && e.detail > 0) {
          e.preventDefault();
          e.stopPropagation();
          return;
        }
      }
      // 这个手势已经在 pointerup 时跳转了，click 不要再跳第二次
      if (navigatedAt && Date.now() - navigatedAt < GAME_DEDUPE_MS) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      navigateOnce();
    });
  }

  function updateGameEntry(scene) {
    var el = document.querySelector('.game-entry');
    if (!el) {
      el = document.createElement('button');
      el.type = 'button';
      el.className = 'game-entry';
      bindGameEntry(el);
    }
    var onTree = (view.route === 'home' || view.route === 'guest') && !!view.payload;
    var host = onTree ? document.querySelector('.scene') : null;
    if (host) {
      el.style.display = '';
      if (el.parentNode !== host) host.appendChild(el);
      placeHut(el);
      if (window.requestAnimationFrame) requestAnimationFrame(function () { if (el.parentNode === host) placeHut(el); });
    } else {
      el.style.display = 'none';
      if (el.parentNode !== document.body) document.body.appendChild(el);
    }
    // V1.1.5：不管什么背景，入口都是雪屋（V1.7：已建好就不重复写 innerHTML，减少每次重渲染的开销）
    el.classList.remove('is-fireplace');
    if (!el.firstChild) el.innerHTML = GAME_ENTRY_SVG + '<span>雪屋</span>';
    el.title = '点雪屋进去玩 · 按住可以拖到别处';
    el.setAttribute('aria-label', '雪屋，点击进入游戏，按住可拖动');
  }

  // ===== V1.1 特效：外面（非小屋）显示极光/流星；小屋里换成彩灯/烛光；烟花常驻 =====
  var v11FwTimer = null;

  function applyV11Fx(scene) {
    var st = {};
    try { st = JSON.parse(localStorage.getItem('xmas_v11_state') || '{}') || {}; } catch (e) { st = {}; }
    var fx = st.fx || [], fxOn = st.fxOn || [];
    function on(k) { return fx.indexOf(k) >= 0 && fxOn.indexOf(k) >= 0; }
    var indoor = scene === 'cabin';
    var active = (view.route === 'home' || view.route === 'guest') && !!view.payload;
    var b = document.body;
    b.classList.toggle('v11-fx-aurora', active && on('aurora') && !indoor);
    b.classList.toggle('v11-fx-lights', active && on('aurora') && indoor);
    b.classList.toggle('v11-fx-meteor', active && on('meteor') && !indoor);
    b.classList.toggle('v11-fx-ember', active && on('meteor') && indoor);
    b.classList.toggle('v11-fx-fireworks', active && on('fireworks'));

    var wrap = document.getElementById('v11Fx');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'v11Fx';
      wrap.className = 'v11-fx';
      var lamps = '';
      for (var i = 0; i < 10; i++) lamps += '<i style="animation-delay:' + (i * 0.16).toFixed(2) + 's"></i>';
      var embers = '';
      for (var j = 0; j < 8; j++) embers += '<i style="left:' + (10 + j * 11) + '%;animation-delay:' + (j * 0.7).toFixed(1) + 's;animation-duration:' + (4 + (j % 3)) + 's"></i>';
      wrap.innerHTML = '<i class="v11-meteor" style="left:30%"></i><i class="v11-meteor" style="left:52%;animation-delay:.7s"></i><i class="v11-meteor" style="left:74%;animation-delay:1.4s"></i>' +
        '<div class="v11-lamps">' + lamps + '</div><div class="v11-embers">' + embers + '</div>';
      document.body.appendChild(wrap);
    }

    if (active && on('fireworks')) {
      if (!v11FwTimer) {
        v11FwTimer = setInterval(function () {
          var wr = document.getElementById('v11Fx');
          if (!wr || document.hidden) return;
          var cx = 15 + Math.random() * 65, cy = 12 + Math.random() * 35;
          var colors = ['#ffd980', '#ff8fa3', '#8fe3c0', '#9fc7ff'];
          for (var k = 0; k < 16; k++) {
            var d = document.createElement('i');
            d.className = 'v11-fw';
            d.style.left = cx + '%'; d.style.top = cy + '%'; d.style.background = colors[k % colors.length];
            var ang = Math.PI * 2 * k / 16;
            d.style.setProperty('--dx', (Math.cos(ang) * 50).toFixed(0) + 'px');
            d.style.setProperty('--dy', (Math.sin(ang) * 50).toFixed(0) + 'px');
            wr.appendChild(d);
            setTimeout(function (el) { return function () { el.remove(); }; }(d), 1000);
          }
        }, 700);
      }
    } else if (v11FwTimer) { clearInterval(v11FwTimer); v11FwTimer = null; }
  }

  function applyScene() {
    var tree = view.payload && view.payload.tree;
    var scene = (tree && tree.scene) || 'night';
    if (!SCENES[scene]) scene = 'night';
    document.body.setAttribute('data-scene', scene);
    var holder = document.querySelector('.scene-bg');
    if (holder && holder.getAttribute('data-art') !== scene) {
      holder.setAttribute('data-art', scene);
      holder.innerHTML = SCENE_ART[scene] || '';
    }
    updateGameEntry(scene);
    applyV11Fx(scene);
    syncCabinDeco(scene);
  }

  function openScenePanel(tree) {
    var grid = Object.keys(SCENES)
      .map(function (key) {
        var sc = SCENES[key];
        return (
          '<button class="scene-opt scene-opt-' + key + (key === (tree.scene || 'night') ? ' is-on' : '') + '" data-scene-pick="' + key + '" type="button">' +
          '<span class="scene-swatch scene-swatch-' + key + '"></span>' +
          '<b>' + sc.name + '</b><small>' + sc.desc + '</small></button>'
        );
      })
      .join('');

    openPanel(
      '<div class="panel-head"><span class="panel-title">换个背景</span>' +
      '<button class="panel-close" data-close type="button" aria-label="关闭">✕</button></div>' +
      '<p class="panel-desc">朋友打开时看到的，就是你选的这个场景。</p>' +
      '<div class="scene-grid">' + grid + '</div>'
    );

    var panel = document.querySelector('.panel-mask');
    panel.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) return closePanel();
      var btn = e.target.closest('[data-scene-pick]');
      if (!btn) return;
      var key = btn.getAttribute('data-scene-pick');
      if (key === (tree.scene || 'night')) {
        closePanel();
        return;
      }
      var prevScene = tree.scene || 'night';
      if (view.payload && view.payload.tree) view.payload.tree.scene = key;
      applyScene();
      closePanel();
      toast('背景换好了');
      holdSync(6000);
      Store.setScene(tree.id, key).then(function () {
        holdSync(1200);
      }).catch(function (err) {
        if (view.payload && view.payload.tree) view.payload.tree.scene = prevScene;
        applyScene();
        toast(err.message || '换背景失败，已还原');
      });
    });
  }

  // 只重画树，不重建整页（比 render 快很多）
  function repaintScene() {
    var el = document.querySelector('.scene');
    if (!el || !view.payload || !view.payload.tree) return false;
    var t = view.payload.tree;
    var tmp = document.createElement('div');
    tmp.innerHTML = treeScene({
      hat: t.hat,
      ornaments: view.payload.ornaments,
      uid: 'own',
      hatClick: true,
      style: t.treeStyle,
      color: t.treeColor,
      garland: t.garland,
      scene: t.scene,
      snowfield: extrasOf(t).sf
    });
    if (!tmp.firstElementChild) return false;
    el.replaceWith(tmp.firstElementChild);
    updateGameEntry();
    syncCabinDeco((t && t.scene) || 'night');
    mountSnowfield();
    return true;
  }

  function openSettingsPanel(tree) {
    openPanel(
      '<div class="panel-head"><span class="panel-title">设置</span>' +
      '<button class="panel-close" data-close type="button" aria-label="关闭">✕</button></div>' +
      '<p class="panel-desc">改名字、或者把这棵树删掉。</p>' +
      '<div class="field"><label class="field-label" for="setOwner">你的名字</label>' +
      '<input class="field-input" id="setOwner" maxlength="12" value="' + esc(tree.ownerName) + '"></div>' +
      '<div class="field"><label class="field-label" for="setTree">树的名字 <span style="color:#7d93a7">（选填）</span></label>' +
      '<input class="field-input" id="setTree" maxlength="16" value="' + esc(tree.treeName || '') + '"></div>' +
      '<button class="btn btn-gold btn-block" data-save-names type="button" style="margin-top:8px">保存名字</button>' +
      '<div class="danger-zone">' +
      '<b>删除这棵树</b>' +
      '<p>树和所有留言、图片都会一起删掉，删了找不回来。</p>' +
      '<div class="danger-row"><input class="field-input" id="delConfirm" placeholder="输入「删除」两个字">' +
      '<button class="btn btn-danger" data-delete-tree type="button">删除</button></div>' +
      '</div>' +
      '<div class="admin-entry">' +
      '<button class="btn btn-ghost btn-block" data-admin-open type="button" style="margin-top:18px;opacity:.72">🔧 管理员入口</button>' +
      '</div>'
    );

    var panel = document.querySelector('.panel-mask');
    panel.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) return closePanel();

      if (e.target.closest('[data-admin-open]')) {
        openAdminGate();
        return;
      }

      if (e.target.closest('[data-save-names]')) {
        var ownerName = (document.getElementById('setOwner').value || '').trim();
        var treeName = (document.getElementById('setTree').value || '').trim();
        if (!ownerName) return toast('名字不能空着');
        Store.renameTree(tree.id, { ownerName: ownerName, treeName: treeName })
          .then(function (res) {
            var t = view.payload.tree;
            t.ownerName = ownerName;
            t.treeName = (res && res.tree && res.tree.treeName) || treeName || ownerName + '的圣诞树';
            closePanel();
            render();
            toast('改好了');
          })
          .catch(function (err) {
            toast(err.message || '改名失败');
          });
        return;
      }

      if (e.target.closest('[data-delete-tree]')) {
        var word = (document.getElementById('delConfirm').value || '').trim();
        if (word !== '删除') return toast('要输入「删除」两个字');
        var btn = e.target.closest('[data-delete-tree]');
        btn.disabled = true;
        btn.textContent = '删除中…';
        Store.deleteTree(tree.id, '删除')
          .then(function () {
            try { Store.forgetTree(tree.id); } catch (err) { /* ignore */ }
            dropTreeCache(tree.id);
            closePanel();
            location.hash = '#/';
            toast('树已经删掉了');
          })
          .catch(function (err) {
            btn.disabled = false;
            btn.textContent = '删除';
            toast(err.message || '删除失败');
          });
        return;
      }
    });
  }

  // 管理员入口：输口令 → 存到 sessionStorage → 进控制台
  function openAdminGate() {
    openPanel(
      '<div class="panel-head"><span class="panel-title">管理员入口</span>' +
      '<button class="panel-close" data-close type="button" aria-label="关闭">✕</button></div>' +
      '<p class="panel-desc">进入控制台（调试 / 数据 / 树管理）。</p>' +
      '<div class="field"><label class="field-label" for="adminKeyInput">口令</label>' +
      '<input class="field-input" id="adminKeyInput" type="password" autocomplete="off" placeholder="请输入口令"></div>' +
      '<button class="btn btn-gold btn-block" data-admin-login type="button" style="margin-top:18px">进入控制台</button>' +
      '<p class="msg-hint" style="margin-top:12px">没有口令进不去；普通访客只能看到这个入口。</p>'
    );

    var panel = document.querySelector('.panel-mask');
    panel.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) return closePanel();
      if (!e.target.closest('[data-admin-login]')) return;
      var key = (document.getElementById('adminKeyInput').value || '').trim();
      if (!key) {
        try { document.getElementById('adminKeyInput').blur(); } catch (err) { /* ignore */ }
        fixViewportHeight();
        return toast('先输入口令');
      }
      Store.adminCall('admin', {}, key)
        .then(function () {
          try {
            sessionStorage.setItem('xmas_admin_key', key);
          } catch (err) {
            /* ignore */
          }
          // 跳转前把树页这些大图层清掉，显示一句提示再跳（微信里不容易黑屏 / 卡）
          try {
            document.body.innerHTML = '<div style="position:fixed;inset:0;background:#050d16;color:#f3f7fa;display:flex;align-items:center;justify-content:center;font:15px -apple-system,BlinkMacSystemFont,sans-serif">正在进入控制台…</div>';
          } catch (err) { /* ignore */ }
          setTimeout(function () { location.href = './admin.html'; }, 30);
        })
        .catch(function (err) {
          toast(err.message || '口令不对');
        });
    });
  }

  function openDiyPanel(tree) {
    function row(title, items, current, field) {
      return '<div class="diy-group"><span class="diy-title">' + title + '</span><div class="diy-row">' +
        items.map(function (it) {
          return '<button class="diy-opt' + (it.key === current ? ' is-on' : '') + '" data-diy-field="' + field + '" data-diy-value="' + it.key + '" type="button">' +
            (it.dot ? '<i class="diy-dot" style="background:' + it.dot + '"></i>' : '') +
            '<span>' + it.name + '</span></button>';
        }).join('') +
        '</div></div>';
    }

    var styleItems = Object.keys(TREE_STYLES).map(function (k) { return { key: k, name: TREE_STYLES[k].name }; });
    var colorItems = Object.keys(TREE_COLORS).map(function (k) {
      var c = TREE_COLORS[k].stops[0];
      return { key: k, name: TREE_COLORS[k].name, dot: 'linear-gradient(140deg,' + c[0] + ',' + c[1] + ')' };
    });
    var garlandItems = Object.keys(GARLANDS).map(function (k) { return { key: k, name: GARLANDS[k].name }; });

    openPanel(
      '<div class="panel-head"><span class="panel-title">装扮这棵树</span>' +
      '<button class="panel-close" data-close type="button" aria-label="关闭">✕</button></div>' +
      '<p class="panel-desc">改完立刻生效，朋友那边也一样。</p>' +
      row('树形', styleItems, tree.treeStyle || 'normal', 'treeStyle') +
      row('树色', colorItems, tree.treeColor || 'pine', 'treeColor') +
      row('彩带', garlandItems, tree.garland || 'gold', 'garland') +
      '<p class="msg-hint">想要更多样式？挂饰在朋友留言时自己挑，树顶装饰点树上那颗星星换。</p>'
    );

    var panel = document.querySelector('.panel-mask');
    panel.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) return closePanel();
      var btn = e.target.closest('[data-diy-field]');
      if (!btn) return;
      var field = btn.getAttribute('data-diy-field');
      var value = btn.getAttribute('data-diy-value');
      var payload = {};
      payload[field] = value;
      var prev = {};
      Object.keys(payload).forEach(function (k) { prev[k] = tree[k]; });
      Object.assign(view.payload.tree, payload);
      repaintScene();
      closePanel();
      toast('换好了');
      holdSync(6000);
      Store.setDiy(tree.id, payload).then(function () {
        holdSync(1200);
      }).catch(function (err) {
        Object.assign(view.payload.tree, prev);
        repaintScene();
        toast(err.message || '装扮失败，已还原');
      });
    });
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
      var prevHat = tree.hat;
      view.payload.tree.hat = key;
      repaintScene();
      closePanel();
      toast('换好啦');
      holdSync(6000);
      Store.setHat(tree.id, key).then(function () {
        holdSync(1200);
      }).catch(function (err) {
        view.payload.tree.hat = prevHat;
        repaintScene();
        toast(err.message || '换失败，已还原');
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

    function paintQr() {
      var cv = document.getElementById('qrPreview');
      if (!cv || !window.qrcode) return false;
      try {
        drawQr(cv.getContext('2d'), makeQr(url), 0, 0, 320);
        return true;
      } catch (e) {
        console.warn('QR 生成失败', e);
        return false;
      }
    }
    if (!paintQr()) {
      // V1.7.1：二维码库按需加载，载好再画
      ensureLazy('qrcode').then(paintQr).catch(function () {});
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
          ensureLazy('qrcode').then(function () {
            try {
              saveShareCard(url);
            } finally {
              saveBtn.disabled = false;
              saveBtn.textContent = oldLabel;
            }
          }).catch(function () {
            saveBtn.disabled = false;
            saveBtn.textContent = oldLabel;
            toast('二维码没加载出来，稍后再点一次');
          });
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


  // 卡片里的树：直接复用页面上的 SVG，保证形状和帽子/星星完全一致
  function haloTopperSvg(uid) {
    return '<defs><linearGradient id="hl' + uid + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#fff6d8"/><stop offset="55%" stop-color="#ffd980"/><stop offset="100%" stop-color="#d8a63c"/>' +
      '</linearGradient></defs>' +
      '<ellipse cx="50" cy="52" rx="30" ry="10" fill="none" stroke="url(#hl' + uid + ')" stroke-width="8"/>' +
      '<ellipse cx="50" cy="52" rx="30" ry="10" fill="none" stroke="#fffdf0" stroke-width="2" opacity="0.85"/>';
  }

  function flakeTopperSvg(uid) {
    var arms = '';
    for (var a = 0; a < 6; a++) {
      arms += '<g transform="rotate(' + (a * 60) + ' 50 50)">' +
        '<line x1="50" y1="50" x2="50" y2="12" stroke="#eaf8ff" stroke-width="3.4" stroke-linecap="round"/>' +
        '<line x1="50" y1="26" x2="42" y2="18" stroke="#cfeaf8" stroke-width="2.6" stroke-linecap="round"/>' +
        '<line x1="50" y1="26" x2="58" y2="18" stroke="#cfeaf8" stroke-width="2.6" stroke-linecap="round"/>' +
        '</g>';
    }
    return arms + '<circle cx="50" cy="50" r="6" fill="#ffffff" opacity="0.9"/>';
  }

  function spireTopperSvg(uid) {
    return '<defs><linearGradient id="sp' + uid + '" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="#fff2c8"/><stop offset="50%" stop-color="#ffd274"/><stop offset="100%" stop-color="#c99733"/>' +
      '</linearGradient></defs>' +
      '<path d="M50 8 L62 52 L38 52 Z" fill="url(#sp' + uid + ')"/>' +
      '<circle cx="50" cy="58" r="10" fill="url(#sp' + uid + ')"/>' +
      '<circle cx="46" cy="54" r="3" fill="#fffdf0" opacity="0.8"/>';
  }

  function cardTreeSvg(hat, style, color, garland) {
    var uid = 'card';
    var h = HATS[hat] || HATS.classic;
    var body = '';

    if (h.shape === 'hat') {
      var sHat = 128 / 244; // 与页面一致：帽宽 36% stage
      body += '<g transform="translate(' + (96 - 30 * sHat).toFixed(2) + ',' + (8 - 84 * sHat).toFixed(2) + ') scale(' + sHat.toFixed(5) + ')">' +
        hatSvg(hat, uid) + '</g>';
    } else if (h.shape === 'bow') {
      var sBow = (0.24 * (320 / 0.9)) / 200;
      var btx = 160 - (200 * sBow) / 2;
      var bty = (0.30 * (400 / 0.74)) - 0.14 * (400 / 0.74);
      body += '<g transform="translate(' + btx.toFixed(2) + ',' + bty.toFixed(2) + ') scale(' + sBow.toFixed(5) + ')">' +
        bowSvgBody() + '</g>';
    } else if (h.shape === 'heart') {
      body += '<g transform="translate(133.5,4.3) scale(0.53)">' +
        '<path d="M50 92 Q8 62 14 32 q6 -20 36 -6 q30 -14 36 6 q6 30 -36 60 Z" fill="#f28ba3" stroke="#fff" stroke-width="3"/>' +
        '<circle cx="38" cy="40" r="3" fill="#7a2a44"/><circle cx="62" cy="40" r="3" fill="#7a2a44"/>' +
        '<path d="M42 52 q8 6 16 0" stroke="#7a2a44" stroke-width="2.5" fill="none"/>' +
        '</g>';
    } else if (h.shape === 'star') {
      var sStar = 53 / 100;
      body += '<g transform="translate(133.5,4.3) scale(' + sStar.toFixed(5) + ')">' + starTopperSvg(uid) + '</g>';
    } else if (h.shape === 'halo') {
      var sHalo = (0.19 * (320 / 0.9)) / 100;
      var hy = 0.22 * (400 / 0.74) - 0.14 * (400 / 0.74) - 100 * sHalo;
      body += '<g transform="translate(' + (160 - 50 * sHalo).toFixed(2) + ',' + hy.toFixed(2) + ') scale(' + sHalo.toFixed(5) + ')">' + haloTopperSvg(uid) + '</g>';
    } else if (h.shape === 'flake') {
      var sFl = (0.18 * (320 / 0.9)) / 100;
      var fy = 0.244 * (400 / 0.74) - 0.14 * (400 / 0.74) - 100 * sFl;
      body += '<g transform="translate(' + (160 - 50 * sFl).toFixed(2) + ',' + fy.toFixed(2) + ') scale(' + sFl.toFixed(5) + ')">' + flakeTopperSvg(uid) + '</g>';
    } else if (h.shape === 'spire') {
      var sSp = (0.13 * (320 / 0.9)) / 100;
      var sy = 0.244 * (400 / 0.74) - 0.14 * (400 / 0.74) - 100 * sSp;
      body += '<g transform="translate(' + (160 - 50 * sSp).toFixed(2) + ',' + sy.toFixed(2) + ') scale(' + sSp.toFixed(5) + ')">' + spireTopperSvg(uid) + '</g>';
    }

    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 400" width="560" height="700">' +
      starsSvg(uid, style || 'normal', color || 'pine', garland || 'gold') + body + '</svg>';
  }

  function starTopperSvg(uid) {
    var pts = [];
    for (var s = 0; s < 10; s++) {
      var ang = -Math.PI / 2 + (s * Math.PI) / 5;
      var rad = s % 2 === 0 ? 46 : 19;
      pts.push((50 + Math.cos(ang) * rad).toFixed(1) + ',' + (48 + Math.sin(ang) * rad).toFixed(1));
    }
    return '<defs><radialGradient id="tp' + uid + '" cx="42%" cy="38%" r="62%">' +
      '<stop offset="0%" stop-color="#fffdf0"/><stop offset="55%" stop-color="#ffdf9a"/><stop offset="100%" stop-color="#e8ae46"/>' +
      '</radialGradient></defs>' +
      '<polygon points="' + pts.join(' ') + '" fill="url(#tp' + uid + ')" stroke="#f6dca0" stroke-width="1.5"/>' +
      '<circle cx="50" cy="48" r="7" fill="#fff8dd" opacity="0.8"/>';
  }

  function bowTopperSvg(uid) {
    var h = HATS.bow;
    return '<path d="M60 30 C36 8, 8 12, 12 34 C16 54, 42 50, 60 34 Z" fill="' + h.body + '"/>' +
      '<path d="M60 30 C84 8, 112 12, 108 34 C104 54, 78 50, 60 34 Z" fill="' + h.body + '"/>' +
      '<path d="M60 34 C50 56, 42 82, 30 104 C46 96, 58 74, 60 50 Z" fill="' + h.body2 + '"/>' +
      '<path d="M60 34 C70 56, 78 82, 90 104 C74 96, 62 74, 60 50 Z" fill="' + h.body2 + '"/>' +
      '<circle cx="60" cy="32" r="9" fill="' + h.pom + '"/>';
  }

  function dataUrlToBlob(dataUrl) {
    var parts = dataUrl.split(',');
    var mime = (parts[0].match(/:(.*?);/) || [])[1] || 'image/png';
    var bin = atob(parts[1]);
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  // 保存一张「扫码入口」卡片：树 + 树上真实挂着的礼物 + 二维码
  function svgToImage(svg) {
    return new Promise(function (resolve) {
      var im = new Image();
      im.onload = function () { resolve(im); };
      im.onerror = function () { resolve(null); };
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }

  function saveShareCard(url) {
    var payload = view.payload;
    var tree = payload ? payload.tree : null;
    var stats = (payload && payload.stats) || {};
    var orns = (payload && payload.ornaments) || [];

    var W = 1080;
    var H = 1440;
    var S = 2;
    var canvas = document.createElement('canvas');
    canvas.width = W * S;
    canvas.height = H * S;
    var ctx = canvas.getContext('2d');
    ctx.scale(S, S);
    ctx.textAlign = 'center';

    var cx = W / 2;

    // ---------- 夜空（跟着背景走） ----------
    var PALETTES = {
      night: ['#081d2f', '#061422', '#03080f'],
      cabin: ['#3a2416', '#24150c', '#140b07'],
      snow: ['#04121f', '#0e3350', '#2b7093'],
      aurora: ['#040f1a', '#07202c', '#0a2a36'],
      village: ['#040d1b', '#0a1a2e', '#122c48']
    };
    var pal = PALETTES[(tree && tree.scene) || 'night'] || PALETTES.night;
    var bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, pal[0]);
    bg.addColorStop(0.45, pal[1]);
    bg.addColorStop(1, pal[2]);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    var aurora = ctx.createRadialGradient(300, 120, 40, 300, 120, 620);
    aurora.addColorStop(0, 'rgba(64, 199, 148, 0.20)');
    aurora.addColorStop(0.55, 'rgba(80, 140, 220, 0.10)');
    aurora.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aurora;
    ctx.fillRect(0, 0, W, 620);

    var seed = 20261224;
    function rnd() {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    }
    for (var i = 0; i < 190; i++) {
      ctx.globalAlpha = 0.25 + rnd() * 0.7;
      ctx.fillStyle = '#eaf5ff';
      ctx.beginPath();
      ctx.arc(rnd() * W, rnd() * H * 0.72, rnd() * 1.4 + 0.5, 0, Math.PI * 2);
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

    ctx.fillStyle = 'rgba(245, 207, 143, 0.78)';
    ctx.font = '600 20px Georgia, "Times New Roman", serif';
    try { ctx.letterSpacing = '5px'; } catch (e) { /* ignore */ }
    ctx.fillText('MERRY CHRISTMAS', W / 2, 214);
    try { ctx.letterSpacing = '0px'; } catch (e) { /* ignore */ }

    // ---------- 树的位置（和页面同一套比例）----------
    var treeW = 512;
    var treeH = 640; // 320:400
    var treeX = cx - treeW / 2;
    var treeY = 272;
    var stageW = treeW / 0.9;
    var stageH = treeH / 0.74;
    var stageX = cx - stageW / 2;
    var stageY = treeY - 0.14 * stageH;

    var SLOT_MAP = [
      [50, 45], [40, 49], [61, 51], [31, 57], [50, 58], [70, 60],
      [38, 67], [57, 69], [67, 74], [28, 74], [48, 75]
    ];

    function roundRect(x, y, w, h, r) {
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
      else ctx.rect(x, y, w, h);
    }

    function finish(img, artImgs) {
      // ---------- 树（直接画页面上的 SVG）----------
      if (img) {
        ctx.drawImage(img, treeX, treeY, treeW, treeH);
      }

      // ---------- 树裙 ----------
      var skirtG = ctx.createRadialGradient(cx, treeY + treeH * 0.95, 6, cx, treeY + treeH * 0.95, treeW * 0.34);
      skirtG.addColorStop(0, '#c04a52');
      skirtG.addColorStop(0.75, '#8a2f3a');
      skirtG.addColorStop(1, 'rgba(80, 24, 32, 0)');
      ctx.fillStyle = skirtG;
      ctx.beginPath();
      ctx.ellipse(cx, treeY + treeH * 0.95, treeW * 0.34, 26, 0, 0, Math.PI * 2);
      ctx.fill();

      // ---------- 树根：雪堆 + 接地阴影 ----------
      ctx.save();
      var gY = treeY + treeH * 0.96;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.ellipse(cx, gY + 10, treeW * 0.42, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      var snowG = ctx.createRadialGradient(cx, gY, 10, cx, gY, treeW * 0.46);
      snowG.addColorStop(0, 'rgba(232, 246, 255, 0.85)');
      snowG.addColorStop(1, 'rgba(232, 246, 255, 0)');
      ctx.fillStyle = snowG;
      ctx.beginPath();
      ctx.ellipse(cx, gY + 4, treeW * 0.46, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // ---------- 树下礼物 ----------
      ctx.fillStyle = '#b8494f';
      roundRect(cx - 150, treeY + treeH - 24, 74, 42, 6); ctx.fill();
      ctx.fillStyle = '#ffeec8';
      ctx.fillRect(cx - 118, treeY + treeH - 24, 9, 42);
      ctx.fillStyle = '#2f7f6a';
      roundRect(cx - 40, treeY + treeH - 18, 62, 36, 6); ctx.fill();
      ctx.fillStyle = '#ffeec8';
      ctx.fillRect(cx - 13, treeY + treeH - 18, 8, 36);
      ctx.fillStyle = '#c8a16a';
      roundRect(cx + 78, treeY + treeH - 20, 68, 38, 6); ctx.fill();
      ctx.fillStyle = '#ffeec8';
      ctx.fillRect(cx + 108, treeY + treeH - 20, 8, 38);

      // ---------- 树上的蝴蝶结（和页面同一位置）----------
      if (((tree && tree.hat) || 'classic') === 'bow') {
        var bx = cx;
        var by = stageY + 0.30 * stageH;
        var k = 0.95;
        ctx.save();
        ctx.fillStyle = '#a32f42';
        ctx.beginPath();
        ctx.moveTo(bx - 12 * k, by);
        ctx.bezierCurveTo(bx - 40 * k, by + 70 * k, bx - 52 * k, by + 120 * k, bx - 58 * k, by + 170 * k);
        ctx.bezierCurveTo(bx - 38 * k, by + 140 * k, bx - 20 * k, by + 70 * k, bx - 2 * k, by + 8 * k);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(bx + 12 * k, by);
        ctx.bezierCurveTo(bx + 40 * k, by + 70 * k, bx + 52 * k, by + 120 * k, bx + 58 * k, by + 170 * k);
        ctx.bezierCurveTo(bx + 38 * k, by + 140 * k, bx + 20 * k, by + 70 * k, bx + 2 * k, by + 8 * k);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = HATS.bow.body;
        ctx.beginPath();
        ctx.ellipse(bx - 34 * k, by - 4 * k, 34 * k, 20 * k, -0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(bx + 34 * k, by - 4 * k, 34 * k, 20 * k, 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = HATS.bow.pom;
        ctx.beginPath();
        ctx.arc(bx, by - 2 * k, 12 * k, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // ---------- 树上真实挂着的礼物（卡通 SVG 贴纸）----------
      var shown = orns.slice(0, 11);
      for (var oi = 0; oi < shown.length; oi++) {
        var slot = SLOT_MAP[oi] || [50, 60];
        var ox = stageX + (slot[0] / 100) * stageW;
        var oy = stageY + (slot[1] / 100) * stageH;
        var okey = shown[oi].key || shown[oi].ornament;
        var info = Store.ornamentOf(okey) || { emoji: '🎁' };
        var artImg = artImgs && artImgs[okey];
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 4;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (artImg) {
          var osz = 62;
          ctx.drawImage(artImg, ox - osz / 2, oy - osz / 2 - 4, osz, osz);
        } else {
          ctx.font = '40px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
          ctx.fillText(info.emoji, ox, oy);
        }
        ctx.restore();
      }
      ctx.textBaseline = 'alphabetic';

      // ---------- 统计 ----------
      var count = (stats && stats.count) || 0;
      ctx.fillStyle = count ? '#cfe9dd' : 'rgba(200, 220, 235, 0.6)';
      ctx.font = '400 24px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(count ? '已经有 ' + count + ' 份礼物挂在树上' : '还没有人留言，做第一个吧', cx, 962);

      // ---------- 飘雪 ----------
      for (var sn = 0; sn < 110; sn++) {
        ctx.globalAlpha = 0.15 + rnd() * 0.5;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(rnd() * W, rnd() * H, rnd() * 2.2 + 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // ---------- 金色内边框 ----------
      ctx.save();
      ctx.strokeStyle = 'rgba(245, 207, 143, 0.22)';
      ctx.lineWidth = 2;
      roundRect(26, 26, W - 52, H - 52, 26);
      ctx.stroke();
      ctx.restore();

      // ---------- 二维码卡片 ----------
      var qrBoxW = 404;
      var qrBoxH = 408;
      var boxX = (W - qrBoxW) / 2;
      var boxY = 985;

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 16;
      ctx.fillStyle = '#ffffff';
      roundRect(boxX, boxY, qrBoxW, qrBoxH, 34);
      ctx.fill();
      ctx.restore();

      var qr = makeQr(url);
      var n = qr.getModuleCount();
      var quiet = 14;
      var areaH = qrBoxH - 92;
      var avail = Math.min(qrBoxW - quiet * 2, areaH - quiet * 2);
      var cell = Math.max(3, Math.floor(avail / n));
      var qrSize = cell * n;
      var qrX = boxX + Math.round((qrBoxW - qrSize) / 2);
      var qrY = boxY + quiet + Math.round((areaH - quiet * 2 - qrSize) / 2);

      ctx.fillStyle = '#0a1520';
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          if (qr.isDark(r, c)) ctx.fillRect(qrX + c * cell, qrY + r * cell, cell, cell);
        }
      }

      ctx.fillStyle = '#3c4a56';
      ctx.font = '500 24px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText('微信扫一扫 · 长按识别', W / 2, boxY + qrBoxH - 26);

      ctx.fillStyle = 'rgba(170, 192, 208, 0.85)';
      ctx.font = '400 24px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(tree ? tree.ownerName + ' 的圣诞树' : '圣诞树留言', W / 2, H - 26);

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

      if (isMobile) showSaveSheet(dataUrl);
      else {
        downloadBlob(dataUrlToBlob(dataUrl));
        toast('图片已保存到「下载」文件夹');
      }
    }

    var artUsed = {};
    orns.slice(0, 11).forEach(function (o) {
      var k = o.key || o.ornament;
      if ((window.ORNAMENT_ART || {})[k]) artUsed[k] = true;
    });
    var artJobs = Object.keys(artUsed).map(function (k) {
      return svgToImage(window.ORNAMENT_ART[k]).then(function (im) { return { key: k, img: im }; });
    });

    Promise.all([
      svgToImage(cardTreeSvg((tree && tree.hat) || 'classic', tree && tree.treeStyle, tree && tree.treeColor, tree && tree.garland)),
      Promise.all(artJobs)
    ]).then(function (res) {
      var artImgs = {};
      (res[1] || []).forEach(function (r) { if (r && r.img) artImgs[r.key] = r.img; });
      finish(res[0], artImgs);
    });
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

  // ===== V1.7.1：首屏缓存 =====
  // 先把上次看过的树（还没到揭晓时间的那种）存在本地，下次打开 0 等待直接画出来，
  // 再在后台悄悄刷新；就算云端很慢甚至超时，页面也不会一直转圈。
  var TREE_CACHE_PREFIX = 'xmas_tree_cache_v1:';
  function treeCacheKey(id) { return TREE_CACHE_PREFIX + id; }
  function readTreeCache(id) {
    try {
      if (!id) return null;
      var raw = localStorage.getItem(treeCacheKey(id));
      if (!raw) return null;
      var obj = JSON.parse(raw);
      if (!obj || !obj.payload || !obj.payload.tree) return null;
      if (obj.payload.tree.id !== id) return null;
      if (Date.now() - (Number(obj.at) || 0) > 7 * 24 * 3600 * 1000) return null;
      return obj.payload;
    } catch (e) { return null; }
  }
  function writeTreeCache(id, payload) {
    try {
      if (!id || !payload || !payload.tree) return;
      var raw = JSON.stringify({ at: Date.now(), payload: payload });
      if (raw.length > 180000) return;
      localStorage.setItem(treeCacheKey(id), raw);
    } catch (e) { /* 存不下就算了，不影响使用 */ }
  }
  function dropTreeCache(id) {
    try { localStorage.removeItem(treeCacheKey(id)); } catch (e) {}
  }
  function payloadSig(payload) {
    try {
      return JSON.stringify([payload.tree, payload.stats, payload.ornaments, payload.isOwner, payload.revealed]);
    } catch (e) { return ''; }
  }
  function userIsEditing() {
    try {
      if (view.form && view.form.content) return true;
      var ae = document.activeElement;
      if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return true;
    } catch (e) {}
    return false;
  }

  function refreshTree(force) {
    var id = view.treeId;
    if (!id) return Promise.resolve(null);
    if (!force && view.refreshPromise) return view.refreshPromise;
    var req = Store.getTree(id)
      .then(function (payload) {
        treeLoadSet(86, '马上就好…');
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
        writeTreeCache(id, payload);
        if (view.refreshPromise === req) view.refreshPromise = null;
        return payload;
      })
      .catch(function (err) {
        if (view.refreshPromise === req) view.refreshPromise = null;
        if (err.code === 404) {
          dropTreeCache(id);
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
    view.refreshPromise = req;
    return req;
  }

  function loadRoute(force) {
    var parsed = parseHash();
    // V1.6：#/about 交给教程组件，清掉 hash 后按首页继续
    if (parsed.route === 'about') {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      openTutorial();
      parsed = parseHash();
    }
    // V1.9.1：进度条 46% —— 路由已经知道，开始取数据
    treeLoadSet(46, parsed.route === 'guest' ? '正在走近这棵圣诞树…' : '正在打开留言箱…');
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
    view.plant = freshPlantState();
    closePanel();
    updateDevPanel();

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
      // V1.7.1：上次看过这棵树 → 先把缓存画出来，云端在后台刷新，不再干等转圈
      var cachedHome = readTreeCache(view.treeId);
      if (cachedHome) {
        view.payload = cachedHome;
        view.tree = cachedHome.tree;
        view.navigating = false;
        var homeSig = payloadSig(cachedHome);
        render();
        refreshTree(true).then(function (payload) {
          if (token !== view.navToken) return;
          updateDevPanel();
          if (!payload) {
            if (!view.payload) { view.route = 'home'; view.payload = null; render(); }
            return;
          }
          if (payloadSig(payload) === homeSig) return;
          if (userIsEditing()) return;
          render();
        });
        return;
      }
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
    // V1.7.1：先画缓存（如果有），再在后台刷新
    var cachedGuest = readTreeCache(parsed.treeId);
    if (cachedGuest) {
      view.payload = cachedGuest;
      view.tree = cachedGuest.tree;
      view.navigating = false;
      if (!cachedGuest.isOwner) view.owned = false;
      var guestSig = payloadSig(cachedGuest);
      render();
      refreshTree(true).then(function (payload) {
        if (token !== view.navToken) return;
        updateDevPanel();
        if (!payload) {
          if (!view.payload) { view.route = 'load-fail'; render(); }
          return;
        }
        if (view.owned && !payload.isOwner) view.owned = false;
        if (payloadSig(payload) === guestSig) return;
        if (userIsEditing()) return;
        render();
      });
      return;
    }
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
    var plantHat = e.target.closest('[data-plant-hat]');
    if (plantHat) return pickPlantHat(plantHat.getAttribute('data-plant-hat'));
    var actEl = e.target.closest('[data-act]');
    if (!actEl) return;
    var act = actEl.getAttribute('data-act');

    if (act === 'plant') return focusPlantName();
    if (act === 'plant-submit') return doPlant();
    if (act === 'open-mailbox') {
      openMailboxPanel();
      return;
    }
    if (act === 'open-hat') {
      if (view.payload && view.payload.isOwner) openHatPanel(view.payload.tree);
      return;
    }
    if (act === 'open-scene') {
      if (view.payload && view.payload.isOwner) openScenePanel(view.payload.tree);
      return;
    }
    if (act === 'open-diy') {
      if (view.payload && view.payload.isOwner) openDiyPanel(view.payload.tree);
      return;
    }
    if (act === 'open-settings') {
      if (view.payload && view.payload.isOwner) openSettingsPanel(view.payload.tree);
      return;
    }
    if (act === 'open-snowfield') {
      if (view.payload && view.payload.isOwner) openSnowfieldPanel();
      return;
    }
    if (act === 'open-hang') {
      if (view.payload && view.payload.isOwner) openHangPanel(view.payload.tree);
      return;
    }
    if (act === 'open-shop') {
      openShopPanel();
      return;
    }
    if (act === 'open-music') {
      openMusicPanel();
      return;
    }
    if (act === 'play') {
      doPlay(actEl.getAttribute('data-kind'));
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
        scene.innerHTML = ornamentsHtml(withPreviewOrn(view.payload.ornaments, view.form.ornament));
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
  // V1.6：背景音乐/音效开关统一收进右上角 🔊（sound-ui.js / SoundCenter）；
  // 这里只保留歌单面板与加载提示。
  var musicWasLoading = false;
  MusicBox.onChange(function (s) {
    if (s.loading && !musicWasLoading) toast('正在加载音乐…');
    musicWasLoading = !!s.loading;
  });

  function musicRowHtml(t, st) {
    var on = st.track && st.track.id === t.id;
    return (
      '<div class="track-row' + (on ? ' is-on' : '') + '" data-track="' + esc(t.id) + '" role="button" tabindex="0">' +
      '<span class="track-check">' + (on ? '✓' : '') + '</span>' +
      '<span class="track-meta"><b>' + esc(t.name) + '</b><small>' + esc(t.desc || '') + '</small></span>' +
      (t.custom ? '<button class="track-del" data-music-remove="' + esc(t.id) + '" type="button" title="从歌单移除">✕</button>' : '') +
      '<span class="track-play">' + (on && st.playing ? '❚❚' : '▶') + '</span>' +
      '</div>'
    );
  }

  function openMusicPanel() {
    MusicBox.loadCustom().catch(function () {});
    var st = MusicBox.state();
    var all = MusicBox.allTracks();
    var builtin = all.filter(function (t) { return !t.custom; });
    var mine = all.filter(function (t) { return t.custom; });
    var rows = builtin.map(function (t) { return musicRowHtml(t, st); }).join('');
    var mineRows = mine.length
      ? mine.map(function (t) { return musicRowHtml(t, st); }).join('')
      : '<p class="msg-hint">还没有导入音乐。可以从手机 / 电脑里选音频文件，或者粘贴一个音频直链。</p>';

    openPanel(
      '<div class="panel-head"><span class="panel-title">圣诞音乐</span>' +
      '<button class="panel-close" data-close type="button" aria-label="关闭">✕</button></div>' +
      '<p class="panel-desc">8 首真实的圣诞颂歌，加上你自己的歌单。放完自动下一首。</p>' +
      (st.lastError ? '<p class="msg-hint music-err">播放没成功：' + esc(st.lastError) + '。再点一首试试，或者退回重进。</p>' : '') +
      '<div class="track-list">' + rows + '</div>' +
      '<div class="diy-group">' +
      '<span class="diy-title">我的歌单</span>' +
      '<div class="track-list" id="myTrackList">' + mineRows + '</div>' +
      '<div class="music-import">' +
      '<label class="btn btn-ghost btn-block music-pick">＋ 选本地音乐 / 视频（mp3 / m4a / wav / mp4…）<input id="musicFile" type="file" accept="audio/*,video/*" multiple hidden></label>' +
      '<div class="music-url-row"><input id="musicUrl" placeholder="或粘贴音频直链 https://…" autocomplete="off">' +
      '<button class="btn btn-ghost" data-music-add-url type="button">添加</button></div>' +
      '<div class="music-url-row"><input id="musicVideoLink" placeholder="粘贴抖音 / 快手视频分享链接" autocomplete="off">' +
      '<button class="btn btn-ghost" data-music-add-video type="button">提取背景音</button></div>' +
      '<p class="msg-hint">抖音 / 快手：把分享链接整段粘贴进来，自动把视频里的声音提出来加进歌单。</p>' +
      '<p class="msg-hint">本地文件只存在你这台设备上，不会上传；下次打开还在。</p>' +
      '</div></div>' +
      '<button class="btn btn-ghost btn-block" data-music-off type="button">' +
      (st.playing ? '暂停音乐' : '播放音乐') +
      '</button>' +
      '<p class="msg-hint">' + MusicBox.credit + '</p>'
    );

    var panel = document.querySelector('.panel-mask');
    panel.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) return closePanel();

      var del = e.target.closest('[data-music-remove]');
      if (del) {
        e.stopPropagation();
        var rid = del.getAttribute('data-music-remove');
        MusicBox.removeCustom(rid).then(function () {
          openMusicPanel();
          toast('已从歌单移除');
        });
        return;
      }

      var row = e.target.closest('[data-track]');
      if (row) {
        var id = row.getAttribute('data-track');
        // 必须同步调用 play()（不能等 Promise），否则 iOS / 微信会以为不是用户点的
        MusicBox.playTrack(id).then(function () {
          refreshMusicPanel();
        });
        return;
      }

      if (e.target.closest('[data-music-off]')) {
        MusicBox.toggle().then(function () {
          refreshMusicPanel();
        });
        return;
      }

      if (e.target.closest('[data-music-add-video]')) {
        var vlink = (document.getElementById('musicVideoLink').value || '').trim();
        if (!vlink) { toast('先把视频链接粘贴进来'); return; }
        toast('正在提取视频里的声音…');
        MusicBox.addVideoLink(vlink).then(function () {
          openMusicPanel();
          toast('提取好了，已加进歌单');
        }).catch(function (err) {
          toast(err.message || '提取失败');
        });
        return;
      }

      if (e.target.closest('[data-music-add-url]')) {
        var u = (document.getElementById('musicUrl').value || '').trim();
        MusicBox.addUrl(u, '').then(function () {
          openMusicPanel();
          toast('加进歌单了');
        }).catch(function (err) {
          toast(err.message || '链接不对');
        });
      }
    });

    var fileInput = document.getElementById('musicFile');
    if (fileInput) {
      fileInput.addEventListener('change', function () {
        var files = fileInput.files;
        if (!files || !files.length) return;
        toast('正在加入歌单…');
        MusicBox.addFiles(files).then(function (added) {
          openMusicPanel();
          toast('加了 ' + (added ? added.length : 0) + ' 首');
        }).catch(function () {
          toast('导入失败');
        });
      });
    }
  }

  // 只更新面板里的文字和图标，不重新打开面板（避免闪一下、页面跳动）
  function refreshMusicPanel() {
    var mask = document.querySelector('.panel-mask');
    if (!mask) return;
    var st = MusicBox.state();
    Array.prototype.forEach.call(mask.querySelectorAll('.track-row'), function (row) {
      var id = row.getAttribute('data-track');
      var isCur = st.track && st.track.id === id;
      row.classList.toggle('is-on', isCur);
      var check = row.querySelector('.track-check');
      if (check) check.textContent = isCur ? '✓' : '';
      var play = row.querySelector('.track-play');
      if (play) play.textContent = isCur && st.playing ? '❚❚' : '▶';
    });
    var btn = mask.querySelector('[data-music-off]');
    if (btn) btn.textContent = st.playing ? '暂停音乐' : '播放音乐';
  }

  // 浏览器要求用户先有交互：在树页上点任意位置，音乐就自动开始
  document.addEventListener('pointerdown', function (e) {
    var st = MusicBox.state();
    if (st.playing || st.muted) return;
    // 点的是声音按钮 / 声音面板 / 弹层时，交给它们自己的逻辑（否则先自动播又被"暂停"按掉）
    if (e.target && e.target.closest && e.target.closest('#soundBtn, .sound-panel, .panel-mask')) return;
    MusicBox.tryAutoplay();
  });

  // V1.6：雪屋位置在窗口尺寸变化时重新贴回 .scene 内
  window.addEventListener('resize', function () {
    var ge = document.querySelector('.game-entry');
    if (ge && ge.parentNode && ge.parentNode.classList && ge.parentNode.classList.contains('scene')) placeHut(ge);
  });

  // ------------------------------------------------------------ 启动
  // 方便调试：页面里可以直接查看/改状态
  window.__xmas = { view: view, store: Store };

  // 微信 / iOS 软键盘收起后，innerHeight 可能不还原 → 下半屏灰掉不渲染。
  // 用 JS 量到的实际高度写进 --app-h，CSS 里 .bg / .panel-mask 用它兜底。
  function fixViewportHeight() {
    var h = window.innerHeight || document.documentElement.clientHeight || 0;
    if (h > 0) document.documentElement.style.setProperty('--app-h', h + 'px');
  }

  window.addEventListener('resize', fixViewportHeight);
  window.addEventListener('orientationchange', function () {
    setTimeout(fixViewportHeight, 300);
  });
  // V1.8.8：以前这里一收到 focusout 就 scrollTo(0, 0)（本意只是修软键盘收起后的高度）。
  // 但点任何按钮（如留言处的「树顶装饰」）也会让按钮失焦 → 200ms 后强制跳回顶部。
  // 现在只重新量高度，绝不改滚动位置；滚动位置交给浏览器 / 用户。
  document.addEventListener('focusout', function () {
    setTimeout(function () { fixViewportHeight(); }, 200);
  });
  fixViewportHeight();

  // V1.7.1：声音面板 45KB，按需加载；首屏稳定后再载入。万一用户先点了按钮，就等它载完立刻打开。
  var soundCenterReady = false;
  function soundCenterInitNow() {
    if (soundCenterReady) return;
    if (!(window.SoundCenter && typeof window.SoundCenter.init === 'function')) return;
    soundCenterReady = true;
    try { window.SoundCenter.init(); } catch (e) {}
  }
  function initSoundCenter() {
    if (window.SoundCenter) { soundCenterInitNow(); return; }
    afterWindowLoad(function () { ensureLazy('soundui').then(soundCenterInitNow).catch(function () {}); }, 600);
    var sb = document.getElementById('soundBtn');
    if (sb) sb.addEventListener('click', function early() {
      if (soundCenterReady) return;
      ensureLazy('soundui').then(function () {
        soundCenterInitNow();
        try { sb.removeEventListener('click', early); } catch (err) {}
        try { if (window.SoundCenter && window.SoundCenter.open) window.SoundCenter.open(); } catch (err) {}
      }).catch(function () { toast('声音面板没加载出来，稍后再点一次'); });
    });
  }

  function initTutorialEntry() {
    var tb = document.getElementById('tutorialBtn');
    if (tb) {
      tb.addEventListener('click', function (e) {
        e.preventDefault();
        openTutorial();
      });
    }
    if (window.XmasTutorial && typeof window.XmasTutorial.maybeFirstRun === 'function') {
      try { window.XmasTutorial.maybeFirstRun({ page: 'home' }); } catch (e) {}
      return;
    }
    // V1.7.1：教程脚本按需加载 —— 等首屏稳定后再载入，第一次来的人照样能看到新手引导
    afterWindowLoad(function () {
      ensureLazy('tutorial').then(function () {
        if (window.XmasTutorial && typeof window.XmasTutorial.maybeFirstRun === 'function') {
          try { window.XmasTutorial.maybeFirstRun({ page: 'home' }); } catch (e) {}
        }
      }).catch(function () {});
    }, 900);
  }

  function boot() {
    treeLoadSet(24);
    // V1.7：首屏稳定后低优先级预热雪屋（游戏页），点击更跟手
    scheduleGameWarm();
    bindGameWarmTriggers();
    initSoundCenter();
    initTutorialEntry();
    updateCoinPill();
    window.addEventListener('pageshow', refreshAfterGameReturn);
    window.addEventListener('focus', refreshAfterGameReturn);
    window.addEventListener('storage', function (e) { if (!e.key || e.key === 'xmas_v11_state') refreshAfterGameReturn(); });
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') refreshAfterGameReturn(); });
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
    Store.init().then(function (st) {
      // 简单的访问统计
      try {
        var m = /#\/t\/([a-z0-9]+)/i.exec(location.hash || '');
        Store.track({ path: (location.hash || '/').slice(0, 60), treeId: m ? m[1] : '' });
      } catch (e) {
        /* ignore */
      }
      var bootMode = (st && st.mode) || 'local';
      if (bootMode === 'local') loadRoute(true);
      updateDevPanel();
      if (bootMode === 'local') {
        setTimeout(function () {
          toast('没连上后端，现在是本地演示模式（数据存在浏览器里）', 3600);
        }, 600);
      }
    });
    // 云端模式不用等 ping：直接开始拉树（时间偏移会用返回里的 serverTime 校正）
    if (window.CLOUD && window.CLOUD.supabaseUrl) loadRoute(true);
  }

  boot();
})();
