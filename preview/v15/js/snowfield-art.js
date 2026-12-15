/**
 * V1.5 雪地：堆好的雪人（canvas 画）+ 雪地小摆设（SVG）
 * 主站树页与雪屋游戏页共用：window.SNOWFIELD_ART
 */
(function () {
  'use strict';

  var EYES = ['黑豆豆眼', '星星眼', '纽扣眼', '弯弯笑眼', '墨镜'];
  var NOSES = ['胡萝卜', '红鼻子', '小草莓', '不戴鼻子'];
  var MOUTHS = ['微笑', '大笑', '惊讶 O 型', '波浪嘴', '缺牙笑'];
  var HATS = ['圣诞帽', '礼帽', '毛线帽', '小水桶', '皇冠', '鹿角', '不戴帽子'];
  var SCARFS = ['不戴围巾', '红围巾', '绿围巾', '蓝围巾', '黄围巾', '粉围巾'];
  var ARMS = ['树枝手', '连指手套', '不伸手'];
  var BUTTONS = [0, 1, 2, 3];
  var EXTRAS = ['无', '头顶小鸟', '小礼物', '小扫帚', '气球'];

  function num(v, max) { v = Number(v); if (!(v >= 0)) v = 0; return Math.min(max, Math.floor(v)); }

  function norm(cfg) {
    var c = cfg || {};
    return {
      e: num(c.e, EYES.length - 1), n: num(c.n, NOSES.length - 1), m: num(c.m, MOUTHS.length - 1),
      h: num(c.h, HATS.length - 1), s: num(c.s, SCARFS.length - 1), a: num(c.a, ARMS.length - 1),
      b: num(c.b, 3), x: num(c.x, EXTRAS.length - 1)
    };
  }

  function star(ctx, cx, cy, r, inner) {
    ctx.beginPath();
    for (var i = 0; i < 8; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 4;
      var rr = i % 2 ? r * inner : r;
      var x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  var SCARF_COLORS = ['', '#e34b4b', '#4fae7a', '#5b8fd9', '#f2c14e', '#f28ba3'];
  var SCARF_DARK = ['', '#b53a3a', '#3a8f61', '#4076bd', '#d1a032', '#d4657d'];

  function drawSnowman(canvas, cfg) {
    if (!canvas || !canvas.getContext) return;
    var c = norm(cfg);
    var ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var k = canvas.width / 120;
    ctx.setTransform(k, 0, 0, k, 0, 0);

    // 地面阴影
    ctx.fillStyle = 'rgba(140,190,225,.45)';
    ctx.beginPath(); ctx.ellipse(60, 155, 46, 6, 0, 0, Math.PI * 2); ctx.fill();

    // 手臂（在身体后面）
    if (c.a !== 2) {
      ctx.strokeStyle = '#7a5236'; ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      // 左手
      ctx.beginPath(); ctx.moveTo(37, 80); ctx.lineTo(12, 68); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(22, 73); ctx.lineTo(17, 63); ctx.stroke();
      // 右手
      ctx.beginPath(); ctx.moveTo(83, 79); ctx.lineTo(108, 64); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(98, 69); ctx.lineTo(103, 59); ctx.stroke();
      if (c.a === 1) {
        ctx.fillStyle = '#e34b4b';
        ctx.beginPath(); ctx.arc(10, 67, 6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(110, 63, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f7b7a8';
        ctx.beginPath(); ctx.arc(10, 67, 2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(110, 63, 2, 0, Math.PI * 2); ctx.fill();
      }
    }

    // 三个雪球
    function ball(cx, cy, r) {
      var gr = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#f2f9fe'); gr.addColorStop(1, '#c5dcec');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(160,200,225,.55)'; ctx.lineWidth = 1.2; ctx.stroke();
    }
    ball(60, 122, 36);
    ball(60, 78, 25);
    ball(60, 38, 19);

    // 纽扣
    for (var i = 0; i < c.b; i++) {
      var by = 68 + i * 10.5;
      ctx.fillStyle = '#33414e';
      ctx.beginPath(); ctx.arc(60, by, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.beginPath(); ctx.arc(59.2, by - 0.8, 0.7, 0, Math.PI * 2); ctx.fill();
    }

    // 腮红
    ctx.fillStyle = 'rgba(247,150,150,.5)';
    ctx.beginPath(); ctx.ellipse(47, 43, 4, 2.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(73, 43, 4, 2.6, 0, 0, Math.PI * 2); ctx.fill();

    // 眼睛（头中心 60,38）
    var ey = 35;
    ctx.strokeStyle = '#22303c'; ctx.fillStyle = '#22303c'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    if (c.e === 0) {
      [-7, 7].forEach(function (dx) {
        ctx.fillStyle = '#22303c';
        ctx.beginPath(); ctx.arc(60 + dx, ey, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(60 + dx - 0.8, ey - 0.9, 0.9, 0, Math.PI * 2); ctx.fill();
      });
    } else if (c.e === 1) {
      ctx.fillStyle = '#ffd166';
      [-7, 7].forEach(function (dx) { star(ctx, 60 + dx, ey, 4.2, 0.45); ctx.fill(); });
    } else if (c.e === 2) {
      [-7, 7].forEach(function (dx) {
        ctx.fillStyle = '#22303c';
        ctx.beginPath(); ctx.arc(60 + dx, ey, 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f5f1e6';
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (p) {
          ctx.beginPath(); ctx.arc(60 + dx + p[0] * 1.1, ey + p[1] * 1.1, 0.55, 0, Math.PI * 2); ctx.fill();
        });
      });
    } else if (c.e === 3) {
      ctx.strokeStyle = '#22303c'; ctx.lineWidth = 2.3;
      [-7, 7].forEach(function (dx) {
        ctx.beginPath(); ctx.arc(60 + dx, ey + 2, 3.4, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      });
    } else {
      ctx.fillStyle = '#22303c';
      ctx.beginPath();
      if (ctx.roundRect) { ctx.roundRect(46, 30, 28, 10, 4); } else { ctx.rect(46, 30, 28, 10); }
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.fillRect(50, 32, 7, 2);
      ctx.fillRect(63, 32, 7, 2);
      ctx.fillStyle = '#22303c'; ctx.fillRect(56.5, 33, 7, 2.5);
    }

    // 鼻子
    if (c.n === 0) {
      ctx.fillStyle = '#f4a23c';
      ctx.beginPath(); ctx.moveTo(60, 40); ctx.lineTo(78, 45); ctx.lineTo(60, 49); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(180,110,30,.5)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(66, 42.5); ctx.lineTo(65, 46.2); ctx.stroke();
    } else if (c.n === 1) {
      ctx.fillStyle = '#e34b4b';
      ctx.beginPath(); ctx.arc(62, 43, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.beginPath(); ctx.arc(61, 42, 1.1, 0, Math.PI * 2); ctx.fill();
    } else if (c.n === 2) {
      ctx.fillStyle = '#e34b4b';
      ctx.beginPath(); ctx.moveTo(62, 38); ctx.quadraticCurveTo(69, 43, 62, 47.5); ctx.quadraticCurveTo(55, 43, 62, 38); ctx.fill();
      ctx.fillStyle = '#4fae7a';
      ctx.beginPath(); ctx.ellipse(62, 38, 3, 1.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe4a8';
      ctx.fillRect(60.7, 41, 0.8, 0.8); ctx.fillRect(63, 42.6, 0.8, 0.8); ctx.fillRect(61.2, 44.2, 0.8, 0.8);
    }

    // 嘴（整体上移 4.5，避免被围巾盖住）
    ctx.save(); ctx.translate(0, -4.5);
    ctx.strokeStyle = '#22303c'; ctx.fillStyle = '#22303c'; ctx.lineWidth = 2.1; ctx.lineCap = 'round';
    if (c.m === 0) {
      ctx.beginPath(); ctx.arc(60, 49, 7, Math.PI * 0.18, Math.PI * 0.82); ctx.stroke();
    } else if (c.m === 1) {
      ctx.fillStyle = '#5a2a33';
      ctx.beginPath(); ctx.arc(60, 50, 7.5, 0, Math.PI); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f28ba3';
      ctx.beginPath(); ctx.arc(60, 53, 3.5, 0, Math.PI); ctx.fill();
    } else if (c.m === 2) {
      ctx.strokeStyle = '#22303c'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(60, 52.5, 2.6, 3.4, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (c.m === 3) {
      ctx.beginPath(); ctx.moveTo(52, 51); ctx.quadraticCurveTo(55.5, 47, 58, 51); ctx.quadraticCurveTo(60.5, 55, 63, 51); ctx.quadraticCurveTo(65.5, 47, 68, 51); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(60, 48, 8, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillRect(59, 51.5, 4, 4.2);
      ctx.strokeStyle = '#22303c'; ctx.lineWidth = 1.2; ctx.strokeRect(59, 51.5, 4, 4.2);
    }

    ctx.restore();

    // 围巾（脖子）：头中心 38 r19 → 下缘 57；中球中心 78 r25 → 上缘 53
    if (c.s > 0) {
      var sc = SCARF_COLORS[c.s], scd = SCARF_DARK[c.s];
      ctx.fillStyle = sc;
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(41, 52, 38, 9.5, 4.5); ctx.fill(); }
      else ctx.fillRect(41, 52, 38, 9.5);
      // 尾巴
      ctx.beginPath(); ctx.moveTo(69, 59); ctx.quadraticCurveTo(78, 66, 75, 80); ctx.lineTo(66, 82); ctx.quadraticCurveTo(71, 68, 63, 60); ctx.closePath(); ctx.fill();
      ctx.fillStyle = scd;
      ctx.fillRect(67.5, 72, 8.6, 2.2);
      ctx.fillRect(66.4, 78, 9.6, 2.2);
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      for (var q = 0; q < 4; q++) ctx.fillRect(44 + q * 9, 53.5, 2, 6);
    }

    // 帽子
    if (c.h === 0) { // 圣诞帽
      ctx.fillStyle = '#d94b4b';
      ctx.beginPath(); ctx.moveTo(42, 19); ctx.quadraticCurveTo(44, 2, 66, 3); ctx.quadraticCurveTo(76, 4, 80, 20); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(39, 15, 42, 9, 4.5); ctx.fill(); } else ctx.fillRect(39, 15, 42, 9);
      ctx.beginPath(); ctx.arc(82, 6, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.beginPath(); ctx.arc(54, 10, 3, 0, Math.PI * 2); ctx.fill();
    } else if (c.h === 1) { // 礼帽
      ctx.fillStyle = '#2b3a4a';
      ctx.beginPath(); ctx.ellipse(60, 19, 26, 4.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(46, 2, 28, 18);
      ctx.fillStyle = '#e34b4b'; ctx.fillRect(46, 13, 28, 4.5);
    } else if (c.h === 2) { // 毛线帽
      ctx.fillStyle = '#4fae7a';
      ctx.beginPath(); ctx.moveTo(41, 18); ctx.quadraticCurveTo(44, 0, 60, 0); ctx.quadraticCurveTo(76, 0, 79, 18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7fd0a8';
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(39, 14, 42, 9, 4); ctx.fill(); } else ctx.fillRect(39, 14, 42, 9);
      ctx.fillStyle = '#ffe4a8';
      ctx.beginPath(); ctx.arc(60, 0.5, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(48, 4); ctx.lineTo(48, 15); ctx.moveTo(56, 1.5); ctx.lineTo(56, 15); ctx.moveTo(64, 1.5); ctx.lineTo(64, 15); ctx.moveTo(72, 4); ctx.lineTo(72, 15); ctx.stroke();
    } else if (c.h === 3) { // 小水桶
      ctx.fillStyle = '#9aa7b5';
      ctx.beginPath(); ctx.moveTo(43, 19); ctx.lineTo(47, -1); ctx.lineTo(73, -1); ctx.lineTo(77, 19); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7c8a99'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(60, -1, 16, 0, Math.PI); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(50, 2, 4, 15);
      ctx.fillStyle = '#6f7d8c'; ctx.fillRect(44, 12, 32, 2.5);
    } else if (c.h === 4) { // 皇冠
      ctx.fillStyle = '#f2c14e';
      ctx.beginPath();
      ctx.moveTo(43, 18); ctx.lineTo(42, 5); ctx.lineTo(50, 12); ctx.lineTo(56, 0); ctx.lineTo(62, 11); ctx.lineTo(68, 1); ctx.lineTo(74, 12); ctx.lineTo(79, 5); ctx.lineTo(78, 18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e34b4b'; ctx.beginPath(); ctx.arc(60, 13, 2.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5b8fd9'; ctx.beginPath(); ctx.arc(50, 14, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(70, 14, 1.8, 0, Math.PI * 2); ctx.fill();
    } else if (c.h === 5) { // 鹿角
      ctx.strokeStyle = '#8a5433'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(48, 22); ctx.quadraticCurveTo(44, 10, 38, 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(44, 13); ctx.lineTo(36, 12); ctx.moveTo(46, 17); ctx.lineTo(38, 20); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(72, 22); ctx.quadraticCurveTo(76, 10, 82, 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(76, 13); ctx.lineTo(84, 12); ctx.moveTo(74, 17); ctx.lineTo(82, 20); ctx.stroke();
    }

    // 配饰
    if (c.x === 1) { // 头顶小鸟
      ctx.fillStyle = '#7fb7e6';
      ctx.beginPath(); ctx.arc(82, 85, 0.001, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(72, 14);
      ctx.fillStyle = '#f28b6b';
      ctx.beginPath(); ctx.ellipse(0, 0, 7, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(4, -5, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#22303c'; ctx.beginPath(); ctx.arc(5.5, -5.5, 0.9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f4a23c'; ctx.beginPath(); ctx.moveTo(8, -5); ctx.lineTo(12.5, -3.8); ctx.lineTo(8, -2.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f4c66a'; ctx.beginPath(); ctx.ellipse(-5, -1, 3.4, 2.2, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (c.x === 2) { // 小礼物
      ctx.fillStyle = '#3aa377';
      ctx.fillRect(10, 134, 20, 18);
      ctx.fillStyle = '#ffe4a8';
      ctx.fillRect(18, 134, 4, 18); ctx.fillRect(10, 141, 20, 4);
      ctx.beginPath(); ctx.moveTo(20, 134); ctx.quadraticCurveTo(12, 125, 9, 131); ctx.quadraticCurveTo(13, 135, 20, 134); ctx.fill();
      ctx.beginPath(); ctx.moveTo(20, 134); ctx.quadraticCurveTo(28, 125, 31, 131); ctx.quadraticCurveTo(27, 135, 20, 134); ctx.fill();
    } else if (c.x === 3) { // 小扫帚
      ctx.strokeStyle = '#8a5433'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(96, 66); ctx.lineTo(108, 140); ctx.stroke();
      ctx.fillStyle = '#e8c06a';
      ctx.beginPath(); ctx.moveTo(103, 136); ctx.lineTo(116, 138); ctx.lineTo(119, 154); ctx.lineTo(102, 152); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#b58c3a'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(107, 140); ctx.lineTo(109, 152); ctx.moveTo(111, 140); ctx.lineTo(114, 153); ctx.stroke();
    } else if (c.x === 4) { // 气球
      ctx.strokeStyle = 'rgba(235,245,255,.8)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(106, 60); ctx.quadraticCurveTo(112, 44, 98, 30); ctx.stroke();
      ctx.fillStyle = '#f28ba3';
      ctx.beginPath(); ctx.ellipse(96, 16, 10, 12.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.beginPath(); ctx.ellipse(92, 11, 3, 4, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d4657d'; ctx.beginPath(); ctx.moveTo(96, 28.6); ctx.lineTo(99, 32); ctx.lineTo(93, 32); ctx.closePath(); ctx.fill();
    }
  }

  var P = {};
  P.pine = '<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="40" cy="74" rx="22" ry="4.5" fill="rgba(0,0,0,.25)"/>' +
    '<rect x="36" y="56" width="8" height="17" rx="2" fill="#7b4a2c"/>' +
    '<path d="M40 8 L53 28 H27 Z" fill="#3aa377"/>' +
    '<path d="M40 19 L59 43 H21 Z" fill="#2f8a62"/>' +
    '<path d="M40 31 L66 58 H14 Z" fill="#2a7d58"/>' +
    '<path d="M40 8 L48 20 Q44 24 40 19 Q36 24 32 20 Z" fill="#ffffff"/>' +
    '<path d="M40 19 L45 27 Q41 30 38 26 Z" fill="#ffffff" opacity=".85"/>' +
    '<path d="M14 58 Q24 52 32 58 Q22 60 14 58 Z" fill="#ffffff" opacity=".9"/>' +
    '<circle cx="34" cy="40" r="2.2" fill="#ffe4a8"/><circle cx="47" cy="47" r="2.2" fill="#f28ba3"/><circle cx="33" cy="51" r="2.2" fill="#ffe4a8"/>' +
    '</svg>';
  P.gifts = '<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="40" cy="73" rx="30" ry="5" fill="rgba(0,0,0,.25)"/>' +
    '<rect x="12" y="45" width="27" height="27" rx="3" fill="#d94b4b"/><rect x="23" y="45" width="6" height="27" fill="#ffe4a8"/><rect x="12" y="54" width="27" height="6" fill="#ffe4a8"/>' +
    '<path d="M26 45 q-11 -13 -10 -3 q0 5 10 3 Z" fill="#ffe4a8"/><path d="M26 45 q11 -13 10 -3 q0 5 -10 3 Z" fill="#ffe4a8"/>' +
    '<rect x="44" y="52" width="23" height="20" rx="3" fill="#3aa377"/><rect x="53.5" y="52" width="4.5" height="20" fill="#ffe4a8"/><rect x="44" y="59" width="23" height="4.5" fill="#ffe4a8"/>' +
    '<path d="M55.8 52 q-8 -9 -7 -2 q0 3 7 2 Z" fill="#ffe4a8"/><path d="M55.8 52 q8 -9 7 -2 q0 3 -7 2 Z" fill="#ffe4a8"/>' +
    '<rect x="31" y="62" width="17" height="10" rx="2" fill="#f2c14e"/><rect x="38" y="62" width="3" height="10" fill="#c45159"/>' +
    '</svg>';
  P.lamp = '<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">' +
    '<circle cx="40" cy="25" r="23" fill="rgba(255,220,150,.16)"/><circle cx="40" cy="25" r="14" fill="rgba(255,220,150,.22)"/>' +
    '<ellipse cx="40" cy="75" rx="15" ry="4" fill="rgba(0,0,0,.25)"/>' +
    '<rect x="36" y="30" width="8" height="42" rx="2.5" fill="#46586b"/>' +
    '<rect x="29" y="70" width="22" height="6" rx="3" fill="#33414e"/>' +
    '<rect x="30" y="15" width="20" height="19" rx="4" fill="#ffe9b8" stroke="#33414e" stroke-width="2.6"/>' +
    '<path d="M25 11 L40 4 L55 11 Z" fill="#33414e"/><rect x="25" y="10" width="30" height="5" rx="2.5" fill="#33414e"/>' +
    '<circle cx="40" cy="24" r="5" fill="#fff6da"/>' +
    '</svg>';
  P.sled = '<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="40" cy="69" rx="30" ry="4.5" fill="rgba(0,0,0,.25)"/>' +
    '<path d="M9 58 q-3 -9 8 -9 H56 q12 0 12 9 v5" stroke="#8a5433" stroke-width="4.5" fill="none" stroke-linecap="round"/>' +
    '<rect x="18" y="36" width="44" height="9" rx="4" fill="#c45159"/>' +
    '<path d="M22 44 v15 M36 44 v15 M56 44 v15" stroke="#8a5433" stroke-width="4" stroke-linecap="round"/>' +
    '<path d="M18 41 h44" stroke="#ffe4a8" stroke-width="2" stroke-dasharray="4 4"/>' +
    '<rect x="46" y="24" width="18" height="14" rx="2.5" fill="#3aa377"/><rect x="53" y="24" width="4" height="14" fill="#ffe4a8"/><rect x="46" y="29" width="18" height="3.5" fill="#ffe4a8"/>' +
    '<path d="M55 24 q-7 -8 -6 -2 q0 3 6 2 Z" fill="#ffe4a8"/><path d="M55 24 q7 -8 6 -2 q0 3 -6 2 Z" fill="#ffe4a8"/>' +
    '</svg>';
  P.deer = '<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="40" cy="74" rx="26" ry="4.5" fill="rgba(0,0,0,.25)"/>' +
    '<rect x="24" y="52" width="5" height="20" rx="2.5" fill="#9c6234"/><rect x="33" y="55" width="5" height="17" rx="2.5" fill="#9c6234"/>' +
    '<rect x="46" y="55" width="5" height="17" rx="2.5" fill="#9c6234"/><rect x="55" y="52" width="5" height="20" rx="2.5" fill="#9c6234"/>' +
    '<ellipse cx="40" cy="48" rx="19" ry="11" fill="#b5713d"/>' +
    '<ellipse cx="41" cy="52" rx="12" ry="6" fill="#e7c9a0"/>' +
    '<path d="M51 47 L56 29" stroke="#b5713d" stroke-width="9" stroke-linecap="round"/>' +
    '<ellipse cx="33" cy="42" rx="5" ry="3.4" fill="#e7c9a0" transform="rotate(-20 33 42)"/>' +
    '<ellipse cx="60" cy="25" rx="10" ry="8.5" fill="#c98247"/>' +
    '<ellipse cx="67" cy="28" rx="5.2" ry="4.4" fill="#e7c9a0"/>' +
    '<circle cx="70.5" cy="27.5" r="2.6" fill="#d94b4b"/>' +
    '<circle cx="57" cy="22" r="1.9" fill="#22303c"/>' +
    '<ellipse cx="53" cy="16" rx="2.6" ry="4.6" fill="#c98247" transform="rotate(-24 53 16)"/>' +
    '<ellipse cx="67" cy="15" rx="2.6" ry="4.6" fill="#c98247" transform="rotate(24 67 15)"/>' +
    '<path d="M56 17 q-4 -10 -9 -13 M56 17 q0 -9 -3 -14 M56 17 q4 -8 10 -11 M65 17 q4 -10 9 -13 M65 17 q0 -9 3 -14 M65 17 q-4 -8 -10 -11" stroke="#8a5433" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
    '<path d="M23 44 q-6 -3 -8 -6" stroke="#b5713d" stroke-width="4" stroke-linecap="round"/>' +
    '</svg>';
  P.birdhouse = '<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="34" cy="75" rx="20" ry="4" fill="rgba(0,0,0,.25)"/>' +
    '<rect x="30" y="46" width="8" height="28" rx="2" fill="#8a5433"/>' +
    '<path d="M12 44 L34 22 L56 44 Z" fill="#c45159"/>' +
    '<path d="M12 44 L34 22 L56 44 Z" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round" opacity=".5"/>' +
    '<rect x="15" y="44" width="38" height="24" rx="3" fill="#d9a26a" stroke="#a8723f" stroke-width="2"/>' +
    '<circle cx="34" cy="55" r="6" fill="#33231a"/>' +
    '<rect x="24" y="64" width="20" height="2.6" rx="1.3" fill="#a8723f"/>' +
    '<circle cx="58" cy="52" r="7" fill="#7fb7e6"/><circle cx="60.5" cy="51" r="1.3" fill="#22303c"/><path d="M64 52.5 l5 1.5 l-5 1.5 Z" fill="#f4a23c"/>' +
    '<ellipse cx="55" cy="55" rx="3" ry="2" fill="#a9d2f2"/>' +
    '</svg>';

  var PROPS = [
    { key: 'gifts', name: '礼物堆', price: 30, desc: '堆在雪地里的小心意' },
    { key: 'pine', name: '小雪松', price: 40, desc: '挂满小灯的小松树' },
    { key: 'lamp', name: '路灯', price: 50, desc: '给雪地一点暖光' },
    { key: 'sled', name: '小雪橇', price: 60, desc: '装着一份小礼物' },
    { key: 'birdhouse', name: '小鸟屋', price: 70, desc: '还住着一只蓝色小鸟' },
    { key: 'deer', name: '小鹿', price: 80, desc: '红鼻子的来客' }
  ];
  var PROP_MAP = {};
  PROPS.forEach(function (p) { p.svg = P[p.key]; PROP_MAP[p.key] = p; });

  window.SNOWFIELD_ART = {
    EYES: EYES, NOSES: NOSES, MOUTHS: MOUTHS, HATS: HATS, SCARFS: SCARFS, ARMS: ARMS, BUTTONS: BUTTONS, EXTRAS: EXTRAS,
    PROPS: PROPS, PROP_MAP: PROP_MAP,
    norm: norm,
    drawSnowman: drawSnowman
  };
})();
