/**
 * 圣诞奇妙夜 V1.8.8 · 雪人灵性动画 SnowLively
 *
 * 给「主站雪地里的雪人」「雪屋院子里的雪人」「雪人展览馆里的雪人」加上灵性：
 *   - 呼吸、轻微摇摆（idle，CSS）
 *   - 随机眨眼（重画 canvas，不改其它部件）
 *   - 随机蹦跳 / 歪头 / 伸懒腰 / 点头
 *   - 冒小泡泡（❄️ ✨ ♪ ☃️ 💛 ⛄ ❤️ 🎵）
 *   - 点一下：开心地跳 + 冒爱心 + 音效；旁边的雪人也会跟着动
 *   - 你点过的地方，雪人下次会朝那边歪头看你
 *   - V1.8.8：雪地里的雪人 + 雪屋院子里的雪人会像宠物一样自己散步（方向翻转 / 摇摇摆摆走路 / 停一停），
 *     雪人展览馆里的卡片雪人保持原地小动作、不走路。
 *
 * 用法：渲染完雪人之后调用 SnowLively.mount(container)。
 * 约定：宿主元素带 data-sl-snow 属性，且元素上有 _slCfg（雪人 cfg）。
 */
(function (root) {
  'use strict';
  if (!root || root.SnowLively) return;
  var doc = root.document;
  if (!doc) return;

  var VERSION = '1.9.0';
  var STYLE_ID = 'snowLivelyStyle';
  var TICK_MS = 340;

  var instances = [];
  var seq = 0;
  var timer = 0;
  var bound = false;
  var reduce = false;
  var lastPoint = { x: 0, y: 0, t: 0 };

  var BUBBLES = ['❄️', '✨', '♪', '☃️', '💛', '⛄', '❤️', '🎵', '✨', '❄️'];
  var HAPPY = ['❤️', '💛', '✨', '🥰', '❄️', '♪'];

  var ACTS = {
    hop: { cls: 'sl-hop', ms: 840 },
    sway: { cls: 'sl-sway', ms: 1620 },
    leanL: { cls: 'sl-lean-l', ms: 1420 },
    leanR: { cls: 'sl-lean-r', ms: 1420 },
    stretch: { cls: 'sl-stretch', ms: 1220 },
    nod: { cls: 'sl-nod', ms: 920 }
  };
  var ACT_CLASSES = ['sl-hop', 'sl-sway', 'sl-lean-l', 'sl-lean-r', 'sl-stretch', 'sl-nod'];

  function now() { return Date.now(); }
  function clampNum(v, a, b) { return v < a ? a : (v > b ? b : v); }

  /* ---------- V1.8.8：会走路的雪人 ---------- */
  // 只有「主站树页雪地 .snowfield」和「雪屋院子 #snowyard」里的雪人会走；
  // 雪人展览馆的卡片（.sg-canvas）继续只做原地小动画。
  function walkKind(el) {
    try {
      if (el.classList.contains('sg-canvas')) return '';
      if (el.closest && el.closest('#snowyard')) return 'yard';
      if (el.closest && el.closest('.snowfield')) return 'field';
    } catch (e) {}
    return '';
  }

  function walkMetrics(w) {
    var el = w.el, cont = w.cont, cw = 0, ew = 0, left = 0;
    try {
      cw = cont.clientWidth || Math.round(cont.getBoundingClientRect().width);
      ew = el.offsetWidth || Math.round(el.getBoundingClientRect().width);
      if (w.hasHome) left = w.homePx0;
      else if (el.offsetParent === cont) left = el.offsetLeft;
      else left = Math.round(el.getBoundingClientRect().left - cont.getBoundingClientRect().left);
    } catch (e) {}
    if (!cw || !ew) return false;
    w.cw = cw; w.ew = ew;
    if (!w.hasHome) {
      w.homePct = left / cw;
      w.homePx0 = left;
      w.hasHome = true;
    }
    w.homePx = Math.round(w.homePct * cw);
    if (w.kind === 'yard') { w.lo = Math.round(cw * 0.15); w.hi = Math.round(cw * 0.85) - ew; }
    else { w.lo = Math.round(cw * 0.005); w.hi = Math.round(cw * 0.995) - ew; }
    if (w.hi < w.lo) w.hi = w.lo;
    return true;
  }

  function initWalker(s) {
    if (s.w) return true;
    if (!s.wk || !s.el.parentNode) return false;
    var w = {
      el: s.el, cont: s.el.parentNode, kind: s.wk,
      cw: 0, ew: 0, homePct: 0, homePx0: 0, homePx: 0, hasHome: false,
      x: 0, targetX: 0, dir: 1, walking: false, walkEndAt: 0, nextWalkAt: 0, _te: null
    };
    if (!walkMetrics(w)) return false;
    w.x = Math.round(w.homePx);
    s.w = w;
    try { s.el.style.left = w.x + 'px'; } catch (e) {}
    w._te = function (ev) { if (!ev || ev.propertyName === 'left') finishWalk(s); };
    try { s.el.addEventListener('transitionend', w._te); } catch (e) {}
    w.nextWalkAt = now() + rand(1800, 5600);
    return true;
  }

  // V1.8.8：别停在别的雪人身上（按它现在站着的 / 正走去的目标位置来避让）
  function spotTaken(w, x) {
    var i, o, ow, n = 0, avail = w.hi - w.lo;
    for (i = 0; i < instances.length; i++) {
      o = instances[i]; ow = o.w;
      if (ow && ow !== w && o.el.parentNode === w.cont) n++;
    }
    // 想要的间距 = 整个身位 + 2px；挤满（5~6 个）时按可用宽度自动收一点
    var need = w.ew + 2;
    if (n > 1) need = Math.min(need, Math.max(w.ew * 0.86, avail / (n - 1) * 0.95));
    for (i = 0; i < instances.length; i++) {
      o = instances[i]; ow = o.w;
      if (!ow || ow === w || o.el.parentNode !== w.cont) continue;
      var ox = ow.walking ? ow.targetX : ow.x;
      if (Math.abs(x - ox) < need) return true;
    }
    return false;
  }

  function pickWalkTarget(w) {
    var span = w.cw * (w.kind === 'yard' ? 0.2 : 0.13);
    if (span < 26) span = 26;
    for (var tries = 0; tries < 12; tries++) {
      var r = Math.random(), t;
      if (r < 0.55) t = w.x + rand(-span, span);
      else if (r < 0.8) t = w.homePx + rand(-span, span) * 1.2;
      else t = rand(w.lo, w.hi);
      t = clampNum(t, w.lo, w.hi);
      if (Math.abs(t - w.x) < 14) {
        t = clampNum(w.x + (Math.random() < 0.5 ? -1 : 1) * rand(18, Math.max(30, span)), w.lo, w.hi);
      }
      if (Math.abs(t - w.x) < 8) {
        t = clampNum(w.x + (t <= w.x ? 1 : -1) * 22, w.lo, w.hi);
      }
      if (!spotTaken(w, t)) return Math.round(t);
    }
    return null;
  }

  function startWalk(s) {
    var w = s.w;
    if (!w || w.walking || reduce) return;
    var t = pickWalkTarget(w);
    if (t === null) { w.nextWalkAt = now() + rand(1400, 2800); return; } // 没空位就原地歇会儿
    var dist = Math.abs(t - w.x);
    if (dist < 8) { w.nextWalkAt = now() + rand(1200, 2600); return; }
    var speed = w.kind === 'yard' ? rand(17, 27) : rand(18, 30); // px / 秒
    var dur = Math.min(6.5, dist / speed);
    w.targetX = t;
    w.walking = true;
    w.walkEndAt = now() + dur * 1000 + 100;
    w.dir = t > w.x ? 1 : -1;
    try {
      s.el.classList.toggle('sl-flip', w.dir < 0);
      s.el.classList.add('sl-walk');
      s.el.style.transition = 'left ' + dur.toFixed(2) + 's linear';
      s.el.style.left = t.toFixed(1) + 'px';
    } catch (e) {}
  }

  function finishWalk(s) {
    var w = s.w;
    if (!w || !w.walking) return;
    w.walking = false;
    w.x = w.targetX;
    try {
      s.el.style.transition = '';
      s.el.style.left = w.x.toFixed(1) + 'px';
      s.el.classList.remove('sl-walk');
    } catch (e) {}
    w.nextWalkAt = now() + rand(2200, 6200);
  }

  function onResizeWalkers() {
    for (var i = 0; i < instances.length; i++) {
      var s = instances[i], w = s.w;
      if (!w) continue;
      if (w.walking) {
        w.x = w.targetX;
        w.walking = false;
        try { s.el.style.transition = ''; s.el.classList.remove('sl-walk'); } catch (e) {}
      }
      if (!walkMetrics(w)) continue;
      w.x = clampNum(w.x, w.lo, w.hi);
      try { s.el.style.left = w.x + 'px'; } catch (e) {}
      w.nextWalkAt = now() + rand(1200, 3600);
    }
  }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

  var CSS = `
.sl-live { pointer-events: auto; cursor: pointer; -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; touch-action: manipulation; transform-origin: 50% 100%; will-change: transform; animation: slIdle var(--sl-idle-dur, 4.4s) ease-in-out var(--sl-idle-delay, 0s) infinite; }
.snowfield .sf.sl-live, #snowyard .yard-snow.sl-live, .sg-canvas.sl-live, [data-sl-snow].sl-live { pointer-events: auto; }
.sg-canvas.sl-live { position: relative; }
/* V1.8.8：会走路的雪人（只用 left 过渡移动；走路时用 slWalk 摇摆，方向翻转只翻 canvas 不翻名字） */
.sl-live.sl-walk { animation: slWalk .64s ease-in-out infinite; }
.sl-live.sl-flip > canvas { scale: -1 1; transform-origin: 50% 100%; }
@keyframes slWalk {
  0%, 100% { transform: translateY(0) rotate(-2.2deg); }
  25% { transform: translateY(-3%) rotate(1.8deg); }
  50% { transform: translateY(0) rotate(2.4deg); }
  75% { transform: translateY(-3%) rotate(-1.6deg); }
}
.sl-live.sl-hop { animation: slHop .84s cubic-bezier(.3,.7,.4,1) both; }
.sl-live.sl-sway { animation: slSway 1.62s ease-in-out both; }
.sl-live.sl-lean-l { animation: slLeanL 1.42s ease-in-out both; }
.sl-live.sl-lean-r { animation: slLeanR 1.42s ease-in-out both; }
.sl-live.sl-stretch { animation: slStretch 1.22s ease-in-out both; }
.sl-live.sl-nod { animation: slNod .92s ease-in-out both; }
@keyframes slIdle {
  0%, 100% { transform: translateY(0) rotate(0deg) scale(1, 1); }
  28% { transform: translateY(-1.5%) rotate(-1.3deg) scale(1.012, .99); }
  56% { transform: translateY(-.6%) rotate(1.1deg) scale(.992, 1.012); }
  78% { transform: translateY(-1.8%) rotate(.3deg) scale(1.006, .995); }
}
@keyframes slHop {
  0% { transform: translateY(0) scale(1, 1); }
  12% { transform: translateY(1%) scale(1.09, .87); }
  32% { transform: translateY(-20%) scale(.94, 1.08); }
  48% { transform: translateY(-26%) rotate(-3deg) scale(.96, 1.05); }
  66% { transform: translateY(-9%) rotate(2.4deg) scale(1.02, .98); }
  82% { transform: translateY(1%) scale(1.05, .93); }
  100% { transform: translateY(0) scale(1, 1); }
}
@keyframes slSway {
  0%, 100% { transform: rotate(0deg); }
  18% { transform: rotate(-4.5deg); }
  42% { transform: rotate(4deg); }
  64% { transform: rotate(-2.8deg); }
  82% { transform: rotate(1.4deg); }
}
@keyframes slLeanL {
  0%, 100% { transform: translateX(0) rotate(0deg); }
  28% { transform: translateX(-2.5%) rotate(-7deg); }
  58% { transform: translateX(-2.5%) rotate(-6deg); }
  82% { transform: translateX(-.8%) rotate(-2deg); }
}
@keyframes slLeanR {
  0%, 100% { transform: translateX(0) rotate(0deg); }
  28% { transform: translateX(2.5%) rotate(7deg); }
  58% { transform: translateX(2.5%) rotate(6deg); }
  82% { transform: translateX(.8%) rotate(2deg); }
}
@keyframes slStretch {
  0%, 100% { transform: scale(1, 1); }
  32% { transform: translateY(-1.5%) scale(.94, 1.09); }
  56% { transform: translateY(0) scale(1.025, .975); }
  78% { transform: translateY(-.6%) scale(.99, 1.012); }
}
@keyframes slNod {
  0%, 100% { transform: translateY(0) rotate(0deg); }
  30% { transform: translateY(2.5%) rotate(2deg); }
  55% { transform: translateY(3.5%) rotate(3deg); }
  78% { transform: translateY(-1%) rotate(-1deg); }
}
.sl-bub { position: absolute; left: 50%; bottom: 90%; z-index: 5; font-size: 14px; line-height: 1; white-space: nowrap; pointer-events: none; -webkit-user-select: none; user-select: none; text-shadow: 0 2px 6px rgba(0,0,0,.45); animation: slBub 1.65s ease-out both; }
@keyframes slBub {
  0% { opacity: 0; transform: translate(-50%, 30%) scale(.5); }
  16% { opacity: 1; transform: translate(-50%, 0) scale(1.18); }
  34% { transform: translate(-50%, 0) scale(1); }
  70% { opacity: 1; transform: translate(-50%, -45%) scale(1); }
  100% { opacity: 0; transform: translate(-50%, -95%) scale(.9); }
}
.sg-canvas .sl-bub { font-size: 22px; bottom: 86%; }
.snowfield .sf-man .sl-bub { font-size: 13px; bottom: 90%; }
#snowyard .yard-snow .sl-bub { font-size: 12px; bottom: 92%; }
@media (prefers-reduced-motion: reduce) {
  .sl-live, .sl-live.sl-hop, .sl-live.sl-sway, .sl-live.sl-lean-l, .sl-live.sl-lean-r, .sl-live.sl-stretch, .sl-live.sl-nod, .sl-live.sl-walk { animation: none !important; }
  .sl-bub { animation: none !important; opacity: 1; }
}
`;

  function ensureStyle() {
    if (doc.getElementById(STYLE_ID)) return;
    var st = doc.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(st);
  }

  function detectReduce() {
    try { reduce = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); }
    catch (e) { reduce = false; }
  }

  function draw(s, blink) {
    var art = root.SNOWFIELD_ART;
    if (!art || typeof art.drawSnowman !== 'function') return;
    try { art.drawSnowman(s.cv, s.el._slCfg || s.cfg || {}, blink ? { blink: true } : null); } catch (e) {}
  }

  function doBlink(s) {
    if (s.blinkT) return;
    // 墨镜眼不眨眼（画出来也看不见）
    if (s.cfg && s.cfg.e === 4) return;
    draw(s, true);
    s.blinkT = setTimeout(function () {
      s.blinkT = 0;
      draw(s, false);
    }, rand(110, 170));
  }

  function act(s, key) {
    var a = ACTS[key] || ACTS.hop;
    var el = s.el;
    for (var i = 0; i < ACT_CLASSES.length; i++) el.classList.remove(ACT_CLASSES[i]);
    // 强制回流，保证同一种动作也能重新开始
    void el.offsetWidth;
    el.classList.add(a.cls);
    clearTimeout(s.actT);
    s.actT = setTimeout(function () { el.classList.remove(a.cls); }, a.ms);
  }

  function bubble(s, txt) {
    if (!txt) return;
    try {
      if (s.el.querySelector(':scope > .sl-bub')) return;
      var b = doc.createElement('span');
      b.className = 'sl-bub';
      b.textContent = txt;
      b.setAttribute('aria-hidden', 'true');
      s.el.appendChild(b);
      setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 1700);
    } catch (e) {}
  }

  function siblingsOf(s) {
    var out = [];
    for (var i = 0; i < instances.length; i++) {
      var o = instances[i];
      if (o !== s && o.el.isConnected && o.el.parentNode === s.el.parentNode) out.push(o);
    }
    return out;
  }

  // 一个雪人开心了，一两个邻居也跟着蹦一下（像在互相打招呼）
  function chorus(s, maxN) {
    var sib = siblingsOf(s);
    if (!sib.length) return;
    var n = Math.min(sib.length, maxN || rand(1, 2.6));
    for (var k = 0; k < n; k++) {
      var j = k + Math.floor(Math.random() * (sib.length - k));
      var tmp = sib[k]; sib[k] = sib[j]; sib[j] = tmp;
      (function (o, delay) {
        setTimeout(function () {
          if (!o.el.isConnected) return;
          act(o, 'hop');
          if (Math.random() < 0.6) doBlink(o);
          if (Math.random() < 0.4) bubble(o, pick(BUBBLES));
        }, delay);
      })(sib[k], 220 + k * rand(260, 480));
    }
  }

  function autoAct(s) {
    if (s.w && s.w.walking) return; // 正在散步时不做原地小动作，避免动画打架
    var r = Math.random();
    if (r < 0.24) { doBlink(s); return; }
    if (r < 0.44) { act(s, 'hop'); if (Math.random() < 0.4) chorus(s, 1); return; }
    if (r < 0.58) { act(s, 'sway'); return; }
    if (r < 0.68) { act(s, 'leanL'); return; }
    if (r < 0.78) { act(s, 'leanR'); return; }
    if (r < 0.86) { act(s, 'stretch'); return; }
    if (r < 0.92) { act(s, 'nod'); return; }
    if (r < 0.97) { bubble(s, pick(BUBBLES)); doBlink(s); return; }
    // 朝你刚才点过的地方看一眼
    if (lastPoint.t && now() - lastPoint.t < 7000) {
      var rc = s.el.getBoundingClientRect();
      var left = lastPoint.x < rc.left + rc.width / 2;
      act(s, left ? 'leanL' : 'leanR');
      bubble(s, pick(BUBBLES));
    } else {
      doBlink(s);
    }
  }

  function react(s) {
    act(s, 'hop');
    doBlink(s);
    bubble(s, pick(HAPPY));
    try { if (typeof root.sfx === 'function') root.sfx('pop'); } catch (e) {}
    chorus(s, 2);
  }

  function onPointerDown(e) {
    var t = e && e.target;
    var host = t && t.closest ? t.closest('[data-sl-snow]') : null;
    if (host && host.__slInst) { react(host.__slInst); return; }
    lastPoint.x = e.clientX || 0;
    lastPoint.y = e.clientY || 0;
    lastPoint.t = now();
  }

  function bindDoc() {
    if (bound) return;
    bound = true;
    doc.addEventListener('pointerdown', onPointerDown, { passive: true });
    root.addEventListener('resize', onResizeWalkers);
    root.addEventListener('orientationchange', function () { setTimeout(onResizeWalkers, 320); });
    try {
      var mq = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)');
      if (mq) {
        if (mq.addEventListener) mq.addEventListener('change', detectReduce);
        else if (mq.addListener) mq.addListener(detectReduce);
      }
    } catch (e) {}
  }

  function attach(el) {
    if (!el || el.__slInst) return el && el.__slInst || null;
    var cv = el.querySelector ? el.querySelector('canvas') : null;
    if (!cv) return null;
    ensureStyle();
    var s = {
      id: ++seq,
      el: el,
      cv: cv,
      cfg: el._slCfg || null,
      nextAt: now() + rand(500, 2400),
      blinkT: 0,
      actT: 0
    };
    el.__slInst = s;
    el.classList.add('sl-live');
    s.wk = walkKind(el);
    if (s.wk) { try { initWalker(s); } catch (e) {} }
    try {
      el.style.setProperty('--sl-idle-dur', rand(3.8, 5.6).toFixed(2) + 's');
      el.style.setProperty('--sl-idle-delay', (-rand(0, 4)).toFixed(2) + 's');
    } catch (e) {}
    instances.push(s);
    bindDoc();
    ensureTimer();
    return s;
  }

  function mount(scope) {
    scope = scope || doc;
    if (!scope.querySelectorAll) return 0;
    var els = scope.querySelectorAll('[data-sl-snow]');
    var n = 0;
    for (var i = 0; i < els.length; i++) {
      if (!els[i].__slInst && attach(els[i])) n++;
    }
    return n;
  }

  function visible(el) {
    try { return !!(el.getClientRects && el.getClientRects().length); } catch (e) { return true; }
  }

  function tick() {
    if (doc.hidden) return;
    if (instances.length === 0) {
      clearInterval(timer); timer = 0;
      return;
    }
    var t = now();
    for (var i = instances.length - 1; i >= 0; i--) {
      var s = instances[i];
      if (!s.el.isConnected) { instances.splice(i, 1); continue; }
      if (reduce) continue;
      if (!visible(s.el)) continue;
      // V1.8.8：会走的雪人（刚挂载时容器还没量到尺寸的话，下一拍再量一次）
      if (!s.w && s.wk && t >= (s.wRetry || 0)) { s.wRetry = t + 1200; try { initWalker(s); } catch (e) {} }
      if (s.w) {
        if (s.w.walking) { if (t >= s.w.walkEndAt) finishWalk(s); }
        else if (t >= s.w.nextWalkAt) startWalk(s);
      }
      if (t >= s.nextAt) {
        s.nextAt = t + rand(1600, 5200);
        autoAct(s);
      }
    }
  }

  function ensureTimer() {
    if (timer) return;
    timer = setInterval(tick, TICK_MS);
  }

  function unmount() {
    for (var i = 0; i < instances.length; i++) {
      var s = instances[i];
      clearTimeout(s.blinkT); clearTimeout(s.actT);
      if (s.w && s.w._te) { try { s.el.removeEventListener('transitionend', s.w._te); } catch (e) {} }
      try {
        s.el.classList.remove('sl-live');
        for (var k = 0; k < ACT_CLASSES.length; k++) s.el.classList.remove(ACT_CLASSES[k]);
      } catch (e) {}
      s.el.__slInst = null;
    }
    instances = [];
    if (timer) { clearInterval(timer); timer = 0; }
  }

  detectReduce();

  root.SnowLively = {
    version: VERSION,
    mount: mount,
    unmount: unmount,
    react: function (el) { var s = el && el.__slInst; if (s) react(s); },
    getState: function () {
      return {
        version: VERSION, count: instances.length, reduce: reduce,
        visible: instances.filter(function (s) { return s.el.isConnected && visible(s.el); }).length,
        walkers: instances.filter(function (s) { return !!s.w; }).length,
        walking: instances.filter(function (s) { return !!(s.w && s.w.walking); }).length
      };
    }
  };
})(typeof window !== 'undefined' ? window : this);
