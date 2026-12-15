/**
 * 数据层：优先连真实后端（/api），连不上时自动降级成本地 Demo 模式。
 * 本地模式用 localStorage 存，同一浏览器多开几个标签页也能互相看到留言。
 */
(function () {
  'use strict';

  var DB_KEY = 'xmas_web_db_v1';
  var MY_TREE_KEY = 'xmas_web_my_tree';
  var OWNER_KEY = 'xmas_web_owner_tokens';
  var DEV_KEY = 'xmas_web_dev_reveal_';
  var SEEDED_KEY = 'xmas_web_seeded_v2';

  var LIMITS = {
    maxContent: 200,
    minContent: 2,
    maxNickname: 16,
    maxMessagesPerTree: 300,
    maxMessagesPerSender: 10,
    maxOrnaments: 14
  };

  var HATS = ['classic', 'mint', 'berry', 'gold', 'star', 'bow', 'none'];

  // 挂饰目录（和小程序 / 服务端保持同一套 key）
  var ORNAMENT_LIST = [
    { key: 'bauble', name: '玻璃球', emoji: '🔮', shape: 'ball' },
    { key: 'bell', name: '铃铛', emoji: '🔔', shape: 'bell' },
    { key: 'sock', name: '圣诞袜', emoji: '🧦', shape: 'sock' },
    { key: 'star', name: '星星', emoji: '⭐', shape: 'ball' },
    { key: 'gift', name: '礼物盒', emoji: '🎁', shape: 'gift' },
    { key: 'snow', name: '雪花', emoji: '❄️', shape: 'ball' },
    { key: 'candy', name: '糖果', emoji: '🍬', shape: 'ball' },
    { key: 'candle', name: '蜡烛', emoji: '🕯', shape: 'ball' },
    { key: 'bubble', name: '泡泡', emoji: '🫧', shape: 'ball' },
    { key: 'orange', name: '橘子', emoji: '🍊', shape: 'ball' },
    { key: 'ribbon', name: '蝴蝶结', emoji: '🎀', shape: 'ball' },
    { key: 'bear', name: '小熊', emoji: '🧸', shape: 'ball' },
    { key: 'lolli', name: '棒棒糖', emoji: '🍭', shape: 'ball' },
    { key: 'wreath', name: '小树', emoji: '🎄', shape: 'ball' },
    { key: 'snowman', name: '雪人', emoji: '☃️', shape: 'ball' },
    { key: 'deer', name: '驯鹿', emoji: '🦌', shape: 'ball' },
    { key: 'santa', name: '圣诞老人', emoji: '🎅', shape: 'ball' },
    { key: 'ginger', name: '姜饼人', emoji: '🍪', shape: 'ball' },
    { key: 'holly', name: '冬青', emoji: '🌿', shape: 'ball' },
    { key: 'apple', name: '苹果', emoji: '🍎', shape: 'ball' },
    { key: 'dove', name: '和平鸽', emoji: '🕊️', shape: 'ball' },
    { key: 'cupcake', name: '纸杯蛋糕', emoji: '🧁', shape: 'ball' },
    { key: 'chestnut', name: '栗子', emoji: '🌰', shape: 'ball' },
    { key: 'chime', name: '风铃', emoji: '🎐', shape: 'ball' },
    { key: 'cat', name: '圣诞猫', emoji: '🐱', shape: 'ball' },
    { key: 'heart', name: '爱心', emoji: '💗', shape: 'ball' },
    // V1.5 雪王币限定挂饰（在雪屋「雪堆・商店」用雪王币换）
    { key: 'cocoa', name: '热可可', emoji: '☕', shape: 'ball', limited: 150 },
    { key: 'sleigh', name: '小雪橇', emoji: '🛷', shape: 'ball', limited: 220 },
    { key: 'gingerhouse', name: '姜饼屋', emoji: '🏠', shape: 'ball', limited: 260 },
    { key: 'snowglobe', name: '雪花球', emoji: '🔮', shape: 'ball', limited: 320 },
    { key: 'aurora', name: '极光球', emoji: '🌌', shape: 'ball', limited: 380 },
    { key: 'nutcracker', name: '胡桃夹子', emoji: '🎖', shape: 'ball', limited: 420 }
  ];
  var ORNAMENT_MAP = {};
  ORNAMENT_LIST.forEach(function (o) {
    ORNAMENT_MAP[o.key] = o;
  });
  var EMOJI_TO_KEY = {
    '⭐️': 'star', '⭐': 'star', '🔔': 'bell', '🎁': 'gift', '❄️': 'snow', '🍬': 'candy',
    '🕯': 'candle', '🫧': 'bubble', '🍊': 'orange', '🧦': 'sock', '🔮': 'bauble',
    '🎀': 'ribbon', '🧸': 'bear', '🍭': 'lolli', '🎄': 'wreath'
  };

  function ornamentKey(input) {
    if (ORNAMENT_MAP[input]) return input;
    if (EMOJI_TO_KEY[input]) return EMOJI_TO_KEY[input];
    return 'star';
  }

  function ornamentOf(input) {
    return ORNAMENT_MAP[ornamentKey(input)];
  }

  var state = {
    mode: 'local', // api | local
    connected: false,
    serverOffset: 0,
    reason: '',
    publicUrl: '',
    cloudUrl: ''
  };

  // ------------------------------------------------------------ 工具
  function now() {
    return Date.now() + state.serverOffset;
  }

  function load(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function save(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      /* ignore */
    }
  }

  function newId() {
    var s = 'xxxxxxxxxxxxxxxx';
    return s.replace(/x/g, function () {
      return Math.floor(Math.random() * 16).toString(16);
    });
  }

  function newToken() {
    var out = '';
    for (var i = 0; i < 6; i++) out += Math.random().toString(36).slice(2, 8);
    return out.slice(0, 32);
  }

  function cleanText(input, max) {
    if (typeof input !== 'string') return '';
    return input
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
      .trim()
      .slice(0, max);
  }

  function roundChars(n) {
    return n;
  }

  /** 下一个平安夜 20:00（北京时间） */
  function nextRevealAt(ts) {
    var base = ts || now();
    var year = new Date(base + 8 * 3600 * 1000).getUTCFullYear();
    var thisYear = Date.UTC(year, 11, 24, 12, 0, 0, 0);
    return thisYear > base ? thisYear : Date.UTC(year + 1, 11, 24, 12, 0, 0, 0);
  }

  function readDev(id) {
    try {
      return Number(window.sessionStorage.getItem(DEV_KEY + id)) || 0;
    } catch (e) {
      return 0;
    }
  }

  function writeDev(id, ts) {
    try {
      if (ts) window.sessionStorage.setItem(DEV_KEY + id, String(ts));
      else window.sessionStorage.removeItem(DEV_KEY + id);
    } catch (e) {
      /* ignore */
    }
  }

  function revealAtOf(tree) {
    var dev = readDev(tree.id);
    return dev || tree.revealAt;
  }

  function isRevealed(tree) {
    return revealAtOf(tree) <= now();
  }

  function myTrees() {
    return load(MY_TREE_KEY, []);
  }

  function rememberTree(id, token) {
    var list = myTrees().filter(function (t) {
      return t.id !== id;
    });
    list.push({ id: id, token: token, at: Date.now() });
    save(MY_TREE_KEY, list);
    var tokens = load(OWNER_KEY, {});
    tokens[id] = token;
    save(OWNER_KEY, tokens);
  }

  function forgetTree(id) {
    save(
      MY_TREE_KEY,
      myTrees().filter(function (t) {
        return t.id !== id;
      })
    );
    var tokens = load(OWNER_KEY, {});
    delete tokens[id];
    save(OWNER_KEY, tokens);
  }

  function ownerToken(id) {
    var tokens = load(OWNER_KEY, {});
    if (tokens[id]) return tokens[id];
    var found = myTrees().find(function (t) {
      return t.id === id;
    });
    return found ? found.token : '';
  }

  function isMine(id) {
    return !!ownerToken(id);
  }

  // ------------------------------------------------------------ 本地库
  function localDb() {
    var db = load(DB_KEY, { trees: [], messages: [] });
    if (!Array.isArray(db.trees)) db.trees = [];
    if (!Array.isArray(db.messages)) db.messages = [];
    db.messages.forEach(function (m) {
      if (!m.visibility) m.visibility = 'public';
      if (m.ornament) m.ornament = ornamentKey(m.ornament);
    });
    return db;
  }

  function saveLocal(db) {
    save(DB_KEY, db);
    notify();
    try {
      window.localStorage.setItem('xmas_web_ping', String(Date.now()));
    } catch (e) {
      /* ignore */
    }
  }

  function seedDemo() {
    if (load(SEEDED_KEY, false)) return;
    var db = localDb();
    if (db.trees.length) {
      save(SEEDED_KEY, true);
      return;
    }
    var t = Date.now();
    var sample = {
      id: 'demo2026',
      ownerToken: 'demo-owner-token',
      ownerName: '阿澈',
      treeName: '二零二六的冬天',
      hat: 'classic',
      createdAt: t - 3 * 86400000,
      revealAt: nextRevealAt(t),
      messageCount: 3,
      readAt: 0
    };
    var items = [
      ['周小满', '谢谢你今年在无数个下午帮我带咖啡。祝你新的一年，所有的愿望都能被好好接住。', 'star', 'public', t - 5 * 3600000],
      ['陈屿', '平安夜快乐！今年也要一起吃火锅呀，我订好位置了。', 'bell', 'public', t - 26 * 3600000],
      ['一位朋友', '不知道说什么，就祝你冬天有热汤，夜里有人说话。', 'sock', 'owner', t - 2 * 86400000]
    ];
    db.trees.push(sample);
    items.forEach(function (it) {
      db.messages.push({
        id: newId(),
        treeId: sample.id,
        nickname: it[0],
        content: it[1],
        ornament: it[2],
        visibility: it[3],
        image: '',
        createdAt: it[4],
        ip: 'demo'
      });
    });
    saveLocal(db);
    save(SEEDED_KEY, true);
  }

  function statsOf(db, treeId, onlyPublic) {
    var rows = db.messages.filter(function (m) {
      return m.treeId === treeId && (!onlyPublic || (m.visibility || 'public') === 'public');
    });
    var byName = new Map();
    var chars = 0;
    rows.forEach(function (m) {
      chars += (m.content || '').length;
      var item = byName.get(m.nickname) || { name: m.nickname, chars: 0, count: 0, last: 0, images: 0 };
      item.chars += (m.content || '').length;
      item.count += 1;
      if (m.image) item.images += 1;
      item.last = Math.max(item.last, m.createdAt);
      byName.set(m.nickname, item);
    });
    var friends = Array.from(byName.values())
      .sort(function (a, b) {
        return b.last - a.last;
      })
      .slice(0, 8)
      .map(function (f) {
        return { name: f.name, chars: roundChars(f.chars), count: f.count, images: f.images };
      });
    return {
      count: rows.length,
      chars: roundChars(chars),
      friendCount: byName.size,
      images: rows.filter(function (m) {
        return m.image;
      }).length,
      friends: friends,
      serverTime: now()
    };
  }

  function publicTree(tree) {
    var ex = normalizeExtras(tree.extras);
    return {
      id: tree.id,
      ownerName: tree.ownerName,
      treeName: tree.treeName,
      hat: tree.hat,
      createdAt: tree.createdAt,
      revealAt: tree.revealAt,
      messageCount: tree.messageCount || 0,
      extras: ex
    };
  }

  // V1.5/V1.6 extras：雪地布置 sf / 主人无留言挂饰 hang / 互动计数 c.at（ball,cocoa,fw,wish）
  function normalizeExtras(raw) {
    var x = raw && typeof raw === 'object' ? raw : {};
    var c = x.c && typeof x.c === 'object' ? x.c : {};
    var at = x.at && typeof x.at === 'object' ? x.at : {};
    function num(v) {
      v = Number(v);
      return isFinite(v) && v > 0 ? Math.round(v) : 0;
    }
    var hang = (Array.isArray(x.hang) ? x.hang : [])
      .filter(function (k) {
        return typeof k === 'string' && !!ORNAMENT_MAP[k];
      })
      .filter(function (k, i, arr) {
        return arr.indexOf(k) === i;
      })
      .slice(0, LIMITS.maxOrnaments);
    return {
      sf: Array.isArray(x.sf) ? x.sf : [],
      hang: hang,
      c: { ball: num(c.ball), cocoa: num(c.cocoa), fw: num(c.fw), wish: num(c.wish) },
      at: { ball: num(at.ball), cocoa: num(at.cocoa), fw: num(at.fw), wish: num(at.wish) }
    };
  }

  // 本地模式：留言挂饰（新→旧）+ 主人挂的无留言挂饰，共用 maxOrnaments 个树位
  function localOrnaments(db, tree) {
    var mine = isMine(tree.id);
    var ex = normalizeExtras(tree.extras);
    var room = Math.max(0, LIMITS.maxOrnaments - ex.hang.length);
    var fromMsgs = db.messages
      .filter(function (m) {
        return m.treeId === tree.id && (mine || (m.visibility || 'public') === 'public');
      })
      .sort(function (a, b) {
        return b.createdAt - a.createdAt;
      })
      .slice(0, room)
      .map(function (m) {
        return Object.assign({ id: m.id, key: ornamentKey(m.ornament), ornament: ornamentKey(m.ornament), name: m.nickname }, ORNAMENT_MAP[ornamentKey(m.ornament)]);
      });
    var fromHang = ex.hang.map(function (key, i) {
      return { id: 'hang-' + i, key: key, ornament: key, name: '' };
    });
    return fromMsgs.concat(fromHang);
  }

  function publicMessage(m) {
    return {
      id: m.id,
      nickname: m.nickname,
      content: m.content,
      ornament: m.ornament,
      visibility: m.visibility || 'public',
      image: m.image || '',
      createdAt: m.createdAt
    };
  }

  function localCreate(body) {
    var ownerName = cleanText(body.ownerName, 12);
    if (!ownerName) return Promise.reject(new Error('先留个名字吧'));
    var db = localDb();
    var tree = {
      id: newId(),
      ownerToken: newToken(),
      ownerName: ownerName,
      treeName: cleanText(body.treeName, 16) || ownerName + '的圣诞树',
      hat: HATS.indexOf(body.hat) >= 0 ? body.hat : 'classic',
      createdAt: Date.now(),
      revealAt: nextRevealAt(),
      messageCount: 0,
      readAt: 0,
      extras: normalizeExtras()
    };
    db.trees.push(tree);
    saveLocal(db);
    rememberTree(tree.id, tree.ownerToken);
    return Promise.resolve({ tree: publicTree(tree), ownerToken: tree.ownerToken, serverTime: now() });
  }

  function localGet(id) {
    var db = localDb();
    var tree = db.trees.find(function (t) {
      return t.id === id;
    });
    if (!tree) return Promise.reject(Object.assign(new Error('这棵树已经不在雪地里了'), { code: 404 }));
    var mine = isMine(tree.id);
    var revealed = isRevealed(tree);
    var payload = {
      tree: publicTree(tree),
      isOwner: mine,
      revealed: revealed,
      locked: !revealed,
      stats: statsOf(db, tree.id, !mine),
      ornaments: localOrnaments(db, tree),
      serverTime: now(),
      messages: []
    };
    if (revealed) {
      payload.messages = db.messages
        .filter(function (m) {
          return m.treeId === tree.id && (mine || (m.visibility || 'public') === 'public');
        })
        .sort(function (a, b) {
          return a.createdAt - b.createdAt;
        })
        .slice(0, 300)
        .map(publicMessage);
    }
    return Promise.resolve(payload);
  }

  function localMessage(id, mid) {
    var db = localDb();
    var tree = db.trees.find(function (t) {
      return t.id === id;
    });
    if (!tree) return Promise.reject(new Error('这棵树已经不在雪地里了'));
    var msg = db.messages.find(function (m) {
      return m.id === mid && m.treeId === id;
    });
    if (!msg) return Promise.reject(new Error('这份礼物不在了'));
    if (!isRevealed(tree)) {
      return Promise.reject(Object.assign(new Error('平安夜八点才能拆开'), { reason: 'LOCKED' }));
    }
    if ((msg.visibility || 'public') !== 'public' && !isMine(tree.id)) {
      return Promise.reject(Object.assign(new Error('这句话只有树主人能看到'), { reason: 'PRIVATE' }));
    }
    return Promise.resolve({ message: publicMessage(msg), serverTime: now() });
  }

  function localPost(body) {
    var db = localDb();
    var tree = db.trees.find(function (t) {
      return t.id === body.treeId;
    });
    if (!tree) return Promise.reject(new Error('这棵树已经不在雪地里了'));
    var content = cleanText(body.content, LIMITS.maxContent);
    var nickname = cleanText(body.nickname, LIMITS.maxNickname);
    if (content.length < LIMITS.minContent) return Promise.reject(new Error('再多写两个字吧'));
    if (!nickname) return Promise.reject(new Error('留个名字，让 ta 知道是你'));
    if (isMine(tree.id)) return Promise.reject(new Error('这是你自己的树，把链接分享给朋友吧'));
    var rows = db.messages.filter(function (m) {
      return m.treeId === tree.id;
    });
    if (rows.length >= LIMITS.maxMessagesPerTree) return Promise.reject(new Error('这棵树的树枝挂满啦'));
    var mine = rows.filter(function (m) {
      return m.ip === 'local';
    }).length;
    if (mine >= LIMITS.maxMessagesPerSender) {
      return Promise.reject(new Error('你已经留了很多句啦，剩下的留给别人吧'));
    }
    var msg = {
      id: newId(),
      treeId: tree.id,
      nickname: nickname,
      content: content,
      ornament: ornamentKey(body.ornament),
      visibility: body.visibility === 'owner' ? 'owner' : 'public',
      image: typeof body.image === 'string' ? body.image : '',
      createdAt: Date.now(),
      ip: 'local'
    };
    db.messages.push(msg);
    tree.messageCount = (tree.messageCount || 0) + 1;
    saveLocal(db);
    return Promise.resolve({ messageCount: tree.messageCount, messageId: msg.id, stats: statsOf(db, tree.id) });
  }

  function localHat(body) {
    var db = localDb();
    var tree = db.trees.find(function (t) {
      return t.id === body.treeId;
    });
    if (!tree) return Promise.reject(new Error('这棵树已经不在雪地里了'));
    if (!isMine(tree.id)) return Promise.reject(new Error('只有树主人能换帽子'));
    if (HATS.indexOf(body.hat) < 0) return Promise.reject(new Error('这顶帽子还在路上'));
    tree.hat = body.hat;
    saveLocal(db);
    return Promise.resolve({ tree: publicTree(tree) });
  }

  // V1.6：本地模式挂 / 清空「无留言」挂饰（只有树主人能改）
  function localSetHang(treeId, keys) {
    var db = localDb();
    var tree = db.trees.find(function (t) {
      return t.id === treeId;
    });
    if (!tree) return Promise.reject(Object.assign(new Error('这棵树已经不在雪地里了'), { code: 404 }));
    if (!isMine(tree.id)) return Promise.reject(Object.assign(new Error('只有树主人能挂挂饰'), { code: 403 }));
    var ex = normalizeExtras(tree.extras);
    ex.hang = normalizeExtras({ hang: keys || [] }).hang;
    tree.extras = ex;
    saveLocal(db);
    return Promise.resolve({ ok: true, tree: publicTree(tree), extras: ex, ornaments: localOrnaments(db, tree), serverTime: now() });
  }

  // V1.5/V1.6：本地模式互动计数（ball / cocoa / wish；fw 保留兼容）
  function localInteract(treeId, kind) {
    var db = localDb();
    var tree = db.trees.find(function (t) {
      return t.id === treeId;
    });
    if (!tree) return Promise.reject(Object.assign(new Error('这棵树已经不在雪地里了'), { code: 404 }));
    if (['ball', 'cocoa', 'fw', 'wish'].indexOf(kind) < 0) return Promise.reject(Object.assign(new Error('不知道这个互动'), { code: 400 }));
    var ex = normalizeExtras(tree.extras);
    ex.c[kind] = Math.min(99999, (Number(ex.c[kind]) || 0) + 1);
    ex.at[kind] = now();
    tree.extras = ex;
    saveLocal(db);
    return Promise.resolve({ ok: true, extras: ex, serverTime: now() });
  }

  // ------------------------------------------------------------ 远端
  // ------------------------------------------------------------ 云端模式
  var CLOUD = window.CLOUD || {};
  var CLOUD_URL = String(CLOUD.supabaseUrl || '').replace(/\/+$/, '');
  var CLOUD_KEY = String(CLOUD.supabaseAnonKey || '');
  var CLOUD_ON = !!CLOUD_URL;

  function cloudAction(path) {
    var m;
    if (path === 'trees') return { action: 'create' };
    if ((m = /^trees\/([a-z0-9]+)$/i.exec(path))) return { action: 'tree', treeId: m[1] };
    if ((m = /^trees\/([a-z0-9]+)\/messages\/([a-z0-9]+)$/i.exec(path))) {
      return { action: 'message', treeId: m[1], messageId: m[2] };
    }
    if (path === 'messages') return { action: 'postMessage' };
    if (path === 'hat') return { action: 'hat' };
    if (path === 'read') return { action: 'read' };
    if (path === 'track') return { action: 'track' };
    if (path === 'admin') return { action: 'admin' };
    if (path === 'upload') return { action: 'upload' };
    return { action: path };
  }

  function cloudRequest(path, options, attempt) {
    var opts = options || {};
    attempt = attempt || 0;
    var clean = String(path).split('?')[0];
    var qs = String(path).split('?')[1] || '';
    var mapped = cloudAction(clean);
    var body = Object.assign({}, opts.body || {});
    if (/devReveal=1/.test(qs)) body.devReveal = true;
    if (mapped.treeId) body.treeId = mapped.treeId;
    if (mapped.messageId) body.messageId = mapped.messageId;

    var headers = {
      'Content-Type': 'application/json',
      apikey: CLOUD_KEY,
      Authorization: 'Bearer ' + CLOUD_KEY
    };
    var token = ownerToken(body.treeId || opts.treeId);
    if (token) headers['x-owner-token'] = token;
    if (opts.adminKey) headers['x-admin-key'] = opts.adminKey;

    // V1.7.1：网络差时不让人干等 —— 15 秒超时；只读查询遇到瞬时网络错误 / 5xx 自动重试一次
    var readonly = mapped.action === 'tree' || mapped.action === 'state';
    var ms = Number(opts.timeout) > 0 ? Number(opts.timeout) : 15000;
    var ctrl = null;
    var timer = null;
    var init = {
      method: 'POST',
      headers: headers,
      cache: 'no-store',
      body: JSON.stringify({ path: mapped.action, method: opts.method || 'GET', body: body })
    };
    if (typeof AbortController !== 'undefined') {
      ctrl = new AbortController();
      init.signal = ctrl.signal;
      timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, ms);
    }

    function retry(err, retryable) {
      if (timer) { clearTimeout(timer); timer = null; }
      if (readonly && retryable && attempt < 1) {
        return new Promise(function (resolve) { setTimeout(resolve, 600); }).then(function () {
          return cloudRequest(path, options, attempt + 1);
        });
      }
      throw err;
    }

    return fetch(CLOUD_URL + '/functions/v1/tree', init)
      .then(function (res) {
        if (timer) { clearTimeout(timer); timer = null; }
        return readResponse(res).catch(function (err) {
          // 5xx 才算“可能重试”的服务器抖动
          if (err && typeof err.code === 'number' && err.code >= 500) err.retryable = true;
          throw err;
        });
      })
      .catch(function (err) {
        if (err && err.retryable) return retry(err, true);
        if (err && err.name === 'AbortError') {
          var te = new Error('请求超时了，检查一下网络再试');
          te.code = 0;
          te.timeout = true;
          return retry(te, false);
        }
        if (!err || !err.code) {
          var ne = err || new Error('网络不太好，稍后再试');
          if (!ne.message || /Failed to fetch|NetworkError|Load failed/i.test(ne.message)) ne.message = '网络不太好，稍后再试';
          ne.code = 0;
          return retry(ne, true);
        }
        return retry(err, false);
      });
  }

  function readResponse(res) {
    return res
      .json()
      .catch(function () {
        return { ok: false, msg: '服务器返回了奇怪的东西' };
      })
      .then(function (data) {
        if (!res.ok || data.ok === false) {
          var err = new Error(data.msg || '请求失败（' + res.status + '）');
          err.code = res.status;
          err.reason = data.reason;
          throw err;
        }
        if (data && typeof data.serverTime === 'number') state.serverOffset = data.serverTime - Date.now();
        return data;
      });
  }

  function request(path, options) {
    if (CLOUD_ON && path !== 'health') return cloudRequest(path, options);
    var opts = options || {};
    var headers = { 'Content-Type': 'application/json' };
    var token = opts.treeId ? ownerToken(opts.treeId) : '';
    if (token) headers['X-Owner-Token'] = token;
    var init = { method: opts.method || 'GET', headers: headers, cache: 'no-store' };
    if (opts.body) init.body = JSON.stringify(opts.body);
    return fetch('/api/' + path, init).then(function (res) {
      return res
        .json()
        .catch(function () {
          return { ok: false, msg: '服务器返回了奇怪的东西' };
        })
        .then(function (data) {
          if (!res.ok || data.ok === false) {
            var err = new Error(data.msg || '请求失败（' + res.status + '）');
            err.code = res.status;
            err.reason = data.reason;
            throw err;
          }
          return data;
        });
    });
  }

  // 远程模式：本地 Node 后端，或 Supabase 云函数
  function isRemote() {
    return state.mode === 'api' || state.mode === 'cloud';
  }

  // ------------------------------------------------------------ 对外
  var listeners = [];

  function notify() {
    listeners.forEach(function (fn) {
      try {
        fn();
      } catch (e) {
        /* ignore */
      }
    });
  }

  function subscribe(fn) {
    listeners.push(fn);
    var onStorage = function (e) {
      if (!e.key || e.key.indexOf('xmas_web') === 0) notify();
    };
    window.addEventListener('storage', onStorage);
    return function () {
      listeners = listeners.filter(function (f) {
        return f !== fn;
      });
      window.removeEventListener('storage', onStorage);
    };
  }

  function withTimeout(init, ms) {
    if (typeof AbortController === 'undefined') return init;
    try {
      var ctrl = new AbortController();
      init.signal = ctrl.signal;
      setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, ms);
    } catch (e) {}
    return init;
  }

  function init() {
    if (CLOUD_ON) {
      state.mode = 'cloud';
      state.connected = true;
      state.cloudUrl = CLOUD_URL;
      state.publicUrl = String(CLOUD.publicUrl || location.origin).replace(/\/+$/, '');
      state.serverOffset = 0;
      return fetch(CLOUD_URL + '/functions/v1/tree', withTimeout({
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: CLOUD_KEY, Authorization: 'Bearer ' + CLOUD_KEY },
        body: JSON.stringify({ path: 'ping', method: 'GET', body: {} })
      }, 6000))
        .then(function (res) { return res.json(); })
        .then(function (d) {
          if (d && typeof d.serverTime === 'number') state.serverOffset = d.serverTime - Date.now();
        })
        .catch(function () {})
        .then(function () { return state; });
    }
    return fetch('/api/health', { cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) throw new Error('no api');
        return res.json();
      })
      .then(function (data) {
        if (!data || !data.ok) throw new Error('no api');
        state.mode = 'api';
        state.connected = true;
        if (typeof data.publicUrl === 'string') state.publicUrl = data.publicUrl;
        if (typeof data.serverTime === 'number') state.serverOffset = data.serverTime - Date.now();
        return state;
      })
      .catch(function () {
        state.mode = 'local';
        state.connected = false;
        state.reason = '没有连到后端，已自动进入本地演示模式';
        seedDemo();
        return state;
      });
  }

  function resetDemo() {
    try {
      window.localStorage.removeItem(DB_KEY);
      window.localStorage.removeItem(MY_TREE_KEY);
      window.localStorage.removeItem(OWNER_KEY);
      window.localStorage.removeItem(SEEDED_KEY);
    } catch (e) {
      /* ignore */
    }
    seedDemo();
    notify();
  }

  window.Store = {
    LIMITS: LIMITS,
    HATS: HATS,
    ORNAMENTS: ORNAMENT_LIST,
    ornamentOf: ornamentOf,
    ornamentKey: ornamentKey,
    init: init,
    subscribe: subscribe,
    notify: notify,
    state: state,
    now: now,
    nextRevealAt: nextRevealAt,
    revealAtOf: revealAtOf,
    isMine: isMine,
    ownerToken: ownerToken,
    myTrees: myTrees,
    rememberTree: rememberTree,
    forgetTree: forgetTree,
    isRevealed: isRevealed,
    markRevealed: function (id) {
      writeDev(id, Date.now());
      notify();
    },
    clearReveal: function (id) {
      writeDev(id, 0);
      notify();
    },
    track: function (payload) {
      if (!isRemote()) return Promise.resolve({ ok: true });
      return request('track', { method: 'POST', body: payload || {} }).catch(function () {});
    },

    resetDemo: resetDemo,

    createTree: function (body) {
      if (isRemote()) {
        return request('trees', { method: 'POST', body: body }).then(function (data) {
          rememberTree(data.tree.id, data.ownerToken);
          return data;
        });
      }
      return localCreate(body);
    },

    getTree: function (id) {
      if (isRemote()) {
        var dev = readDev(id) ? '?devReveal=1' : '';
        return request('trees/' + encodeURIComponent(id) + dev, { treeId: id });
      }
      return localGet(id);
    },

    getMessage: function (treeId, messageId) {
      if (isRemote()) {
        var dev = readDev(treeId) ? '?devReveal=1' : '';
        return request(
          'trees/' + encodeURIComponent(treeId) + '/messages/' + encodeURIComponent(messageId) + dev,
          { treeId: treeId }
        );
      }
      return localMessage(treeId, messageId);
    },

    uploadImage: function (treeId, dataUrl) {
      if (isRemote()) {
        return request('upload', { method: 'POST', treeId: treeId, body: { treeId: treeId, dataUrl: dataUrl } });
      }
      return Promise.resolve({ ok: true, url: dataUrl });
    },

    setHat: function (treeId, hat) {
      if (isRemote()) {
        return request('hat', { method: 'POST', treeId: treeId, body: { treeId: treeId, hat: hat } });
      }
      return localHat({ treeId: treeId, hat: hat });
    },

    renameTree: function (treeId, patch) {
      if (isRemote()) {
        return request('rename', { method: 'POST', treeId: treeId, body: Object.assign({ treeId: treeId }, patch) });
      }
      return Promise.resolve({ ok: true, tree: { id: treeId } });
    },

    deleteTree: function (treeId, confirm) {
      if (isRemote()) {
        return request('delete', { method: 'POST', treeId: treeId, body: { treeId: treeId, confirm: confirm } });
      }
      return Promise.resolve({ ok: true });
    },

    forgetTree: forgetTree,

    adminCall: function (path, body, adminKey) {
      if (isRemote()) return request(path, { method: 'POST', body: body || {}, adminKey: adminKey });
      return Promise.reject(new Error('只有线上版才有管理接口'));
    },

    state: function (treeId) {
      if (isRemote()) return request('state', { method: 'POST', treeId: treeId, body: { treeId: treeId } });
      return Promise.resolve({ ok: true, tree: null });
    },

    setDiy: function (treeId, patch) {
      if (isRemote()) {
        return request('diy', { method: 'POST', treeId: treeId, body: Object.assign({ treeId: treeId }, patch) });
      }
      return Promise.resolve({ ok: true, tree: Object.assign({ id: treeId }, patch) });
    },

    setScene: function (treeId, scene) {
      if (isRemote()) {
        return request('scene', { method: 'POST', treeId: treeId, body: { treeId: treeId, scene: scene } });
      }
      return Promise.resolve({ ok: true, tree: { id: treeId, scene: scene } });
    },

    postMessage: function (body) {
      if (isRemote()) return request('messages', { method: 'POST', treeId: body.treeId, body: body });
      return localPost(body);
    },

    markRead: function (treeId) {
      if (isRemote()) return request('read', { method: 'POST', treeId: treeId, body: { treeId: treeId } });
      return Promise.resolve({ ok: true });
    },

    // V1.5：我的树页雪地布置（主人）
    setSnowfield: function (treeId, items) {
      if (isRemote()) return request('snowfield', { method: 'POST', treeId: treeId, body: { treeId: treeId, items: items || [] } });
      return Promise.resolve({ ok: true, extras: { sf: items || [] } });
    },

    // V1.6：主人挂「无留言」挂饰（只有装饰、没有留言；与留言挂饰共用 14 个树位）
    setHang: function (treeId, keys) {
      var list = Array.isArray(keys) ? keys.slice(0, LIMITS.maxOrnaments) : [];
      if (isRemote()) return request('hang', { method: 'POST', treeId: treeId, body: { treeId: treeId, ornaments: list } });
      return localSetHang(treeId, list);
    },

    // V1.5/V1.6：给树送热可可 / 扔雪球 / 许愿（wish；fw 仅旧数据兼容）
    interact: function (treeId, kind) {
      if (isRemote()) return request('interact', { method: 'POST', body: { treeId: treeId, kind: kind } });
      return localInteract(treeId, kind);
    },

    // V1.6：许愿（替代手动烟花）
    wish: function (treeId) {
      return window.Store.interact(treeId, 'wish');
    }
  };
})();
