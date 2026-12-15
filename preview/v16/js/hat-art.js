(function () {
  'use strict';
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

  window.xmasHats = HATS;
  window.xmasTopperHtml = topperHtml;
  window.xmasHatSvg = hatSvg;
  window.xmasBowDecoHtml = bowDecoHtml;
})();
