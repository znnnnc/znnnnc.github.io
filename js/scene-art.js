(function () {
  'use strict';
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
  window.xmasSceneArt = SCENE_ART;
})();
