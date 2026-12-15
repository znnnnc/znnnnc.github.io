/**
 * V1.6 雪人展览馆 —— 纯数据 + 渲染 helper（不操作 DOM，除 drawCard 创建 canvas）
 * window.SnowGallery
 *
 * ── 数据模型（都挂在游戏状态 S 上，随 xmas_v11_state 一起存档）──────────────
 *   S.snowgallery : 馆藏数组，最多 10 个，每项 { id, n, c, at }
 *       id  唯一字符串（自动生成，如 'g_lx3k9a_4f2'）
 *       n   名字（1~12 字，默认 '小雪人'）
 *       c   雪人配置（SNOWFIELD_ART 的 14 个下标字段，见 snowfield-art.js 头注释）
 *       at  创建时间戳（毫秒）
 *   S.snowlist    : 院子展示数组，最多 3 个，元素是馆藏条目的「拷贝」（同 id，含 n/c/at）。
 *       与馆藏的关系：院子只是「引用」馆藏 id 的展示位；ensure() / 每次变更后由
 *       本模块用馆藏条目重新生成拷贝。旧代码直接读 S.snowlist[i].c / .n 照常可用；
 *       但不要直接往里 push 原始雪人——请用 SnowGallery.add(item,{toYard:true})
 *       或 SnowGallery.toYard(id)；直接 push 的无 id 条目会在下次 ensure() 时
 *       自动并入馆藏并在满 10 时被丢弃（院子最多保留最后 3 个）。
 *
 * ── 首次加载自动迁移 ───────────────────────────────────────────────────────
 *   bind(S) / 任意 API 首次调用时 ensure(S)：
 *     1) 旧 S.snowlist（无 id 的 {n,c,at}）逐个并入 S.snowgallery（自动补 id）；
 *     2) 移民时若馆藏已满 10，优先淘汰「不在旧院子里的最旧」馆藏，保证院子里的
 *        雪人一定在馆藏中；
 *     3) 旧 snowlist 全部保留在院子（超过 3 个取最后 3 个），并改写为馆藏拷贝；
 *     4) 无 id 的馆藏条目补 id，重复/非法条目清理，超过 10 个时淘汰最旧非院子项。
 *   幂等：重复调用 ensure() 不会产生重复条目。
 *
 * ── API（每个可变操作成功后触发 onMutate 回调；可选最后参数传入 state 覆盖绑定）──
 *   SnowGallery.MAX = 10, MAX_YARD = 3, NAME_MAX = 12
 *   bind(S)                    绑定所在状态（game.html 在 S 定义后调用一次即可）
 *   ensure(S?)                 规范化 + 迁移，返回 S
 *   list(S?)                   返回 S.snowgallery（live 数组）
 *   get(id, S?)                返回馆藏条目或 null
 *   count(S?) / isFull(S?)     馆藏数量 / 是否满 10
 *   yardList(S?) / yardFull(S?) / isInYard(id, S?)   院子相关
 *   add(item, opts?, S?)       item={n?,c,at?,id?}；馆藏满 10 且 opts.replaceOldest 不为真
 *                              → 返回 false（调用方应提示「展览馆已满 10 个」）；
 *                              opts.replaceOldest=true → 淘汰「最旧且不在院子里」的馆藏后加入；
 *                              opts.toYard=true → 同时放入院子（院子满 3 时：
 *                              opts.replaceOldest=true 则挤掉院子最旧，否则只进馆藏）；
 *                              成功返回新条目对象 {id,n,c,at}（与馆藏中为同一引用）。
 *                              用同一 id 重复 add → 视为 update，返回该条目。
 *   update(id, {n?,c?,at?}, S?)  重新打扮 / 更新配置，同步院子拷贝；成功返回条目，否则 false
 *   rename(id, name, S?)       清理空白、截断至 12 字；空名 → false；同步院子拷贝；返回 true/false
 *   remove(id, S?)             从馆藏和院子同时移除；返回 true/false
 *   toYard(id, opts?, S?)       放到院子：已在院子返回 true；院子满 3 时无 opts.replaceOldest
 *                              → false（调用方提示「院子只能放 3 个」），有则挤掉院子最旧；成功 true
 *   fromYard(id, S?)            从院子拿回（保留馆藏）；返回 true/false
 *   onMutate(fn) / offMutate(fn)  变更回调（无参），适合里写 save(){...}; renderYard()
 *   drawCard(itemOrId, opts?)  → HTMLCanvasElement | null
 *                              opts = { canvas?, width=150, height?, dpr=2, title? }
 *                              height 默认 round(width*160/120)；复用
 *                              SNOWFIELD_ART.drawSnowman(canvas, item.c) 绘制；
 *                              会按 width*dpr 设置 canvas 像素尺寸并设 style 宽高。
 *                              在无 document 的 node 环境请传 opts.canvas，否则返回 null。
 *   dateText(at)               → 'YYYY-MM-DD'（本地时区），列表展示用
 *   cfgOf(itemOrId)            → 规范化后的 cfg 副本（给「重新打扮」打开 DIY 面板用）
 *
 * ── game.html 建议接入方式（gamepage 负责实现）──────────────────────────────
 *   <script src="./js/snowman-gallery.js"></script> 放在 snowfield-art.js 之后、主脚本之前。
 *   S 定义之后：
 *       SnowGallery.bind(S);
 *       SnowGallery.onMutate(function(){ save(); renderYard(); refreshGallery(); });
 *   保存雪人（SD 面板「保存」）：
 *       var r = SnowGallery.add({ n: name, c: cfg }, { toYard: true, replaceOldest: false });
 *       if (!r) { 提示 '展览馆已满 10 个雪人啦，先删掉一个或让最旧的退休吧'; }
 *       else { 原有 S.snowmen 计数等逻辑不变; }
 *       （「替换最旧」按钮：再调用 SnowGallery.add({n:name,c:cfg}, {toYard:true, replaceOldest:true})，
 *         或先 SnowGallery.oldestId() 再 remove。）
 *   DIY 面板改成遍历 SNOWFIELD_ART.CATS（14 类），随机用 SNOWFIELD_ART.randomCfg()；
 *   旧存档缺新字段由 drawSnowman 的 norm() 兜底为 0。
 *
 * ── 独立「雪人展览馆」按钮 UI 规格 ──────────────────────────────────────────
 *   位置：堆雪人区域（#snowDress 弹层外的雪地入口/工具栏）放独立按钮，与「堆雪人」并列：
 *       <button id="snowGalleryBtn" class="yard-btn">🏛️ 雪人展览馆 <span id="sgCount">0/10</span></button>
 *     不要塞进 DIY 面板的 tab 里；按钮常显，点击打开全屏/大弹层。
 *   DOM 结构（建议 id/class，方便样式复用 .sd 系列）：
 *       <div id="sgModal" class="sg-modal" hidden>
 *         <div class="sg-panel">
 *           <div class="sg-head"><h3>🏛️ 雪人展览馆</h3><span id="sgTotal">0/10</span>
 *             <button id="sgClose">✕</button></div>
 *           <div id="sgGrid" class="sg-grid"><!-- 卡片 --></div>
 *           <div id="sgEmpty" class="sg-empty" hidden>展览馆还空空的～去堆第一个雪人吧！</div>
 *           <div class="sg-tip">最多收藏 10 个雪人；院子最多展示 3 个。</div>
 *         </div>
 *       </div>
 *   卡片（每项一个 .sg-card，data-id=item.id）：
 *       canvas（SnowGallery.drawCard(item,{width:150})，样式 width:100%;height:auto;border-radius）
 *       名字 .sg-name（点「✏️ 改名」用 prompt 或行内输入，SnowGallery.rename(id, name)，失败/空名提示并恢复）
 *       日期 .sg-date = SnowGallery.dateText(item.at)
 *       按钮行：『🏡 放到院子』/『↩️ 收回』（在院子时，.on 高亮；isInYard 判断）、
 *               『✏️ 改名』『🎨 重新打扮』（openSnowDress 以 cfgOf(item) 为初始配置，保存时 update(id,{c}) 而非 add）、
 *               『🗑️ 删除』（confirm('确定删除这个雪人吗？') 后 remove(id)）
 *   满员/院子满提示：
 *       add 返回 false → toast '展览馆已满 10 个雪人啦～'; 可提供「替换最旧」按钮走 replaceOldest:true。
 *       toYard 返回 false → toast '院子最多展示 3 个雪人，先把一个收回吧～'; 提供「替换院子最旧」。
 *   空态：list().length===0 时显示 #sgEmpty、隐藏 #sgGrid。
 *   计数：每次刷新 sgCount = list().length + '/10'；sgTotal 同。
 *   响应式（多端）：
 *       .sg-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(150px,1fr)); gap:12px; }
 *       弹层 .sg-panel { max-width:min(920px,94vw); max-height:88vh; overflow:auto; }
 *       小屏（<=480px）卡片 minmax(120px,1fr)，按钮换行 flex-wrap:wrap，字号 12px；
 *       卡片 canvas 只建一次，刷新列表时用 list() 重建 DOM 即可（10 个上限，代价很小）。
 *   交互注意：弹层打开时暂停雪地拖动/滚动穿透（body.sg-open{overflow:hidden}），Esc 与点遮罩关闭。
 */
(function () {
  'use strict';

  var MAX = 10, MAX_YARD = 3, NAME_MAX = 12;
  var DEFAULT_NAME = '小雪人';
  var _bound = null;
  var _hooks = [];
  var _seq = 0;

  function A() { return (typeof window !== 'undefined' && window.SNOWFIELD_ART) || null; }

  function uid() {
    _seq = (_seq + 1) % 46656;
    return 'g_' + Date.now().toString(36) + '_' + _seq.toString(36) + Math.floor(Math.random() * 46656).toString(36);
  }

  function stateOf(opt) {
    if (opt) return opt;
    if (_bound) return _bound;
    if (typeof window !== 'undefined') {
      if (window.__xmasV14 && window.__xmasV14.S) return window.__xmasV14.S;
      if (window.S) return window.S;
    }
    return null;
  }

  function cleanName(name) {
    var s = String(name == null ? '' : name).replace(/\s+/g, ' ').trim();
    if (!s) return '';
    var arr = Array.from ? Array.from(s) : s.split('');
    if (arr.length > NAME_MAX) arr = arr.slice(0, NAME_MAX);
    return arr.join('');
  }

  function cleanCfg(c) {
    var art = A();
    var normFn = art && art.norm;
    if (normFn) return normFn(c || {});
    var o = {}, k;
    var src = c || {};
    for (k in src) if (Object.prototype.hasOwnProperty.call(src, k)) o[k] = Number(src[k]) || 0;
    return o;
  }

  function normalizeItem(it, keepId) {
    if (!it || typeof it !== 'object') return null;
    if (!it.c || typeof it.c !== 'object') return null;
    if (!it.id || typeof it.id !== 'string') it.id = keepId || uid();
    it.n = cleanName(it.n) || DEFAULT_NAME;
    it.c = cleanCfg(it.c);
    it.at = Number(it.at);
    if (!(it.at > 0)) it.at = Date.now();
    return it;
  }

  function copyItem(it) {
    var c = {}, k;
    for (k in it.c) if (Object.prototype.hasOwnProperty.call(it.c, k)) c[k] = it.c[k];
    return { id: it.id, n: it.n, c: c, at: it.at };
  }

  function findIdx(arr, id) {
    for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return i;
    return -1;
  }
  function get(S, id) {
    if (!S || id == null) return null;
    var idx = findIdx(S.snowgallery, String(id));
    return idx < 0 ? null : S.snowgallery[idx];
  }
  function yardIds(S) {
    var out = [];
    for (var i = 0; i < S.snowlist.length; i++) if (S.snowlist[i] && S.snowlist[i].id) out.push(S.snowlist[i].id);
    return out;
  }
  // 馆藏中「最旧且不在院子」的条目；若全在院子（理论上馆藏<=3）则退回最旧
  function oldestCandidate(S, protectIds) {
    var yids = protectIds || yardIds(S);
    var best = null, bestAt = Infinity;
    for (var i = 0; i < S.snowgallery.length; i++) {
      var it = S.snowgallery[i];
      if (yids.indexOf(it.id) >= 0) continue;
      if (it.at < bestAt) { bestAt = it.at; best = it; }
    }
    if (!best && S.snowgallery.length && (!protectIds || !protectIds.length)) {
      best = S.snowgallery[0]; bestAt = best.at;
      for (var j = 1; j < S.snowgallery.length; j++) if (S.snowgallery[j].at < bestAt) { bestAt = S.snowgallery[j].at; best = S.snowgallery[j]; }
    }
    return best;
  }

  function syncYard(S) {
    var ids = yardIds(S), seen = {}, out = [];
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i];
      if (seen[id]) continue;
      var g = get(S, id);
      if (!g) continue;
      seen[id] = true;
      out.push(copyItem(g));
      if (out.length >= MAX_YARD) break;
    }
    S.snowlist.length = 0;
    for (var j = 0; j < out.length; j++) S.snowlist.push(out[j]);
    return S.snowlist;
  }

  function ensure(Sarg) {
    var S = stateOf(Sarg);
    if (!S) return null;
    if (!Array.isArray(S.snowgallery)) S.snowgallery = [];
    if (!Array.isArray(S.snowlist)) S.snowlist = [];

    // 1) 规范化旧馆藏（就地修改条目，保持引用）
    var g = [], seen = {};
    for (var i = 0; i < S.snowgallery.length; i++) {
      var it = normalizeItem(S.snowgallery[i]);
      if (!it) continue;
      if (seen[it.id]) continue;
      seen[it.id] = true;
      g.push(it);
    }
    S.snowgallery.length = 0;
    for (var a = 0; a < g.length; a++) S.snowgallery.push(g[a]);

    // 2) 旧院子条目（尚未绑定到馆藏 id 的）并入馆藏
    var oldYard = S.snowlist.slice();
    // 院子里的雪人（已在馆藏 or 本次迁移将并入）都受保护，不被「满 10 淘汰最旧」挤掉
    var protectedIds = [];
    for (var y = 0; y < oldYard.length; y++) {
      var oy = oldYard[y];
      if (oy && oy.id && get(S, oy.id) && protectedIds.indexOf(oy.id) < 0) protectedIds.push(oy.id);
    }
    for (var k = 0; k < oldYard.length; k++) {
      var item = oldYard[k];
      if (!item || typeof item !== 'object' || !item.c) continue;
      if (item.id && get(S, item.id)) continue; // 已绑定（可能是拷贝，也可能是外部直接 push 的已存在 id）
      // 需要并入馆藏
      if (S.snowgallery.length >= MAX) {
        // 优先淘汰不在旧院子里的最旧馆藏，保护院子雪人
        var ev = oldestCandidate(S, protectedIds);
        if (ev) {
          var ei = findIdx(S.snowgallery, ev.id);
          if (ei >= 0) S.snowgallery.splice(ei, 1);
        }
      }
      if (S.snowgallery.length < MAX) {
        var added = normalizeItem(item);
        if (added && !seen[added.id]) {
          seen[added.id] = true;
          S.snowgallery.push(added);
          protectedIds.push(added.id);
        }
      }
    }

    // 3) 馆藏超 10：淘汰最旧非院子项
    while (S.snowgallery.length > MAX) {
      var ev2 = oldestCandidate(S, null);
      var ei2 = ev2 ? findIdx(S.snowgallery, ev2.id) : 0;
      if (ei2 < 0) ei2 = 0;
      S.snowgallery.splice(ei2, 1);
    }

    // 4) 旧院子 id 列表绑定 → 重建拷贝（无 id 且未被并入的条目丢弃）
    var want = [];
    for (var m = 0; m < oldYard.length; m++) {
      var o2 = oldYard[m];
      if (!o2) continue;
      var id2 = o2.id;
      if (!id2) {
        // 无 id 项：若刚刚被并入，引用对象就是 o2，其 id 已补上
        if (o2.id) id2 = o2.id;
      }
      if (!id2 || !get(S, id2)) continue;
      if (want.indexOf(id2) < 0) want.push(id2);
    }
    want = want.slice(-MAX_YARD);
    S.snowlist.length = 0;
    for (var w = 0; w < want.length; w++) S.snowlist.push(copyItem(get(S, want[w])));
    return S;
  }

  function emit(S) {
    for (var i = 0; i < _hooks.length; i++) {
      try { _hooks[i](S); } catch (e) { if (typeof console !== 'undefined') console.error('[SnowGallery hook]', e); }
    }
  }

  function bind(S) {
    _bound = S || _bound;
    ensure(_bound);
    emit(_bound);
    return _bound;
  }
  function onMutate(fn) { if (typeof fn === 'function' && _hooks.indexOf(fn) < 0) _hooks.push(fn); return fn; }
  function offMutate(fn) { var i = _hooks.indexOf(fn); if (i >= 0) _hooks.splice(i, 1); }

  function list(Sarg) { var S = ensure(Sarg); return S ? S.snowgallery : []; }
  function count(Sarg) { var S = ensure(Sarg); return S ? S.snowgallery.length : 0; }
  function isFull(Sarg) { return count(Sarg) >= MAX; }
  function yardList(Sarg) { var S = ensure(Sarg); return S ? S.snowlist : []; }
  function yardFull(Sarg) { return yardList(Sarg).length >= MAX_YARD; }
  function isInYard(id, Sarg) { var S = ensure(Sarg); return !!S && findIdx(S.snowlist, String(id)) >= 0; }
  function oldestId(Sarg) { var S = ensure(Sarg); if (!S || !S.snowgallery.length) return null; var c = oldestCandidate(S, null); return c ? c.id : null; }

  function add(item, opts, Sarg) {
    var S = ensure(Sarg);
    if (!S || !item || typeof item !== 'object' || !item.c) return false;
    opts = opts || {};
    // 已存在同 id → 更新
    if (item.id && get(S, item.id)) {
      var ex = get(S, item.id);
      if (item.n != null) ex.n = cleanName(item.n) || ex.n;
      ex.c = cleanCfg(item.c);
      if (item.at > 0) ex.at = Number(item.at);
      if (opts.toYard) toYard(ex.id, { replaceOldest: !!opts.replaceOldest, silent: true }, S);
      syncYard(S);
      emit(S);
      return ex;
    }
    if (S.snowgallery.length >= MAX) {
      if (!opts.replaceOldest) return false;
      var ev = oldestCandidate(S, null);
      if (!ev) return false;
      var ei = findIdx(S.snowgallery, ev.id);
      if (ei >= 0) S.snowgallery.splice(ei, 1);
    }
    var it = normalizeItem({
      id: item.id || undefined,
      n: item.n,
      c: item.c,
      at: item.at
    });
    if (!it) return false;
    if (get(S, it.id)) it.id = uid();
    S.snowgallery.push(it);
    if (opts.toYard) {
      if (S.snowlist.length >= MAX_YARD) {
        if (opts.replaceOldest) S.snowlist.shift();
      }
      if (S.snowlist.length < MAX_YARD && findIdx(S.snowlist, it.id) < 0) S.snowlist.push(copyItem(it));
    }
    syncYard(S);
    emit(S);
    return it;
  }

  function update(id, patch, Sarg) {
    var S = ensure(Sarg);
    if (!S) return false;
    var it = get(S, id);
    if (!it || !patch) return false;
    var changed = false;
    if (patch.n != null) { var nm = cleanName(patch.n); if (nm && nm !== it.n) { it.n = nm; changed = true; } }
    if (patch.c && typeof patch.c === 'object') { it.c = cleanCfg(patch.c); changed = true; }
    if (patch.at > 0) { it.at = Number(patch.at); changed = true; }
    if (!changed) return it;
    syncYard(S);
    emit(S);
    return it;
  }

  function rename(id, name, Sarg) {
    var S = ensure(Sarg);
    if (!S) return false;
    var it = get(S, id);
    if (!it) return false;
    var nm = cleanName(name);
    if (!nm) return false;
    it.n = nm;
    syncYard(S);
    emit(S);
    return true;
  }

  function remove(id, Sarg) {
    var S = ensure(Sarg);
    if (!S) return false;
    id = String(id);
    var gi = findIdx(S.snowgallery, id);
    if (gi < 0) return false;
    S.snowgallery.splice(gi, 1);
    for (var i = S.snowlist.length - 1; i >= 0; i--) if (S.snowlist[i].id === id) S.snowlist.splice(i, 1);
    emit(S);
    return true;
  }

  function toYard(id, opts, Sarg) {
    var S = ensure(Sarg);
    if (!S) return false;
    opts = opts || {};
    var it = get(S, id);
    if (!it) return false;
    if (findIdx(S.snowlist, it.id) >= 0) return true;
    if (S.snowlist.length >= MAX_YARD) {
      if (!opts.replaceOldest) return false;
      S.snowlist.shift();
    }
    S.snowlist.push(copyItem(it));
    syncYard(S);
    if (!opts.silent) emit(S);
    return true;
  }

  function fromYard(id, Sarg) {
    var S = ensure(Sarg);
    if (!S) return false;
    id = String(id);
    var yi = findIdx(S.snowlist, id);
    if (yi < 0) return false;
    S.snowlist.splice(yi, 1);
    emit(S);
    return true;
  }

  // ── 渲染 helper ──────────────────────────────────────────────────────────
  function dateText(at) {
    var d = new Date(Number(at) || 0);
    if (isNaN(d.getTime())) return '';
    function p(n) { return n < 10 ? '0' + n : '' + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function resolveItem(item, Sarg) {
    if (item && typeof item === 'object' && item.c) return item;
    if (typeof item === 'string') { var S = ensure(Sarg); return S ? get(S, item) : null; }
    return null;
  }

  function drawCard(item, opts) {
    opts = opts || {};
    var it = resolveItem(item, opts.state);
    if (!it) return null;
    var art = A();
    if (!art || typeof art.drawSnowman !== 'function') return null;
    var w = Number(opts.width) > 0 ? Number(opts.width) : 150;
    var h = Number(opts.height) > 0 ? Number(opts.height) : Math.round(w * (art.HEIGHT || 160) / (art.WIDTH || 120));
    var dpr = Number(opts.dpr) > 0 ? Number(opts.dpr) : 2;
    var cv = opts.canvas || (typeof document !== 'undefined' && document.createElement ? document.createElement('canvas') : null);
    if (!cv) return null;
    if (!cv.getContext) return null;
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    if (opts.title != null && cv.setAttribute) cv.setAttribute('aria-label', String(opts.title));
    if (cv.style) {
      cv.style.width = w + 'px';
      cv.style.height = h + 'px';
      cv.style.display = 'block';
    }
    try {
      art.drawSnowman(cv, it.c || {});
    } catch (e) {
      if (typeof console !== 'undefined') console.error('[SnowGallery drawCard]', e);
      return cv;
    }
    return cv;
  }

  function cfgOf(item, Sarg) {
    var it = resolveItem(item, Sarg);
    if (!it) return null;
    var art = A();
    var c = cleanCfg(it.c);
    return art && art.norm ? art.norm(c) : c;
  }

  function reset() { _bound = null; _hooks = []; }

  var API = {
    MAX: MAX, MAX_YARD: MAX_YARD, NAME_MAX: NAME_MAX, DEFAULT_NAME: DEFAULT_NAME,
    bind: bind, ensure: ensure, reset: reset,
    list: list, get: function (id, S) { var s = ensure(S); return s ? get(s, id) : null; }, count: count, isFull: isFull,
    yardList: yardList, yardFull: yardFull, isInYard: isInYard, oldestId: oldestId,
    add: add, update: update, rename: rename, remove: remove, toYard: toYard, fromYard: fromYard,
    onMutate: onMutate, offMutate: offMutate,
    drawCard: drawCard, dateText: dateText, cfgOf: cfgOf,
    _copyItem: copyItem
  };
  if (typeof window !== 'undefined') window.SnowGallery = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})();
