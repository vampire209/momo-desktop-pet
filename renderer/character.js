/*
 * Momo & Yuki — hand-built, fully offline SVG chibi rig.
 *
 * Everything in this file is authored with layered Bezier paths, cel-shading
 * gradients, expressive eye replacements and spring-driven articulation.
 * No images, web fonts, CDNs or network requests are used.
 */
(function () {
  'use strict';

  const EXPRESSIONS = ['idle', 'happy', 'blush', 'surprised', 'sleep', 'starry', 'pout'];
  const ACCESSORIES = ['catEars', 'ribbon', 'starClip', 'headphones'];
  const POSES = ['idle', 'walk', 'sit', 'drag', 'land'];

  const THEMES = {
    momo: {
      id: 'momo',
      name: '桃桃',
      fullName: '粉毛桃桃',
      line: '#5b394b',
      lineSoft: '#956079',
      skin: '#fff7f1',
      skinShade: '#f5c8c1',
      skinDeep: '#eaa9aa',
      blush: '#ff9cb4',
      blushDeep: '#f77797',
      hairTop: '#ffe8f3',
      hairMid: '#ffadd1',
      hairBase: '#ef6ba3',
      hairDeep: '#ad2a63',
      hairShade: '#c94680',
      hairGloss: '#fff8fc',
      irisTop: '#ff9dc2',
      irisMid: '#e73878',
      irisBottom: '#8b0f43',
      irisGlow: '#ffd3e3',
      pupil: '#4b0d27',
      gold: '#ffd873',
      goldLine: '#c98a25',
      outfit: '#fff7ee',
      outfitShade: '#ffe0d8',
      outfitTrim: '#f4a9bf',
      outfitDeep: '#c95d82',
      blouse: '#fffdf8',
      skirtTop: '#ca4e80',
      skirtMid: '#9d2f5e',
      skirtBottom: '#6e173f',
      skirtLine: '#5b394b',
      bow: '#d93c71',
      bowLight: '#ff8eaf',
      bowDeep: '#a31e4d',
      sock: '#fffdfb',
      sockShade: '#e7d9e2',
      shoe: '#5c2b3f',
      shoeShade: '#351827',
      shoeShine: '#a75b74',
      earOuter: '#ffd6e8',
      earInner: '#ff9fc2',
      headband: '#f3a7c1',
      accent: '#ff7fae',
      accent2: '#ffd0e1'
    },
    yuki: {
      id: 'yuki',
      name: '雪乃',
      fullName: '白毛雪乃',
      line: '#3d4766',
      lineSoft: '#6d7b9e',
      skin: '#fff9f5',
      skinShade: '#efd0d1',
      skinDeep: '#dfb0b6',
      blush: '#f5a8bb',
      blushDeep: '#eb8098',
      hairTop: '#ffffff',
      hairMid: '#eef4ff',
      hairBase: '#c9dcf9',
      hairDeep: '#8da9d8',
      hairShade: '#b2c9ea',
      hairGloss: '#ffffff',
      irisTop: '#c5f8ff',
      irisMid: '#4fc0f4',
      irisBottom: '#1259b7',
      irisGlow: '#d9fbff',
      pupil: '#0d2a57',
      gold: '#ffe08a',
      goldLine: '#b58a2e',
      outfit: '#f9fcff',
      outfitShade: '#deefff',
      outfitTrim: '#91b9e8',
      outfitDeep: '#42669e',
      blouse: '#ffffff',
      skirtTop: '#31466e',
      skirtMid: '#223451',
      skirtBottom: '#152139',
      skirtLine: '#3d4766',
      bow: '#334e7d',
      bowLight: '#7ea4d7',
      bowDeep: '#1e3257',
      sock: '#fdfeff',
      sockShade: '#dde6f2',
      shoe: '#2e3a58',
      shoeShade: '#172036',
      shoeShine: '#7b8db2',
      earOuter: '#e6f1ff',
      earInner: '#b7d5f5',
      headband: '#a9c9ec',
      accent: '#75c8f0',
      accent2: '#d7efff'
    }
  };

  // Elegant SVG fallback palette for the third selectable character. The
  // normal renderer for Mao is the official Live2D model.
  THEMES.mao = Object.assign({}, THEMES.momo, {
    id: 'mao',
    name: 'Mao',
    fullName: '魔法少女 Mao',
    line: '#4b3a55',
    lineSoft: '#87718e',
    skin: '#fff8f0',
    skinShade: '#f0cdc1',
    skinDeep: '#dfaeab',
    blush: '#f4a4bc',
    blushDeep: '#e37f9f',
    hairTop: '#fff1d1',
    hairMid: '#ffd18d',
    hairBase: '#eaa153',
    hairDeep: '#9f572c',
    hairShade: '#cf8141',
    hairGloss: '#fffaf0',
    irisTop: '#ffecab',
    irisMid: '#e0aa32',
    irisBottom: '#80500f',
    irisGlow: '#fff6cb',
    pupil: '#4a2a09',
    outfit: '#fffaf2',
    outfitShade: '#f7e6c5',
    outfitTrim: '#e6b76a',
    outfitDeep: '#6b4a8b',
    blouse: '#fffdf8',
    skirtTop: '#4b3a68',
    skirtMid: '#36274e',
    skirtBottom: '#21152f',
    skirtLine: '#4b3a55',
    bow: '#70509c',
    bowLight: '#c3a2ec',
    bowDeep: '#4a2f6b',
    sock: '#fffdfb',
    sockShade: '#e8dfea',
    shoe: '#4a2c45',
    shoeShade: '#291627',
    shoeShine: '#8f6b85',
    earOuter: '#ffd9a8',
    earInner: '#ffb987',
    headband: '#e5bc81',
    accent: '#c184ed',
    accent2: '#f2e4ff'
  });

  function starPath(cx, cy, outer, inner) {
    const o = Number(outer) || 10;
    const i = inner === undefined ? o * 0.3 : Number(inner);
    return [
      'M', cx, cy - o,
      'Q', cx + i, cy - i, cx + o, cy,
      'Q', cx + i, cy + i, cx, cy + o,
      'Q', cx - i, cy + i, cx - o, cy,
      'Q', cx - i, cy - i, cx, cy - o,
      'Z'
    ].join(' ');
  }

  const EYE_PATH = 'M-22 -4 C-22 -18 -9 -28 5 -25 C19 -22 25 -10 23 3 C21 17 10 25 -2 23 C-14 21 -23 10 -22 -4 Z';

  function defs(theme) {
    const p = theme.id;
    return `
      <defs>
        <linearGradient id="${p}-hair" x1="38%" y1="0%" x2="62%" y2="100%">
          <stop offset="0%" stop-color="${theme.hairTop}"/>
          <stop offset="38%" stop-color="${theme.hairMid}"/>
          <stop offset="72%" stop-color="${theme.hairBase}"/>
          <stop offset="100%" stop-color="${theme.hairDeep}"/>
        </linearGradient>
        <linearGradient id="${p}-hair-tail" x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stop-color="${theme.hairTop}"/>
          <stop offset="45%" stop-color="${theme.hairMid}"/>
          <stop offset="80%" stop-color="${theme.hairBase}"/>
          <stop offset="100%" stop-color="${theme.hairDeep}"/>
        </linearGradient>
        <linearGradient id="${p}-hair-shade" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${theme.hairShade}" stop-opacity=".2"/>
          <stop offset="100%" stop-color="${theme.hairDeep}" stop-opacity=".82"/>
        </linearGradient>
        <linearGradient id="${p}-hair-gloss" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="${theme.hairGloss}" stop-opacity=".92"/>
          <stop offset="100%" stop-color="${theme.hairGloss}" stop-opacity=".05"/>
        </linearGradient>
        <radialGradient id="${p}-face" cx="46%" cy="40%" r="68%">
          <stop offset="0%" stop-color="${theme.skin}"/>
          <stop offset="72%" stop-color="${theme.skin}"/>
          <stop offset="100%" stop-color="${theme.skinShade}"/>
        </radialGradient>
        <radialGradient id="${p}-blush" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="${theme.blushDeep}" stop-opacity=".65"/>
          <stop offset="58%" stop-color="${theme.blush}" stop-opacity=".35"/>
          <stop offset="100%" stop-color="${theme.blush}" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="${p}-ear-inner" cx="50%" cy="42%" r="58%">
          <stop offset="0%" stop-color="${theme.blush}" stop-opacity=".82"/>
          <stop offset="100%" stop-color="${theme.earInner}" stop-opacity=".3"/>
        </radialGradient>
        <linearGradient id="${p}-iris" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="${theme.irisTop}"/>
          <stop offset="42%" stop-color="${theme.irisMid}"/>
          <stop offset="82%" stop-color="${theme.irisBottom}"/>
          <stop offset="100%" stop-color="${theme.pupil}"/>
        </linearGradient>
        <radialGradient id="${p}-iris-glow" cx="50%" cy="72%" r="55%">
          <stop offset="0%" stop-color="${theme.irisGlow}" stop-opacity=".95"/>
          <stop offset="100%" stop-color="${theme.irisGlow}" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="${p}-pupil" cx="42%" cy="35%" r="65%">
          <stop offset="0%" stop-color="${theme.pupil}" stop-opacity=".7"/>
          <stop offset="100%" stop-color="${theme.pupil}"/>
        </radialGradient>
        <linearGradient id="${p}-sclera" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="65%" stop-color="#fffdfd"/>
          <stop offset="100%" stop-color="${theme.accent2}"/>
        </linearGradient>
        <linearGradient id="${p}-outfit" x1="10%" y1="0%" x2="90%" y2="100%">
          <stop offset="0%" stop-color="${theme.outfit}"/>
          <stop offset="60%" stop-color="${theme.outfit}"/>
          <stop offset="100%" stop-color="${theme.outfitShade}"/>
        </linearGradient>
        <linearGradient id="${p}-blouse" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="100%" stop-color="${theme.blouse}"/>
        </linearGradient>
        <linearGradient id="${p}-skirt" x1="12%" y1="0%" x2="88%" y2="100%">
          <stop offset="0%" stop-color="${theme.skirtTop}"/>
          <stop offset="52%" stop-color="${theme.skirtMid}"/>
          <stop offset="100%" stop-color="${theme.skirtBottom}"/>
        </linearGradient>
        <linearGradient id="${p}-bow" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${theme.bowLight}"/>
          <stop offset="48%" stop-color="${theme.bow}"/>
          <stop offset="100%" stop-color="${theme.bowDeep}"/>
        </linearGradient>
        <linearGradient id="${p}-sock" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="${theme.sockShade}"/>
          <stop offset="28%" stop-color="${theme.sock}"/>
          <stop offset="80%" stop-color="${theme.sock}"/>
          <stop offset="100%" stop-color="${theme.sockShade}"/>
        </linearGradient>
        <linearGradient id="${p}-shoe" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${theme.shoeShine}"/>
          <stop offset="24%" stop-color="${theme.shoe}"/>
          <stop offset="100%" stop-color="${theme.shoeShade}"/>
        </linearGradient>
        <linearGradient id="${p}-headband" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="${theme.headband}"/>
          <stop offset="50%" stop-color="${theme.earOuter}"/>
          <stop offset="100%" stop-color="${theme.headband}"/>
        </linearGradient>
        <linearGradient id="${p}-gold" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#fff8c9"/>
          <stop offset="45%" stop-color="${theme.gold}"/>
          <stop offset="100%" stop-color="${theme.goldLine}"/>
        </linearGradient>
        <linearGradient id="${p}-phone" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${theme.accent2}"/>
          <stop offset="55%" stop-color="${theme.accent}"/>
          <stop offset="100%" stop-color="${theme.outfitDeep}"/>
        </linearGradient>
        <clipPath id="${p}-clip-left"><path d="${EYE_PATH}"/></clipPath>
        <clipPath id="${p}-clip-right"><path d="${EYE_PATH}"/></clipPath>
        <clipPath id="${p}-face-clip">
          <path d="M140 56 C99 54 68 75 65 112 C63 138 81 158 108 168 C121 173 132 176 140 176 C148 176 159 173 172 168 C199 158 217 138 215 112 C212 75 181 54 140 56 Z"/>
        </clipPath>
      </defs>`;
  }

  function eyeMarkup(theme, side, cx, cy) {
    const p = theme.id;
    const mirror = side === 'right';
    const transform = mirror
      ? `translate(${cx} ${cy}) scale(-1 1)`
      : `translate(${cx} ${cy})`;
    return `
      <g class="eye eye-${side}" transform="${transform}" data-side="${side}">
        <g class="eye-blink">
          <g class="eye-open">
            <path class="eye-white" d="${EYE_PATH}" fill="url(#${p}-sclera)" stroke="${theme.lineSoft}" stroke-width=".8"/>
            <g clip-path="url(#${p}-clip-${side})">
              <g class="eye-look">
                <ellipse cx="0" cy="1.5" rx="16.4" ry="19.4" fill="url(#${p}-iris)"/>
                <ellipse cx="0" cy="8.5" rx="10.8" ry="9" fill="url(#${p}-iris-glow)"/>
                <ellipse cx="0" cy="2.4" rx="7" ry="10" fill="url(#${p}-pupil)"/>
                <ellipse cx="-2.1" cy="3.4" rx="3.2" ry="5.1" fill="${theme.pupil}" opacity=".82"/>
                <path class="iris-crescent" d="M-13 6 C-8 15 8 16 15 6 C11 18 4 22 -2 21 C-9 20 -14 14 -13 6 Z" fill="url(#${p}-iris-glow)" opacity=".55"/>
                <ellipse cx="5.5" cy="6" rx="3.4" ry="2.1" fill="${theme.irisGlow}" opacity=".26"/>
              </g>
              <path class="eye-inner-shadow" d="M-24 -8 C-18 -24 -1 -30 14 -25 C3 -23 -9 -15 -14 -4 C-18 5 -17 14 -12 20 C-22 12 -26 2 -24 -8 Z" fill="${theme.line}" opacity=".12"/>
            </g>
            <path class="upper-lash" d="M-23 -5 C-21 -21 -7 -29 8 -25 C20 -22 26 -13 24 -5 C18 -15 7 -21 -4 -18 C-14 -16 -20 -12 -23 -5 Z" fill="${theme.line}"/>
            <path class="lash-wing" d="M-23 -4 C-29 -10 -33 -6 -31 0 C-27 -1 -24 0 -21 2 Z" fill="${theme.line}"/>
            <path class="lower-lash" d="M-20 14 C-12 22 4 24 15 16" fill="none" stroke="${theme.lineSoft}" stroke-width="2" stroke-linecap="round" opacity=".7"/>
            <g class="eye-sparkles">
              <ellipse cx="-7" cy="-9" rx="5.2" ry="5.9" fill="#ffffff"/>
              <circle cx="7.4" cy="9.6" r="2.2" fill="#ffffff"/>
              <circle cx="-11" cy="6.5" r="1.15" fill="#ffffff" opacity=".85"/>
            </g>
          </g>
          <g class="eye-happy">
            <path d="M-18 3 Q0 -18 18 3" fill="none" stroke="${theme.line}" stroke-width="4" stroke-linecap="round"/>
            <path d="M-18 4 Q0 -12 18 4" fill="none" stroke="${theme.hairGloss}" stroke-width="1.1" stroke-linecap="round" opacity=".6"/>
          </g>
          <g class="eye-starry">
            <path class="star-eye" d="${starPath(0, 0, 19, 5.5)}" fill="url(#${p}-gold)" stroke="${theme.goldLine}" stroke-width="1.2"/>
            <circle cx="0" cy="0" r="3.4" fill="#ffffff" opacity=".95"/>
            <circle cx="-12" cy="-9" r="2.2" fill="#ffffff" opacity=".9"/>
            <circle cx="12" cy="10" r="1.5" fill="#ffffff" opacity=".85"/>
          </g>
        </g>
        <path class="eye-shut-line" d="M-22 1 C-10 11 10 12 22 1" fill="none" stroke="${theme.line}" stroke-width="3.7" stroke-linecap="round"/>
        <g class="eye-closed-lash">
          <path d="M-20 -1 C-11 9 11 9 20 -1" fill="none" stroke="${theme.line}" stroke-width="3.7" stroke-linecap="round"/>
          <path d="M-16 4 L-19 9 M0 7 L0 12 M16 4 L19 9" fill="none" stroke="${theme.line}" stroke-width="2.1" stroke-linecap="round"/>
          <path d="M-18 -2 C-9 5 9 5 18 -2" fill="none" stroke="${theme.hairGloss}" stroke-width="1" opacity=".5"/>
        </g>
      </g>`;
  }

  function legMarkup(theme, side) {
    const p = theme.id;
    const left = side === 'left';
    const hipX = left ? 124 : 156;
    const hipY = 251;
    const skinPath = left
      ? 'M116 247 C112 260 111 276 115 289 L132 289 C134 275 133 259 130 247 Z'
      : 'M160 247 C157 259 156 275 158 289 L175 289 C179 276 178 260 174 247 Z';
    const sockPath = left
      ? 'M114 263 C112 274 113 283 115 290 L132 290 C134 282 134 272 133 263 Z'
      : 'M158 263 C156 272 156 282 158 290 L175 290 C177 283 178 273 176 263 Z';
    const shoePath = left
      ? 'M111 286 C105 290 105 297 111 301 C120 304 129 303 134 300 C139 297 138 290 134 286 C127 284 118 284 111 286 Z'
      : 'M158 286 C154 290 153 297 158 300 C164 304 173 303 179 299 C184 296 183 289 178 286 C171 284 164 284 158 286 Z';
    const solePath = left
      ? 'M108 297 C114 302 129 304 137 298'
      : 'M155 297 C162 303 176 302 182 297';
    return `
      <g class="leg" transform="translate(${hipX} ${hipY})">
        <g class="leg-pivot leg-${side}">
          <g transform="translate(${-hipX} ${-hipY})">
            <path class="leg-skin" d="${skinPath}" fill="${theme.skin}" stroke="${theme.line}" stroke-width="2"/>
            <path class="sock" d="${sockPath}" fill="url(#${p}-sock)" stroke="${theme.lineSoft}" stroke-width="1.4"/>
            <path class="sock-cuff" d="${left ? 'M114 265 C121 269 129 269 133 265' : 'M158 265 C164 269 172 269 176 265'}" fill="none" stroke="${theme.sockShade}" stroke-width="2" stroke-linecap="round"/>
            <path class="sock-lace" d="${left ? 'M116 269 Q120 272 124 269 Q128 272 132 269' : 'M160 269 Q164 272 168 269 Q172 272 176 269'}" fill="none" stroke="${theme.outfitTrim}" stroke-width="1.1" stroke-linecap="round" opacity=".8"/>
            <path class="shoe" d="${shoePath}" fill="url(#${p}-shoe)" stroke="${theme.line}" stroke-width="2"/>
            <path class="shoe-shine" d="${left ? 'M116 288 C121 286 128 287 131 289' : 'M162 288 C168 286 175 287 177 289'}" fill="none" stroke="${theme.shoeShine}" stroke-width="2.1" stroke-linecap="round" opacity=".9"/>
            <path class="shoe-sole" d="${solePath}" fill="none" stroke="${theme.shoeShade}" stroke-width="2" stroke-linecap="round"/>
            <path class="shoe-strap" d="${left ? 'M120 287 L132 289' : 'M160 288 L172 286'}" fill="none" stroke="${theme.shoeShade}" stroke-width="2.2" stroke-linecap="round"/>
            <circle class="shoe-button" cx="${left ? 126 : 168}" cy="288" r="1.8" fill="${theme.gold}"/>
          </g>
        </g>
      </g>`;
  }

  function skirtMarkup(theme) {
    const p = theme.id;
    return `
      <g class="skirt-wrap">
        <path class="skirt" d="M140 236 C161 236 175 241 182 248 C177 255 177 262 187 271 C170 278 110 278 93 271 C103 262 103 255 98 248 C105 241 119 236 140 236 Z" fill="url(#${p}-skirt)" stroke="${theme.skirtLine}" stroke-width="2.1"/>
        <path class="skirt-shadow" d="M96 253 C112 259 168 259 184 253 C180 261 181 266 186 271 C168 277 112 277 94 271 C99 266 100 261 96 253 Z" fill="${theme.skirtBottom}" opacity=".26"/>
        <path class="skirt-waistband" d="M99 247 C117 254 163 254 181 247" fill="none" stroke="${theme.skirtLine}" stroke-width="2.2" opacity=".75"/>
        <g class="pleats" stroke="${theme.hairGloss}" stroke-width="1.2" opacity=".34" stroke-linecap="round">
          <path d="M112 247 L103 268"/>
          <path d="M126 250 L120 274"/>
          <path d="M140 251 L140 276"/>
          <path d="M154 250 L160 274"/>
          <path d="M168 247 L177 268"/>
        </g>
        <g class="pleats-dark" stroke="${theme.skirtBottom}" stroke-width="1" opacity=".3" stroke-linecap="round">
          <path d="M119 249 L111 273"/>
          <path d="M133 251 L128 275"/>
          <path d="M147 251 L152 275"/>
          <path d="M161 249 L169 273"/>
        </g>
        <path class="skirt-hem" d="M94 270 C112 277 168 277 186 270" fill="none" stroke="${theme.hairGloss}" stroke-width="1" opacity=".42"/>
      </g>`;
  }

  function bodyMarkup(theme) {
    const p = theme.id;
    const isMomo = theme.id === 'momo';
    return `
      <g id="body-root">
        <g class="legs-layer">
          ${legMarkup(theme, 'left')}
          ${legMarkup(theme, 'right')}
        </g>
        ${skirtMarkup(theme)}
        <g id="torso-breathe">
          <path class="neck" d="M130 157 C131 171 131 181 129 187 L151 187 C149 179 149 169 150 157 Z" fill="${theme.skin}" stroke="${theme.line}" stroke-width="1.8"/>
          <path class="neck-shadow" d="M129 174 C135 180 146 181 151 174 C150 181 146 186 140 187 C134 186 130 181 129 174 Z" fill="${theme.skinDeep}" opacity=".42"/>
          <path class="torso-cardigan" d="M140 180 C124 180 111 184 104 191 C98 200 97 218 102 238 C109 247 124 250 140 250 C156 250 171 247 178 238 C183 218 182 200 176 191 C169 184 156 180 140 180 Z" fill="url(#${p}-outfit)" stroke="${theme.line}" stroke-width="2.2"/>
          <path class="torso-inner-shadow" d="M104 193 C99 207 99 225 104 237 C111 245 124 248 140 248 C156 248 169 245 176 237 C181 225 181 207 176 193 C171 203 168 218 169 236 C158 242 122 242 111 236 C112 218 109 203 104 193 Z" fill="${theme.outfitShade}" opacity=".5"/>
          <path class="blouse" d="M140 180 C132 180 126 183 122 187 C129 199 132 218 128 242 C136 246 146 246 153 242 C149 218 152 199 159 187 C155 183 148 180 140 180 Z" fill="url(#${p}-blouse)" stroke="${theme.lineSoft}" stroke-width="1.2"/>
          <path class="cardigan-lapel left" d="M140 181 C131 181 122 185 117 191 C124 204 126 220 124 233 C116 224 112 211 114 198 C119 189 129 183 140 181 Z" fill="${theme.outfitShade}" stroke="${theme.lineSoft}" stroke-width="1.3"/>
          <path class="cardigan-lapel right" d="M140 181 C149 181 158 185 163 191 C156 204 154 220 156 233 C164 224 168 211 166 198 C161 189 151 183 140 181 Z" fill="${theme.outfitShade}" stroke="${theme.lineSoft}" stroke-width="1.3"/>
          <g class="cardigan-frills" fill="none" stroke="${theme.outfitTrim}" stroke-width="1.8" stroke-linecap="round">
            <path d="M105 236 Q110 241 116 237 Q122 242 128 238"/>
            <path d="M152 238 Q158 242 164 237 Q170 241 175 236"/>
          </g>
          ${isMomo
            ? `<path class="cardigan-button" d="M140 213 L145 216 L140 219 L135 216 Z" fill="${theme.outfitTrim}" stroke="${theme.outfitDeep}" stroke-width="1"/>
               <circle cx="140" cy="228" r="2" fill="${theme.outfitTrim}" stroke="${theme.outfitDeep}" stroke-width=".8"/>
               <path class="pocket" d="M117 223 C116 229 118 234 123 235" fill="none" stroke="${theme.outfitTrim}" stroke-width="1.4" stroke-linecap="round"/>`
            : `<path class="sailor-collar" d="M112 187 C119 195 129 200 140 201 C151 200 161 195 168 187 L175 199 C163 207 152 210 140 210 C128 210 117 207 105 199 Z" fill="#fdfeff" stroke="${theme.outfitDeep}" stroke-width="1.8"/>
               <path class="collar-stripe" d="M113 193 C122 201 131 205 140 206 C149 205 158 201 167 193" fill="none" stroke="${theme.outfitTrim}" stroke-width="1.3"/>
               <path class="collar-star" d="${starPath(168, 203, 5.5, 1.6)}" fill="${theme.gold}" stroke="${theme.goldLine}" stroke-width=".8"/>
               <circle cx="140" cy="229" r="2" fill="${theme.outfitTrim}" stroke="${theme.outfitDeep}" stroke-width=".8"/>`}
          <g class="chest-bow" transform="translate(140 200)">
            <path class="bow-tail left" d="M-3 4 C-12 12 -16 20 -13 25 C-8 21 -5 13 -1 8 Z" fill="${theme.bow}" stroke="${theme.line}" stroke-width="1.2"/>
            <path class="bow-tail right" d="M3 4 C12 12 16 20 13 25 C8 21 5 13 1 8 Z" fill="${theme.bow}" stroke="${theme.line}" stroke-width="1.2"/>
            <path class="bow-loop left" d="M-2 1 C-15 -7 -22 -1 -19 6 C-16 11 -8 9 -3 4 Z" fill="url(#${p}-bow)" stroke="${theme.line}" stroke-width="1.4"/>
            <path class="bow-loop right" d="M2 1 C15 -7 22 -1 19 6 C16 11 8 9 3 4 Z" fill="url(#${p}-bow)" stroke="${theme.line}" stroke-width="1.4"/>
            <path class="bow-fold" d="M-8 -1 C-5 3 -3 6 0 8 C3 6 5 3 8 -1 C4 1 -4 1 -8 -1 Z" fill="${theme.bowLight}" opacity=".65"/>
            <circle cx="0" cy="3" r="3.1" fill="${theme.bowLight}" stroke="${theme.line}" stroke-width="1.2"/>
            <circle cx="-1" cy="2" r="1" fill="#ffffff" opacity=".82"/>
          </g>
          <path class="waist-line" d="M102 239 C116 247 164 247 178 239" fill="none" stroke="${theme.lineSoft}" stroke-width="1.6" opacity=".6"/>
        </g>
        <g class="arms-layer">
          <g transform="translate(104 194)">
            <g class="arm-pivot arm-left">
              <g transform="translate(-104 -194)">
                <path class="sleeve" d="M104 186 C93 190 87 201 88 215 C89 227 94 236 101 239 C109 241 114 236 113 228 C110 213 113 198 119 190 Z" fill="url(#${p}-outfit)" stroke="${theme.line}" stroke-width="2.1"/>
                <path class="sleeve-shadow" d="M92 199 C88 211 89 223 95 232 C91 222 92 210 97 197 Z" fill="${theme.outfitShade}" opacity=".7"/>
                <path class="sleeve-cuff" d="M93 228 C99 234 107 237 113 234 L113 241 C106 245 97 241 92 235 Z" fill="${theme.outfitTrim}" stroke="${theme.lineSoft}" stroke-width="1.2"/>
                <path class="hand" d="M95 235 C89 240 88 248 94 252 C100 256 108 252 108 246 C108 240 104 235 100 234 Z" fill="${theme.skin}" stroke="${theme.line}" stroke-width="1.8"/>
                <path class="hand-shade" d="M95 245 C98 248 103 249 107 246" fill="none" stroke="${theme.skinDeep}" stroke-width="1.2" stroke-linecap="round" opacity=".65"/>
                <path class="thumb" d="M94 245 C91 245 90 248 92 250" fill="none" stroke="${theme.lineSoft}" stroke-width="1.2" stroke-linecap="round"/>
              </g>
            </g>
          </g>
          <g transform="translate(176 194)">
            <g class="arm-pivot arm-right">
              <g transform="translate(-176 -194)">
                <path class="sleeve" d="M176 186 C187 190 193 201 192 215 C191 227 186 236 179 239 C171 241 166 236 167 228 C170 213 167 198 161 190 Z" fill="url(#${p}-outfit)" stroke="${theme.line}" stroke-width="2.1"/>
                <path class="sleeve-shadow" d="M188 199 C192 211 191 223 185 232 C189 222 188 210 183 197 Z" fill="${theme.outfitShade}" opacity=".7"/>
                <path class="sleeve-cuff" d="M187 228 C181 234 173 237 167 234 L167 241 C174 245 183 241 188 235 Z" fill="${theme.outfitTrim}" stroke="${theme.lineSoft}" stroke-width="1.2"/>
                <path class="hand" d="M185 235 C191 240 192 248 186 252 C180 256 172 252 172 246 C172 240 176 235 180 234 Z" fill="${theme.skin}" stroke="${theme.line}" stroke-width="1.8"/>
                <path class="hand-shade" d="M185 245 C182 248 177 249 173 246" fill="none" stroke="${theme.skinDeep}" stroke-width="1.2" stroke-linecap="round" opacity=".65"/>
                <path class="thumb" d="M186 245 C189 245 190 248 188 250" fill="none" stroke="${theme.lineSoft}" stroke-width="1.2" stroke-linecap="round"/>
              </g>
            </g>
          </g>
        </g>
      </g>`;
  }

  function tailMarkup(theme, side) {
    const p = theme.id;
    const left = side === 'left';
    if (theme.id === 'momo') {
      const anchorX = left ? 84 : 196;
      const paths = left
        ? {
            main: 'M94 76 C68 67 45 78 33 101 C17 130 24 166 41 194 C50 210 64 221 79 224 C69 204 64 183 70 164 C76 145 92 132 107 123 C112 105 106 87 94 76 Z',
            shade: 'M54 98 C39 128 43 163 57 190 C49 161 55 128 73 107 C79 101 88 97 98 94 C80 89 63 90 54 98 Z',
            gloss: 'M82 82 C66 91 52 109 47 131 C44 148 47 166 53 181 C50 156 57 130 72 112 C78 104 85 98 92 94 Z',
            strand1: 'M72 87 C55 105 47 130 49 157 C50 176 55 193 63 206',
            strand2: 'M91 85 C77 103 70 126 71 149 C72 169 76 186 82 200',
            tip: 'M46 188 C52 199 60 209 69 215'
          }
        : {
            main: 'M186 76 C212 67 235 78 247 101 C263 130 256 166 239 194 C230 210 216 221 201 224 C211 204 216 183 210 164 C204 145 188 132 173 123 C168 105 174 87 186 76 Z',
            shade: 'M226 98 C241 128 237 163 223 190 C231 161 225 128 207 107 C201 101 192 97 182 94 C200 89 217 90 226 98 Z',
            gloss: 'M198 82 C214 91 228 109 233 131 C236 148 233 166 227 181 C230 156 223 130 208 112 C202 104 195 98 188 94 Z',
            strand1: 'M208 87 C225 105 233 130 231 157 C230 176 225 193 217 206',
            strand2: 'M189 85 C203 103 210 126 209 149 C208 169 204 186 198 200',
            tip: 'M234 188 C228 199 220 209 211 215'
          };
      return `
        <g class="hair-tail-wrap" transform="translate(${anchorX} ${left ? 89 : 89})">
          <g class="hair-tail tail-${side}">
            <g transform="translate(${-anchorX} -89)">
              <path class="tail-main" d="${paths.main}" fill="url(#${p}-hair-tail)" stroke="${theme.line}" stroke-width="2.3" stroke-linejoin="round"/>
              <path class="tail-shade" d="${paths.shade}" fill="url(#${p}-hair-shade)" opacity=".54"/>
              <path class="tail-gloss" d="${paths.gloss}" fill="none" stroke="${p === 'momo' ? theme.hairGloss : '#ffffff'}" stroke-width="5.5" stroke-linecap="round" opacity=".3"/>
              <path class="tail-strand" d="${paths.strand1}" fill="none" stroke="${theme.hairDeep}" stroke-width="1.1" stroke-linecap="round" opacity=".28"/>
              <path class="tail-strand" d="${paths.strand2}" fill="none" stroke="${theme.hairDeep}" stroke-width="1" stroke-linecap="round" opacity=".24"/>
              <path class="tail-tip" d="${paths.tip}" fill="none" stroke="${theme.hairDeep}" stroke-width="1.4" stroke-linecap="round" opacity=".28"/>
              <path class="tail-fur" d="${left ? 'M35 109 C29 118 27 129 28 139 M43 95 C35 102 31 111 30 120' : 'M245 109 C251 118 253 129 252 139 M237 95 C245 102 249 111 250 120'}" fill="none" stroke="${theme.line}" stroke-width="1.4" stroke-linecap="round" opacity=".55"/>
            </g>
          </g>
        </g>`;
    }

    const paths = left
      ? {
          main: 'M92 74 C69 82 55 104 51 133 C47 166 52 204 67 232 C75 247 88 254 99 249 C89 228 81 203 86 177 C91 151 101 119 108 96 C105 82 101 73 92 74 Z',
          shade: 'M76 95 C62 121 61 152 68 181 C73 205 80 224 90 239 C82 216 78 192 81 168 C84 145 91 121 100 102 C92 94 83 91 76 95 Z',
          gloss: 'M86 82 C72 97 64 117 63 140 C62 159 66 178 74 195 C69 172 71 147 80 126 C84 115 89 104 95 96 Z',
          strand1: 'M71 96 C59 126 59 158 68 189',
          strand2: 'M91 87 C80 111 76 139 79 166 C80 185 85 207 93 226',
          tip: 'M65 229 C71 238 78 244 86 247'
        }
      : {
          main: 'M188 74 C211 82 225 104 229 133 C233 166 228 204 213 232 C205 247 192 254 181 249 C191 228 199 203 194 177 C189 151 179 119 172 96 C175 82 179 73 188 74 Z',
          shade: 'M204 95 C218 121 219 152 212 181 C207 205 200 224 190 239 C198 216 202 192 199 168 C196 145 189 121 180 102 C188 94 197 91 204 95 Z',
          gloss: 'M194 82 C208 97 216 117 217 140 C218 159 214 178 206 195 C211 172 209 147 200 126 C196 115 191 104 185 96 Z',
          strand1: 'M209 96 C221 126 221 158 212 189',
          strand2: 'M189 87 C200 111 204 139 201 166 C200 185 195 207 187 226',
          tip: 'M215 229 C209 238 202 244 194 247'
        };
    return `
      <g class="hair-tail-wrap" transform="translate(${left ? 84 : 196} 89)">
        <g class="hair-tail tail-${side}">
          <g transform="translate(${left ? -84 : -196} -89)">
            <path class="tail-main" d="${paths.main}" fill="url(#${p}-hair-tail)" stroke="${theme.line}" stroke-width="2.2" stroke-linejoin="round"/>
            <path class="tail-shade" d="${paths.shade}" fill="url(#${p}-hair-shade)" opacity=".48"/>
            <path class="tail-gloss" d="${paths.gloss}" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".44"/>
            <path class="tail-strand" d="${paths.strand1}" fill="none" stroke="${theme.hairDeep}" stroke-width="1.1" stroke-linecap="round" opacity=".3"/>
            <path class="tail-strand" d="${paths.strand2}" fill="none" stroke="${theme.hairDeep}" stroke-width="1" stroke-linecap="round" opacity=".22"/>
            <path class="tail-tip" d="${paths.tip}" fill="none" stroke="${theme.hairDeep}" stroke-width="1.4" stroke-linecap="round" opacity=".24"/>
          </g>
        </g>
      </g>`;
  }

  function backHairMarkup(theme) {
    const p = theme.id;
    if (theme.id === 'yuki') {
      return `
        <g class="long-back-hair">
          <path d="M88 83 C63 121 55 173 66 220 C72 244 89 256 108 254 C93 230 90 203 102 178 C114 152 119 111 114 86 Z" fill="url(#${p}-hair-shade)" opacity=".7"/>
          <path d="M192 83 C217 121 225 173 214 220 C208 244 191 256 172 254 C187 230 190 203 178 178 C166 152 161 111 166 86 Z" fill="url(#${p}-hair-shade)" opacity=".7"/>
        </g>`;
    }
    return `
      <g class="back-hair-nape">
        <path d="M96 101 C84 133 88 164 103 184 C113 197 127 202 140 200 C153 202 167 197 177 184 C192 164 196 133 184 101 C175 138 160 161 140 163 C120 161 105 138 96 101 Z" fill="url(#${p}-hair-shade)" opacity=".55"/>
      </g>`;
  }

  function hairFrontMarkup(theme) {
    const p = theme.id;
    return `
      <g class="front-hair">
        <path class="bangs-base" d="M140 40 C101 39 74 55 65 84 C62 96 66 105 74 111 C79 94 88 81 101 71 C96 86 96 99 100 110 C110 89 124 75 140 67 C137 81 137 94 140 103 C151 84 162 72 177 64 C174 78 178 91 185 103 C195 87 201 75 208 65 C191 50 167 41 140 40 Z" fill="url(#${p}-hair)" stroke="${theme.line}" stroke-width="2.3" stroke-linejoin="round"/>
        <path class="bang-wisp left" d="M92 67 C80 82 75 99 78 114 C86 96 96 82 110 72 C103 67 98 65 92 67 Z" fill="${theme.hairBase}" opacity=".72"/>
        <path class="bang-wisp right" d="M188 67 C200 82 205 99 202 114 C194 96 184 82 170 72 C177 67 182 65 188 67 Z" fill="${theme.hairMid}" opacity=".72"/>
        <path class="side-lock left" d="M76 72 C61 89 54 114 57 140 C60 158 69 174 80 183 C75 161 71 143 74 123 C77 105 83 90 94 80 C86 73 81 70 76 72 Z" fill="url(#${p}-hair-tail)" stroke="${theme.line}" stroke-width="2.3"/>
        <path class="side-lock right" d="M204 72 C219 89 226 114 223 140 C220 158 211 174 200 183 C205 161 209 143 206 123 C203 105 197 90 186 80 C194 73 199 70 204 72 Z" fill="url(#${p}-hair-tail)" stroke="${theme.line}" stroke-width="2.3"/>
        <path class="side-lock-shade left" d="M68 91 C62 113 63 139 71 159 C68 136 69 113 79 92 Z" fill="${theme.hairShade}" opacity=".4"/>
        <path class="side-lock-shade right" d="M212 91 C218 113 217 139 209 159 C212 136 211 113 201 92 Z" fill="${theme.hairShade}" opacity=".4"/>
        <path class="side-lock-strand left" d="M68 98 C63 121 64 143 71 162" fill="none" stroke="${theme.hairDeep}" stroke-width="1.1" opacity=".28" stroke-linecap="round"/>
        <path class="side-lock-strand right" d="M212 98 C217 121 216 143 209 162" fill="none" stroke="${theme.hairDeep}" stroke-width="1.1" opacity=".28" stroke-linecap="round"/>
        <path class="hair-gloss-soft" d="M77 88 C96 66 120 54 147 53 C174 52 194 61 205 78 C186 68 168 66 151 69 C128 73 111 82 97 92 C89 98 82 96 77 88 Z" fill="url(#${p}-hair-gloss)" opacity=".38"/>
        <path class="hair-gloss-zig" d="M80 88 L92 78 L102 87 L114 73 L122 84 L137 68 L145 80 L161 65 L168 79 L184 68 L190 82 L200 72 L205 86 C187 78 165 77 145 81 C121 86 99 88 80 88 Z" fill="${theme.hairGloss}" opacity=".66"/>
        <path class="hair-gloss-zig-2" d="M104 93 L113 86 L121 92 L132 82 L139 90 L151 80 L158 89 L171 80 L176 90 C162 86 146 86 132 90 C121 93 112 94 104 93 Z" fill="${theme.hairGloss}" opacity=".3"/>
        <path class="bang-line center" d="M143 48 C141 65 143 81 148 94" fill="none" stroke="${theme.hairDeep}" stroke-width="1" opacity=".2" stroke-linecap="round"/>
        <path class="bang-line left" d="M108 54 C103 70 103 86 107 101" fill="none" stroke="${theme.hairDeep}" stroke-width="1" opacity=".18" stroke-linecap="round"/>
        <path class="bang-line right" d="M176 54 C182 69 185 85 183 99" fill="none" stroke="${theme.hairDeep}" stroke-width="1" opacity=".18" stroke-linecap="round"/>
        <path class="fringe-shadow" d="M77 87 C96 100 119 106 143 102 C164 99 187 92 202 81 C198 99 182 111 161 115 C137 120 105 109 77 87 Z" fill="${theme.hairDeep}" opacity=".08"/>
      </g>`;
  }

  function baseHairAccessories(theme) {
    const p = theme.id;
    if (theme.id === 'momo') {
      return `
        <g class="base-hair-accessory berry-ribbons">
          <g transform="translate(78 84) rotate(-12)">
            <path d="M0 0 C-13 -8 -19 -2 -16 6 C-13 12 -5 9 -1 4 Z" fill="url(#${p}-bow)" stroke="${theme.line}" stroke-width="1.3"/>
            <path d="M2 0 C15 -8 21 -2 18 6 C15 12 7 9 3 4 Z" fill="url(#${p}-bow)" stroke="${theme.line}" stroke-width="1.3"/>
            <circle cx="1" cy="2" r="2.7" fill="${theme.bowLight}" stroke="${theme.line}" stroke-width="1"/>
          </g>
          <g transform="translate(202 84) rotate(12)">
            <path d="M0 0 C-13 -8 -19 -2 -16 6 C-13 12 -5 9 -1 4 Z" fill="url(#${p}-bow)" stroke="${theme.line}" stroke-width="1.3"/>
            <path d="M2 0 C15 -8 21 -2 18 6 C15 12 7 9 3 4 Z" fill="url(#${p}-bow)" stroke="${theme.line}" stroke-width="1.3"/>
            <circle cx="1" cy="2" r="2.7" fill="${theme.bowLight}" stroke="${theme.line}" stroke-width="1"/>
          </g>
        </g>
        <g class="base-hair-accessory strawberry-pin" transform="translate(187 76) rotate(18)">
          <path d="M-6 -2 C-10 -10 -4 -14 2 -12 C9 -12 12 -6 8 1 C5 8 -2 11 -6 6 C-9 3 -9 0 -6 -2 Z" fill="#ff5f75" stroke="${theme.line}" stroke-width="1.2"/>
          <path d="M-3 -10 C-1 -14 3 -14 5 -10 C2 -11 0 -10 -2 -8 Z" fill="#6fbc73" stroke="${theme.line}" stroke-width=".8"/>
          <circle cx="-2" cy="-2" r=".8" fill="#ffe7a0"/>
          <circle cx="3" cy="2" r=".8" fill="#ffe7a0"/>
          <circle cx="-1" cy="5" r=".7" fill="#ffe7a0"/>
          <path d="M-10 5 C-14 8 -14 12 -10 13" fill="none" stroke="${theme.line}" stroke-width="1" stroke-linecap="round"/>
        </g>`;
    }
    return `
      <g class="base-hair-accessory star-pins">
        <g transform="translate(188 77) rotate(12)">
          <path d="${starPath(0, 0, 8.5, 2.5)}" fill="#eaf5ff" stroke="${theme.line}" stroke-width="1.2"/>
          <path d="${starPath(0, 0, 4, 1.2)}" fill="${theme.irisMid}" opacity=".8"/>
        </g>
        <g transform="translate(201 89) rotate(-8) scale(.74)">
          <path d="${starPath(0, 0, 8.5, 2.5)}" fill="#eaf5ff" stroke="${theme.line}" stroke-width="1.2"/>
          <path d="${starPath(0, 0, 4, 1.2)}" fill="${theme.accent}" opacity=".8"/>
        </g>
        <g class="silver-star left" transform="translate(73 88) rotate(-12) scale(.7)">
          <path d="${starPath(0, 0, 8.5, 2.5)}" fill="#f4faff" stroke="${theme.line}" stroke-width="1.2"/>
          <circle cx="0" cy="0" r="2" fill="${theme.irisMid}"/>
        </g>
        <g class="navy-side-bow" transform="translate(76 68) rotate(-20) scale(.78)">
          <path d="M0 0 C-14 -8 -20 -1 -16 7 C-12 12 -4 9 -1 4 Z" fill="${theme.bow}" stroke="${theme.line}" stroke-width="1.3"/>
          <path d="M2 0 C16 -8 22 -1 18 7 C14 12 6 9 3 4 Z" fill="${theme.bow}" stroke="${theme.line}" stroke-width="1.3"/>
          <circle cx="1" cy="2" r="2.8" fill="${theme.bowLight}" stroke="${theme.line}" stroke-width="1"/>
        </g>
      </g>`;
  }

  function accessoryMarkup(theme) {
    const p = theme.id;
    return `
      <g class="accessory accessory-cat-ears">
        <path class="cat-headband" d="M86 57 C103 35 177 35 194 57" fill="none" stroke="${theme.line}" stroke-width="6.4" stroke-linecap="round"/>
        <path class="cat-headband-inner" d="M86 57 C103 35 177 35 194 57" fill="none" stroke="url(#${p}-headband)" stroke-width="3.2" stroke-linecap="round"/>
        <g transform="translate(84 55)">
          <g class="cat-ear cat-ear-left">
            <g transform="translate(-84 -55)">
              <path d="M70 60 C66 44 68 27 82 17 C94 28 101 44 99 58 C90 52 79 52 70 60 Z" fill="url(#${p}-headband)" stroke="${theme.line}" stroke-width="2.3" stroke-linejoin="round"/>
              <path d="M76 52 C74 40 77 31 82 25 C89 33 93 42 93 51 C87 49 82 49 76 52 Z" fill="url(#${p}-ear-inner)"/>
              <path d="M72 19 C74 24 77 28 81 31 M96 24 C93 28 91 32 89 37" fill="none" stroke="${theme.hairGloss}" stroke-width="1.2" stroke-linecap="round" opacity=".65"/>
              <path d="M78 18 C81 24 84 31 85 37" fill="none" stroke="${theme.lineSoft}" stroke-width=".9" opacity=".4"/>
            </g>
          </g>
        </g>
        <g transform="translate(196 55)">
          <g class="cat-ear cat-ear-right">
            <g transform="translate(-196 -55)">
              <path d="M210 60 C214 44 212 27 198 17 C186 28 179 44 181 58 C190 52 201 52 210 60 Z" fill="url(#${p}-headband)" stroke="${theme.line}" stroke-width="2.3" stroke-linejoin="round"/>
              <path d="M204 52 C206 40 203 31 198 25 C191 33 187 42 187 51 C193 49 198 49 204 52 Z" fill="url(#${p}-ear-inner)"/>
              <path d="M208 19 C206 24 203 28 199 31 M184 24 C187 28 189 32 191 37" fill="none" stroke="${theme.hairGloss}" stroke-width="1.2" stroke-linecap="round" opacity=".65"/>
              <path d="M202 18 C199 24 196 31 195 37" fill="none" stroke="${theme.lineSoft}" stroke-width=".9" opacity=".4"/>
            </g>
          </g>
        </g>
      </g>

      <g class="accessory accessory-ribbon">
        <g transform="translate(84 58) rotate(-18)">
          <path d="M0 0 C-21 -16 -35 -5 -30 9 C-26 20 -10 16 -2 7 Z" fill="url(#${p}-bow)" stroke="${theme.line}" stroke-width="1.7"/>
          <path d="M3 0 C24 -16 38 -5 33 9 C29 20 13 16 5 7 Z" fill="url(#${p}-bow)" stroke="${theme.line}" stroke-width="1.7"/>
          <path d="M-2 6 C-8 16 -15 22 -22 25 L-14 10 Z" fill="${theme.bowDeep}" stroke="${theme.line}" stroke-width="1.2"/>
          <path d="M3 6 C9 16 16 22 23 25 L15 10 Z" fill="${theme.bowDeep}" stroke="${theme.line}" stroke-width="1.2"/>
          <circle cx="1" cy="4" r="4.5" fill="${theme.bowLight}" stroke="${theme.line}" stroke-width="1.4"/>
          <circle cx="0" cy="3" r="1.4" fill="#ffffff" opacity=".8"/>
          <path d="M-18 -4 C-13 -2 -8 1 -4 4 M20 -4 C15 -2 10 1 6 4" fill="none" stroke="${theme.hairGloss}" stroke-width="1.4" opacity=".55" stroke-linecap="round"/>
        </g>
      </g>

      <g class="accessory accessory-star-clip">
        <g transform="translate(186 82) rotate(16)">
          <path d="${starPath(0, 0, 12, 4)}" fill="url(#${p}-gold)" stroke="${theme.goldLine}" stroke-width="1.3"/>
          <circle cx="0" cy="0" r="2.6" fill="#fffceb"/>
        </g>
        <g transform="translate(201 94) rotate(-8) scale(.62)">
          <path d="${starPath(0, 0, 12, 4)}" fill="url(#${p}-gold)" stroke="${theme.goldLine}" stroke-width="1.3"/>
        </g>
        <g transform="translate(171 72) rotate(-20) scale(.45)">
          <path d="${starPath(0, 0, 12, 4)}" fill="url(#${p}-gold)" stroke="${theme.goldLine}" stroke-width="1.3"/>
        </g>
      </g>

      <g class="accessory accessory-headphones phones">
        <path class="phone-band" d="M69 105 C63 51 102 24 140 24 C178 24 217 51 211 105" fill="none" stroke="${theme.line}" stroke-width="9" stroke-linecap="round"/>
        <path class="phone-band-inner" d="M69 105 C63 51 102 24 140 24 C178 24 217 51 211 105" fill="none" stroke="url(#${p}-phone)" stroke-width="5.5" stroke-linecap="round"/>
        <path class="phone-band-shine" d="M79 63 C91 38 112 31 132 31" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity=".66"/>
        <g class="phone-cup left" transform="translate(68 112) rotate(-8)">
          <rect x="-12" y="-18" width="24" height="38" rx="11" fill="url(#${p}-phone)" stroke="${theme.line}" stroke-width="2"/>
          <rect x="-7" y="-12" width="14" height="26" rx="7" fill="${theme.outfit}" stroke="${theme.outfitDeep}" stroke-width="1.3"/>
          <path d="${starPath(0, 1, 5, 1.5)}" fill="${theme.gold}" stroke="${theme.goldLine}" stroke-width=".7"/>
          <circle cx="0" cy="-20" r="2.2" fill="${theme.accent2}" stroke="${theme.line}" stroke-width=".8"/>
        </g>
        <g class="phone-cup right" transform="translate(212 112) rotate(8)">
          <rect x="-12" y="-18" width="24" height="38" rx="11" fill="url(#${p}-phone)" stroke="${theme.line}" stroke-width="2"/>
          <rect x="-7" y="-12" width="14" height="26" rx="7" fill="${theme.outfit}" stroke="${theme.outfitDeep}" stroke-width="1.3"/>
          <path d="${starPath(0, 1, 5, 1.5)}" fill="${theme.gold}" stroke="${theme.goldLine}" stroke-width=".7"/>
          <circle cx="0" cy="-20" r="2.2" fill="${theme.accent2}" stroke="${theme.line}" stroke-width=".8"/>
        </g>
      </g>`;
  }

  function faceMarkup(theme) {
    return `
      <path class="ear left" d="M69 96 C59 91 53 103 56 117 C59 129 68 136 77 131 C70 120 68 108 69 96 Z" fill="${theme.skin}" stroke="${theme.line}" stroke-width="2"/>
      <path class="ear-inner left" d="M67 104 C62 102 60 109 62 116 C64 122 69 125 73 123 C69 116 68 110 67 104 Z" fill="${theme.blush}" opacity=".38"/>
      <path class="ear right" d="M211 96 C221 91 227 103 224 117 C221 129 212 136 203 131 C210 120 212 108 211 96 Z" fill="${theme.skin}" stroke="${theme.line}" stroke-width="2"/>
      <path class="ear-inner right" d="M213 104 C218 102 220 109 218 116 C216 122 211 125 207 123 C211 116 212 110 213 104 Z" fill="${theme.blush}" opacity=".38"/>
      <path class="face" d="M140 56 C99 54 68 75 65 112 C63 138 81 158 108 168 C121 173 132 176 140 176 C148 176 159 173 172 168 C199 158 217 138 215 112 C212 75 181 54 140 56 Z" fill="url(#${theme.id}-face)" stroke="${theme.line}" stroke-width="2.2"/>
      <path class="face-chin-shade" d="M99 153 C113 168 127 173 140 174 C153 173 167 168 181 153 C169 166 156 171 140 172 C124 171 111 166 99 153 Z" fill="${theme.skinShade}" opacity=".55"/>
      <path class="forehead-shade" d="M76 86 C94 98 188 98 204 84 C196 104 174 113 140 113 C106 113 84 105 76 86 Z" fill="${theme.skinShade}" opacity=".2"/>
      ${eyeMarkup(theme, 'left', 103, 115)}
      ${eyeMarkup(theme, 'right', 177, 115)}
      <g class="brows">
        <path class="brow-path brow-left" d="M87 94 Q101 87 116 92" fill="none" stroke="${theme.hairDeep}" stroke-width="2.5" stroke-linecap="round" opacity=".75"/>
        <path class="brow-path brow-right" d="M164 92 Q179 87 193 94" fill="none" stroke="${theme.hairDeep}" stroke-width="2.5" stroke-linecap="round" opacity=".75"/>
      </g>
      <path class="nose" d="M139 139 C141 141 142 143 140 144 C138 143 138 141 139 139 Z" fill="${theme.skinDeep}" opacity=".55"/>
      <g class="cheeks">
        <g class="blush-group left">
          <ellipse cx="88" cy="139" rx="15" ry="8.5" fill="url(#${theme.id}-blush)" opacity=".72"/>
          <g class="blush-lines" stroke="${theme.blushDeep}" stroke-width="1.25" stroke-linecap="round" opacity=".44">
            <path d="M81 142 L85 135"/>
            <path d="M87 144 L91 137"/>
            <path d="M93 145 L97 138"/>
          </g>
        </g>
        <g class="blush-group right">
          <ellipse cx="192" cy="139" rx="15" ry="8.5" fill="url(#${theme.id}-blush)" opacity=".72"/>
          <g class="blush-lines" stroke="${theme.blushDeep}" stroke-width="1.25" stroke-linecap="round" opacity=".44">
            <path d="M183 138 L187 145"/>
            <path d="M189 137 L193 144"/>
            <path d="M195 135 L199 142"/>
          </g>
        </g>
        <g class="cheek-puffs">
          <ellipse cx="112" cy="146" rx="9" ry="6.5" fill="${theme.skinShade}" opacity=".55"/>
          <ellipse cx="168" cy="146" rx="9" ry="6.5" fill="${theme.skinShade}" opacity=".55"/>
          <path d="M107 146 Q112 150 117 146 M163 146 Q168 150 173 146" fill="none" stroke="${theme.skinDeep}" stroke-width="1" opacity=".45"/>
        </g>
      </g>
      <g class="mouths">
        <g class="mouth mouth-idle">
          <path d="M132 149 Q140 155 148 149" fill="none" stroke="${theme.line}" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M135 151 Q140 153 145 151" fill="none" stroke="${theme.lineSoft}" stroke-width="1" opacity=".55" stroke-linecap="round"/>
        </g>
        <g class="mouth mouth-happy">
          <path d="M126 145 Q140 167 154 145 Q140 153 126 145 Z" fill="#7b2c48" stroke="${theme.line}" stroke-width="2"/>
          <path d="M132 151 Q140 161 148 151 Q140 156 132 151 Z" fill="#ff8eae"/>
          <path d="M132 148 Q140 151 148 148" fill="none" stroke="#ffffff" stroke-width="1.2" opacity=".8" stroke-linecap="round"/>
        </g>
        <g class="mouth mouth-blush">
          <path d="M130 148 C134 144 137 144 140 149 C143 144 146 144 150 148" fill="none" stroke="${theme.line}" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M140 149 C140 151 139 153 138 154" fill="none" stroke="${theme.lineSoft}" stroke-width="1" opacity=".6" stroke-linecap="round"/>
        </g>
        <g class="mouth mouth-surprised">
          <ellipse cx="140" cy="151" rx="5.4" ry="7.2" fill="#7b2c48" stroke="${theme.line}" stroke-width="1.8"/>
          <ellipse cx="140" cy="154" rx="3" ry="2.6" fill="#ff8eae" opacity=".8"/>
        </g>
        <g class="mouth mouth-sleep">
          <path d="M134 151 Q140 155 146 151" fill="none" stroke="${theme.line}" stroke-width="2.1" stroke-linecap="round"/>
          <path d="M140 153 Q141 155 140 156" fill="none" stroke="${theme.lineSoft}" stroke-width="1" opacity=".5"/>
        </g>
        <g class="mouth mouth-starry">
          <path d="M128 146 Q140 164 152 146 Q140 153 128 146 Z" fill="#7b2c48" stroke="${theme.line}" stroke-width="1.9"/>
          <path d="M133 152 Q140 160 147 152 Q140 157 133 152 Z" fill="#ff9ab5"/>
          <path d="M131 148 Q140 151 149 148" fill="none" stroke="#ffffff" stroke-width="1.2" opacity=".85" stroke-linecap="round"/>
        </g>
        <g class="mouth mouth-pout">
          <path d="M134 151 Q140 146 146 151" fill="none" stroke="${theme.line}" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M137 153 Q140 155 143 153" fill="none" stroke="${theme.lineSoft}" stroke-width="1" opacity=".5"/>
        </g>
      </g>
      <g class="sweat-drop">
        <path d="M218 84 C218 89 214 93 210 93 C206 93 204 89 207 85 C211 79 216 72 218 84 Z" fill="#bfeaff" stroke="${theme.lineSoft}" stroke-width="1.2" opacity=".9"/>
        <path d="M213 86 C212 89 211 90 209 90" fill="none" stroke="#ffffff" stroke-width="1" stroke-linecap="round" opacity=".8"/>
      </g>
      <g class="zzz">
        <g class="z z-one" transform="translate(205 72)"><path d="M0 0 H12 L0 11 H12" fill="none" stroke="${theme.line}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></g>
        <g class="z z-two" transform="translate(220 53)"><path d="M0 0 H9 L0 8 H9" fill="none" stroke="${theme.line}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></g>
        <g class="z z-three" transform="translate(231 39)"><path d="M0 0 H7 L0 6 H7" fill="none" stroke="${theme.line}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></g>
      </g>`;
  }

  function headMarkup(theme) {
    const p = theme.id;
    return `
      <g class="head-outer" transform="translate(140 168)">
        <g class="head-pivot" id="head-pivot">
          <g transform="translate(-140 -168)">
            <path class="hair-back-cap" d="M140 34 C88 33 54 68 56 114 C56 134 63 152 75 167 C69 138 73 111 84 93 C100 66 120 55 140 55 C160 55 180 66 196 93 C207 111 211 138 205 167 C217 152 224 134 224 114 C226 68 192 33 140 34 Z" fill="url(#${p}-hair)" stroke="${theme.line}" stroke-width="2.3"/>
            <path class="nape-shadow" d="M95 141 C107 162 122 174 140 176 C158 174 173 162 185 141 C180 165 162 181 140 183 C118 181 100 165 95 141 Z" fill="${theme.hairDeep}" opacity=".15"/>
            ${faceMarkup(theme)}
            ${hairFrontMarkup(theme)}
            <g class="pout-brows">
              <path d="M82 97 C95 88 108 89 119 97" fill="none" stroke="${theme.line}" stroke-width="2.7" stroke-linecap="round"/>
              <path d="M161 97 C172 89 185 88 198 97" fill="none" stroke="${theme.line}" stroke-width="2.7" stroke-linecap="round"/>
              <path d="M84 98 C96 91 107 92 117 99" fill="none" stroke="${theme.hairGloss}" stroke-width=".9" stroke-linecap="round" opacity=".28"/>
              <path d="M163 99 C173 92 184 91 196 98" fill="none" stroke="${theme.hairGloss}" stroke-width=".9" stroke-linecap="round" opacity=".28"/>
            </g>
            ${baseHairAccessories(theme)}
            ${accessoryMarkup(theme)}
            <g class="ahoge-wrap" transform="translate(140 42)">
              <g class="ahoge">
                <path d="M0 0 C-2 -13 5 -25 18 -29 C29 -33 36 -25 30 -18 C26 -13 19 -17 22 -23" fill="none" stroke="${theme.line}" stroke-width="8.2" stroke-linecap="round"/>
                <path d="M0 0 C-2 -13 5 -25 18 -29 C29 -33 36 -25 30 -18 C26 -13 19 -17 22 -23" fill="none" stroke="url(#${p}-hair)" stroke-width="5.2" stroke-linecap="round"/>
                <path d="M5 -5 C7 -13 12 -20 19 -23" fill="none" stroke="${theme.hairGloss}" stroke-width="1.4" stroke-linecap="round" opacity=".7"/>
              </g>
            </g>
            <g class="vibe-notes">
              <text x="224" y="88" font-size="18" font-family="Segoe UI Symbol, sans-serif" fill="${theme.accent}">♪</text>
              <text x="236" y="67" font-size="12" font-family="Segoe UI Symbol, sans-serif" fill="${theme.accent}">♫</text>
              <text x="209" y="58" font-size="10" font-family="Segoe UI Symbol, sans-serif" fill="${theme.accent}">♪</text>
            </g>
          </g>
        </g>
      </g>`;
  }

  function svgMarkup(theme) {
    return `
      <svg class="chibi-svg theme-${theme.id}" viewBox="0 0 280 320" role="img" aria-label="${theme.fullName}，超级可爱的二次元桌宠" xmlns="http://www.w3.org/2000/svg">
        <title>${theme.fullName}</title>
        ${defs(theme)}
        <g class="character-stage">
          <ellipse class="ground-shadow" cx="140" cy="307" rx="61" ry="8.5" fill="#241223" opacity=".24"/>
          <ellipse class="ground-shadow-soft" cx="140" cy="307" rx="78" ry="11" fill="#241223" opacity=".08"/>
          ${backHairMarkup(theme)}
          ${tailMarkup(theme, 'left')}
          ${tailMarkup(theme, 'right')}
          ${bodyMarkup(theme)}
          ${headMarkup(theme)}
        </g>
      </svg>`;
  }

  class ChibiCharacter {
    constructor(container, options) {
      const opts = options || {};
      this.container = container;
      this.theme = THEMES[opts.character] ? THEMES[opts.character] : THEMES.momo;
      this.expression = 'idle';
      this.accessory = opts.accessory || 'catEars';
      this.pose = 'idle';
      this.facing = 1;
      this.time = 0;
      this.lastFrame = 0;
      this.raf = null;
      this.destroyed = false;
      this.expressionTimer = null;
      this.blinkTimer = null;
      this.blink = 0;
      this.blinkPhase = 0;
      this.isBlinking = false;
      this.patBoost = 0;
      this.vibe = false;
      this.action = null;
      this.actionUntil = 0;
      this.walkPhase = 0;
      this.dragVelocity = 0;
      this.idleSway = 0;

      const MathLib = window.PetMath;
      this.spring = {
        gazeX: new MathLib.Spring(0, { stiffness: 200, damping: 22 }),
        gazeY: new MathLib.Spring(0, { stiffness: 190, damping: 21 }),
        headTilt: new MathLib.Spring(0, { stiffness: 120, damping: 14 }),
        headStretch: new MathLib.Spring(1, { stiffness: 150, damping: 12 }),
        tailLeft: new MathLib.Spring(0, { stiffness: 80, damping: 9 }),
        tailRight: new MathLib.Spring(0, { stiffness: 85, damping: 9 }),
        ahoge: new MathLib.Spring(0, { stiffness: 150, damping: 8.5 }),
        armLeft: new MathLib.Spring(0, { stiffness: 130, damping: 14 }),
        armRight: new MathLib.Spring(0, { stiffness: 130, damping: 14 }),
        legLeft: new MathLib.Spring(0, { stiffness: 120, damping: 13 }),
        legRight: new MathLib.Spring(0, { stiffness: 120, damping: 13 }),
        earLeft: new MathLib.Spring(0, { stiffness: 220, damping: 10 }),
        earRight: new MathLib.Spring(0, { stiffness: 220, damping: 10 }),
        breath: new MathLib.Spring(0, { stiffness: 60, damping: 9 }),
        rootY: new MathLib.Spring(0, { stiffness: 120, damping: 15 }),
        squash: new MathLib.Spring(0, { stiffness: 150, damping: 9 })
      };

      this.gazeTarget = { x: 0, y: 0 };
      this.active = Boolean(opts.active !== false);
      this.mount();
      if (this.active) {
        this.scheduleBlink();
        this.start();
      }
    }

    mount() {
      this.container.innerHTML = svgMarkup(this.theme);
      this.svg = this.container.querySelector('.chibi-svg');
      this.parts = {
        headPivot: this.svg.querySelector('.head-pivot'),
        torso: this.svg.querySelector('#torso-breathe'),
        armLeft: this.svg.querySelector('.arm-left'),
        armRight: this.svg.querySelector('.arm-right'),
        legLeft: this.svg.querySelector('.leg-left'),
        legRight: this.svg.querySelector('.leg-right'),
        tailLeft: this.svg.querySelector('.tail-left'),
        tailRight: this.svg.querySelector('.tail-right'),
        ahoge: this.svg.querySelector('.ahoge'),
        ears: this.svg.querySelectorAll('.cat-ear'),
        earLeft: this.svg.querySelector('.cat-ear-left'),
        earRight: this.svg.querySelector('.cat-ear-right'),
        eyeLooks: this.svg.querySelectorAll('.eye-look'),
        eyeBlinks: this.svg.querySelectorAll('.eye-blink'),
        eyeShutLines: this.svg.querySelectorAll('.eye-shut-line'),
        root: this.svg.querySelector('.character-stage'),
        groundShadow: this.svg.querySelector('.ground-shadow')
      };
      this.applyExpressionClass();
      this.applyAccessoryClass();
      this.applyPoseClass();
      this.setFacing(this.facing);
      this.setVibe(this.vibe);
    }

    setActive(active) {
      const next = Boolean(active);
      if (this.active === next) return;
      this.active = next;
      if (this.active) {
        this.scheduleBlink();
        this.start();
      } else {
        if (this.raf) {
          cancelAnimationFrame(this.raf);
          this.raf = null;
        }
        if (this.blinkTimer) {
          clearTimeout(this.blinkTimer);
          this.blinkTimer = null;
        }
      }
    }

    start() {
      if (this.raf) cancelAnimationFrame(this.raf);
      if (!this.active || this.destroyed) return;
      this.lastFrame = performance.now();
      const loop = (now) => {
        if (this.destroyed || !this.active) {
          this.raf = null;
          return;
        }
        const dt = Math.min(0.05, Math.max(0, (now - this.lastFrame) / 1000));
        this.lastFrame = now;
        this.update(dt, now / 1000);
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    }

    setCharacter(character) {
      if (!THEMES[character] || this.theme.id === character) return;
      this.theme = THEMES[character];
      this.mount();
    }

    setAccessory(accessory) {
      if (!ACCESSORIES.includes(accessory)) return;
      this.accessory = accessory;
      this.applyAccessoryClass();
    }

    applyAccessoryClass() {
      if (!this.svg) return;
      ACCESSORIES.forEach((name) => this.svg.classList.remove('acc-' + name));
      this.svg.classList.add('acc-' + this.accessory);
    }

    setExpression(expression, options) {
      const opts = options || {};
      if (!EXPRESSIONS.includes(expression)) expression = 'idle';
      this.expression = expression;
      this.applyExpressionClass();
      if (this.expressionTimer) {
        clearTimeout(this.expressionTimer);
        this.expressionTimer = null;
      }
      if (opts.holdMs) {
        this.expressionTimer = setTimeout(() => {
          this.expressionTimer = null;
          this.setExpression(opts.fallback || 'idle');
        }, opts.holdMs);
      }
      if (expression === 'surprised') this.patBoost = 1;
    }

    applyExpressionClass() {
      if (!this.svg) return;
      EXPRESSIONS.forEach((name) => this.svg.classList.remove('expr-' + name));
      this.svg.classList.add('expr-' + this.expression);
    }

    setPose(pose) {
      this.pose = POSES.includes(pose) ? pose : 'idle';
      this.applyPoseClass();
    }

    applyPoseClass() {
      if (!this.svg) return;
      POSES.forEach((name) => this.svg.classList.remove('pose-' + name));
      this.svg.classList.add('pose-' + this.pose);
    }

    setFacing(direction) {
      this.facing = direction < 0 ? -1 : 1;
      if (!this.svg) return;
      this.svg.classList.toggle('facing-left', this.facing < 0);
    }

    setScale(size) {
      if (!this.container) return;
      const scale = size === 'small' ? 0.84 : size === 'large' ? 1.16 : 1;
      this.container.style.setProperty('--pet-scale', String(scale));
    }

    setGaze(x, y) {
      this.gazeTarget.x = Math.max(-1, Math.min(1, Number(x) || 0));
      this.gazeTarget.y = Math.max(-1, Math.min(1, Number(y) || 0));
    }

    setVibe(active) {
      this.vibe = Boolean(active);
      if (!this.svg) return;
      this.svg.classList.toggle('vibe', this.vibe);
    }

    clap(duration) {
      this.action = 'clap';
      this.actionUntil = performance.now() + (Number(duration) || 1400);
    }

    wave(duration) {
      this.action = 'wave';
      this.actionUntil = performance.now() + (Number(duration) || 1600);
    }

    setDragging(velocityX) {
      this.dragVelocity = Math.max(-1600, Math.min(1600, Number(velocityX) || 0));
      this.setPose('drag');
      this.setExpression('surprised');
    }

    pat() {
      this.patBoost = 1;
      this.spring.ahoge.kick(-8);
      this.spring.tailLeft.kick(-5);
      this.spring.tailRight.kick(5);
      this.spring.earLeft.kick(-4);
      this.spring.earRight.kick(4);
      this.spring.rootY.kick(-30);
      this.spring.squash.kick(4);
    }

    land(force) {
      const impact = Math.max(0.35, Math.min(1.8, Number(force) || 1));
      this.spring.rootY.kick(120 * impact);
      this.spring.squash.kick(5.5 * impact);
      this.setPose('land');
      setTimeout(() => {
        if (!this.destroyed && this.pose === 'land') this.setPose('idle');
      }, 380);
    }

    scheduleBlink() {
      if (this.destroyed) return;
      const delay = 3000 + Math.random() * 2000;
      this.blinkTimer = setTimeout(() => {
        this.beginBlink();
        if (Math.random() < 0.24) {
          setTimeout(() => this.beginBlink(), 240);
        }
        this.scheduleBlink();
      }, delay);
    }

    beginBlink() {
      if (['happy', 'sleep', 'starry'].includes(this.expression)) return;
      this.isBlinking = true;
      this.blinkPhase = 0;
    }

    update(dt, time) {
      if (!this.svg || this.destroyed) return;
      this.time = time;
      const S = this.spring;
      const gazeTarget = this.gazeTarget;
      const idle = this.pose === 'idle' || this.pose === 'land';

      S.gazeX.setTarget(gazeTarget.x * 4.8);
      S.gazeY.setTarget(gazeTarget.y * 3.5);
      S.gazeX.update(dt);
      S.gazeY.update(dt);
      this.parts.eyeLooks.forEach((look) => {
        const side = look.closest('.eye').dataset.side;
        const x = side === 'right' ? -S.gazeX.value : S.gazeX.value;
        look.setAttribute('transform', `translate(${x.toFixed(2)} ${S.gazeY.value.toFixed(2)})`);
      });

      // Natural blinking with a tiny squash phase.
      if (this.isBlinking) {
        this.blinkPhase += dt * 7.8;
        const phase = this.blinkPhase;
        if (phase < 1) this.blink = phase;
        else if (phase < 1.7) this.blink = 1;
        else if (phase < 2.7) this.blink = Math.max(0, 1 - (phase - 1.7) / 1);
        else {
          this.blink = 0;
          this.isBlinking = false;
          this.blinkPhase = 0;
        }
      } else {
        this.blink = Math.max(0, this.blink - dt * 8);
      }
      const eyeClosedByExpression = ['happy', 'sleep', 'starry'].includes(this.expression);
      const blinkScale = eyeClosedByExpression ? 1 : Math.max(0.08, 1 - this.blink * 0.94);
      this.parts.eyeBlinks.forEach((eye) => {
        eye.setAttribute('transform', `scale(1 ${blinkScale.toFixed(3)})`);
      });
      this.parts.eyeShutLines.forEach((line) => {
        line.style.opacity = !eyeClosedByExpression && this.blink > 0.48
          ? String(Math.min(1, (this.blink - 0.48) / 0.3))
          : '0';
      });

      const headBase = (gazeTarget.x * 3.2 + Math.sin(time * 0.78) * 1.1) * (this.facing < 0 ? -1 : 1);
      let headTarget = headBase;
      let bodyY = 0;
      let armLeftTarget = Math.sin(time * 1.4) * 1.4;
      let armRightTarget = -Math.sin(time * 1.4) * 1.4;
      let legLeftTarget = Math.sin(time * 1.1) * 1.2;
      let legRightTarget = -Math.sin(time * 1.1) * 1.2;

      if (this.pose === 'walk') {
        this.walkPhase += dt * 8.3;
        const walk = Math.sin(this.walkPhase);
        armLeftTarget = walk * 14;
        armRightTarget = -walk * 14;
        legLeftTarget = -walk * 20;
        legRightTarget = walk * 20;
        bodyY = Math.abs(Math.sin(this.walkPhase * 2)) * -2.6;
        headTarget += walk * 1.8;
      } else if (this.pose === 'drag') {
        const flail = Math.sin(time * 10.5);
        armLeftTarget = 124 + flail * 10;
        armRightTarget = -124 - flail * 9;
        legLeftTarget = 18 + flail * 11 + this.dragVelocity * 0.016;
        legRightTarget = -17 - flail * 9 + this.dragVelocity * 0.012;
        headTarget = -7 + flail * 2.2;
        bodyY = -3 + Math.abs(flail) * 1.4;
      } else if (this.pose === 'sit') {
        armLeftTarget = -17;
        armRightTarget = 17;
        legLeftTarget = 31;
        legRightTarget = -31;
        bodyY = 5;
        headTarget += Math.sin(time * 1.2) * 1.5;
      } else if (this.pose === 'land') {
        const squash = S.squash.value;
        bodyY = 2 + Math.max(0, squash) * 0.7;
        armLeftTarget = -12;
        armRightTarget = 12;
      }

      if (this.vibe) {
        armLeftTarget = -10 + Math.sin(time * 3.2) * 5;
        armRightTarget = 10 - Math.sin(time * 3.2) * 5;
        headTarget += Math.sin(time * 4.2) * 2.5;
      }

      if (this.action && performance.now() > this.actionUntil) this.action = null;
      if (this.action === 'clap') {
        const clapBeat = (Math.sin(time * 17) + 1) * 0.5;
        armLeftTarget = -24 - clapBeat * 24;
        armRightTarget = 24 + clapBeat * 24;
        headTarget += Math.sin(time * 8.5) * 2.2;
      } else if (this.action === 'wave') {
        armRightTarget = -142 + Math.sin(time * 10) * 12;
        armLeftTarget = 7 + Math.sin(time * 10) * 2;
        headTarget -= 2.5;
      }

      const pat = this.patBoost;
      if (pat > 0.01) {
        headTarget += Math.sin(time * 18) * 5 * pat;
        bodyY += Math.sin(time * 22) * 1.6 * pat;
        this.patBoost = Math.max(0, pat - dt * 2.4);
      }

      S.headTilt.setTarget(headTarget);
      S.headTilt.update(dt);
      S.armLeft.setTarget(armLeftTarget);
      S.armLeft.update(dt);
      S.armRight.setTarget(armRightTarget);
      S.armRight.update(dt);
      S.legLeft.setTarget(legLeftTarget);
      S.legLeft.update(dt);
      S.legRight.setTarget(legRightTarget);
      S.legRight.update(dt);
      S.breath.setTarget(Math.sin(time * 1.7) * 0.012);
      S.breath.update(dt);
      S.rootY.setTarget(bodyY);
      S.rootY.update(dt);
      S.squash.update(dt);

      const swing = this.facing < 0 ? -1 : 1;
      const tailBase = this.expression === 'happy' ? Math.sin(time * 5.8) * 7 : Math.sin(time * 1.45) * 3.3;
      const dragSwing = this.pose === 'drag' ? Math.sin(time * 8.2) * 8 + this.dragVelocity * 0.015 : 0;
      S.tailLeft.setTarget(tailBase + dragSwing + S.headTilt.value * -0.35);
      S.tailRight.setTarget(-tailBase - dragSwing + S.headTilt.value * -0.25);
      S.tailLeft.update(dt);
      S.tailRight.update(dt);
      S.ahoge.setTarget(Math.sin(time * 2.6) * 3.2 + S.headTilt.value * 0.6 + (this.pose === 'drag' ? Math.sin(time * 9.4) * 4 : 0));
      S.ahoge.update(dt);
      S.earLeft.setTarget(pat * Math.sin(time * 26) * 9 + Math.sin(time * 1.9) * 1.2);
      S.earRight.setTarget(pat * Math.sin(time * 26 + 0.8) * -9 - Math.sin(time * 1.9) * 1.2);
      S.earLeft.update(dt);
      S.earRight.update(dt);

      if (this.parts.headPivot) {
        this.parts.headPivot.setAttribute('transform', `rotate(${(S.headTilt.value * swing).toFixed(2)})`);
      }
      if (this.parts.ahoge) {
        this.parts.ahoge.setAttribute('transform', `rotate(${S.ahoge.value.toFixed(2)})`);
      }
      if (this.parts.armLeft) {
        this.parts.armLeft.setAttribute('transform', `rotate(${(S.armLeft.value * (this.facing < 0 ? -1 : 1)).toFixed(2)})`);
      }
      if (this.parts.armRight) {
        this.parts.armRight.setAttribute('transform', `rotate(${(S.armRight.value * (this.facing < 0 ? -1 : 1)).toFixed(2)})`);
      }
      if (this.parts.legLeft) this.parts.legLeft.setAttribute('transform', `rotate(${S.legLeft.value.toFixed(2)})`);
      if (this.parts.legRight) this.parts.legRight.setAttribute('transform', `rotate(${S.legRight.value.toFixed(2)})`);
      if (this.parts.tailLeft) this.parts.tailLeft.setAttribute('transform', `rotate(${S.tailLeft.value.toFixed(2)})`);
      if (this.parts.tailRight) this.parts.tailRight.setAttribute('transform', `rotate(${S.tailRight.value.toFixed(2)})`);
      if (this.parts.earLeft) this.parts.earLeft.setAttribute('transform', `rotate(${S.earLeft.value.toFixed(2)})`);
      if (this.parts.earRight) this.parts.earRight.setAttribute('transform', `rotate(${S.earRight.value.toFixed(2)})`);

      const torsoScale = 1 + S.breath.value;
      if (this.parts.torso) {
        this.parts.torso.style.transform = `scaleY(${torsoScale.toFixed(4)})`;
      }
      const squash = S.squash.value;
      const stretchX = 1 + Math.max(0, squash) * 0.016;
      const stretchY = 1 - Math.max(0, squash) * 0.014;
      if (this.parts.root) {
        this.parts.root.style.transform = `translateY(${S.rootY.value.toFixed(2)}px) scale(${stretchX.toFixed(3)}, ${stretchY.toFixed(3)})`;
      }
      if (this.parts.groundShadow) {
        const shadowScale = 1 - Math.min(0.25, Math.abs(S.rootY.value) * 0.008);
        this.parts.groundShadow.style.transform = `scale(${shadowScale.toFixed(3)})`;
      }
    }

    destroy() {
      this.destroyed = true;
      if (this.raf) cancelAnimationFrame(this.raf);
      if (this.blinkTimer) clearTimeout(this.blinkTimer);
      if (this.expressionTimer) clearTimeout(this.expressionTimer);
    }
  }

  window.ChibiCharacter = ChibiCharacter;
  window.ChibiThemes = THEMES;
  window.ChibiExpressions = EXPRESSIONS;
  window.ChibiAccessories = ACCESSORIES;
})();
