/**
 * 圣诞奇妙夜 V1.6 · 宠物图鉴数据包（10 只）
 * V1.8.1：加成重新分工——10 只宠物各管一项（新增 snowCoins / memCoins / memTime）
 * ------------------------------------------------------------
 * window.PET_PACK —— 数组（10 只，按商店展示顺序），并附带：
 *   .pets        同数组本身（PET_PACK.pets === PET_PACK）
 *   .byKey       { key: pet } 便于按 key 取
 *   .keys        ['snowman', ...] 10 个 key（顺序同展示顺序）
 *   .boxPool     完整盲盒权重池（挂饰 52 + 宠物 33 + 特效 15 = 100，可直接替换 game.html 的 BOX_POOL）
 *   .boxTable    完整概率表 [{ kind, id, key, label, weight, pct }...]（weight 合计 100，pct === weight）
 *   .boxWeightSum / .petBoxWeightTotal / .BOX_TOTAL
 *   .BONUS_TYPES 10 种加成类型的文案与生效规则
 *   .LV_MAX(10) / .HOUSE_MAX(10)
 *   .houseSlots(houseLv)            雪屋可同时上场几只（1~10）
 *   .activeKeys(owned, houseLv)     从 S.pets 取前 houseLv 只（已去重、忽略无效 key）→ 传给 totalPct
 *   .bonusPct(keyOrPet, lv, tm)     单只宠物当前加成百分比（已乘 tm，四舍五入）
 *   .effectText(keyOrPet, lv, tm)   商店/宠物卡展示用文案，如「接礼物雪王币 +20%」
 *   .totalPct(type, keys, levelOf, boostOf)  同类型加成合计（加法叠加）
 *   .boxPoolWithLuck(luckPct)       应用「盲盒出宠概率相对 +X%」后的权重池（直接喂 pickWeighted）
 *   .boxPetChance(luckPct)          应用后抽到宠物的实际概率（%）
 *
 * 每只宠物字段：
 *   key          唯一 key（沿用旧存档：snowman / deer / penguin / bunny；新增 6 只见下）
 *   name         中文名
 *   desc         一句描述
 *   art          可直接 innerHTML 的 HTML 字符串：<span class="pet-inner"><svg viewBox="0 0 120 140">…</svg></span>
 *                （沿用旧 CSS：.pet .pet-inner 走路摇摆；.pet-stage-bunny/penguin/deer .pet-inner 专属动画）
 *   price        售价（雪王币，400~900）
 *   up           升级费用基数：沿用 petUpCost = Math.round(up * lv)
 *   bonus        Lv.1 基础加成百分比（20~35）
 *   bonusPerLv   每升 1 级追加的百分点（Lv.10 = bonus + 9 * bonusPerLv，再乘 tm）
 *   bonusType    加成类型（见 BONUS_TYPES）
 *   bonusLabel   展示用中文前缀
 *   bonusUnit    '%'
 *   boxWeight    盲盒权重（= 概率百分点，10 只合计 33；整池合计 100）
 *   rarity       'starter'（原有 4 只）| 'common' | 'rare' | 'epic'
 *   isNew        是否 V1.6 新增
 *
 * 不依赖 DOM / 浏览器 API；浏览器下挂 window.PET_PACK，Node 下 module.exports = PET_PACK。
 * 引入：<script src="./js/pets-v16.js"></script>（在 game.html 内联脚本之前）。
 */
(function (root) {
  'use strict';

  var VERSION = '1.8.1';
  var LV_MAX = 10;
  var HOUSE_MAX = 10;
  var BOX_TOTAL = 100;

  /* 夜晚雪地的小星芒（4 角星），给每只宠物点缀几颗 */
  function sparkle(x, y, r, color, opacity) {
    var k = r * 0.28;
    return '<path d="M' + x + ' ' + (y - r) +
      ' Q' + (x + k) + ' ' + (y - k) + ' ' + (x + r) + ' ' + y +
      ' Q' + (x + k) + ' ' + (y + k) + ' ' + x + ' ' + (y + r) +
      ' Q' + (x - k) + ' ' + (y + k) + ' ' + (x - r) + ' ' + y +
      ' Q' + (x - k) + ' ' + (y - k) + ' ' + x + ' ' + (y - r) + ' Z" fill="' + color + '"' +
      (opacity == null ? '' : ' opacity="' + opacity + '"') + '/>';
  }

  function art(inner) {
    return '<span class="pet-inner"><svg viewBox="0 0 120 140" xmlns="http://www.w3.org/2000/svg">' +
      inner +
      '</svg></span>';
  }

  /* ---------------------------------------------------------------
   * 加成类型（全部为百分比，多只同类型宠物「加法叠加」）
   *  tm = petBoost(key) = tierMult() * starMult(petStar(key))，由 game.html 传入；缺省 1
   *  pct = Math.round((bonus + (lv - 1) * bonusPerLv) * tm)
   * ------------------------------------------------------------- */
  var BONUS_TYPES = {
    catchCoins: {
      label: '接礼物雪王币',
      text: '接礼物雪王币 +{pct}%',
      rule: '接礼物每局结算：coinMult = 1 + ΣcatchCoins.pct / 100；gain = Math.round(G.score * D.mult * coinMult)。'
    },
    catchScore: {
      label: '接礼物得分',
      text: '接礼物得分 +{pct}%',
      rule: '接礼物每局结束：scoreMult = 1 + ΣcatchScore.pct / 100；effScore = Math.round(G.score * scoreMult)，用 effScore 结算雪王币（gain = Math.round(effScore * D.mult * coinMult)）并刷新最高分。'
    },
    waterGain: {
      label: '浇水成长',
      text: '浇水成长 +{pct}%',
      rule: '浇水：waterGain = Math.round(10 * (1 + (ΣwaterGain.pct + ΣgrowAll.pct) / 100))。'
    },
    fertGain: {
      label: '施肥成长',
      text: '施肥成长 +{pct}%',
      rule: '施肥：fertGain = Math.round(30 * (1 + (ΣfertGain.pct + ΣgrowAll.pct) / 100))。'
    },
    growAll: {
      label: '浇水与施肥成长',
      text: '浇水与施肥成长 +{pct}%',
      rule: '同时计入浇水与施肥：分别叠加进 waterGain / fertGain 的百分比（见上两条）。'
    },
    boxPetLuck: {
      label: '盲盒出宠概率（相对）',
      text: '盲盒抽到宠物的概率相对 +{pct}%',
      rule: '开盲盒抽奖时：PET_PACK.boxPoolWithLuck(totalPct("boxPetLuck", active)) 返回新权重池（宠物权重 ×(1+pct/100)），再交给 pickWeighted。'
    },
    dailyBonus: {
      label: '每日签到/任务奖励',
      text: '每日签到与每日任务奖励 +{pct}%',
      rule: '每日签到 S.coins += Math.round(rw * (1 + pct/100))；每日任务领奖同理（bumpDaily/领奖处）。'
    },
    snowCoins: {
      label: '堆雪人雪王币',
      text: '堆雪人雪王币 +{pct}%',
      rule: '堆雪人结算：coins = Math.round((score * 10 + (9/9 满分 ? 30 : 0)) * (1 + ΣsnowCoins.pct / 100))。'
    },
    memCoins: {
      label: '记忆翻牌雪王币',
      text: '记忆翻牌雪王币 +{pct}%',
      rule: '记忆翻牌结算：total = Math.round((配对 + 全清 + 完美奖励) * (1 + ΣmemCoins.pct / 100))。'
    },
    memTime: {
      label: '记忆翻牌时间',
      text: '记忆翻牌时间 +{pct}%',
      rule: '记忆翻牌开局：本局倒计时 = D.time * (1 + ΣmemTime.pct / 100) 秒。'
    }
  };

  /* ---------------------------------------------------------------
   * 10 只宠物（原有 4 只 key 不变 + V1.6 新增 6 只）
   * ------------------------------------------------------------- */
  var PETS = [
    /* ---------- 原有 4 只（key 沿用旧存档） ---------- */
    {
      key: 'snowman',
      name: '小雪人',
      desc: '红围巾一甩就摇摇晃晃的小雪人，堆起雪人来格外拿手，雪王币也更多。',
      art: art(
        '<ellipse cx="60" cy="128" rx="32" ry="6" fill="rgba(0,0,0,.25)"/>' +
        '<circle cx="60" cy="100" r="26" fill="#ffffff" stroke="#cfe6f5" stroke-width="2"/>' +
        '<circle cx="60" cy="62" r="18" fill="#ffffff" stroke="#cfe6f5" stroke-width="2"/>' +
        '<rect x="43" y="42" width="34" height="6" rx="3" fill="#2b3a4a"/>' +
        '<rect x="48" y="20" width="24" height="23" fill="#2b3a4a"/>' +
        '<rect x="48" y="37" width="24" height="4" fill="#e34b4b"/>' +
        '<g class="sm-eyes"><circle cx="53" cy="58" r="2.2" fill="#22303c"/><circle cx="67" cy="58" r="2.2" fill="#22303c"/></g>' +
        '<path d="M60 62 L75 66 L60 69 Z" fill="#f4a23c"/>' +
        '<path d="M53 72 q7 5 14 0" stroke="#22303c" stroke-width="1.8" fill="none"/>' +
        '<circle cx="60" cy="90" r="2.2" fill="#22303c"/><circle cx="60" cy="102" r="2.2" fill="#22303c"/>' +
        '<path d="M42 78 q18 8 36 0 l-2 8 q-16 6 -32 0 Z" fill="#e34b4b"/>' +
        '<g class="sm-arm-l"><path d="M36 86 L8 74" stroke="#6b4630" stroke-width="3.5" stroke-linecap="round" fill="none"/></g>' +
        '<g class="sm-arm-r"><path d="M84 86 L112 64" stroke="#6b4630" stroke-width="3.5" stroke-linecap="round" fill="none"/></g>' +
        sparkle(24, 30, 3.4, '#cfe9ff', 0.85) + sparkle(98, 44, 2.8, '#cfe9ff', 0.8) + sparkle(16, 96, 2.4, '#cfe9ff', 0.7)
      ),
      price: 400, up: 120, bonus: 20, bonusPerLv: 5,
      bonusType: 'snowCoins', bonusLabel: '堆雪人雪王币', bonusUnit: '%',
      boxWeight: 6, rarity: 'starter', isNew: false
    },
    {
      key: 'deer',
      name: '小驯鹿',
      desc: '红鼻子小驯鹿，跑起来铃铛叮当响，接礼物时眼疾手快得分更高。',
      art: art(
        '<ellipse cx="60" cy="128" rx="31" ry="6" fill="rgba(0,0,0,.25)"/>' +
        '<ellipse cx="86" cy="96" rx="8" ry="7" fill="#f6e3c8" stroke="#8b5a2b" stroke-width="2"/>' +
        '<rect x="44" y="106" width="10" height="18" rx="5" fill="#a86a3a" stroke="#8b5a2b" stroke-width="2"/>' +
        '<rect x="66" y="106" width="10" height="18" rx="5" fill="#a86a3a" stroke="#8b5a2b" stroke-width="2"/>' +
        '<g fill="none" stroke="#6b4630" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M48 38 L42 22 L34 15 M42 22 L52 16"/>' +
          '<path d="M72 38 L78 22 L86 15 M78 22 L68 16"/>' +
        '</g>' +
        '<path d="M40 44 Q24 34 24 50 Q30 60 42 54 Z" fill="#c98a52" stroke="#8b5a2b" stroke-width="2"/>' +
        '<path d="M80 44 Q96 34 96 50 Q90 60 78 54 Z" fill="#c98a52" stroke="#8b5a2b" stroke-width="2"/>' +
        '<path d="M39 47 Q30 42 30 51 Q34 56 41 52 Z" fill="#ffd9c2"/>' +
        '<path d="M81 47 Q90 42 90 51 Q86 56 79 52 Z" fill="#ffd9c2"/>' +
        '<ellipse cx="60" cy="98" rx="24" ry="23" fill="#c98a52" stroke="#8b5a2b" stroke-width="2"/>' +
        '<ellipse cx="60" cy="104" rx="14" ry="14" fill="#f6e3c8"/>' +
        '<path d="M40 78 Q60 89 80 78 L78 87 Q60 96 42 87 Z" fill="#e34b4b" stroke="#b33333" stroke-width="1.5"/>' +
        '<path d="M74 88 L80 104 L72 102 L69 90 Z" fill="#e34b4b" stroke="#b33333" stroke-width="1.5"/>' +
        '<circle cx="60" cy="56" r="24" fill="#c98a52" stroke="#8b5a2b" stroke-width="2"/>' +
        '<ellipse cx="60" cy="68" rx="14" ry="10" fill="#f6e3c8"/>' +
        '<circle cx="44" cy="64" r="4" fill="#ff9d9d" opacity=".5"/>' +
        '<circle cx="76" cy="64" r="4" fill="#ff9d9d" opacity=".5"/>' +
        '<circle cx="51" cy="54" r="3.4" fill="#22303c"/><circle cx="49.9" cy="52.8" r="1.2" fill="#fff"/>' +
        '<circle cx="69" cy="54" r="3.4" fill="#22303c"/><circle cx="67.9" cy="52.8" r="1.2" fill="#fff"/>' +
        '<circle cx="60" cy="65" r="7" fill="#ff8a8a" opacity=".35"/>' +
        '<circle cx="60" cy="65" r="5" fill="#e34b4b"/>' +
        '<circle cx="58.4" cy="63.4" r="1.6" fill="#ffb3b3"/>' +
        '<path d="M60 71 q-4 4 -7 1 M60 71 q4 4 7 1" stroke="#22303c" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
        sparkle(16, 32, 3.6, '#cfe9ff', 0.85) + sparkle(104, 46, 3, '#cfe9ff', 0.8) + sparkle(14, 100, 2.4, '#cfe9ff', 0.7) + sparkle(106, 112, 2.2, '#cfe9ff', 0.6)
      ),
      price: 600, up: 160, bonus: 20, bonusPerLv: 3,
      bonusType: 'catchScore', bonusLabel: '接礼物得分', bonusUnit: '%',
      boxWeight: 4, rarity: 'starter', isNew: false
    },
    {
      key: 'penguin',
      name: '小企鹅',
      desc: '围着薄荷围巾的小企鹅，摇摇摆摆地施肥，总能刨出最深的一铲。',
      art: art(
        '<ellipse cx="60" cy="128" rx="30" ry="6" fill="rgba(0,0,0,.25)"/>' +
        '<ellipse cx="47" cy="121" rx="10" ry="5.5" fill="#f4a23c" stroke="#c97c1f" stroke-width="1.5"/>' +
        '<ellipse cx="73" cy="121" rx="10" ry="5.5" fill="#f4a23c" stroke="#c97c1f" stroke-width="1.5"/>' +
        '<ellipse cx="31" cy="94" rx="8" ry="19" fill="#22303c" transform="rotate(16 31 94)"/>' +
        '<ellipse cx="89" cy="94" rx="8" ry="19" fill="#22303c" transform="rotate(-16 89 94)"/>' +
        '<ellipse cx="60" cy="88" rx="29" ry="35" fill="#2b3a4a" stroke="#1b2833" stroke-width="2"/>' +
        '<ellipse cx="60" cy="97" rx="20" ry="25" fill="#ffffff"/>' +
        '<circle cx="49" cy="60" r="7.5" fill="#ffffff"/><circle cx="71" cy="60" r="7.5" fill="#ffffff"/>' +
        '<circle cx="50" cy="61" r="3.6" fill="#22303c"/><circle cx="48.8" cy="59.6" r="1.3" fill="#fff"/>' +
        '<circle cx="70" cy="61" r="3.6" fill="#22303c"/><circle cx="68.8" cy="59.6" r="1.3" fill="#fff"/>' +
        '<circle cx="40" cy="70" r="3.6" fill="#ff9d9d" opacity=".5"/><circle cx="80" cy="70" r="3.6" fill="#ff9d9d" opacity=".5"/>' +
        '<path d="M60 64 Q65 65 69 69 Q65 73 60 74 Q55 73 51 69 Q55 65 60 64 Z" fill="#f4a23c" stroke="#c97c1f" stroke-width="1.5"/>' +
        '<path d="M52 69 Q60 71 68 69" stroke="#c97c1f" stroke-width="1.2" fill="none"/>' +
        '<path d="M37 77 Q60 88 83 77 L81 86 Q60 96 39 86 Z" fill="#3ecf9c" stroke="#1f9b72" stroke-width="1.5"/>' +
        '<path d="M42 88 L40 104 L49 101 L50 90 Z" fill="#3ecf9c" stroke="#1f9b72" stroke-width="1.5"/>' +
        '<path d="M43 94 L48 93 M43 99 L48 98" stroke="#f4fffb" stroke-width="1.5" opacity=".7" stroke-linecap="round"/>' +
        sparkle(16, 28, 3.4, '#cfe9ff', 0.85) + sparkle(104, 38, 2.8, '#cfe9ff', 0.8) + sparkle(12, 108, 2.2, '#cfe9ff', 0.7) + sparkle(108, 110, 2.4, '#cfe9ff', 0.65)
      ),
      // 每级 +7%：Lv1 20% → 30×1.2=36（旧版 30+5=35）；Lv10 83% → 30×1.83≈55（旧版 30+23=53），保持旧版施肥强度
      price: 600, up: 160, bonus: 20, bonusPerLv: 7,
      bonusType: 'fertGain', bonusLabel: '施肥成长', bonusUnit: '%',
      boxWeight: 4, rarity: 'starter', isNew: false
    },
    {
      key: 'bunny',
      name: '雪兔',
      desc: '爱在雪地里蹦跳的雪兔，蓝围巾一抖，浇过水的树苗就长得格外快。',
      art: art(
        '<ellipse cx="60" cy="128" rx="28" ry="6" fill="rgba(0,0,0,.25)"/>' +
        '<circle cx="88" cy="103" r="9" fill="#ffffff" stroke="#cfe6f5" stroke-width="2"/>' +
        '<g transform="rotate(-9 48 34)"><ellipse cx="48" cy="34" rx="8.5" ry="25" fill="#ffffff" stroke="#cfe6f5" stroke-width="2"/><ellipse cx="48" cy="36" rx="3.8" ry="16" fill="#ffd0dc"/></g>' +
        '<g transform="rotate(9 72 34)"><ellipse cx="72" cy="34" rx="8.5" ry="25" fill="#ffffff" stroke="#cfe6f5" stroke-width="2"/><ellipse cx="72" cy="36" rx="3.8" ry="16" fill="#ffd0dc"/></g>' +
        '<ellipse cx="60" cy="104" rx="25" ry="22" fill="#ffffff" stroke="#cfe6f5" stroke-width="2"/>' +
        '<ellipse cx="46" cy="121" rx="9" ry="5.5" fill="#ffffff" stroke="#cfe6f5" stroke-width="2"/>' +
        '<ellipse cx="74" cy="121" rx="9" ry="5.5" fill="#ffffff" stroke="#cfe6f5" stroke-width="2"/>' +
        '<path d="M38 86 Q60 97 82 86 L80 95 Q60 105 40 95 Z" fill="#7fb7e6" stroke="#4f8fc4" stroke-width="1.5"/>' +
        '<path d="M72 97 L76 111 L68 109 L67 98 Z" fill="#7fb7e6" stroke="#4f8fc4" stroke-width="1.5"/>' +
        '<circle cx="60" cy="68" r="24" fill="#ffffff" stroke="#cfe6f5" stroke-width="2"/>' +
        '<circle cx="50" cy="66" r="3.8" fill="#22303c"/><circle cx="48.7" cy="64.6" r="1.4" fill="#fff"/>' +
        '<circle cx="70" cy="66" r="3.8" fill="#22303c"/><circle cx="68.7" cy="64.6" r="1.4" fill="#fff"/>' +
        '<circle cx="42" cy="74" r="4.2" fill="#ffb3c7" opacity=".6"/><circle cx="78" cy="74" r="4.2" fill="#ffb3c7" opacity=".6"/>' +
        '<path d="M56.5 72 Q60 69.5 63.5 72 Q62 76.5 60 77 Q58 76.5 56.5 72 Z" fill="#ff8fa8"/>' +
        '<path d="M55 79 Q57.5 82 60 79 Q62.5 82 65 79" stroke="#22303c" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
        sparkle(15, 34, 3.4, '#cfe9ff', 0.85) + sparkle(104, 50, 2.8, '#cfe9ff', 0.8) + sparkle(12, 100, 2.2, '#cfe9ff', 0.7) + sparkle(102, 112, 2.4, '#cfe9ff', 0.65)
      ),
      // 每级 +10%：20%+10%×(lv-1) 恰好等价旧版「额外 +(2+(lv-1)) 成长」；Lv10 110% → 10×2.1=21（旧版 10+11=21）
      price: 500, up: 140, bonus: 20, bonusPerLv: 10,
      bonusType: 'waterGain', bonusLabel: '浇水成长', bonusUnit: '%',
      boxWeight: 4, rarity: 'starter', isNew: false
    },

    /* ---------- V1.6 新增 6 只 ---------- */
    {
      key: 'gingerbread',
      name: '姜饼人',
      desc: '刚出炉的姜饼人，口袋里装满肉桂香气和好记性，记忆翻牌时雪王币格外多。',
      art: art(
        '<ellipse cx="60" cy="128" rx="29" ry="6" fill="rgba(0,0,0,.25)"/>' +
        '<g class="gb-arm gb-arm-l"><g transform="rotate(-24 35 66)"><rect x="20" y="60" width="30" height="12" rx="6" fill="#c98546" stroke="#8a5324" stroke-width="2"/><path d="M27 61 v10 M32 61 v10" stroke="#ffffff" stroke-width="2.2" opacity=".95" stroke-linecap="round"/></g></g>' +
        '<g class="gb-arm gb-arm-r"><g transform="rotate(24 85 66)"><rect x="70" y="60" width="30" height="12" rx="6" fill="#c98546" stroke="#8a5324" stroke-width="2"/><path d="M88 61 v10 M93 61 v10" stroke="#ffffff" stroke-width="2.2" opacity=".95" stroke-linecap="round"/></g></g>' +
        '<rect x="43" y="86" width="13" height="32" rx="6.5" fill="#c98546" stroke="#8a5324" stroke-width="2"/>' +
        '<rect x="64" y="86" width="13" height="32" rx="6.5" fill="#c98546" stroke="#8a5324" stroke-width="2"/>' +
        '<path d="M45 111 H54 M66 111 H75" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity=".95"/>' +
        '<rect x="45" y="55" width="30" height="40" rx="15" fill="#c98546" stroke="#8a5324" stroke-width="2"/>' +
        '<circle cx="60" cy="39" r="18" fill="#c98546" stroke="#8a5324" stroke-width="2"/>' +
        '<circle cx="60" cy="66" r="2.8" fill="#e34b4b"/>' +
        '<circle cx="60" cy="76" r="2.8" fill="#3ecf9c"/>' +
        '<circle cx="60" cy="86" r="2.8" fill="#e34b4b"/>' +
        '<path d="M60 58 L48 52 L48 64 Z M60 58 L72 52 L72 64 Z" fill="#e34b4b" stroke="#b33333" stroke-width="1.2" stroke-linejoin="round"/>' +
        '<circle cx="60" cy="58" r="2.6" fill="#ffd9a0" stroke="#b33333" stroke-width="1.2"/>' +
        '<g class="gb-eyes"><circle cx="53" cy="37" r="3" fill="#3a2414"/><circle cx="52" cy="36" r="1" fill="#fff"/>' +
        '<circle cx="67" cy="37" r="3" fill="#3a2414"/><circle cx="66" cy="36" r="1" fill="#fff"/></g>' +
        '<circle cx="46" cy="45" r="3.4" fill="#ff9d9d" opacity=".55"/><circle cx="74" cy="45" r="3.4" fill="#ff9d9d" opacity=".55"/>' +
        '<path d="M53 46 Q60 53 67 46" stroke="#3a2414" stroke-width="2" fill="none" stroke-linecap="round"/>' +
        sparkle(17, 34, 3.4, '#cfe9ff', 0.85) + sparkle(103, 42, 2.8, '#cfe9ff', 0.8) + sparkle(14, 102, 2.2, '#cfe9ff', 0.7) + sparkle(106, 108, 2.4, '#cfe9ff', 0.65)
      ),
      price: 480, up: 140, bonus: 22, bonusPerLv: 2,
      bonusType: 'memCoins', bonusLabel: '记忆翻牌雪王币', bonusUnit: '%',
      boxWeight: 4, rarity: 'common', isNew: true
    },
    {
      key: 'fox',
      name: '小狐狸',
      desc: '把大尾巴当围巾的小狐狸，脑袋转得快，记忆翻牌时倒计时更充裕。',
      art: art(
        '<ellipse cx="60" cy="128" rx="31" ry="6" fill="rgba(0,0,0,.25)"/>' +
        '<g class="fx-tail"><g transform="rotate(-28 92 92)"><ellipse cx="92" cy="92" rx="26" ry="13" fill="#f08a3c" stroke="#b5531e" stroke-width="2"/><ellipse cx="108" cy="92" rx="9" ry="9" fill="#fff5e6" stroke="#b5531e" stroke-width="2"/></g></g>' +
        '<ellipse cx="44" cy="121" rx="9" ry="5.5" fill="#4a3428"/>' +
        '<ellipse cx="69" cy="121" rx="9" ry="5.5" fill="#4a3428"/>' +
        '<ellipse cx="56" cy="101" rx="24" ry="22" fill="#f08a3c" stroke="#b5531e" stroke-width="2"/>' +
        '<ellipse cx="54" cy="106" rx="12" ry="14" fill="#fff5e6"/>' +
        '<path d="M36 84 Q56 96 78 86 L76 95 Q56 104 38 93 Z" fill="#3ecf9c" stroke="#1f9b72" stroke-width="1.5"/>' +
        '<path d="M70 96 L73 111 L65 108 L64 97 Z" fill="#3ecf9c" stroke="#1f9b72" stroke-width="1.5"/>' +
        '<path d="M42 48 L32 16 L56 34 Z" fill="#f08a3c" stroke="#b5531e" stroke-width="2" stroke-linejoin="round"/>' +
        '<path d="M78 48 L88 16 L64 34 Z" fill="#f08a3c" stroke="#b5531e" stroke-width="2" stroke-linejoin="round"/>' +
        '<path d="M43 43 L37 25 L50 35 Z" fill="#ffd9c2"/>' +
        '<path d="M77 43 L83 25 L70 35 Z" fill="#ffd9c2"/>' +
        '<circle cx="60" cy="62" r="25" fill="#f08a3c" stroke="#b5531e" stroke-width="2"/>' +
        '<path d="M40 66 Q31 70 27 76 Q35 78 42 78 Z" fill="#fff5e6"/>' +
        '<path d="M80 66 Q89 70 93 76 Q85 78 78 78 Z" fill="#fff5e6"/>' +
        '<ellipse cx="60" cy="74" rx="15" ry="11" fill="#fff5e6"/>' +
        '<g class="fx-eyes"><circle cx="50" cy="61" r="3.8" fill="#22303c"/><circle cx="48.7" cy="59.6" r="1.4" fill="#fff"/>' +
        '<circle cx="70" cy="61" r="3.8" fill="#22303c"/><circle cx="68.7" cy="59.6" r="1.4" fill="#fff"/></g>' +
        '<circle cx="42" cy="69" r="4" fill="#ff9d9d" opacity=".45"/><circle cx="78" cy="69" r="4" fill="#ff9d9d" opacity=".45"/>' +
        '<path d="M55 70 Q60 67 65 70 Q64 75 60 76.5 Q56 75 55 70 Z" fill="#22303c"/>' +
        '<circle cx="58.2" cy="69.4" r="1.2" fill="#fff" opacity=".6"/>' +
        '<path d="M60 76.5 Q57 80 54 78 M60 76.5 Q63 80 66 78" stroke="#22303c" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
        sparkle(16, 30, 3.6, '#cfe9ff', 0.85) + sparkle(100, 38, 2.8, '#cfe9ff', 0.8) + sparkle(12, 104, 2.2, '#cfe9ff', 0.7) + sparkle(84, 132, 2, '#cfe9ff', 0.6)
      ),
      price: 560, up: 150, bonus: 24, bonusPerLv: 3,
      bonusType: 'memTime', bonusLabel: '记忆翻牌时间', bonusUnit: '%',
      boxWeight: 3, rarity: 'common', isNew: true
    },
    {
      key: 'hedgehog',
      name: '小刺猬',
      desc: '背着红苹果的小刺猬，每天把惊喜藏在松针下，签到和每日任务的雪王币更多。',
      art: art(
        '<ellipse cx="60" cy="128" rx="30" ry="6" fill="rgba(0,0,0,.25)"/>' +
        '<path d="M22 108 L15 97 L24 93 L19 81 L30 80 L29 68 L40 71 L44 57 L54 64 L60 50 L67 62 L77 54 L80 67 L92 64 L90 77 L102 79 L97 91 L107 97 L99 108 Z" fill="#6b4630" stroke="#4a2f1e" stroke-width="2" stroke-linejoin="round"/>' +
        '<ellipse cx="60" cy="108" rx="31" ry="17" fill="#c98a52" stroke="#8b5a2b" stroke-width="2"/>' +
        '<ellipse cx="43" cy="121" rx="6.5" ry="4" fill="#a86a3a" stroke="#8b5a2b" stroke-width="1.5"/>' +
        '<ellipse cx="77" cy="121" rx="6.5" ry="4" fill="#a86a3a" stroke="#8b5a2b" stroke-width="1.5"/>' +
        '<circle cx="44" cy="95" r="6" fill="#c98a52" stroke="#8b5a2b" stroke-width="2"/>' +
        '<circle cx="76" cy="95" r="6" fill="#c98a52" stroke="#8b5a2b" stroke-width="2"/>' +
        '<ellipse cx="60" cy="107" rx="19" ry="12.5" fill="#f6e3c8"/>' +
        '<g class="hd-eyes"><circle cx="51" cy="105" r="3.2" fill="#22303c"/><circle cx="49.9" cy="103.9" r="1.1" fill="#fff"/>' +
        '<circle cx="69" cy="105" r="3.2" fill="#22303c"/><circle cx="67.9" cy="103.9" r="1.1" fill="#fff"/></g>' +
        '<circle cx="43" cy="112" r="3.4" fill="#ff9d9d" opacity=".55"/><circle cx="77" cy="112" r="3.4" fill="#ff9d9d" opacity=".55"/>' +
        '<circle cx="60" cy="104" r="4.6" fill="#22303c"/>' +
        '<circle cx="58.6" cy="102.6" r="1.4" fill="#fff" opacity=".7"/>' +
        '<path d="M54 113 Q60 118 66 113" stroke="#22303c" stroke-width="1.7" fill="none" stroke-linecap="round"/>' +
        '<g class="hd-apple"><path d="M79 57 q1 -4 4 -5" stroke="#6b4630" stroke-width="2.2" fill="none" stroke-linecap="round"/>' +
        '<ellipse cx="85" cy="50.5" rx="3.8" ry="2.2" fill="#3ecf9c" transform="rotate(-25 85 50.5)"/>' +
        '<circle cx="79" cy="62" r="6.5" fill="#e34b4b" stroke="#a52b2b" stroke-width="1.5"/>' +
        '<circle cx="77" cy="60" r="1.8" fill="#ffb3b3" opacity=".7"/></g>' +
        sparkle(16, 38, 3.4, '#cfe9ff', 0.85) + sparkle(103, 40, 2.8, '#cfe9ff', 0.8) + sparkle(12, 112, 2.2, '#cfe9ff', 0.7) + sparkle(107, 114, 2.4, '#cfe9ff', 0.65)
      ),
      price: 520, up: 145, bonus: 20, bonusPerLv: 3,
      bonusType: 'dailyBonus', bonusLabel: '每日签到/任务奖励', bonusUnit: '%',
      boxWeight: 3, rarity: 'common', isNew: true
    },
    {
      key: 'owl',
      name: '猫头鹰',
      desc: '夜航邮差猫头鹰，金色大眼睛能看穿盲盒，抽到宠物的概率更高。',
      art: art(
        '<ellipse cx="60" cy="128" rx="30" ry="6" fill="rgba(0,0,0,.25)"/>' +
        '<path d="M38 44 L32 20 L54 34 Z" fill="#8a6bb5" stroke="#5b4380" stroke-width="2" stroke-linejoin="round"/>' +
        '<path d="M82 44 L88 20 L66 34 Z" fill="#8a6bb5" stroke="#5b4380" stroke-width="2" stroke-linejoin="round"/>' +
        '<ellipse cx="50" cy="123" rx="9" ry="4.5" fill="#f4a23c" stroke="#c97c1f" stroke-width="1.5"/>' +
        '<ellipse cx="70" cy="123" rx="9" ry="4.5" fill="#f4a23c" stroke="#c97c1f" stroke-width="1.5"/>' +
        '<path d="M60 34 C86 34 97 68 93 96 C89 118 76 124 60 124 C44 124 31 118 27 96 C23 68 34 34 60 34 Z" fill="#8a6bb5" stroke="#5b4380" stroke-width="2"/>' +
        '<g class="owl-wings"><ellipse cx="28" cy="90" rx="9" ry="23" fill="#6b4f97" stroke="#5b4380" stroke-width="2" transform="rotate(10 28 90)"/>' +
        '<ellipse cx="92" cy="90" rx="9" ry="23" fill="#6b4f97" stroke="#5b4380" stroke-width="2" transform="rotate(-10 92 90)"/></g>' +
        '<ellipse cx="60" cy="94" rx="22" ry="25" fill="#fdf6e8"/>' +
        '<g fill="none" stroke="#d9c7ee" stroke-width="2" stroke-linecap="round">' +
          '<path d="M48 90 q6 6 12 0 q6 6 12 0"/>' +
          '<path d="M46 100 q7 6 14 0 q7 6 14 0"/>' +
          '<path d="M50 110 q5 5 10 0 q5 5 10 0"/>' +
        '</g>' +
        '<g class="owl-eyes"><circle cx="47" cy="64" r="15" fill="#fdf6e8"/>' +
        '<circle cx="73" cy="64" r="15" fill="#fdf6e8"/>' +
        '<circle cx="47" cy="64" r="8" fill="#f4c66a"/><circle cx="73" cy="64" r="8" fill="#f4c66a"/>' +
        '<circle cx="47" cy="64" r="4.2" fill="#22303c"/><circle cx="45.6" cy="62.6" r="1.5" fill="#fff"/>' +
        '<circle cx="73" cy="64" r="4.2" fill="#22303c"/><circle cx="71.6" cy="62.6" r="1.5" fill="#fff"/></g>' +
        '<path d="M60 68 L67 75 L60 83 L53 75 Z" fill="#f4a23c" stroke="#c97c1f" stroke-width="1.5" stroke-linejoin="round"/>' +
        '<path d="M56 34 L60 20 L64 34 Z" fill="#8a6bb5" stroke="#5b4380" stroke-width="1.5" stroke-linejoin="round"/>' +
        sparkle(16, 34, 3.6, '#e9dcff', 0.85) + sparkle(104, 42, 2.8, '#e9dcff', 0.8) + sparkle(12, 108, 2.2, '#e9dcff', 0.7) + sparkle(108, 108, 2.4, '#e9dcff', 0.65)
      ),
      price: 680, up: 170, bonus: 25, bonusPerLv: 3,
      bonusType: 'boxPetLuck', bonusLabel: '盲盒出宠概率（相对）', bonusUnit: '%',
      boxWeight: 2, rarity: 'rare', isNew: true
    },
    {
      key: 'snowleopard',
      name: '雪豹',
      desc: '踏雪无痕的雪豹，冰蓝色眼睛在夜里发亮，接礼物时像一阵带着雪点的风。',
      art: art(
        '<ellipse cx="60" cy="128" rx="31" ry="6" fill="rgba(0,0,0,.25)"/>' +
        '<g class="sl-tail"><path d="M84 110 C106 112 118 94 110 78 C106 70 97 72 99 82 C102 94 92 102 80 102 Z" fill="#eaf3fb" stroke="#9fc2dc" stroke-width="2"/>' +
        '<circle cx="104" cy="88" r="2.6" fill="#8fb3cf"/><circle cx="108" cy="97" r="2.2" fill="#8fb3cf"/></g>' +
        '<ellipse cx="44" cy="122" rx="9" ry="5.5" fill="#dcebf7" stroke="#9fc2dc" stroke-width="2"/>' +
        '<ellipse cx="72" cy="122" rx="9" ry="5.5" fill="#dcebf7" stroke="#9fc2dc" stroke-width="2"/>' +
        '<ellipse cx="60" cy="102" rx="27" ry="22" fill="#eaf3fb" stroke="#9fc2dc" stroke-width="2"/>' +
        '<ellipse cx="60" cy="109" rx="15" ry="12" fill="#ffffff"/>' +
        '<g fill="none" stroke="#8fb3cf" stroke-width="2.2" opacity=".85"><circle cx="43" cy="96" r="3.4"/><circle cx="76" cy="93" r="3.2"/><circle cx="79" cy="108" r="2.8"/><circle cx="41" cy="110" r="2.6"/></g>' +
        '<circle cx="52" cy="113" r="1.8" fill="#8fb3cf" opacity=".8"/><circle cx="68" cy="113" r="1.8" fill="#8fb3cf" opacity=".8"/>' +
        '<path d="M37 82 Q60 93 83 82 L81 91 Q60 101 39 91 Z" fill="#5b8fd6" stroke="#3c6fb3" stroke-width="1.5"/>' +
        '<path d="M72 93 L76 108 L68 105 L67 94 Z" fill="#5b8fd6" stroke="#3c6fb3" stroke-width="1.5"/>' +
        '<circle cx="43" cy="40" r="11" fill="#eaf3fb" stroke="#9fc2dc" stroke-width="2"/>' +
        '<circle cx="77" cy="40" r="11" fill="#eaf3fb" stroke="#9fc2dc" stroke-width="2"/>' +
        '<circle cx="43" cy="41" r="5.5" fill="#b9d6ea"/>' +
        '<circle cx="77" cy="41" r="5.5" fill="#b9d6ea"/>' +
        '<circle cx="60" cy="58" r="25" fill="#eaf3fb" stroke="#9fc2dc" stroke-width="2"/>' +
        '<g fill="none" stroke="#8fb3cf" stroke-width="2" opacity=".9"><circle cx="60" cy="38" r="2.6"/><circle cx="50" cy="42" r="2.2"/><circle cx="70" cy="42" r="2.2"/></g>' +
        '<ellipse cx="60" cy="69" rx="14" ry="10" fill="#ffffff"/>' +
        '<g class="sl-eyes"><circle cx="50" cy="58" r="4.6" fill="#22303c"/><circle cx="50" cy="58" r="2.6" fill="#6fc7e8"/><circle cx="50" cy="58" r="1.3" fill="#22303c"/><circle cx="48.6" cy="56.4" r="1.2" fill="#fff"/>' +
        '<circle cx="70" cy="58" r="4.6" fill="#22303c"/><circle cx="70" cy="58" r="2.6" fill="#6fc7e8"/><circle cx="70" cy="58" r="1.3" fill="#22303c"/><circle cx="68.6" cy="56.4" r="1.2" fill="#fff"/></g>' +
        '<circle cx="43" cy="67" r="3.6" fill="#ffb3c7" opacity=".5"/><circle cx="77" cy="67" r="3.6" fill="#ffb3c7" opacity=".5"/>' +
        '<path d="M55 66 Q60 63 65 66 Q64 71 60 72.5 Q56 71 55 66 Z" fill="#4f6b85"/>' +
        '<circle cx="58" cy="65.6" r="1.2" fill="#fff" opacity=".6"/>' +
        '<path d="M60 72.5 Q57 76 54 74 M60 72.5 Q63 76 66 74" stroke="#22303c" stroke-width="1.5" fill="none" stroke-linecap="round"/>' +
        sparkle(16, 32, 3.6, '#cfe9ff', 0.9) + sparkle(104, 38, 2.8, '#cfe9ff', 0.85) + sparkle(12, 104, 2.2, '#cfe9ff', 0.75) + sparkle(108, 114, 2.4, '#cfe9ff', 0.7) + sparkle(86, 128, 2, '#cfe9ff', 0.6)
      ),
      price: 780, up: 185, bonus: 30, bonusPerLv: 3,
      bonusType: 'catchCoins', bonusLabel: '接礼物雪王币', bonusUnit: '%',
      boxWeight: 2, rarity: 'epic', isNew: true
    },
    {
      key: 'snowelf',
      name: '雪精灵',
      desc: '住在雪花里的雪精灵，挥一挥星杖，树苗喝饱水也吃饱肥，长得更快。',
      art: art(
        '<ellipse cx="60" cy="128" rx="24" ry="5" fill="rgba(0,0,0,.25)"/>' +
        '<g class="se-wings"><path d="M46 80 C20 56 10 86 30 96 C22 104 34 114 48 102 Z" fill="#bfe6ff" stroke="#8fd0f2" stroke-width="1.5" opacity=".7"/>' +
        '<path d="M74 80 C100 56 110 86 90 96 C98 104 86 114 72 102 Z" fill="#bfe6ff" stroke="#8fd0f2" stroke-width="1.5" opacity=".7"/></g>' +
        '<path d="M60 72 C48 82 40 104 40 116 Q60 127 80 116 C80 104 72 82 60 72 Z" fill="#e8f7ff" stroke="#8fd0f2" stroke-width="2"/>' +
        '<path d="M40 114 Q60 124 80 114 L80 119 Q60 129 40 119 Z" fill="#a8dcf7"/>' +
        '<g stroke="#7fc4e8" stroke-width="1.8" stroke-linecap="round" fill="none"><path d="M60 96 v14 M53 103 h14 M55 98 l10 10 M65 98 l-10 10"/></g>' +
        '<path d="M43 86 Q33 82 28 74" stroke="#ffe0c8" stroke-width="6" fill="none" stroke-linecap="round"/>' +
        '<circle cx="27" cy="72" r="4.2" fill="#ffe0c8" stroke="#d9a98f" stroke-width="1.2"/>' +
        '<path d="M77 86 Q87 82 92 74" stroke="#ffe0c8" stroke-width="6" fill="none" stroke-linecap="round"/>' +
        '<circle cx="93" cy="72" r="4.2" fill="#ffe0c8" stroke="#d9a98f" stroke-width="1.2"/>' +
        '<g class="se-star"><path d="M93 72 L100 48" stroke="#c99733" stroke-width="3" stroke-linecap="round"/>' +
        '<circle cx="101" cy="44" r="9" fill="#ffe08a" opacity=".3"/>' +
        '<path d="M101 36 L103.4 41.6 L109.5 42.2 L104.9 46.3 L106.3 52.3 L101 49.2 L95.7 52.3 L97.1 46.3 L92.5 42.2 L98.6 41.6 Z" fill="#ffe08a" stroke="#e0b04a" stroke-width="1.5" stroke-linejoin="round"/></g>' +
        '<circle cx="60" cy="52" r="21" fill="#ffe3d0" stroke="#d9a98f" stroke-width="2"/>' +
        '<path d="M39 54 C37 30 48 24 60 24 C72 24 83 30 81 54 C77 44 71 39 63 38 C60 45 55 46 51 40 C46 42 42 47 39 54 Z" fill="#d6efff" stroke="#8fd0f2" stroke-width="2"/>' +
        '<path d="M77 34 l1.8 3.8 l4.2 .5 l-3 3 l.8 4.2 l-3.8 -2.1 l-3.8 2.1 l.8 -4.2 l-3 -3 l4.2 -.5 Z" fill="#ffe08a" stroke="#e0b04a" stroke-width="1"/>' +
        '<g class="se-eyes"><circle cx="51" cy="56" r="4" fill="#2b4a66"/><circle cx="49.7" cy="54.6" r="1.4" fill="#fff"/>' +
        '<circle cx="69" cy="56" r="4" fill="#2b4a66"/><circle cx="67.7" cy="54.6" r="1.4" fill="#fff"/></g>' +
        '<circle cx="43" cy="63" r="3.8" fill="#ff9d9d" opacity=".6"/><circle cx="77" cy="63" r="3.8" fill="#ff9d9d" opacity=".6"/>' +
        '<path d="M55 64 Q60 68.5 65 64" stroke="#8a5a4a" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
        sparkle(16, 30, 3.8, '#e9f7ff', 0.9) + sparkle(104, 72, 3, '#e9f7ff', 0.85) + sparkle(13, 92, 2.4, '#e9f7ff', 0.7) + sparkle(112, 36, 2.6, '#e9f7ff', 0.8) + sparkle(96, 120, 2.4, '#e9f7ff', 0.7)
      ),
      price: 880, up: 200, bonus: 35, bonusPerLv: 2,
      bonusType: 'growAll', bonusLabel: '浇水与施肥成长', bonusUnit: '%',
      boxWeight: 1, rarity: 'epic', isNew: true
    }
  ];

  /* ---------- 索引 ---------- */
  var BY_KEY = {};
  var PET_KEYS = [];
  PETS.forEach(function (p) { BY_KEY[p.key] = p; PET_KEYS.push(p.key); });

  /* ---------- 盲盒池：挂饰 52 + 宠物 33 + 特效 15 = 100 ---------- */
  var BOX_POOL = [{ kind: 'orn', w: 52 }];
  PETS.forEach(function (p) { BOX_POOL.push({ kind: 'pet', id: p.key, w: p.boxWeight }); });
  BOX_POOL.push(
    { kind: 'fx', id: 'fireworks', w: 5 },
    { kind: 'fx', id: 'aurora', w: 5 },
    { kind: 'fx', id: 'meteor', w: 5 }
  );

  var BOX_OTHER_LABEL = {
    orn: '挂饰（10 种随机）',
    fireworks: '烟花特效',
    aurora: '极光特效',
    meteor: '流星雨特效'
  };

  var BOX_WEIGHT_SUM = 0;
  var PET_WEIGHT_TOTAL = 0;
  BOX_POOL.forEach(function (it) {
    BOX_WEIGHT_SUM += it.w;
    if (it.kind === 'pet') PET_WEIGHT_TOTAL += it.w;
  });

  var BOX_TABLE = BOX_POOL.map(function (it) {
    var label = it.kind === 'pet' ? BY_KEY[it.id].name : BOX_OTHER_LABEL[it.id || 'orn'];
    return {
      kind: it.kind,
      id: it.id || 'orn',
      key: it.kind === 'pet' ? it.id : null,
      label: label,
      weight: it.w,
      pct: Math.round(it.w / BOX_WEIGHT_SUM * 100000) / 1000
    };
  });

  /* ---------- 工具函数 ---------- */
  function byKeyOf(keyOrPet) {
    if (!keyOrPet) return null;
    if (typeof keyOrPet === 'string') return BY_KEY[keyOrPet] || null;
    if (keyOrPet.key && BY_KEY[keyOrPet.key]) return BY_KEY[keyOrPet.key];
    return keyOrPet.bonusType ? keyOrPet : null;
  }

  function clampLv(lv) {
    lv = Math.floor(Number(lv));
    if (!(lv >= 1)) lv = 1;
    if (lv > LV_MAX) lv = LV_MAX;
    return lv;
  }

  function clampHouse(hlv) {
    hlv = Math.floor(Number(hlv));
    if (!(hlv >= 1)) hlv = 1;
    if (hlv > HOUSE_MAX) hlv = HOUSE_MAX;
    return hlv;
  }

  function normMult(tm) {
    tm = Number(tm);
    if (!(tm > 0)) tm = 1;
    return tm;
  }

  /* 单只宠物当前加成百分比：round((bonus + (lv-1)*bonusPerLv) * tm) */
  function bonusPct(keyOrPet, lv, tm) {
    var p = byKeyOf(keyOrPet);
    if (!p) return 0;
    var base = p.bonus + (clampLv(lv == null ? 1 : lv) - 1) * p.bonusPerLv;
    return Math.round(base * normMult(tm));
  }

  /* 展示文案：如「接礼物雪王币 +20%」 */
  function effectText(keyOrPet, lv, tm) {
    var p = byKeyOf(keyOrPet);
    if (!p) return '';
    var pct = bonusPct(p, lv == null ? 1 : lv, tm);
    var t = BONUS_TYPES[p.bonusType];
    var tpl = (t && t.text) || ((p.bonusLabel || '加成') + ' +{pct}%');
    return tpl.replace('{pct}', String(pct));
  }

  /* 同类型加成合计（加法叠加）。keys 传 activeKeys(...) 的结果，避免未上场的宠物也生效。 */
  function totalPct(type, keys, levelOf, boostOf) {
    if (!keys || !keys.length) return 0;
    var sum = 0;
    var seen = {};
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (seen[k]) continue;
      seen[k] = 1;
      var p = BY_KEY[k];
      if (!p || p.bonusType !== type) continue;
      var lv = 1;
      if (typeof levelOf === 'function') lv = levelOf(k);
      else if (levelOf && typeof levelOf === 'object') lv = levelOf[k];
      var tm = 1;
      if (typeof boostOf === 'function') tm = boostOf(k);
      else if (boostOf && typeof boostOf === 'object') tm = boostOf[k];
      sum += bonusPct(p, lv, tm);
    }
    return sum;
  }

  function houseSlots(houseLv) { return clampHouse(houseLv); }

  /* 从拥有列表 S.pets 取前 houseLv 只上场的宠物（去重；无效 key 跳过） */
  function activeKeys(owned, houseLv) {
    var n = clampHouse(houseLv);
    var out = [];
    var seen = {};
    if (!owned || !owned.length) return out;
    for (var i = 0; i < owned.length && out.length < n; i++) {
      var k = owned[i];
      if (!BY_KEY[k] || seen[k]) continue;
      seen[k] = 1;
      out.push(k);
    }
    return out;
  }

  /* 应用「盲盒出宠概率相对 +luckPct%」：宠物权重 ×(1+luckPct/100)，其余不变 */
  function boxPoolWithLuck(luckPct) {
    var f = 1 + Math.max(0, Number(luckPct) || 0) / 100;
    return BOX_POOL.map(function (it) {
      var o = { kind: it.kind };
      if (it.id) o.id = it.id;
      o.w = it.kind === 'pet' ? Math.round(it.w * f * 1000) / 1000 : it.w;
      return o;
    });
  }

  /* 应用 luck 后，抽到任意宠物的实际概率（%） */
  function boxPetChance(luckPct) {
    var f = 1 + Math.max(0, Number(luckPct) || 0) / 100;
    var petW = PET_WEIGHT_TOTAL * f;
    var otherW = BOX_WEIGHT_SUM - PET_WEIGHT_TOTAL;
    return Math.round(petW / (petW + otherW) * 100000) / 1000;
  }

  /* ---------- 组装导出 window.PET_PACK ---------- */
  var PET_PACK = PETS;
  PET_PACK.version = VERSION;
  PET_PACK.pets = PETS;
  PET_PACK.byKey = BY_KEY;
  PET_PACK.keys = PET_KEYS;
  PET_PACK.LV_MAX = LV_MAX;
  PET_PACK.HOUSE_MAX = HOUSE_MAX;
  PET_PACK.BOX_TOTAL = BOX_TOTAL;
  PET_PACK.boxWeightSum = BOX_WEIGHT_SUM;
  PET_PACK.petBoxWeightTotal = PET_WEIGHT_TOTAL;
  PET_PACK.boxPool = BOX_POOL;
  PET_PACK.boxTable = BOX_TABLE;
  PET_PACK.BONUS_TYPES = BONUS_TYPES;
  PET_PACK.houseSlots = houseSlots;
  PET_PACK.activeKeys = activeKeys;
  PET_PACK.bonusPct = bonusPct;
  PET_PACK.effectText = effectText;
  PET_PACK.totalPct = totalPct;
  PET_PACK.boxPoolWithLuck = boxPoolWithLuck;
  PET_PACK.boxPetChance = boxPetChance;

  root.PET_PACK = PET_PACK;
  if (typeof module !== 'undefined' && module.exports) module.exports = PET_PACK;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
