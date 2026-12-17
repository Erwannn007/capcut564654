// Le Paladin Ricochet — sprites en pixel art (direction « Crypte froide »,
// voir design/art/art-bible.md). Tout est dessiné en code : chaque sprite est
// une liste de lignes où chaque caractère est une couleur de la palette.
// '.' = transparent. Les chiffres 1-4 sont une rampe remplacée à la volée
// (sombre → clair), ce qui permet les variantes rares par simple échange de couleurs.
'use strict';

const PAL = {
  k: '#0d0b1a', n: '#1d1933', m: '#2e2950', s: '#3b3563', S: '#5c5a8a',   // nuit, pierre
  c: '#262c5e', C: '#3a4486', b: '#4a5590', a: '#9aa6d0', A: '#e8ecff',   // cape, armure
  o: '#b5761e', g: '#f2c14e', G: '#fff0b0',                               // or
  r: '#7a1f33', R: '#d8434b', P: '#ff9a9a',                               // danger
  f: '#ff9a3c', y: '#ffe08a',                                             // feu
  u: '#4fa8d8', W: '#c8f0ff',                                             // âmes
  w: '#ffe9e0',                                                           // yeux
};

// rampes des monstres (1 sombre, 2 moyen, 3 clair) — base et rare
const MONSTER_RAMPS = {
  grunt: ['#5a1630', '#b5333f', '#ec6a5e'],
  grunt_rare: ['#6e6a8a', '#c9c0a8', '#f6efdc'],
  brute: ['#3e1030', '#7a1f33', '#b5434b'],
  brute_rare: ['#34405e', '#6f7f9c', '#b8c6dc'],
  archer: ['#34195e', '#7a3fc0', '#b37ff0'],
  archer_rare: ['#1e4f7a', '#4fb0e0', '#b0f0ff'],
  charger: ['#6e2410', '#d0582a', '#ff9a4c'],
  charger_rare: ['#7a4a10', '#e0a020', '#ffe07a'],
};

// rampes des boucliers (1 sombre … 4 éclat)
const SHIELD_RAMPS = {
  novice: ['#7a4a12', '#b5761e', '#f2c14e', '#fff0b0'],
  geant: ['#3d4a6a', '#7c8aa8', '#b8c4d6', '#eef3ff'],
  braise: ['#6e2410', '#c2452d', '#ff7a3c', '#ffd29c'],
  sanctuaire: ['#1e5a5a', '#3aa8a0', '#7fe0d4', '#e0fffa'],
};

// ---------- dessins ----------
const SPR = {
  paladin: [
    [
      '......gg......',
      '.....gGg......',
      '....kkkkkk....',
      '...kAAaaabk...',
      '...kAaaaabk...',
      '...knnnnnnk...',
      '...kaaaaabk...',
      '....kbbbbk....',
      '..kcAaaaabck..',
      '.kcCAaagaabck.',
      '.kcCaagggabck.',
      '.kcCaaagaabck.',
      '..kcbobbobck..',
      '...kbbk.kbbk..',
      '...kbak.kbak..',
      '..kkkkk.kkkkk.',
    ],
    [
      '.......g......',
      '......gGg.....',
      '....kkkkkk....',
      '...kAAaaabk...',
      '...kAaaaabk...',
      '...knnnnnnk...',
      '...kaaaaabk...',
      '....kbbbbk....',
      '..kcAaaaabck..',
      '.kcCAaagaabck.',
      '.kcCaagggabck.',
      '.kcCaaagaabck.',
      '..kcbobbobck..',
      '...kbbk.kbbk..',
      '...kbak.kbak..',
      '..kkkkk.kkkkk.',
    ],
  ],
  grunt: [
    [
      '....kkkkkk....',
      '...k333322k...',
      '..k33222222k..',
      '..k3w2222w2k..',
      '..k3wk22wk1k..',
      '..k22222221k..',
      '..k2kkkkk21k..',
      '..k2wkwkw21k..',
      '.kk2222222kkk.',
      'k32k222221k21k',
      'k2k12222211k1k',
      'kk.k122211k.kk',
      '...k11k11k....',
      '...kkkkkkk....',
    ],
    [
      '....kkkkkk....',
      '...k333322k...',
      '..k33222222k..',
      '..k3w2222w2k..',
      '..k3wk22wk1k..',
      '..k22222221k..',
      '..k2kkkkk21k..',
      '..k2wkwkw21k..',
      '.kk2222222kkk.',
      '.k2k222221k1k.',
      'k32k1222211k2k',
      'k2kk122211kk1k',
      'kk..k11kk11k..',
      '....kkk.kkk...',
    ],
  ],
  brute: [
    [
      '..kk............kk..',
      '.k33k..........k22k.',
      '.k32k.kkkkkkkk.k21k.',
      '..k2kk33333222kk1k..',
      '..kk3332222222221kk.',
      '..k3322w2222w22221k.',
      '..k332ww2222ww2221k.',
      '..k32222kkkk222211k.',
      '..k3222kwkwk222111k.',
      '.kk222222222222211kk',
      'k32k22222222222k21k.',
      'k22k122222222211k1k.',
      'k21k112222222111k1k.',
      '.kkk111222221111kkk.',
      '...k11112221111k....',
      '...k11111k11111k....',
      '...k2211k.k1221k....',
      '...k3221k.k1231k....',
      '...k2211k.k1221k....',
      '...kkkkkk.kkkkkk....',
    ],
  ],
  archer: [
    [
      '......kk......',
      '.....k33k.....',
      '....k3322k....',
      '...k332222k...',
      '..k32kkkk21k..',
      '..k2kwkkwk1k..',
      '..k22kkkk11k..',
      '.k3222222211k.',
      '.k2221221111k.',
      '..k22211111k..',
      '..k2211k111k..',
      '...k21k.k1k...',
      '...k11k.k1k...',
      '...kkk..kkk...',
    ],
  ],
  bow: [
    ['kAAAAAAAk', 'ok.....ko', '.oo...oo.', '...ooo...'],
    ['k.......k', 'oA.....Ao', '.ooAGAoo.', '...ooo...'],
  ],
  charger: [
    [
      'k..........k',
      'k3k......k2k',
      '.k3kkkkkk2k.',
      '..k333222k..',
      '.k33w22w21k.',
      '.k3wk22wk1k.',
      'k3222222211k',
      'k2221kk1221k',
      'k221kwwk121k',
      '.k21k..k11k.',
      '.k1k....k1k.',
      '.kk......kk.',
    ],
  ],
  heart: [
    '.kk.kk.',
    'kPRkRRk',
    'kRRRRrk',
    '.kRRrk.',
    '..krk..',
    '...k...',
  ],
  soul: [
    '..u..',
    '.uWu.',
    'uWWWu',
    '.uWu.',
    '..u..',
  ],
  wisp: [
    '.u.',
    'uWu',
    '.u.',
  ],
  torch: [
    ['..y..', '.yfy.', '.fyf.', '..f..', 'koook', '.kok.', '..k..'],
    ['.y...', '..yf.', '.fyf.', '..f..', 'koook', '.kok.', '..k..'],
  ],
};

// ---------- fabrication des canvas ----------
const spriteCache = new Map();

// rows : lignes de caractères · ramp : couleurs pour '1'..'4' · solid : tout d'une couleur
function buildSprite(rows, ramp, solid, over) {
  const h = rows.length, w = rows[0].length;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x];
      if (ch === '.' || ch === undefined) continue;
      let col;
      if (solid) col = solid;
      else if (over && over[ch]) col = over[ch];
      else if (ch >= '1' && ch <= '4') col = ramp ? ramp[ch - 1] : PAL.m;
      else col = PAL[ch];
      if (!col) continue;
      c.fillStyle = col; c.fillRect(x, y, 1, 1);
    }
  }
  return cv;
}

function getSprite(key, rows, ramp, solid, over) {
  const k = key + '|' + (solid || '') + '|' + (over ? JSON.stringify(over) : '');
  let cv = spriteCache.get(k);
  if (!cv) { cv = buildSprite(rows, ramp, solid, over); spriteCache.set(k, cv); }
  return cv;
}

// Bouclier rond généré au pixel près : contour, bord métallique éclairé en haut à gauche,
// croix claire au centre. squash < 1 = vu de la tranche (pour la rotation en vol).
function shieldRows(r, squash) {
  const d = r * 2, rows = [];
  for (let py = 0; py < d; py++) {
    let line = '';
    for (let px = 0; px < d; px++) {
      const cx = (px - r + 0.5) / squash, cy = py - r + 0.5;
      const dist = Math.hypot(cx, cy);
      const diag = cx + cy; // < 0 : côté éclairé (haut gauche)
      const cross = (Math.abs(cx) < 1 && Math.abs(cy) < r - 2.2) || (Math.abs(cy) < 1 && Math.abs(cx) < r - 2.2);
      if (dist > r - 0.2) line += '.';
      else if (dist > r - 1.2) line += 'k';
      else if (dist > r - 2.2) line += diag < -r * 0.4 ? '4' : diag > r * 0.4 ? '1' : '2';
      else if (cross) line += '4';
      else if (diag > r * 0.6) line += '2';
      else line += '3';
    }
    rows.push(line);
  }
  return rows;
}
const SHIELD_SPIN = [1, 0.6, 0.25, 0.6];
function shieldSprite(id, r, frame, solid) {
  const sq = SHIELD_SPIN[frame || 0];
  const key = 'shield:' + id + ':' + r + ':' + sq;
  return getSprite(key, shieldRows(r, sq), SHIELD_RAMPS[id] || SHIELD_RAMPS.novice, solid);
}

// pilier en pierre de la taille demandée
function pillarSprite(w, h) {
  const key = 'pillar:' + w + 'x' + h;
  if (spriteCache.has(key)) return spriteCache.get(key);
  const rows = [];
  for (let y = 0; y < h; y++) {
    let line = '';
    for (let x = 0; x < w; x++) {
      const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      let ch = 's';
      if (edge) ch = 'k';
      else if (y === 1) ch = 'S';
      else if (y >= h - 3) ch = 'm';
      else if ((y - 2) % 5 === 4) ch = 'm';                                  // joint horizontal
      else if ((x + (Math.floor((y - 2) / 5) % 2 ? 4 : 0)) % 8 === 0) ch = 'm'; // joint vertical
      else if (x === 1) ch = 'S';
      line += ch;
    }
    rows.push(line);
  }
  const cv = buildSprite(rows);
  spriteCache.set(key, cv);
  return cv;
}

// Fond de la tour : briques + murs latéraux, raccordable verticalement (pour le défilement).
function buildBackground(W, H, WALL) {
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  c.fillStyle = PAL.k; c.fillRect(0, 0, W, H);
  // briques 16x8 en quinconce
  for (let y = 0; y < H; y += 8) {
    const off = (y / 8) % 2 ? 8 : 0;
    for (let x = -off; x < W; x += 16) {
      const v = rnd();
      c.fillStyle = v < 0.12 ? '#120f22' : v > 0.92 ? '#1b1733' : '#16132a';
      c.fillRect(x + 1, y + 1, 15, 7);
      c.fillStyle = '#1d1933'; c.fillRect(x + 1, y + 1, 15, 1);           // arête éclairée
      if (rnd() < 0.08) {                                                  // fissure
        c.fillStyle = PAL.k;
        let cx = x + 3 + Math.floor(rnd() * 10), cy = y + 2;
        for (let i = 0; i < 4; i++) { c.fillRect(cx, cy, 1, 1); cx += rnd() < 0.5 ? 1 : -1; cy += 1; }
      }
    }
  }
  // murs latéraux en grosses pierres
  for (const x0 of [0, W - WALL]) {
    for (let y = 0; y < H; y += 10) {
      c.fillStyle = PAL.k; c.fillRect(x0, y, WALL, 10);
      c.fillStyle = PAL.m; c.fillRect(x0 + 1, y + 1, WALL - 2, 8);
      c.fillStyle = PAL.s; c.fillRect(x0 + 1, y + 1, WALL - 2, 1);
      c.fillStyle = PAL.n; c.fillRect(x0 + 1, y + 8, WALL - 2, 1);
    }
    // bord intérieur ombré
    c.fillStyle = PAL.k; c.fillRect(x0 === 0 ? WALL - 1 : W - WALL, 0, 1, H);
  }
  return cv;
}
