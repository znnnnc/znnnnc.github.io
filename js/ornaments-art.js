/**
 * 卡通挂饰插画（手绘风 SVG，统一 64×64，白边贴纸感）
 * 由 app.js 在渲染挂饰时取用：window.ORNAMENT_ART[key]
 */
(function () {
  'use strict';
  var A = {};

  A.bauble =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<circle cx="32" cy="37" r="22" fill="#e34b4b" stroke="#fff" stroke-width="3"/>' +
    '<rect x="26" y="7" width="12" height="9" rx="3" fill="#f4c66a" stroke="#fff" stroke-width="2.5"/>' +
    '<ellipse cx="24" cy="29" rx="5" ry="8" fill="#fff" opacity="0.35" transform="rotate(-20 24 29)"/>' +
    '<path d="M22 45 q10 6 20 0" stroke="#fff" stroke-width="2.4" fill="none" opacity="0.85"/>' +
    '</svg>';

  A.bell =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M32 12 q-15 4 -15 24 l-6 11 h42 l-6 -11 q0 -20 -15 -24 Z" fill="#f4c66a" stroke="#fff" stroke-width="3"/>' +
    '<circle cx="32" cy="53" r="5" fill="#e0a23c" stroke="#fff" stroke-width="2.5"/>' +
    '<circle cx="32" cy="10" r="4" fill="#f4c66a" stroke="#fff" stroke-width="2.5"/>' +
    '<circle cx="26" cy="35" r="1.9" fill="#6b4a20"/><circle cx="38" cy="35" r="1.9" fill="#6b4a20"/>' +
    '<path d="M28 41 q4 3 8 0" stroke="#6b4a20" stroke-width="2" fill="none"/>' +
    '</svg>';

  A.sock =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M20 10 h24 v24 q15 3 15 15 q0 10 -13 10 H22 a4 4 0 0 1 -4 -4 Z" fill="#e34b4b" stroke="#fff" stroke-width="3"/>' +
    '<rect x="17" y="7" width="30" height="11" rx="5" fill="#fff"/>' +
    '<path d="M12 44 q10 6 22 4" stroke="#fff" stroke-width="2.4" fill="none" opacity="0.8"/>' +
    '<circle cx="38" cy="44" r="2" fill="#fff"/>' +
    '</svg>';

  A.star =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<polygon points="32,6 39,24 58,25 43,37 48,57 32,46 16,57 21,37 6,25 25,24" fill="#f4c66a" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>' +
    '<circle cx="26" cy="33" r="2" fill="#6b4a20"/><circle cx="38" cy="33" r="2" fill="#6b4a20"/>' +
    '<path d="M27 39 q5 4 10 0" stroke="#6b4a20" stroke-width="2" fill="none"/>' +
    '</svg>';

  A.gift =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<rect x="10" y="26" width="44" height="30" rx="4" fill="#3da06b" stroke="#fff" stroke-width="3"/>' +
    '<rect x="7" y="19" width="50" height="12" rx="4" fill="#f4c66a" stroke="#fff" stroke-width="3"/>' +
    '<rect x="27" y="19" width="10" height="37" fill="#e34b4b" stroke="#fff" stroke-width="2.5"/>' +
    '<path d="M32 19 q-12 -3 -13 -8 q6 -6 13 8 q7 -14 13 -8 q-1 5 -13 8 Z" fill="#e34b4b" stroke="#fff" stroke-width="2.5"/>' +
    '</svg>';

  A.snow =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<g stroke="#fff" stroke-width="3.4" stroke-linecap="round">' +
    '<line x1="32" y1="7" x2="32" y2="57"/><line x1="10" y1="19" x2="54" y2="45"/><line x1="54" y1="19" x2="10" y2="45"/>' +
    '</g>' +
    '<g stroke="#bfe8ff" stroke-width="3.4" stroke-linecap="round">' +
    '<line x1="32" y1="7" x2="32" y2="57"/><line x1="10" y1="19" x2="54" y2="45"/><line x1="54" y1="19" x2="10" y2="45"/>' +
    '<path d="M25 13 l7 5 l7 -5 M25 51 l7 -5 l7 5 M13 24 l8 1 l-1 8 M51 24 l-8 1 l1 8"/>' +
    '</g></svg>';

  A.candy =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M16 24 L4 15 v20 Z" fill="#f28ba3" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>' +
    '<path d="M48 24 L60 15 v20 Z" fill="#f28ba3" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>' +
    '<ellipse cx="32" cy="34" rx="19" ry="15" fill="#f28ba3" stroke="#fff" stroke-width="3"/>' +
    '<path d="M22 24 q10 10 20 20 M42 24 q-10 10 -20 20" stroke="#fff" stroke-width="3" fill="none" opacity="0.9"/>' +
    '</svg>';

  A.candle =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<rect x="22" y="26" width="20" height="32" rx="4" fill="#fff1d6" stroke="#fff" stroke-width="3"/>' +
    '<path d="M32 10 q8 8 0 14 q-8 -6 0 -14 Z" fill="#ffb347" stroke="#fff" stroke-width="2.5"/>' +
    '<circle cx="32" cy="35" r="2" fill="#6b4a20"/><circle cx="39" cy="35" r="2" fill="#6b4a20"/>' +
    '</svg>';

  A.bubble =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<circle cx="26" cy="34" r="18" fill="#bfe8ff" opacity="0.75" stroke="#fff" stroke-width="3"/>' +
    '<circle cx="46" cy="17" r="8" fill="#d9f3ff" opacity="0.8" stroke="#fff" stroke-width="2.5"/>' +
    '<ellipse cx="19" cy="27" rx="4" ry="6" fill="#fff" opacity="0.7" transform="rotate(-25 19 27)"/>' +
    '</svg>';

  A.orange =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<circle cx="32" cy="35" r="21" fill="#f4a23c" stroke="#fff" stroke-width="3"/>' +
    '<path d="M32 15 q2 -9 12 -11 q-1 9 -12 11 Z" fill="#3da06b" stroke="#fff" stroke-width="2.5"/>' +
    '<circle cx="24" cy="34" r="2.2" fill="#6b4a20"/><circle cx="40" cy="34" r="2.2" fill="#6b4a20"/>' +
    '<path d="M27 40 q5 4 10 0" stroke="#6b4a20" stroke-width="2" fill="none"/>' +
    '</svg>';

  A.ribbon =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M30 30 C14 12, 4 20, 8 32 C12 42, 24 38, 30 34 Z" fill="#e34b4b" stroke="#fff" stroke-width="3"/>' +
    '<path d="M34 30 C50 12, 60 20, 56 32 C52 42, 40 38, 34 34 Z" fill="#e34b4b" stroke="#fff" stroke-width="3"/>' +
    '<path d="M30 34 L22 54 L32 48 L42 54 L34 34 Z" fill="#f28ba3" stroke="#fff" stroke-width="3"/>' +
    '<circle cx="32" cy="31" r="6" fill="#f4c66a" stroke="#fff" stroke-width="2.5"/>' +
    '</svg>';

  A.bear =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<circle cx="14" cy="20" r="8" fill="#b07347" stroke="#fff" stroke-width="3"/>' +
    '<circle cx="50" cy="20" r="8" fill="#b07347" stroke="#fff" stroke-width="3"/>' +
    '<circle cx="32" cy="36" r="21" fill="#b07347" stroke="#fff" stroke-width="3"/>' +
    '<ellipse cx="32" cy="44" rx="10" ry="8" fill="#f3d3ac"/>' +
    '<circle cx="25" cy="33" r="2.4" fill="#3a2a1a"/><circle cx="39" cy="33" r="2.4" fill="#3a2a1a"/>' +
    '<ellipse cx="32" cy="40" rx="3.4" ry="2.4" fill="#3a2a1a"/>' +
    '</svg>';

  A.lolli =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<rect x="30" y="35" width="5" height="25" rx="2" fill="#fff1d6" stroke="#fff" stroke-width="2.5"/>' +
    '<circle cx="32" cy="26" r="19" fill="#f28ba3" stroke="#fff" stroke-width="3"/>' +
    '<path d="M32 26 m0 -15 a15 15 0 0 1 12 23" stroke="#fff" stroke-width="4" fill="none"/>' +
    '<path d="M32 26 m0 12 a12 12 0 0 1 -10 -18" stroke="#fff" stroke-width="4" fill="none"/>' +
    '</svg>';

  A.wreath =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<circle cx="32" cy="33" r="21" fill="none" stroke="#2f8a5c" stroke-width="12"/>' +
    '<circle cx="32" cy="33" r="21" fill="none" stroke="#fff" stroke-width="3" opacity="0.9"/>' +
    '<path d="M32 54 q8 6 2 10 q-8 -2 -2 -10 Z" fill="#e34b4b" stroke="#fff" stroke-width="2.5"/>' +
    '<circle cx="20" cy="20" r="3" fill="#e34b4b"/><circle cx="45" cy="21" r="3" fill="#e34b4b"/><circle cx="46" cy="45" r="3" fill="#e34b4b"/>' +
    '</svg>';

  A.snowman =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<circle cx="32" cy="42" r="20" fill="#fff" stroke="#fff" stroke-width="3"/>' +
    '<circle cx="32" cy="22" r="14" fill="#fff" stroke="#fff" stroke-width="3"/>' +
    '<path d="M19 18 h26 l-4 -9 h-18 Z" fill="#3a4a5a" stroke="#fff" stroke-width="2.5"/>' +
    '<circle cx="27" cy="22" r="2" fill="#22303c"/><circle cx="37" cy="22" r="2" fill="#22303c"/>' +
    '<path d="M32 26 l7 3 l-7 3 Z" fill="#f4a23c"/>' +
    '<circle cx="32" cy="40" r="2.4" fill="#22303c"/><circle cx="32" cy="48" r="2.4" fill="#22303c"/>' +
    '</svg>';

  A.deer =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<g stroke="#8a5a35" stroke-width="3.4" fill="none" stroke-linecap="round">' +
    '<path d="M20 20 q-12 -6 -12 -16 M20 20 q-4 -10 2 -16"/><path d="M44 20 q12 -6 12 -16 M44 20 q4 -10 -2 -16"/></g>' +
    '<ellipse cx="32" cy="38" rx="19" ry="20" fill="#b07347" stroke="#fff" stroke-width="3"/>' +
    '<ellipse cx="32" cy="47" rx="9" ry="7" fill="#f3d3ac"/>' +
    '<circle cx="24" cy="34" r="2.4" fill="#3a2a1a"/><circle cx="40" cy="34" r="2.4" fill="#3a2a1a"/>' +
    '<ellipse cx="32" cy="43" rx="3.4" ry="2.4" fill="#e34b4b"/>' +
    '</svg>';

  A.santa =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M12 24 Q20 4 48 10 L48 24 Z" fill="#e34b4b" stroke="#fff" stroke-width="3"/>' +
    '<circle cx="52" cy="11" r="5" fill="#fff"/>' +
    '<circle cx="32" cy="34" r="17" fill="#ffd9b8" stroke="#fff" stroke-width="3"/>' +
    '<path d="M15 38 q4 22 17 22 q13 0 17 -22 q-17 -8 -34 0 Z" fill="#fff" stroke="#fff" stroke-width="3"/>' +
    '<circle cx="26" cy="31" r="2.3" fill="#3a2a1a"/><circle cx="38" cy="31" r="2.3" fill="#3a2a1a"/>' +
    '<circle cx="32" cy="38" r="3.2" fill="#e9a08a"/>' +
    '</svg>';

  A.ginger =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<circle cx="32" cy="19" r="12" fill="#c98a4b" stroke="#fff" stroke-width="3"/>' +
    '<path d="M32 30 v18 M32 34 l-14 8 M32 34 l14 8 M32 46 l-10 12 M32 46 l10 12" stroke="#c98a4b" stroke-width="8" stroke-linecap="round" fill="none"/>' +
    '<path d="M32 30 v18 M32 34 l-14 8 M32 34 l14 8 M32 46 l-10 12 M32 46 l10 12" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none" opacity="0.9"/>' +
    '<circle cx="27" cy="17" r="1.9" fill="#3a2a1a"/><circle cx="37" cy="17" r="1.9" fill="#3a2a1a"/>' +
    '<path d="M28 22 q4 3 8 0" stroke="#3a2a1a" stroke-width="1.8" fill="none"/>' +
    '</svg>';

  A.holly =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M10 30 q14 -14 28 -2 q-12 12 -28 2 Z" fill="#2f8a5c" stroke="#fff" stroke-width="3"/>' +
    '<path d="M54 30 q-14 -14 -28 -2 q12 12 28 2 Z" fill="#2f8a5c" stroke="#fff" stroke-width="3"/>' +
    '<circle cx="26" cy="42" r="7" fill="#e34b4b" stroke="#fff" stroke-width="2.5"/>' +
    '<circle cx="40" cy="44" r="7" fill="#e34b4b" stroke="#fff" stroke-width="2.5"/>' +
    '<circle cx="33" cy="52" r="6" fill="#e34b4b" stroke="#fff" stroke-width="2.5"/>' +
    '</svg>';

  A.apple =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M32 18 q-18 -6 -22 14 q-2 20 14 24 q8 2 8 -2 q0 4 8 2 q16 -4 14 -24 q-4 -20 -22 -14 Z" fill="#e34b4b" stroke="#fff" stroke-width="3"/>' +
    '<path d="M32 17 q0 -9 10 -12 q0 10 -10 12 Z" fill="#3da06b" stroke="#fff" stroke-width="2.5"/>' +
    '<circle cx="24" cy="35" r="2.2" fill="#fff"/><circle cx="40" cy="35" r="2.2" fill="#fff"/>' +
    '<path d="M27 42 q5 4 10 0" stroke="#fff" stroke-width="2" fill="none"/>' +
    '</svg>';

  A.dove =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M12 34 q18 -22 40 -14 q-8 8 -10 20 q-14 8 -30 -6 Z" fill="#fff" stroke="#dfeaf2" stroke-width="3"/>' +
    '<path d="M34 26 q10 -20 18 -10 q-8 2 -12 14 Z" fill="#e8f3fa" stroke="#fff" stroke-width="2.5"/>' +
    '<circle cx="44" cy="30" r="2" fill="#3a2a1a"/>' +
    '<path d="M50 32 l6 2 l-6 2 Z" fill="#f4a23c"/>' +
    '<path d="M16 40 q8 8 18 8 q-10 4 -18 -8 Z" fill="#dfeaf2"/>' +
    '</svg>';

  A.cupcake =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M14 36 h36 l-5 20 h-26 Z" fill="#f4c66a" stroke="#fff" stroke-width="3"/>' +
    '<path d="M12 36 q-2 -16 12 -16 q2 -12 16 -8 q14 -2 14 12 q10 2 4 12 Z" fill="#f28ba3" stroke="#fff" stroke-width="3"/>' +
    '<circle cx="32" cy="22" r="4" fill="#e34b4b" stroke="#fff" stroke-width="2"/>' +
    '<circle cx="26" cy="42" r="2" fill="#3a2a1a"/><circle cx="38" cy="42" r="2" fill="#3a2a1a"/>' +
    '</svg>';

  A.chestnut =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M32 10 q19 0 21 26 q1 18 -21 20 q-22 -2 -21 -20 q2 -26 21 -26 Z" fill="#a35a3b" stroke="#fff" stroke-width="3"/>' +
    '<path d="M12 32 q20 8 40 0" stroke="#f3d3ac" stroke-width="4" fill="none"/>' +
    '<circle cx="25" cy="38" r="2" fill="#fff"/><circle cx="39" cy="38" r="2" fill="#fff"/>' +
    '<path d="M28 44 q4 3 8 0" stroke="#fff" stroke-width="1.8" fill="none"/>' +
    '</svg>';

  A.chime =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M14 14 q18 8 36 0" stroke="#f4c66a" stroke-width="4" fill="none" stroke-linecap="round"/>' +
    '<g stroke="#fff" stroke-width="2.5"><line x1="24" y1="17" x2="24" y2="30"/><line x1="32" y1="18" x2="32" y2="33"/><line x1="40" y1="17" x2="40" y2="30"/></g>' +
    '<rect x="18" y="30" width="12" height="20" rx="4" fill="#bfe8ff"/>' +
    '<rect x="26" y="33" width="12" height="22" rx="4" fill="#f4c66a"/>' +
    '<rect x="34" y="30" width="12" height="20" rx="4" fill="#bfe8ff"/>' +
    '</svg>';

  // 新：戴圣诞帽的橘猫（学图里的角色）
  A.cat =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M14 24 L12 8 L27 16 Z" fill="#f2a65a" stroke="#fff" stroke-width="3"/>' +
    '<path d="M50 24 L52 8 L37 16 Z" fill="#f2a65a" stroke="#fff" stroke-width="3"/>' +
    '<circle cx="32" cy="36" r="20" fill="#f2a65a" stroke="#fff" stroke-width="3"/>' +
    '<circle cx="24" cy="34" r="2.5" fill="#3a2a1a"/><circle cx="40" cy="34" r="2.5" fill="#3a2a1a"/>' +
    '<path d="M29 40 q3 3 6 0" stroke="#7a4a2a" stroke-width="2" fill="none"/>' +
    '<circle cx="18" cy="41" r="3.6" fill="#f7b7a8" opacity="0.85"/>' +
    '<circle cx="46" cy="41" r="3.6" fill="#f7b7a8" opacity="0.85"/>' +
    '<path d="M11 22 Q20 3 46 9 L45 23 Z" fill="#e34b4b" stroke="#fff" stroke-width="3"/>' +
    '<circle cx="48" cy="11" r="5" fill="#fff"/>' +
    '<rect x="9" y="20" width="42" height="8" rx="4" fill="#fff"/>' +
    '</svg>';

  A.heart =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M32 54 Q6 36 10 18 q4 -12 22 -4 q18 -8 22 4 q4 18 -22 36 Z" fill="#f28ba3" stroke="#fff" stroke-width="3"/>' +
    '<circle cx="25" cy="28" r="2.3" fill="#6b2a3a"/><circle cx="39" cy="28" r="2.3" fill="#6b2a3a"/>' +
    '<path d="M27 35 q5 5 10 0" stroke="#6b2a3a" stroke-width="2" fill="none"/>' +
    '</svg>';


  A.gingerhouse =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M32 5 L59 27 L56 33 H8 L5 27 Z" fill="#c98247" stroke="#fff" stroke-width="3" stroke-linejoin="round"/>' +
    '<path d="M10 29 q5 6 10 0 q5 6 10 0 q5 6 10 0 q5 6 10 0 q3 4 6 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>' +
    '<rect x="14" y="32" width="36" height="25" rx="4" fill="#b5713d" stroke="#fff" stroke-width="3"/>' +
    '<rect x="26" y="41" width="12" height="16" rx="5" fill="#7b4a2c" stroke="#fff" stroke-width="2.2"/>' +
    '<circle cx="35" cy="50" r="1.8" fill="#ffe4a8"/>' +
    '<circle cx="20" cy="41" r="4" fill="#f28ba3" stroke="#fff" stroke-width="2"/>' +
    '<circle cx="44" cy="41" r="4" fill="#6fe3c0" stroke="#fff" stroke-width="2"/>' +
    '<circle cx="32" cy="14" r="3.4" fill="#f28ba3" stroke="#fff" stroke-width="2"/>' +
    '</svg>';

  A.snowglobe =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<circle cx="32" cy="28" r="22" fill="#bfe3f5" stroke="#fff" stroke-width="3"/>' +
    '<path d="M12 32 q20 10 40 0 v14 q-20 10 -40 0 Z" fill="#eaf7ff" opacity=".9"/>' +
    '<circle cx="32" cy="37" r="6.4" fill="#fff" stroke="#cfe6f5" stroke-width="1.4"/>' +
    '<circle cx="32" cy="28.4" r="4.6" fill="#fff" stroke="#cfe6f5" stroke-width="1.2"/>' +
    '<circle cx="32" cy="22" r="3.4" fill="#fff" stroke="#cfe6f5" stroke-width="1.2"/>' +
    '<circle cx="30.6" cy="27.6" r="0.9" fill="#22303c"/><circle cx="33.4" cy="27.6" r="0.9" fill="#22303c"/>' +
    '<rect x="26" y="16.5" width="12" height="4.4" rx="1.6" fill="#e34b4b" stroke="#fff" stroke-width="1.4"/>' +
    '<path d="M32 12 q3 2 2 4" stroke="#fff" stroke-width="1.6" fill="none"/>' +
    '<circle cx="16" cy="22" r="1.5" fill="#fff"/><circle cx="48" cy="18" r="1.3" fill="#fff"/><circle cx="45" cy="36" r="1.6" fill="#fff"/><circle cx="19" cy="38" r="1.2" fill="#fff"/><circle cx="50" cy="28" r="1.1" fill="#fff"/>' +
    '<rect x="16" y="48" width="32" height="10" rx="4.5" fill="#8a5433" stroke="#fff" stroke-width="3"/>' +
    '<circle cx="22" cy="53" r="1.6" fill="#ffe4a8"/>' +
    '</svg>';

  A.aurora =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<circle cx="32" cy="32" r="24" fill="#12324a" stroke="#fff" stroke-width="3"/>' +
    '<path d="M13 31 Q24 13 35 24 Q43 32 53 17" stroke="#6fe3b4" stroke-width="4.4" fill="none" stroke-linecap="round" opacity=".9"/>' +
    '<path d="M15 41 Q26 27 38 35 Q46 41 52 29" stroke="#b48cff" stroke-width="3.6" fill="none" stroke-linecap="round" opacity=".8"/>' +
    '<circle cx="22" cy="44" r="1.4" fill="#fff"/><circle cx="40" cy="18" r="1.2" fill="#fff"/><circle cx="46" cy="45" r="1.3" fill="#ffe4a8"/><circle cx="26" cy="15" r="1.1" fill="#fff"/>' +
    '<ellipse cx="22" cy="20" rx="3.4" ry="2" fill="#fff" opacity=".3" transform="rotate(-30 22 20)"/>' +
    '</svg>';

  A.cocoa =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M20 23 h27 v22 a9 9 0 0 1 -9 9 h-9 a9 9 0 0 1 -9 -9 Z" fill="#e34b4b" stroke="#fff" stroke-width="3"/>' +
    '<path d="M47 29 q10 -1 10 8 q0 9 -10 8" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>' +
    '<path d="M47 29 q10 -1 10 8 q0 9 -10 8" fill="none" stroke="#e34b4b" stroke-width="2.4" stroke-linecap="round"/>' +
    '<ellipse cx="33.5" cy="23" rx="14" ry="4.2" fill="#7b4a2c" stroke="#fff" stroke-width="2.6"/>' +
    '<circle cx="27" cy="22.4" r="2.8" fill="#fff"/><circle cx="35" cy="21.6" r="2.5" fill="#fff"/><circle cx="41" cy="22.6" r="2.1" fill="#ffe4a8"/>' +
    '<path d="M26 15 q-3 -4 0 -7 M33 14 q-3 -4 0 -7 M40 15 q-3 -4 0 -7" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/>' +
    '<path d="M24 33 q9 3 19 0" stroke="#fff" stroke-width="2" fill="none" opacity=".5"/>' +
    '</svg>';

  A.sleigh =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M7 47 q-2 -6 6 -6 h26 q10 0 10 7 v4" stroke="#8a5433" stroke-width="4.4" fill="none" stroke-linecap="round"/>' +
    '<rect x="14" y="27" width="32" height="8" rx="4" fill="#c45159"/>' +
    '<path d="M20 35 v12 M35 35 v12 M45 35 v12" stroke="#8a5433" stroke-width="3.6" stroke-linecap="round"/>' +
    '<path d="M15 31 h30" stroke="#ffe4a8" stroke-width="1.8" stroke-dasharray="4 4"/>' +
    '<rect x="20" y="13" width="20" height="15" rx="3" fill="#3aa377" stroke="#fff" stroke-width="2.6"/>' +
    '<rect x="28.5" y="13" width="3.6" height="15" fill="#ffe4a8"/><rect x="20" y="18" width="20" height="3.6" fill="#ffe4a8"/>' +
    '<path d="M30 13 q-8 -8 -7 -2 q0 3 7 2 Z" fill="#ffe4a8"/><path d="M30 13 q8 -8 7 -2 q0 3 -7 2 Z" fill="#ffe4a8"/>' +
    '<circle cx="48" cy="48" r="1.8" fill="#ffe4a8"/>' +
    '</svg>';

  A.nutcracker =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">' +
    '<rect x="23" y="4" width="18" height="17" rx="3" fill="#2b3a4a" stroke="#fff" stroke-width="3"/>' +
    '<rect x="23" y="15" width="18" height="4" fill="#f2c14e"/>' +
    '<circle cx="32" cy="24" r="12" fill="#f4c9a4" stroke="#fff" stroke-width="3"/>' +
    '<circle cx="27.5" cy="23" r="1.8" fill="#22303c"/><circle cx="36.5" cy="23" r="1.8" fill="#22303c"/>' +
    '<path d="M22 29 q10 11 20 0 q-3 13 -10 13 q-7 0 -10 -13 Z" fill="#ffffff" stroke="#e2e8f0" stroke-width="1"/>' +
    '<path d="M32 30 l4 2 l-4 2 Z" fill="#e88a8a"/>' +
    '<rect x="21" y="38" width="22" height="21" rx="5" fill="#d94b4b" stroke="#fff" stroke-width="3"/>' +
    '<circle cx="32" cy="45" r="1.8" fill="#ffe4a8"/><circle cx="32" cy="52" r="1.8" fill="#ffe4a8"/>' +
    '<rect x="21" y="49" width="22" height="3.2" fill="#2b3a4a"/>' +
    '<rect x="14" y="43" width="7" height="11" rx="3" fill="#3aa377" stroke="#fff" stroke-width="2.4"/>' +
    '<rect x="43" y="43" width="7" height="11" rx="3" fill="#3aa377" stroke="#fff" stroke-width="2.4"/>' +
    '</svg>';

  window.ORNAMENT_ART = A;
})();
