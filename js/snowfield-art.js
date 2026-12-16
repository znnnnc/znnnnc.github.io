/**
 * V1.6 雪地：堆好的雪人（canvas 画）+ 雪地小摆设（SVG）
 * 主站树页与雪屋游戏页共用：window.SNOWFIELD_ART
 *
 * ── drawSnowman(canvas, cfg) ──────────────────────────────────────────────
 * 逻辑画布固定 120x160，按 canvas.width / 120 缩放；只要求 canvas 有 getContext('2d')。
 * cfg 字段全部是数组下标，缺省 / 非法值一律规范为 0（norm(cfg)）：
 *
 *   旧字段（V1.5 起，下标顺序未变，老存档继续有效）：
 *     e  眼睛 EYES        5 种 → 7 种（新增 5 俏皮眨眼 / 6 爱心眼）
 *     n  鼻子 NOSES       4 种 → 5 种（新增 4 小雪球鼻）
 *     m  嘴巴 MOUTHS      5 种 → 7 种（新增 5 嘟嘴 / 6 小虎牙）
 *     h  帽子 HATS        7 种 → 9 种（新增 7 贝雷帽 / 8 雪花发箍）
 *     s  围巾 SCARFS      6 种 → 8 种（新增 6 紫围巾 / 7 橙围巾）
 *     a  手   ARMS        3 种（未变）
 *     b  纽扣 0~3         0=不扣，1~3 颗纽扣
 *     x  配饰 EXTRAS      5 种 → 7 种（新增 5 小姜饼人 / 6 雪花光环）
 *
 *   新字段（V1.6 新增，key 均为新 key；下标 0 = 不改变旧外观，缺省取 0）：
 *     br 眉毛     BROWS     ['无眉毛', '温柔眉', '浓眉', '俏皮挑眉', '雪花眉']
 *     bl 腮红     BLUSH     ['自然腮红', '粉嫩腮红', '桃心腮红', '小雀斑', '不涂腮红']
 *     gl 眼镜     GLASSES   ['不戴眼镜', '圆框眼镜', '方框眼镜', '单片眼镜', '星星墨镜']
 *     hr 发型     HAIR      ['无发型', '呆毛', '卷卷刘海', '中分刘海', '小啾啾']
 *     sk 围巾配饰 SCARFACC  ['无', '小铃铛', '雪花扣', '蝴蝶结', '星星别针']（仅 s>0 时画）
 *     pin 胸针    BROOCH    ['无', '雪花胸针', '圣诞果', '小爱心', '星星徽章']
 *
 *   向后兼容：旧 cfg {e,n,m,h,s,a,b,x} 缺 br/bl/gl/hr/sk/pin 时按 0 处理，
 *   因为新字段 0 都是「无 / 自然腮红（与 V1.5 相同）」，旧存档画面与 V1.5 一致。
 *
 * ── 给 DIY 面板用的元数据 ─────────────────────────────────────────────────
 *   SNOWFIELD_ART.CATS  = [{k:'e', name:'👀 眼睛', list:[...]}, ...]（共 14 类，按 UI 显示顺序）
 *   SNOWFIELD_ART.LISTS = {e:[...], n:[...], ..., b:['不扣纽扣','1 颗纽扣','2 颗纽扣','3 颗纽扣'], pin:[...]}
 *   SNOWFIELD_ART.randomCfg() → 随机一份完整 norm 过的 cfg（含全部 14 个字段）
 *   SNOWFIELD_ART.DEFAULT_CFG → {e:1,n:0,m:0,h:0,s:1,a:0,b:2,x:0,br:0,bl:0,gl:0,hr:0,sk:0,pin:0}
 *   SNOWFIELD_ART.WIDTH / HEIGHT = 120 / 160
 */
(function () {
  'use strict';

  var WIDTH = 120, HEIGHT = 160;

  // ── 部件表（只允许在末尾追加；旧下标永不复用） ─────────────────────────────
  var EYES = ['黑豆豆眼', '星星眼', '纽扣眼', '弯弯笑眼', '墨镜', '俏皮眨眼', '爱心眼'];
  var NOSES = ['胡萝卜', '红鼻子', '小草莓', '不戴鼻子', '小雪球鼻'];
  var MOUTHS = ['微笑', '大笑', '惊讶 O 型', '波浪嘴', '缺牙笑', '嘟嘴', '小虎牙'];
  var HATS = ['圣诞帽', '礼帽', '毛线帽', '小水桶', '皇冠', '鹿角', '不戴帽子', '贝雷帽', '雪花发箍'];
  var SCARFS = ['不戴围巾', '红围巾', '绿围巾', '蓝围巾', '黄围巾', '粉围巾', '紫围巾', '橙围巾'];
  var ARMS = ['树枝手', '连指手套', '不伸手'];
  var BUTTONS = [0, 1, 2, 3];
  var EXTRAS = ['无', '头顶小鸟', '小礼物', '小扫帚', '气球', '小姜饼人', '雪花光环'];
  var BROWS = ['无眉毛', '温柔眉', '浓眉', '俏皮挑眉', '雪花眉'];
  var BLUSH = ['自然腮红', '粉嫩腮红', '桃心腮红', '小雀斑', '不涂腮红'];
  var GLASSES = ['不戴眼镜', '圆框眼镜', '方框眼镜', '单片眼镜', '星星墨镜'];
  var HAIR = ['无发型', '呆毛', '卷卷刘海', '中分刘海', '小啾啾'];
  var SCARFACC = ['无', '小铃铛', '雪花扣', '蝴蝶结', '星星别针'];
  var BROOCH = ['无', '雪花胸针', '圣诞果', '小爱心', '星星徽章'];

  var SCARF_COLORS = ['', '#e34b4b', '#4fae7a', '#5b8fd9', '#f2c14e', '#f28ba3', '#a67bd9', '#f2995b'];
  var SCARF_DARK = ['', '#b53a3a', '#3a8f61', '#4076bd', '#d1a032', '#d4657d', '#8359b8', '#cc7640'];

  function num(v, max) { v = Number(v); if (!(v >= 0)) v = 0; return Math.min(max, Math.floor(v)); }

  function norm(cfg) {
    var c = cfg || {};
    return {
      e: num(c.e, EYES.length - 1), n: num(c.n, NOSES.length - 1), m: num(c.m, MOUTHS.length - 1),
      h: num(c.h, HATS.length - 1), s: num(c.s, SCARFS.length - 1), a: num(c.a, ARMS.length - 1),
      b: num(c.b, 3), x: num(c.x, EXTRAS.length - 1),
      br: num(c.br, BROWS.length - 1), bl: num(c.bl, BLUSH.length - 1), gl: num(c.gl, GLASSES.length - 1),
      hr: num(c.hr, HAIR.length - 1), sk: num(c.sk, SCARFACC.length - 1), pin: num(c.pin, BROOCH.length - 1)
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

  // 小爱心（s 为半宽量级）
  function heartPath(ctx, cx, cy, s) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + s * 0.9);
    ctx.bezierCurveTo(cx - s * 1.4, cy - s * 0.1, cx - s * 0.65, cy - s * 1.15, cx, cy - s * 0.35);
    ctx.bezierCurveTo(cx + s * 0.65, cy - s * 1.15, cx + s * 1.4, cy - s * 0.1, cx, cy + s * 0.9);
    ctx.closePath();
  }

  // 六角小雪花（描边）
  function snowflake(ctx, cx, cy, r, color, lw) {
    ctx.save();
    ctx.strokeStyle = color || '#dff1ff';
    ctx.lineWidth = lw || 1.1;
    ctx.lineCap = 'round';
    for (var i = 0; i < 6; i++) {
      var a = i * Math.PI / 3;
      var ex = cx + Math.cos(a) * r, ey = cy + Math.sin(a) * r;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();
      var bx = cx + Math.cos(a) * r * 0.62, by = cy + Math.sin(a) * r * 0.62;
      var a1 = a + Math.PI * 0.22, a2 = a - Math.PI * 0.22;
      ctx.beginPath();
      ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a1) * r * 0.3, by + Math.sin(a1) * r * 0.3);
      ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a2) * r * 0.3, by + Math.sin(a2) * r * 0.3);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSnowman(canvas, cfg, pose) {
    if (!canvas || !canvas.getContext) return;
    var c = norm(cfg);
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var k = canvas.width / WIDTH;
    ctx.setTransform(k, 0, 0, k, 0, 0);

    // ── 地面柔和阴影 ──────────────────────────────────────────────────────
    var gsh = ctx.createRadialGradient(60, 156, 4, 60, 156, 52);
    gsh.addColorStop(0, 'rgba(110,165,210,.5)');
    gsh.addColorStop(0.55, 'rgba(140,190,225,.26)');
    gsh.addColorStop(1, 'rgba(140,190,225,0)');
    ctx.fillStyle = gsh;
    ctx.beginPath(); ctx.ellipse(60, 156, 52, 7.5, 0, 0, Math.PI * 2); ctx.fill();

    // ── 手臂（在身体后面） ────────────────────────────────────────────────
    if (c.a !== 2) {
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      // 落地柔影
      ctx.strokeStyle = 'rgba(90,130,165,.2)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(36, 82.4); ctx.lineTo(12, 70.4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(84, 81.4); ctx.lineTo(108, 66.4); ctx.stroke();
      ctx.strokeStyle = '#7a5236'; ctx.lineWidth = 3.2;
      // 左手
      ctx.beginPath(); ctx.moveTo(37, 80); ctx.lineTo(12, 68); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(22, 73); ctx.lineTo(17, 63); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(17, 68.6); ctx.lineTo(9.4, 65.4); ctx.stroke();
      // 右手
      ctx.beginPath(); ctx.moveTo(83, 79); ctx.lineTo(108, 64); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(98, 69); ctx.lineTo(103, 59); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(102.4, 66.4); ctx.lineTo(111, 61.4); ctx.stroke();
      // 高光
      ctx.strokeStyle = 'rgba(214,170,128,.6)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(34, 78.8); ctx.lineTo(20, 72.4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(86, 77.8); ctx.lineTo(102, 68.8); ctx.stroke();
      if (c.a === 1) {
        // 连指手套：渐变 + 高光
        [[10, 67], [110, 63]].forEach(function (p) {
          ctx.fillStyle = 'rgba(90,130,165,.25)';
          ctx.beginPath(); ctx.arc(p[0], p[1] + 1, 6.4, 0, Math.PI * 2); ctx.fill();
          var mg = ctx.createRadialGradient(p[0] - 2, p[1] - 2.2, 0.5, p[0], p[1], 6.4);
          mg.addColorStop(0, '#f06a6a'); mg.addColorStop(0.65, '#e34b4b'); mg.addColorStop(1, '#b93a3a');
          ctx.fillStyle = mg;
          ctx.beginPath(); ctx.arc(p[0], p[1], 6, 0, Math.PI * 2); ctx.fill();
          // 手套拇指
          ctx.beginPath(); ctx.ellipse(p[0] + (p[0] < 60 ? -4.4 : 4.4), p[1] - 3.4, 2.2, 3.2, p[0] < 60 ? 0.6 : -0.6, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffe4a8';
          ctx.beginPath(); ctx.arc(p[0], p[1] + 0.2, 2.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.4)';
          ctx.beginPath(); ctx.arc(p[0] - 2.2, p[1] - 2.6, 1.3, 0, Math.PI * 2); ctx.fill();
        });
      }
      ctx.restore();
    }

    // ── 三个雪球（柔和渐变 + 接触阴影 + 雪面颗粒） ──────────────────────────
    function ball(cx, cy, r) {
      var gr = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.42, r * 0.08, cx, cy, r);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, '#f6fbfe'); gr.addColorStop(0.82, '#deedf9'); gr.addColorStop(1, '#bdd6e9');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();

      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
      // 底部环境阴影
      var sh = ctx.createLinearGradient(0, cy + r * 0.08, 0, cy + r);
      sh.addColorStop(0, 'rgba(130,175,215,0)');
      sh.addColorStop(1, 'rgba(105,155,200,.45)');
      ctx.fillStyle = sh;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      // 左上柔光
      var hi = ctx.createRadialGradient(cx - r * 0.36, cy - r * 0.44, 0, cx - r * 0.36, cy - r * 0.44, r * 0.62);
      hi.addColorStop(0, 'rgba(255,255,255,.95)');
      hi.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = hi;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.restore();

      ctx.strokeStyle = 'rgba(150,195,225,.6)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();

      // 雪面小颗粒（固定位置，重绘不闪烁）
      ctx.fillStyle = 'rgba(255,255,255,.8)';
      var dots = [[-0.45, 0.28], [0.3, 0.52], [0.5, -0.1], [-0.2, 0.62], [-0.6, -0.1]];
      for (var di = 0; di < dots.length; di++) {
        ctx.beginPath();
        ctx.arc(cx + dots[di][0] * r, cy + dots[di][1] * r, r * (0.018 + (di % 3) * 0.006), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ball(60, 122, 36);

    // 中球压在下球上的软阴影
    ctx.fillStyle = 'rgba(95,145,190,.24)';
    ctx.beginPath(); ctx.ellipse(60, 80, 21, 6, 0, 0, Math.PI * 2); ctx.fill();

    ball(60, 78, 25);

    // 头压在中球上的软阴影
    ctx.fillStyle = 'rgba(95,145,190,.22)';
    ctx.beginPath(); ctx.ellipse(60, 40, 15.5, 4.4, 0, 0, Math.PI * 2); ctx.fill();

    ball(60, 38, 19);

    // ── 纽扣（渐变 + 投影 + 扣眼） ────────────────────────────────────────
    for (var i = 0; i < c.b; i++) {
      var by = 68 + i * 10.5;
      ctx.fillStyle = 'rgba(85,125,165,.3)';
      ctx.beginPath(); ctx.arc(60, by + 0.9, 2.9, 0, Math.PI * 2); ctx.fill();
      var bg = ctx.createRadialGradient(59.2, by - 1, 0.2, 60, by, 2.8);
      bg.addColorStop(0, '#60768a'); bg.addColorStop(0.55, '#3c4d5d'); bg.addColorStop(1, '#24313d');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(60, by, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.62)';
      ctx.beginPath(); ctx.arc(59.1, by - 0.9, 0.7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(12,22,32,.6)';
      ctx.beginPath(); ctx.arc(59.25, by + 0.1, 0.42, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(60.75, by + 0.1, 0.42, 0, Math.PI * 2); ctx.fill();
    }

    // ── 腮红（bl：0 自然=旧外观，1 粉嫩，2 桃心，3 小雀斑，4 不涂） ─────────
    function softBlush(cx, cy, rx, ry, rgb, alpha) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      var bgr = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      bgr.addColorStop(0, 'rgba(' + rgb + ',' + alpha + ')');
      bgr.addColorStop(0.6, 'rgba(' + rgb + ',' + (alpha * 0.55) + ')');
      bgr.addColorStop(1, 'rgba(' + rgb + ',0)');
      ctx.fillStyle = bgr;
      ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (c.bl === 0) {
      softBlush(47, 43, 5.6, 3.9, '247,150,150', 0.62);
      softBlush(73, 43, 5.6, 3.9, '247,150,150', 0.62);
    } else if (c.bl === 1) {
      softBlush(46.4, 43.2, 6.4, 4.6, '242,116,142', 0.78);
      softBlush(73.6, 43.2, 6.4, 4.6, '242,116,142', 0.78);
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.beginPath(); ctx.arc(44.8, 41.8, 0.7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(72, 41.8, 0.7, 0, Math.PI * 2); ctx.fill();
    } else if (c.bl === 2) {
      softBlush(46.5, 43, 5.2, 3.8, '247,150,150', 0.4);
      softBlush(73.5, 43, 5.2, 3.8, '247,150,150', 0.4);
      ctx.fillStyle = 'rgba(240,120,145,.88)';
      heartPath(ctx, 46.5, 43, 2.7); ctx.fill();
      heartPath(ctx, 73.5, 43, 2.7); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.beginPath(); ctx.arc(45.6, 42.1, 0.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(72.6, 42.1, 0.6, 0, Math.PI * 2); ctx.fill();
    } else if (c.bl === 3) {
      softBlush(47, 43, 5.2, 3.8, '247,150,150', 0.48);
      softBlush(73, 43, 5.2, 3.8, '247,150,150', 0.48);
      ctx.fillStyle = 'rgba(190,120,90,.62)';
      var frk = [[44, 41.4], [46.4, 40.6], [48.8, 41.2], [44.8, 44.2], [47.2, 43.8], [76, 41.4], [73.6, 40.6], [71.2, 41.2], [75.2, 44.2], [72.8, 43.8]];
      for (var fi = 0; fi < frk.length; fi++) {
        ctx.beginPath(); ctx.arc(frk[fi][0], frk[fi][1], 0.55, 0, Math.PI * 2); ctx.fill();
      }
    }
    // c.bl === 4：不涂腮红

    // ── 眉毛（br：0 无，1 温柔，2 浓眉，3 俏皮挑眉，4 雪花眉） ──────────────
    if (c.br > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      if (c.br === 1) {
        ctx.strokeStyle = 'rgba(110,74,52,.88)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(53, 32.8, 3.2, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
        ctx.beginPath(); ctx.arc(67, 32.8, 3.2, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      } else if (c.br === 2) {
        ctx.strokeStyle = '#5b3d2a'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(49, 31.4); ctx.lineTo(56, 30.2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(71, 31.4); ctx.lineTo(64, 30.2); ctx.stroke();
      } else if (c.br === 3) {
        ctx.strokeStyle = '#5b3d2a'; ctx.lineWidth = 1.9;
        ctx.beginPath(); ctx.moveTo(49.6, 31.4); ctx.quadraticCurveTo(53, 29.4, 56.2, 31); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(63.2, 29.6); ctx.quadraticCurveTo(67, 28.4, 70.8, 30.8); ctx.stroke();
      } else {
        ctx.globalAlpha = 0.9;
        snowflake(ctx, 53, 30.8, 2.6, '#8fc3ea', 0.9);
        snowflake(ctx, 67, 30.8, 2.6, '#8fc3ea', 0.9);
      }
      ctx.restore();
    }

    // ── 眼睛（头中心 60,38；眼睛 y=35） ────────────────────────────────────
    var ey = 35;
    ctx.strokeStyle = '#22303c'; ctx.fillStyle = '#22303c'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    if (pose && pose.blink && c.e !== 4) {
      // V1.8.7：眨眼（雪人灵性动画调用；墨镜眼不画闭眼）
      [-7, 7].forEach(function (dx) {
        ctx.beginPath(); ctx.arc(60 + dx, ey + 1.4, 3.2, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      });
    } else if (c.e === 0) {
      [-7, 7].forEach(function (dx) {
        ctx.fillStyle = 'rgba(100,140,180,.25)';
        ctx.beginPath(); ctx.arc(60 + dx, ey + 0.8, 2.6, 0, Math.PI * 2); ctx.fill();
        var eg = ctx.createRadialGradient(60 + dx - 0.8, ey - 0.9, 0.2, 60 + dx, ey, 2.6);
        eg.addColorStop(0, '#4a5c6c'); eg.addColorStop(1, '#1c2833');
        ctx.fillStyle = eg;
        ctx.beginPath(); ctx.arc(60 + dx, ey, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(60 + dx - 0.8, ey - 0.9, 0.9, 0, Math.PI * 2); ctx.fill();
      });
    } else if (c.e === 1) {
      [-7, 7].forEach(function (dx) {
        ctx.fillStyle = 'rgba(255,190,80,.35)';
        ctx.beginPath(); ctx.arc(60 + dx, ey, 5.4, 0, Math.PI * 2); ctx.fill();
        var sg2 = ctx.createRadialGradient(60 + dx - 0.6, ey - 0.8, 0.2, 60 + dx, ey, 4.4);
        sg2.addColorStop(0, '#fff3b0'); sg2.addColorStop(1, '#ffc94d');
        ctx.fillStyle = sg2;
        star(ctx, 60 + dx, ey, 4.2, 0.45); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(60 + dx - 1, ey - 1, 0.7, 0, Math.PI * 2); ctx.fill();
      });
    } else if (c.e === 2) {
      [-7, 7].forEach(function (dx) {
        ctx.fillStyle = 'rgba(100,140,180,.25)';
        ctx.beginPath(); ctx.arc(60 + dx, ey + 0.7, 3.8, 0, Math.PI * 2); ctx.fill();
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
    } else if (c.e === 4) {
      // 墨镜
      ctx.fillStyle = 'rgba(34,48,60,.9)';
      if (ctx.roundRect) {
        ctx.beginPath(); ctx.roundRect(46, 30, 28, 10, 4); ctx.fill();
      } else { ctx.rect(46, 30, 28, 10); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.fillRect(50, 32, 7, 2);
      ctx.fillRect(63, 32, 7, 2);
      ctx.fillStyle = '#22303c'; ctx.fillRect(56.5, 33, 7, 2.5);
      ctx.fillStyle = 'rgba(120,190,240,.35)';
      ctx.beginPath(); ctx.ellipse(51.5, 38, 4, 1.2, -0.15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(68.5, 38, 4, 1.2, -0.15, 0, Math.PI * 2); ctx.fill();
    } else if (c.e === 5) {
      // 俏皮眨眼：左眼睁开，右眼弯弯
      ctx.fillStyle = 'rgba(100,140,180,.25)';
      ctx.beginPath(); ctx.arc(53, ey + 0.8, 2.6, 0, Math.PI * 2); ctx.fill();
      var wg = ctx.createRadialGradient(52.2, ey - 0.9, 0.2, 53, ey, 2.6);
      wg.addColorStop(0, '#4a5c6c'); wg.addColorStop(1, '#1c2833');
      ctx.fillStyle = wg;
      ctx.beginPath(); ctx.arc(53, ey, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(52.2, ey - 0.9, 0.9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#22303c'; ctx.lineWidth = 2.3;
      ctx.beginPath(); ctx.arc(67, ey + 1.8, 3.5, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
      // 小睫毛
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(70.8, ey - 0.2); ctx.lineTo(72.4, ey - 1.4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(68.4, ey - 1.4); ctx.lineTo(68.8, ey - 3); ctx.stroke();
    } else if (c.e === 6) {
      // 爱心眼
      [-7, 7].forEach(function (dx) {
        var hx = 60 + dx, hy = ey + 0.4;
        ctx.fillStyle = 'rgba(240,110,140,.28)';
        heartPath(ctx, hx, hy, 4.6); ctx.fill();
        var hg = ctx.createRadialGradient(hx - 0.9, hy - 1, 0.2, hx, hy, 4);
        hg.addColorStop(0, '#ff9fb1'); hg.addColorStop(0.6, '#ec5d7b'); hg.addColorStop(1, '#c93a5c');
        ctx.fillStyle = hg;
        heartPath(ctx, hx, hy, 3.7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.75)';
        ctx.beginPath(); ctx.arc(hx - 1.2, hy - 1.1, 0.75, 0, Math.PI * 2); ctx.fill();
      });
    }

    // ── 眼镜（gl：0 无，1 圆框，2 方框，3 单片，4 星星墨镜） ────────────────
    if (c.gl > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      if (c.gl === 1) {
        ctx.strokeStyle = '#3b2e2a'; ctx.lineWidth = 1.7;
        ctx.beginPath(); ctx.arc(53, 35.4, 6.3, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(67, 35.4, 6.3, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(59.3, 34.6); ctx.quadraticCurveTo(60, 33.4, 60.7, 34.6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(46.8, 34.6); ctx.lineTo(42.8, 33.6); ctx.moveTo(73.2, 34.6); ctx.lineTo(77.2, 33.6); ctx.stroke();
        // 镜片柔光
        ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(53, 35.4, 4.4, Math.PI * 1.12, Math.PI * 1.45); ctx.stroke();
        ctx.beginPath(); ctx.arc(67, 35.4, 4.4, Math.PI * 1.12, Math.PI * 1.45); ctx.stroke();
      } else if (c.gl === 2) {
        ctx.strokeStyle = '#3b2e2a'; ctx.lineWidth = 1.7;
        [46.8, 60.6].forEach(function (fx) {
          if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(fx, 29.8, 12.6, 11.2, 3); ctx.stroke(); }
          else ctx.strokeRect(fx, 29.8, 12.6, 11.2);
        });
        ctx.beginPath(); ctx.moveTo(59.4, 34.2); ctx.lineTo(60.6, 34.2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(46.8, 34.2); ctx.lineTo(42.8, 33.4); ctx.moveTo(73.2, 34.2); ctx.lineTo(77.2, 33.4); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(49, 33); ctx.lineTo(52, 32.4); ctx.moveTo(62.8, 33); ctx.lineTo(65.8, 32.4); ctx.stroke();
      } else if (c.gl === 3) {
        // 单片眼镜（右眼）+ 细金链
        ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 1.9;
        ctx.beginPath(); ctx.arc(67, 35.6, 7, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(67, 35.6, 5.1, Math.PI * 1.08, Math.PI * 1.42); ctx.stroke();
        ctx.strokeStyle = 'rgba(217,164,65,.85)'; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.moveTo(72.6, 41.2); ctx.quadraticCurveTo(78, 49, 72, 58); ctx.stroke();
        ctx.fillStyle = '#d9a441';
        ctx.beginPath(); ctx.arc(72.8, 41.4, 1.1, 0, Math.PI * 2); ctx.fill();
      } else {
        // 星星墨镜
        ctx.fillStyle = 'rgba(34,48,60,.92)';
        if (ctx.roundRect) {
          ctx.beginPath(); ctx.roundRect(46.4, 29.8, 12.6, 10.6, 4); ctx.fill();
          ctx.beginPath(); ctx.roundRect(61, 29.8, 12.6, 10.6, 4); ctx.fill();
        } else { ctx.fillRect(46.4, 29.8, 12.6, 10.6); ctx.fillRect(61, 29.8, 12.6, 10.6); }
        ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(59, 34.2); ctx.lineTo(61, 34.2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(46.4, 33.6); ctx.lineTo(42.8, 32.6); ctx.moveTo(73.6, 33.6); ctx.lineTo(77.2, 32.6); ctx.stroke();
        ctx.fillStyle = '#ffe08a';
        star(ctx, 64.4, 32.8, 2.3, 0.45); ctx.fill();
        star(ctx, 51, 32.8, 1.6, 0.45); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.38)';
        ctx.beginPath(); ctx.ellipse(68.8, 38.2, 2.8, 1, -0.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(54, 38, 2.4, 0.9, -0.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // ── 鼻子（n：0 胡萝卜，1 红鼻子，2 小草莓，3 不戴，4 小雪球鼻） ──────────
    if (c.n === 0) {
      ctx.fillStyle = 'rgba(120,165,205,.25)';
      ctx.beginPath(); ctx.moveTo(60, 42.4); ctx.lineTo(78, 47); ctx.lineTo(60, 51); ctx.closePath(); ctx.fill();
      var ng1 = ctx.createLinearGradient(60, 40, 78, 46);
      ng1.addColorStop(0, '#ffc06a'); ng1.addColorStop(0.6, '#f4a23c'); ng1.addColorStop(1, '#e0842a');
      ctx.fillStyle = ng1;
      ctx.beginPath(); ctx.moveTo(60, 40); ctx.lineTo(78, 45); ctx.lineTo(60, 49); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(180,110,30,.55)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(66, 42.5); ctx.lineTo(65, 46.2); ctx.moveTo(70.6, 43.8); ctx.lineTo(69.8, 46.4); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(61.2, 41.4); ctx.lineTo(72.6, 44.2); ctx.stroke();
    } else if (c.n === 1) {
      ctx.fillStyle = 'rgba(100,140,180,.28)';
      ctx.beginPath(); ctx.arc(62, 43.8, 3.8, 0, Math.PI * 2); ctx.fill();
      var rng = ctx.createRadialGradient(61, 41.9, 0.4, 62, 43, 3.7);
      rng.addColorStop(0, '#ff8d8d'); rng.addColorStop(0.6, '#e34b4b'); rng.addColorStop(1, '#b63434');
      ctx.fillStyle = rng;
      ctx.beginPath(); ctx.arc(62, 43, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.beginPath(); ctx.arc(61, 42, 1.1, 0, Math.PI * 2); ctx.fill();
    } else if (c.n === 2) {
      ctx.fillStyle = 'rgba(100,140,180,.25)';
      ctx.beginPath(); ctx.moveTo(62, 39.6); ctx.quadraticCurveTo(69.4, 44.6, 62, 49); ctx.quadraticCurveTo(55.4, 44.6, 62, 39.6); ctx.fill();
      var sng = ctx.createLinearGradient(57, 39, 66, 48);
      sng.addColorStop(0, '#ff8a8a'); sng.addColorStop(1, '#d93f3f');
      ctx.fillStyle = sng;
      ctx.beginPath(); ctx.moveTo(62, 38); ctx.quadraticCurveTo(69, 43, 62, 47.5); ctx.quadraticCurveTo(55, 43, 62, 38); ctx.fill();
      ctx.fillStyle = '#4fae7a';
      ctx.beginPath(); ctx.moveTo(62, 40.4); ctx.lineTo(56, 39.6); ctx.lineTo(58.4, 37.2); ctx.lineTo(62, 38.6); ctx.lineTo(65.6, 37.2); ctx.lineTo(68, 39.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6fcb95';
      ctx.beginPath(); ctx.moveTo(58.4, 37.2); ctx.lineTo(62, 38.6); ctx.lineTo(59.6, 39); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe4a8';
      ctx.fillRect(60.7, 41.6, 0.8, 0.8); ctx.fillRect(63, 43, 0.8, 0.8); ctx.fillRect(61.2, 44.6, 0.8, 0.8);
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.beginPath(); ctx.ellipse(59.6, 42.4, 0.9, 1.6, 0.3, 0, Math.PI * 2); ctx.fill();
    } else if (c.n === 4) {
      // 小雪球鼻
      ctx.fillStyle = 'rgba(100,145,190,.32)';
      ctx.beginPath(); ctx.arc(63, 45.4, 4, 0, Math.PI * 2); ctx.fill();
      var nsg = ctx.createRadialGradient(61.4, 42.6, 0.4, 63, 44.2, 4.3);
      nsg.addColorStop(0, '#ffffff'); nsg.addColorStop(0.6, '#eaf6fe'); nsg.addColorStop(1, '#a6c9e3');
      ctx.fillStyle = nsg;
      ctx.beginPath(); ctx.arc(63, 44.2, 4.1, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(135,182,220,.65)'; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.arc(63, 44.2, 4.1, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.88)';
      ctx.beginPath(); ctx.arc(61.7, 42.8, 1.1, 0, Math.PI * 2); ctx.fill();
    }

    // ── 嘴（整体上移 4.5，避免被围巾盖住） ─────────────────────────────────
    ctx.save(); ctx.translate(0, -4.5);
    ctx.strokeStyle = '#22303c'; ctx.fillStyle = '#22303c'; ctx.lineWidth = 2.1; ctx.lineCap = 'round';
    if (c.m === 0) {
      ctx.beginPath(); ctx.arc(60, 49, 7, Math.PI * 0.18, Math.PI * 0.82); ctx.stroke();
    } else if (c.m === 1) {
      ctx.fillStyle = '#5a2a33';
      ctx.beginPath(); ctx.arc(60, 50, 7.5, 0, Math.PI); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f28ba3';
      ctx.beginPath(); ctx.arc(60, 53, 3.5, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillRect(53.6, 50, 5.2, 2.1);
    } else if (c.m === 2) {
      ctx.strokeStyle = '#22303c'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(60, 52.5, 2.6, 3.4, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (c.m === 3) {
      ctx.beginPath(); ctx.moveTo(52, 51); ctx.quadraticCurveTo(55.5, 47, 58, 51); ctx.quadraticCurveTo(60.5, 55, 63, 51); ctx.quadraticCurveTo(65.5, 47, 68, 51); ctx.stroke();
    } else if (c.m === 4) {
      ctx.beginPath(); ctx.arc(60, 48, 8, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillRect(59, 51.5, 4, 4.2);
      ctx.strokeStyle = '#22303c'; ctx.lineWidth = 1.2; ctx.strokeRect(59, 51.5, 4, 4.2);
    } else if (c.m === 5) {
      // 嘟嘴
      ctx.fillStyle = '#e8738c';
      ctx.beginPath(); ctx.ellipse(60, 49.4, 2.7, 2.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(120,50,66,.75)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(60, 49.4, 2.7, 2.2, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.65)';
      ctx.beginPath(); ctx.arc(59.2, 48.5, 0.7, 0, Math.PI * 2); ctx.fill();
    } else if (c.m === 6) {
      // 小虎牙
      ctx.beginPath(); ctx.arc(60, 49, 7.2, Math.PI * 0.16, Math.PI * 0.84); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(62.6, 54.3); ctx.lineTo(65.4, 54.6); ctx.lineTo(64, 51.2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(34,48,60,.85)'; ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(62.6, 54.3); ctx.lineTo(65.4, 54.6); ctx.lineTo(64, 51.2); ctx.closePath(); ctx.stroke();
    }
    ctx.restore();

    // ── 围巾（脖子）：头中心 38 r19 → 下缘 57；中球中心 78 r25 → 上缘 53 ─────
    if (c.s > 0) {
      var sc = SCARF_COLORS[c.s] || SCARF_COLORS[1], scd = SCARF_DARK[c.s] || SCARF_DARK[1];
      // 脖子一圈的柔和投影
      ctx.fillStyle = 'rgba(90,135,175,.25)';
      ctx.beginPath(); ctx.ellipse(60, 62.6, 20, 4.2, 0, 0, Math.PI * 2); ctx.fill();
      // 主体渐变
      var sg = ctx.createLinearGradient(0, 52, 0, 62);
      sg.addColorStop(0, sc); sg.addColorStop(0.55, sc); sg.addColorStop(1, scd);
      ctx.fillStyle = sg;
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(41, 52, 38, 9.5, 4.5); ctx.fill(); }
      else ctx.fillRect(41, 52, 38, 9.5);
      // 尾巴（渐变 + 条纹 + 流苏）
      var tg = ctx.createLinearGradient(64, 59, 78, 82);
      tg.addColorStop(0, sc); tg.addColorStop(1, scd);
      ctx.fillStyle = tg;
      ctx.beginPath(); ctx.moveTo(69, 59); ctx.quadraticCurveTo(78, 66, 75, 80); ctx.lineTo(66, 82); ctx.quadraticCurveTo(71, 68, 63, 60); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      for (var q = 0; q < 4; q++) ctx.fillRect(44 + q * 9, 53.5, 2.4, 6.5);
      ctx.fillStyle = scd;
      ctx.fillRect(67.6, 69.6, 8.6, 2.2);
      ctx.fillRect(66.4, 76.2, 9.6, 2.2);
      ctx.strokeStyle = scd; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
      for (var fr2 = 0; fr2 < 4; fr2++) {
        ctx.beginPath(); ctx.moveTo(67 + fr2 * 2.4, 81.4); ctx.lineTo(66.4 + fr2 * 2.4, 84.8); ctx.stroke();
      }
      // 高光
      ctx.fillStyle = 'rgba(255,255,255,.24)';
      ctx.beginPath(); ctx.ellipse(50, 54.6, 7, 1.5, -0.05, 0, Math.PI * 2); ctx.fill();
    }

    // ── 围巾配饰（sk，仅 s>0 时绘制） ──────────────────────────────────────
    if (c.s > 0 && c.sk > 0) {
      ctx.save();
      if (c.sk === 1) { // 小铃铛
        ctx.fillStyle = 'rgba(90,135,175,.28)';
        ctx.beginPath(); ctx.arc(57, 62, 3.5, 0, Math.PI * 2); ctx.fill();
        var blg = ctx.createRadialGradient(56, 60.2, 0.3, 57, 61.4, 3.5);
        blg.addColorStop(0, '#fff0b8'); blg.addColorStop(0.5, '#f2c14e'); blg.addColorStop(1, '#c08a1f');
        ctx.fillStyle = blg;
        ctx.beginPath(); ctx.arc(57, 61.4, 3.3, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#a9751b'; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.arc(57, 61.4, 3.3, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(57, 61.8); ctx.lineTo(57, 64.4); ctx.stroke();
        ctx.fillStyle = '#c08a1f'; ctx.beginPath(); ctx.arc(57, 65.2, 1, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.78)'; ctx.beginPath(); ctx.arc(56, 60.2, 0.9, 0, Math.PI * 2); ctx.fill();
      } else if (c.sk === 2) { // 雪花扣
        ctx.fillStyle = 'rgba(54,95,135,.35)';
        ctx.beginPath(); ctx.arc(60, 57.2, 4.3, 0, Math.PI * 2); ctx.fill();
        var wsg = ctx.createRadialGradient(58.8, 55, 0.3, 60, 56.4, 4.2);
        wsg.addColorStop(0, '#ffffff'); wsg.addColorStop(1, '#cfe8fb');
        ctx.fillStyle = wsg;
        ctx.beginPath(); ctx.arc(60, 56.4, 4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(110,160,205,.8)'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.arc(60, 56.4, 4, 0, Math.PI * 2); ctx.stroke();
        snowflake(ctx, 60, 56.4, 3, '#5f98c9', 0.9);
      } else if (c.sk === 3) { // 蝴蝶结
        ctx.fillStyle = 'rgba(90,135,175,.22)';
        ctx.beginPath(); ctx.ellipse(60, 58.6, 9, 2.2, 0, 0, Math.PI * 2); ctx.fill();
        var bowg = ctx.createLinearGradient(50, 52, 70, 61);
        bowg.addColorStop(0, '#fff2cf'); bowg.addColorStop(1, '#f0cf85');
        ctx.fillStyle = bowg;
        ctx.beginPath(); ctx.moveTo(60, 56.8); ctx.quadraticCurveTo(53.4, 51.8, 50.8, 56); ctx.quadraticCurveTo(52, 60.6, 60, 56.8); ctx.fill();
        ctx.beginPath(); ctx.moveTo(60, 56.8); ctx.quadraticCurveTo(66.6, 51.8, 69.2, 56); ctx.quadraticCurveTo(68, 60.6, 60, 56.8); ctx.fill();
        ctx.strokeStyle = 'rgba(185,140,60,.55)'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.moveTo(60, 56.8); ctx.quadraticCurveTo(53.4, 51.8, 50.8, 56); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(60, 56.8); ctx.quadraticCurveTo(66.6, 51.8, 69.2, 56); ctx.stroke();
        ctx.fillStyle = '#e6b96a';
        ctx.beginPath(); ctx.arc(60, 56.8, 2.1, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.6)';
        ctx.beginPath(); ctx.arc(59.3, 56.1, 0.7, 0, Math.PI * 2); ctx.fill();
      } else if (c.sk === 4) { // 星星别针
        ctx.fillStyle = 'rgba(90,135,175,.3)';
        star(ctx, 60, 57.2, 4.5, 0.45); ctx.fill();
        var stg = ctx.createLinearGradient(56, 52, 64, 60);
        stg.addColorStop(0, '#fff0b8'); stg.addColorStop(1, '#e0a83a');
        ctx.fillStyle = stg;
        star(ctx, 60, 56.4, 4.2, 0.45); ctx.fill();
        ctx.strokeStyle = '#b98a25'; ctx.lineWidth = 0.8;
        star(ctx, 60, 56.4, 4.2, 0.45); ctx.stroke();
        ctx.fillStyle = '#fff7dc';
        star(ctx, 60, 56.4, 1.5, 0.45); ctx.fill();
      }
      ctx.restore();
    }

    // ── 胸针 / 胸前配饰（pin，画在左侧胸口，避开纽扣与围巾尾巴） ───────────
    if (c.pin > 0) {
      ctx.save();
      if (c.pin === 1) { // 雪花胸针
        ctx.fillStyle = 'rgba(70,110,150,.35)';
        ctx.beginPath(); ctx.arc(48.5, 75, 4.9, 0, Math.PI * 2); ctx.fill();
        var pg = ctx.createRadialGradient(47.4, 73.2, 0.3, 48.5, 74, 4.4);
        pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.65, '#dcefff'); pg.addColorStop(1, '#9ec6e6');
        ctx.fillStyle = pg;
        ctx.beginPath(); ctx.arc(48.5, 74, 4.4, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#5f95c2'; ctx.lineWidth = 0.8;
        ctx.beginPath(); ctx.arc(48.5, 74, 4.4, 0, Math.PI * 2); ctx.stroke();
        snowflake(ctx, 48.5, 74, 3.1, '#4f86b8', 0.85);
      } else if (c.pin === 2) { // 圣诞果（冬青）
        ctx.fillStyle = 'rgba(70,110,150,.28)';
        ctx.beginPath(); ctx.ellipse(48.5, 77, 6, 3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#3a8f61';
        ctx.beginPath(); ctx.ellipse(44.6, 72.2, 4, 1.9, -0.6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(52.2, 72.6, 4, 1.9, 0.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#5cb884';
        ctx.beginPath(); ctx.ellipse(44.2, 71.6, 2.4, 0.9, -0.6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(52.4, 72.1, 2.4, 0.9, 0.5, 0, Math.PI * 2); ctx.fill();
        var berries = [[46.6, 76], [50.4, 76.4], [48.5, 78.4]];
        for (var bi = 0; bi < berries.length; bi++) {
          var bx2 = berries[bi][0], by2 = berries[bi][1];
          ctx.fillStyle = 'rgba(70,110,150,.3)';
          ctx.beginPath(); ctx.arc(bx2, by2 + 0.8, 2.4, 0, Math.PI * 2); ctx.fill();
          var rg = ctx.createRadialGradient(bx2 - 0.7, by2 - 0.8, 0.2, bx2, by2, 2.3);
          rg.addColorStop(0, '#ff8a8a'); rg.addColorStop(0.6, '#e34b4b'); rg.addColorStop(1, '#b02f2f');
          ctx.fillStyle = rg;
          ctx.beginPath(); ctx.arc(bx2, by2, 2.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,.6)';
          ctx.beginPath(); ctx.arc(bx2 - 0.6, by2 - 0.7, 0.55, 0, Math.PI * 2); ctx.fill();
        }
      } else if (c.pin === 3) { // 小爱心
        ctx.fillStyle = 'rgba(70,110,150,.3)';
        heartPath(ctx, 48.5, 75.6, 4.2); ctx.fill();
        var hg2 = ctx.createLinearGradient(45, 70, 52, 79);
        hg2.addColorStop(0, '#ff8fa4'); hg2.addColorStop(1, '#d63f5f');
        ctx.fillStyle = hg2;
        heartPath(ctx, 48.5, 74.2, 4.4); ctx.fill();
        ctx.strokeStyle = 'rgba(170,45,72,.7)'; ctx.lineWidth = 0.8;
        heartPath(ctx, 48.5, 74.2, 4.4); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.7)';
        ctx.beginPath(); ctx.ellipse(47, 72.8, 1.1, 0.7, -0.5, 0, Math.PI * 2); ctx.fill();
      } else if (c.pin === 4) { // 星星徽章
        ctx.fillStyle = 'rgba(70,110,150,.3)';
        star(ctx, 48.5, 75, 5.2, 0.45); ctx.fill();
        var pstg = ctx.createLinearGradient(44, 70, 53, 79);
        pstg.addColorStop(0, '#ffe9a8'); pstg.addColorStop(1, '#e0a83a');
        ctx.fillStyle = pstg;
        star(ctx, 48.5, 74, 5, 0.45); ctx.fill();
        ctx.strokeStyle = '#b98a25'; ctx.lineWidth = 0.8;
        star(ctx, 48.5, 74, 5, 0.45); ctx.stroke();
        ctx.fillStyle = '#fff7dc';
        star(ctx, 48.5, 74, 1.9, 0.45); ctx.fill();
      }
      ctx.restore();
    }

    // ── 刘海类发型（hr=2 卷卷刘海 / hr=3 中分刘海）：画在帽子之前，从帽檐下露出 ──
    if (c.hr === 2 || c.hr === 3) {
      ctx.save();
      var hc = '#6d452a';
      if (c.hr === 2) {
        ctx.fillStyle = hc;
        ctx.beginPath();
        ctx.moveTo(44.6, 25.4);
        ctx.quadraticCurveTo(45.8, 20.4, 52.6, 21.8);
        ctx.quadraticCurveTo(55.2, 22.4, 57.4, 24.6);
        ctx.quadraticCurveTo(60, 20.8, 64.2, 22.4);
        ctx.quadraticCurveTo(68, 20.8, 71.6, 23.8);
        ctx.quadraticCurveTo(74.6, 21.8, 75.2, 25.6);
        ctx.quadraticCurveTo(72, 27.2, 68.2, 25.8);
        ctx.quadraticCurveTo(63.8, 28, 59.2, 26);
        ctx.quadraticCurveTo(55, 27.8, 51.2, 26);
        ctx.quadraticCurveTo(47.6, 27.4, 44.6, 25.4);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.14)';
        ctx.beginPath(); ctx.ellipse(53.6, 23.6, 4.6, 1.2, -0.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(65.8, 23.8, 4.6, 1.2, 0.2, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = hc;
        // 左半边
        ctx.beginPath(); ctx.moveTo(60, 21.6);
        ctx.quadraticCurveTo(52, 20.6, 44.8, 25.6);
        ctx.quadraticCurveTo(47.4, 28.4, 52.4, 27);
        ctx.quadraticCurveTo(56.2, 25.4, 59.6, 23.6);
        ctx.closePath(); ctx.fill();
        // 右半边
        ctx.beginPath(); ctx.moveTo(60, 21.6);
        ctx.quadraticCurveTo(68, 20.6, 75.2, 25.6);
        ctx.quadraticCurveTo(72.6, 28.4, 67.6, 27);
        ctx.quadraticCurveTo(63.8, 25.4, 60.4, 23.6);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.14)';
        ctx.beginPath(); ctx.ellipse(51.4, 24.4, 4.6, 1.2, -0.35, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(68.6, 24.4, 4.6, 1.2, 0.35, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#9a6a45';
        ctx.beginPath(); ctx.ellipse(60, 22.8, 0.8, 2, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // ── 帽子（h：0 圣诞帽 … 6 不戴帽子，7 贝雷帽，8 雪花发箍） ──────────────
    if (c.h === 0) { // 圣诞帽
      var hatg = ctx.createLinearGradient(42, 3, 80, 22);
      hatg.addColorStop(0, '#ec6262'); hatg.addColorStop(1, '#c73c3c');
      ctx.fillStyle = hatg;
      ctx.beginPath(); ctx.moveTo(42, 19); ctx.quadraticCurveTo(44, 2, 66, 3); ctx.quadraticCurveTo(76, 4, 80, 20); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(120,30,40,.25)';
      ctx.beginPath(); ctx.moveTo(70, 4.6); ctx.quadraticCurveTo(78, 8, 80, 20); ctx.lineTo(76, 20); ctx.quadraticCurveTo(74, 10, 68, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(39, 15, 42, 9, 4.5); ctx.fill(); } else ctx.fillRect(39, 15, 42, 9);
      var pomg = ctx.createRadialGradient(80, 4.4, 0.4, 82, 6, 5.6);
      pomg.addColorStop(0, '#ffffff'); pomg.addColorStop(1, '#dce9f5');
      ctx.fillStyle = pomg;
      ctx.beginPath(); ctx.arc(82, 6, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.4)';
      ctx.beginPath(); ctx.arc(54, 10, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(160,195,225,.35)';
      ctx.beginPath(); ctx.ellipse(60, 24.2, 20, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    } else if (c.h === 1) { // 礼帽
      var h1g = ctx.createLinearGradient(46, 2, 74, 20);
      h1g.addColorStop(0, '#3a4c60'); h1g.addColorStop(1, '#1f2c3a');
      ctx.fillStyle = h1g;
      ctx.beginPath(); ctx.ellipse(60, 19, 26, 4.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(46, 2, 28, 18);
      ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.fillRect(48.4, 3.4, 3, 14);
      var h1r = ctx.createLinearGradient(46, 13, 74, 17.5);
      h1r.addColorStop(0, '#ee5a5a'); h1r.addColorStop(1, '#c93c3c');
      ctx.fillStyle = h1r; ctx.fillRect(46, 13, 28, 4.5);
      ctx.fillStyle = '#f2c14e';
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(57, 12.4, 6, 5.6, 1.6); ctx.fill(); } else ctx.fillRect(57, 12.4, 6, 5.6);
    } else if (c.h === 2) { // 毛线帽
      var h2g = ctx.createLinearGradient(41, 0, 79, 18);
      h2g.addColorStop(0, '#63c08f'); h2g.addColorStop(1, '#3f9870');
      ctx.fillStyle = h2g;
      ctx.beginPath(); ctx.moveTo(41, 18); ctx.quadraticCurveTo(44, 0, 60, 0); ctx.quadraticCurveTo(76, 0, 79, 18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7fd0a8';
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(39, 14, 42, 9, 4); ctx.fill(); } else ctx.fillRect(39, 14, 42, 9);
      ctx.fillStyle = 'rgba(255,255,255,.25)';
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(42, 15.6, 12, 2.4, 1.2); ctx.fill(); } else ctx.fillRect(42, 15.6, 12, 2.4);
      var p2g = ctx.createRadialGradient(58.6, -0.8, 0.4, 60, 0.5, 5.2);
      p2g.addColorStop(0, '#fff5cf'); p2g.addColorStop(1, '#f2c66a');
      ctx.fillStyle = p2g;
      ctx.beginPath(); ctx.arc(60, 0.5, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.38)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(48, 4); ctx.lineTo(48, 15); ctx.moveTo(56, 1.5); ctx.lineTo(56, 15); ctx.moveTo(64, 1.5); ctx.lineTo(64, 15); ctx.moveTo(72, 4); ctx.lineTo(72, 15); ctx.stroke();
    } else if (c.h === 3) { // 小水桶
      var h3g = ctx.createLinearGradient(43, 0, 77, 19);
      h3g.addColorStop(0, '#b3bfcb'); h3g.addColorStop(1, '#8493a2');
      ctx.fillStyle = h3g;
      ctx.beginPath(); ctx.moveTo(43, 19); ctx.lineTo(47, -1); ctx.lineTo(73, -1); ctx.lineTo(77, 19); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#71808f'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(60, -1, 16, 0, Math.PI); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.38)'; ctx.fillRect(50, 2, 4, 15);
      ctx.fillStyle = '#6f7d8c'; ctx.fillRect(44, 12, 32, 2.5);
      ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(45.4, 8.4, 30, 1.4);
    } else if (c.h === 4) { // 皇冠
      var cg = ctx.createLinearGradient(43, 0, 78, 18);
      cg.addColorStop(0, '#ffe08a'); cg.addColorStop(0.6, '#f2c14e'); cg.addColorStop(1, '#d9a032');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(43, 18); ctx.lineTo(42, 5); ctx.lineTo(50, 12); ctx.lineTo(56, 0); ctx.lineTo(62, 11); ctx.lineTo(68, 1); ctx.lineTo(74, 12); ctx.lineTo(79, 5); ctx.lineTo(78, 18); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(170,120,30,.6)'; ctx.lineWidth = 0.9; ctx.stroke();
      ctx.fillStyle = '#e34b4b'; ctx.beginPath(); ctx.arc(60, 13, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.arc(59.2, 12.2, 0.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5b8fd9'; ctx.beginPath(); ctx.arc(50, 14, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(70, 14, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.arc(56, 1.6, 1.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(68, 2.4, 1.3, 0, Math.PI * 2); ctx.fill();
    } else if (c.h === 5) { // 鹿角
      ctx.save();
      ctx.strokeStyle = 'rgba(90,130,165,.22)'; ctx.lineWidth = 4.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(49, 23); ctx.quadraticCurveTo(45, 11, 39, 3.6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(73, 23); ctx.quadraticCurveTo(77, 11, 83, 3.6); ctx.stroke();
      ctx.strokeStyle = '#8a5433'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(48, 22); ctx.quadraticCurveTo(44, 10, 38, 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(44, 13); ctx.lineTo(36, 12); ctx.moveTo(46, 17); ctx.lineTo(38, 20); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(72, 22); ctx.quadraticCurveTo(76, 10, 82, 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(76, 13); ctx.lineTo(84, 12); ctx.moveTo(74, 17); ctx.lineTo(82, 20); ctx.stroke();
      ctx.strokeStyle = 'rgba(214,170,128,.6)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(47.2, 20); ctx.quadraticCurveTo(44, 11, 39.6, 5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(72.8, 20); ctx.quadraticCurveTo(76, 11, 80.4, 5); ctx.stroke();
      ctx.restore();
    } else if (c.h === 7) { // 贝雷帽
      ctx.save();
      ctx.translate(58, 11.5); ctx.rotate(-0.14);
      ctx.fillStyle = 'rgba(90,130,165,.25)';
      ctx.beginPath(); ctx.ellipse(0, 8, 22, 4.4, 0, 0, Math.PI * 2); ctx.fill();
      var bg2 = ctx.createLinearGradient(0, -11, 0, 9);
      bg2.addColorStop(0, '#c2637c'); bg2.addColorStop(1, '#8e3f56');
      ctx.fillStyle = bg2;
      ctx.beginPath(); ctx.ellipse(0, 0, 23, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#7a3348';
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(-19, 6, 37, 6.5, 3.2); ctx.fill(); } else ctx.fillRect(-19, 6, 37, 6.5);
      ctx.fillStyle = '#7a3348'; ctx.beginPath(); ctx.arc(2, -11, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.28)';
      ctx.beginPath(); ctx.ellipse(-8, -4.4, 10, 3, -0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.beginPath(); ctx.arc(1.2, -11.8, 0.7, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (c.h === 8) { // 雪花发箍
      ctx.save();
      ctx.strokeStyle = 'rgba(110,150,190,.32)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(60, 38.5, 20, Math.PI * 1.17, Math.PI * 1.83); ctx.stroke();
      var hbg = ctx.createLinearGradient(42, 20, 78, 20);
      hbg.addColorStop(0, '#cfe8fb'); hbg.addColorStop(0.5, '#ffffff'); hbg.addColorStop(1, '#b7d9f2');
      ctx.strokeStyle = hbg; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.arc(60, 38.5, 20, Math.PI * 1.16, Math.PI * 1.84); ctx.stroke();
      snowflake(ctx, 50.4, 21.2, 3.2, '#ffffff', 1.05);
      snowflake(ctx, 50.4, 21.2, 3.2, 'rgba(120,175,220,.5)', 0.5);
      snowflake(ctx, 69.6, 21.2, 3.2, '#ffffff', 1.05);
      snowflake(ctx, 69.6, 21.2, 3.2, 'rgba(120,175,220,.5)', 0.5);
      var hb2 = ctx.createRadialGradient(59.3, 17.8, 0.2, 60, 18.8, 2.4);
      hb2.addColorStop(0, '#ffffff'); hb2.addColorStop(1, '#9fd0f2');
      ctx.fillStyle = hb2; ctx.beginPath(); ctx.arc(60, 18.8, 2.3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // ── 头顶类发型（hr=1 呆毛 / hr=4 小啾啾）：画在帽子之后，不被帽子盖住 ───
    if (c.hr === 1) { // 呆毛
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(100,140,180,.28)'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(61, 21); ctx.quadraticCurveTo(60.4, 12.4, 64, 8); ctx.stroke();
      ctx.strokeStyle = '#6d452a'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(60, 21.5); ctx.quadraticCurveTo(58, 12, 62.6, 7.4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(62.6, 7.4); ctx.quadraticCurveTo(66.2, 5.2, 69.4, 7.2); ctx.stroke();
      ctx.strokeStyle = '#a5744f'; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(61.2, 18); ctx.quadraticCurveTo(60, 12.6, 62.6, 9.4); ctx.stroke();
      var lg2 = ctx.createLinearGradient(65, 4, 73, 9);
      lg2.addColorStop(0, '#7fc78f'); lg2.addColorStop(1, '#4f9a66');
      ctx.fillStyle = lg2;
      ctx.beginPath(); ctx.moveTo(65.4, 6.6); ctx.quadraticCurveTo(70.4, 3, 72.4, 7); ctx.quadraticCurveTo(68.6, 9.2, 65.4, 6.6); ctx.fill();
      ctx.restore();
    } else if (c.hr === 4) { // 小啾啾（右侧小揪揪 + 发圈）
      ctx.save();
      ctx.fillStyle = 'rgba(100,140,180,.26)';
      ctx.beginPath(); ctx.arc(78, 24.6, 5.6, 0, Math.PI * 2); ctx.fill();
      var hg3 = ctx.createRadialGradient(75.4, 18.4, 0.5, 77, 21, 7);
      hg3.addColorStop(0, '#a5744f'); hg3.addColorStop(0.5, '#6d452a'); hg3.addColorStop(1, '#523219');
      ctx.fillStyle = hg3;
      ctx.beginPath(); ctx.arc(77, 21, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(72, 24.6); ctx.quadraticCurveTo(78, 29, 82.6, 26.6); ctx.quadraticCurveTo(80.6, 23.6, 76.4, 24.2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#e34b4b'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(74.2, 22.6, 4.6, Math.PI * 0.55, Math.PI * 1.45); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.25)';
      ctx.beginPath(); ctx.ellipse(75.4, 18.8, 2.6, 1.4, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // ── 配饰（x：0 无，1 头顶小鸟，2 小礼物，3 小扫帚，4 气球，5 小姜饼人，6 雪花光环） ──
    if (c.x === 1) { // 头顶小鸟
      ctx.save(); ctx.translate(72, 14);
      ctx.fillStyle = 'rgba(90,130,165,.22)';
      ctx.beginPath(); ctx.ellipse(0, 6.4, 7, 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(90,130,165,.2)';
      ctx.beginPath(); ctx.ellipse(0, 2, 7.4, 6.4, 0, 0, Math.PI * 2); ctx.fill();
      var birdg = ctx.createLinearGradient(-7, -6, 8, 7);
      birdg.addColorStop(0, '#ffb08e'); birdg.addColorStop(1, '#ef7d5c');
      ctx.fillStyle = birdg;
      ctx.beginPath(); ctx.ellipse(0, 0, 7, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(4, -5, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#22303c'; ctx.beginPath(); ctx.arc(5.5, -5.5, 0.9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(5.2, -5.8, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f4a23c'; ctx.beginPath(); ctx.moveTo(8, -5); ctx.lineTo(12.5, -3.8); ctx.lineTo(8, -2.6); ctx.closePath(); ctx.fill();
      var wg2 = ctx.createLinearGradient(-8, -2, 0, 2);
      wg2.addColorStop(0, '#f7d58c'); wg2.addColorStop(1, '#e9b95a');
      ctx.fillStyle = wg2; ctx.beginPath(); ctx.ellipse(-5, -1, 3.4, 2.2, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(150,95,40,.4)'; ctx.lineWidth = 0.7;
      ctx.beginPath(); ctx.moveTo(-6.6, -1.4); ctx.lineTo(-3.6, 0.2); ctx.stroke();
      ctx.restore();
    } else if (c.x === 2) { // 小礼物
      ctx.fillStyle = 'rgba(90,130,165,.28)';
      ctx.beginPath(); ctx.ellipse(20, 152.4, 12, 2.6, 0, 0, Math.PI * 2); ctx.fill();
      var gfg = ctx.createLinearGradient(10, 134, 30, 152);
      gfg.addColorStop(0, '#4bb98b'); gfg.addColorStop(1, '#2f8a63');
      ctx.fillStyle = gfg; ctx.fillRect(10, 134, 20, 18);
      var gfg2 = ctx.createLinearGradient(10, 134, 30, 152);
      gfg2.addColorStop(0, '#ffe9b8'); gfg2.addColorStop(1, '#f0cc85');
      ctx.fillStyle = gfg2;
      ctx.fillRect(18, 134, 4, 18); ctx.fillRect(10, 141, 20, 4);
      ctx.fillStyle = '#e34b4b';
      ctx.beginPath(); ctx.moveTo(20, 134); ctx.quadraticCurveTo(12, 125, 9, 131); ctx.quadraticCurveTo(13, 135, 20, 134); ctx.fill();
      ctx.beginPath(); ctx.moveTo(20, 134); ctx.quadraticCurveTo(28, 125, 31, 131); ctx.quadraticCurveTo(27, 135, 20, 134); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(12, 136, 2, 14);
    } else if (c.x === 3) { // 小扫帚
      ctx.save();
      ctx.strokeStyle = 'rgba(90,130,165,.22)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(97, 67); ctx.lineTo(109, 141); ctx.stroke();
      ctx.strokeStyle = '#8a5433'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(96, 66); ctx.lineTo(108, 140); ctx.stroke();
      ctx.strokeStyle = 'rgba(214,170,128,.55)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(96.6, 68); ctx.lineTo(106.4, 132); ctx.stroke();
      var bgg = ctx.createLinearGradient(102, 134, 118, 154);
      bgg.addColorStop(0, '#f4d58a'); bgg.addColorStop(1, '#d9ae4e');
      ctx.fillStyle = bgg;
      ctx.beginPath(); ctx.moveTo(103, 136); ctx.lineTo(116, 138); ctx.lineTo(119, 154); ctx.lineTo(102, 152); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#b58c3a'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(107, 140); ctx.lineTo(109, 152); ctx.moveTo(111, 140); ctx.lineTo(114, 153); ctx.stroke();
      ctx.fillStyle = '#c45159'; ctx.fillRect(103.4, 137.4, 12.4, 2.4);
      ctx.restore();
    } else if (c.x === 4) { // 气球
      ctx.strokeStyle = 'rgba(235,245,255,.85)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(106, 60); ctx.quadraticCurveTo(112, 44, 98, 30); ctx.stroke();
      ctx.fillStyle = 'rgba(242,139,163,.2)';
      ctx.beginPath(); ctx.ellipse(96, 16, 12, 14.5, 0, 0, Math.PI * 2); ctx.fill();
      var blg2 = ctx.createRadialGradient(92.4, 11, 0.6, 96, 16, 14);
      blg2.addColorStop(0, '#ffc2d0'); blg2.addColorStop(0.55, '#f28ba3'); blg2.addColorStop(1, '#d4657d');
      ctx.fillStyle = blg2;
      ctx.beginPath(); ctx.ellipse(96, 16, 10, 12.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.beginPath(); ctx.ellipse(92, 11, 3, 4, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d4657d'; ctx.beginPath(); ctx.moveTo(96, 28.6); ctx.lineTo(99, 32); ctx.lineTo(93, 32); ctx.closePath(); ctx.fill();
    } else if (c.x === 5) { // 小姜饼人
      ctx.save(); ctx.translate(12, 132);
      ctx.fillStyle = 'rgba(90,130,165,.28)';
      ctx.beginPath(); ctx.ellipse(10, 21.6, 10, 2.4, 0, 0, Math.PI * 2); ctx.fill();
      var gb = ctx.createLinearGradient(0, 0, 20, 20);
      gb.addColorStop(0, '#d39257'); gb.addColorStop(1, '#a4662f');
      ctx.fillStyle = gb;
      ctx.beginPath(); ctx.arc(10, 5.6, 5.6, 0, Math.PI * 2); ctx.fill();
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(4.6, 10.2, 10.8, 9, 3); ctx.fill(); } else ctx.fillRect(4.6, 10.2, 10.8, 9);
      ctx.beginPath(); ctx.ellipse(2.2, 14, 3.6, 1.9, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(17.8, 14, 3.6, 1.9, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(6.6, 20, 2, 3.4, 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(13.4, 20, 2, 3.4, -0.15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff7ea'; ctx.lineWidth = 1.1; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(10, 4.8, 3.5, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      ctx.fillStyle = '#fff7ea';
      ctx.beginPath(); ctx.arc(8.1, 4.2, 0.8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(11.9, 4.2, 0.8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(10, 12.6, 1.1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(10, 15.6, 1.1, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e34b4b'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(6.8, 10.8); ctx.lineTo(8.6, 10.8); ctx.moveTo(11.4, 10.8); ctx.lineTo(13.2, 10.8); ctx.stroke();
      ctx.restore();
    } else if (c.x === 6) { // 雪花光环
      ctx.save();
      var glw = ctx.createRadialGradient(60, 30, 4, 60, 30, 44);
      glw.addColorStop(0, 'rgba(190,225,255,.26)');
      glw.addColorStop(0.6, 'rgba(190,225,255,.1)');
      glw.addColorStop(1, 'rgba(190,225,255,0)');
      ctx.fillStyle = glw;
      ctx.beginPath(); ctx.arc(60, 30, 44, 0, Math.PI * 2); ctx.fill();
      var fls = [[16, 46, 4.4], [104, 42, 4.8], [20, 98, 3.6], [101, 100, 4.2], [34, 18, 3.2], [88, 16, 3.4], [14, 132, 2.6], [108, 128, 2.8]];
      for (var fxi = 0; fxi < fls.length; fxi++) {
        ctx.globalAlpha = 0.5 + (fxi % 3) * 0.16;
        snowflake(ctx, fls[fxi][0], fls[fxi][1], fls[fxi][2], '#ffffff', 1.15);
        snowflake(ctx, fls[fxi][0], fls[fxi][1], fls[fxi][2], 'rgba(130,185,230,.7)', 0.55);
      }
      ctx.restore();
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

  P.signstar = '<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">' +
    '<circle cx="40" cy="34" r="30" fill="rgba(255,225,140,.14)"/><circle cx="40" cy="34" r="21" fill="rgba(255,225,140,.16)"/>' +
    '<ellipse cx="40" cy="74" rx="24" ry="4.5" fill="rgba(0,0,0,.25)"/>' +
    '<rect x="25" y="67" width="30" height="6" rx="3" fill="#b9862f"/>' +
    '<rect x="36" y="55" width="8" height="14" rx="2" fill="#d9a94a"/>' +
    '<rect x="31" y="52" width="18" height="7" rx="3" fill="#f2c96a"/>' +
    '<path d="M40 5 L46.8 20.3 L63.6 22.4 L51.2 34.2 L54.6 50.7 L40 42.6 L25.4 50.7 L28.8 34.2 L16.4 22.4 L33.2 20.3 Z" fill="#ffd764" stroke="#e0a63a" stroke-width="2.2" stroke-linejoin="round"/>' +
    '<path d="M40 13 L44.6 23.4 L56 24.9 L47 33.4 L49.4 44.6 L40 39.2 L30.6 44.6 L33 33.4 L24 24.9 L35.4 23.4 Z" fill="#ffe9a8" opacity=".55"/>' +
    '<circle cx="40" cy="31" r="4.2" fill="#fff6d8"/>' +
    '<path d="M66 9 l1.8 4.4 l4.4 1.8 l-4.4 1.8 l-1.8 4.4 l-1.8 -4.4 l-4.4 -1.8 l4.4 -1.8 Z" fill="#ffe9a8"/>' +
    '<path d="M13 17 l1.3 3.2 l3.2 1.3 l-3.2 1.3 l-1.3 3.2 l-1.3 -3.2 l-3.2 -1.3 l3.2 -1.3 Z" fill="#fff3c4"/>' +
    '<circle cx="68" cy="34" r="1.8" fill="#ffe9a8"/><circle cx="10" cy="42" r="1.6" fill="#ffe9a8"/><circle cx="24" cy="8" r="1.4" fill="#fff3c4"/>' +
    '</svg>';

  var PROPS = [
    { key: 'gifts', name: '礼物堆', price: 30, desc: '堆在雪地里的小心意' },
    { key: 'pine', name: '小雪松', price: 40, desc: '挂满小灯的小松树' },
    { key: 'lamp', name: '路灯', price: 50, desc: '给雪地一点暖光' },
    { key: 'sled', name: '小雪橇', price: 60, desc: '装着一份小礼物' },
    { key: 'birdhouse', name: '小鸟屋', price: 70, desc: '还住着一只蓝色小鸟' },
    { key: 'deer', name: '小鹿', price: 80, desc: '红鼻子的来客' },
    { key: 'signstar', name: '连签之星', price: 0, desc: '连续签到 7 天得到的限定星光', exclusive: true }
  ];
  var PROP_MAP = {};
  PROPS.forEach(function (p) { p.svg = P[p.key]; PROP_MAP[p.key] = p; });

  // DIY 面板分类（顺序即 UI 顺序）；list 是显示给玩家的中文名，下标即 cfg 值
  var CATS = [
    { k: 'e', name: '👀 眼睛', list: EYES },
    { k: 'n', name: '🥕 鼻子', list: NOSES },
    { k: 'm', name: '😊 嘴巴', list: MOUTHS },
    { k: 'h', name: '🎩 帽子', list: HATS },
    { k: 's', name: '🧣 围巾', list: SCARFS },
    { k: 'a', name: '🌿 手', list: ARMS },
    { k: 'b', name: '⚪ 纽扣', list: ['不扣纽扣', '1 颗纽扣', '2 颗纽扣', '3 颗纽扣'] },
    { k: 'x', name: '✨ 配饰', list: EXTRAS },
    { k: 'br', name: '✏️ 眉毛', list: BROWS },
    { k: 'bl', name: '🌸 腮红', list: BLUSH },
    { k: 'gl', name: '👓 眼镜', list: GLASSES },
    { k: 'hr', name: '💇 发型', list: HAIR },
    { k: 'sk', name: '🔔 围巾配饰', list: SCARFACC },
    { k: 'pin', name: '📌 胸针', list: BROOCH }
  ];
  var LISTS = {};
  CATS.forEach(function (ct) { LISTS[ct.k] = ct.list; });

  var DEFAULT_CFG = {
    e: 1, n: 0, m: 0, h: 0, s: 1, a: 0, b: 2, x: 0,
    br: 0, bl: 0, gl: 0, hr: 0, sk: 0, pin: 0
  };

  function randomCfg(rng) {
    var r = typeof rng === 'function' ? rng : Math.random;
    var cfg = {};
    CATS.forEach(function (ct) { cfg[ct.k] = Math.floor(r() * ct.list.length); });
    return norm(cfg);
  }

  window.SNOWFIELD_ART = {
    EYES: EYES, NOSES: NOSES, MOUTHS: MOUTHS, HATS: HATS, SCARFS: SCARFS, ARMS: ARMS, BUTTONS: BUTTONS, EXTRAS: EXTRAS,
    BROWS: BROWS, BLUSH: BLUSH, GLASSES: GLASSES, HAIR: HAIR, SCARFACC: SCARFACC, BROOCH: BROOCH,
    CATS: CATS, LISTS: LISTS, DEFAULT_CFG: DEFAULT_CFG,
    WIDTH: WIDTH, HEIGHT: HEIGHT,
    PROPS: PROPS, PROP_MAP: PROP_MAP,
    norm: norm,
    randomCfg: randomCfg,
    drawSnowman: drawSnowman
  };
})();
