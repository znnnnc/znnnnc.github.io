/**
 * V1.0 的圣诞树 SVG —— 从 app.js 里原样搬出来的，测试版复用同一棵。
 * 用法：xmasTreeSvg(uid, styleKey, colorKey, garlandKey) -> <svg 内层片段>
 */
(function () {
  'use strict';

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

  window.xmasTreeSvg = function (uid, styleKey, colorKey, garlandKey) {
    return starsSvg(uid, styleKey, colorKey, garlandKey);
  };
})();
