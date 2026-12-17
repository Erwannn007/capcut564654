// Le Paladin Ricochet — sprites en pixel art (direction « Crypte froide »,
// voir design/art/art-bible.md). Tout est dessiné en code : chaque sprite est
// une liste de lignes où chaque caractère est une couleur de la palette.
// '.' = transparent. Les chiffres 1-4 sont une rampe remplacée à la volée
// (sombre → clair), ce qui permet les variantes rares par simple échange de couleurs.
'use strict';

const PAL = {
  // nuit, pierre · cape, armure · or · danger · feu · âmes · yeux
  k: '#0d0b1a', n: '#1d1933', m: '#2e2950', s: '#3b3563', S: '#5c5a8a',
  c: '#1f2452', C: '#323d80', B: '#4c5fb0', b: '#4a5590', a: '#9aa6d0', A: '#e8ecff',
  o: '#9c5a1c', g: '#f2c14e', G: '#fff0b0',
  r: '#7a1f33', R: '#d8434b', P: '#ff9a9a',
  f: '#ff9a3c', y: '#ffe08a',
  u: '#4fa8d8', W: '#c8f0ff', w: '#ffe9e0',
};

// rampes des monstres, 4 teintes : 1 ombre (vers le violet) … 4 lumière (vers le chaud)
const MONSTER_RAMPS = {
  grunt: ['#4a1238', '#8e2440', '#c8423f', '#f07c5a'],
  grunt_rare: ['#4e4a6e', '#8c8698', '#cbc3ae', '#f8f0d8'],
  brute: ['#2e0e30', '#5e1a3a', '#93303f', '#c85a4e'],
  brute_rare: ['#262c4e', '#4a5878', '#7f92ac', '#c4d2e0'],
  archer: ['#22134e', '#4e2890', '#8a4ccc', '#c59af0'],
  archer_rare: ['#14305e', '#2a70a8', '#52b4e0', '#b4f2ff'],
  charger: ['#521630', '#9c3420', '#d8642a', '#ffae5a'],
  charger_rare: ['#5a3210', '#a86c14', '#e6a824', '#fff08a'],
};
// rampes des boucliers (1 sombre … 4 éclat)
const SHIELD_RAMPS = {
  novice: ['#6a3614', '#b5761e', '#f2c14e', '#fff6c8'],
  geant: ['#3a2e66', '#6a74a6', '#b0c0d6', '#fff8ec'],
  braise: ['#5a1a1e', '#b83a26', '#ff7a3c', '#ffe0a8'],
  sanctuaire: ['#183e58', '#2e9494', '#74dcc8', '#eafff4'],
};

// ---------- dessins ----------
const SPR = {
  paladin: [
    [
      '.......kk.......',
      '......kGgk......',
      '.....kAGgak.....',
      '.....kAgoak.....',
      '....kAAaabbk....',
      '..kkkAaaabbkkk..',
      '.kAAakkkkkkabbk.',
      'kAAaagkCBkgabbbk',
      'kaaggokCBkoggobk',
      '.kookkCBCCkkook.',
      '.kkCBCCggCCccck.',
      '.kCBCCggggCccck.',
      '.kCBCCCggCCccck.',
      'kCBCCCCggCCcccck',
      'kCCCCCCCCCccccck',
      'kgggggoooooooook',
      '.kkbak....kbakk.',
      '..kkkk....kkkk..',
    ],
    [
      '.......kk.......',
      '......kgGk......',
      '.....kAgGak.....',
      '.....kAgoak.....',
      '....kAAaabbk....',
      '..kkkAaaabbkkk..',
      '.kAAakkkkkkabbk.',
      'kAAaagkCBkgabbbk',
      'kaaggokCBkoggobk',
      '.kookkCBCCkkook.',
      '.kkCBCCggCCccck.',
      '.kCBCCggggCccck.',
      '.kCBCCCggCCccck.',
      'kCBCCCCggCCcccck',
      '.kCCCCCCCCcccck.',
      '.kggggoooooooook',
      '..kbak....kbakk.',
      '..kkkk....kkkk..',
    ],
  ],
  grunt: [
    [
      '.....kkkkkk.....',
      '....k444332k....',
      '....k443322k....',
      '....kkk33kkk....',
      '....kyy32yyk....',
      '....k32kk21k....',
      '.kkkk2wkkw1kkkk.',
      'k4433kkkkkk3221k',
      'k433k443332k221k',
      'k43k44333322k21k',
      'k32k43333222k21k',
      'k32kk3332221kk1k',
      'k21k.k22k21k.k1k',
      'kwwk.k1kk1k.kwwk',
      '.kk..kkk.kkk.kk.',
    ],
    [
      '.....kkkkkk.....',
      '....k444332k....',
      '....k443322k....',
      '....kkk33kkk....',
      '....kyy32yyk....',
      '....k32kk21k....',
      '.kkkk2wkkw1kkkk.',
      'k4433kkkkkk3221k',
      'k433k443332k221k',
      'k43k44333322k21k',
      'k32k43333222k21k',
      'k32kk3332221kk1k',
      'kwwk.k22k21k.k1k',
      '.kk.k1k.k1k.kwwk',
      '....kkk..kkk.kk.',
    ],
  ],
  brute: [
    [
      '..kk............kk..',
      '.k44k..........k33k.',
      '.k43k.kkkkkkkk.k32k.',
      '..k3kk44444333kk2k..',
      '..kk4443333333332kk.',
      '..k4433w3333w33332k.',
      '..k443ww3333ww3332k.',
      '..k43333kkkk333322k.',
      '..k4333kwkwk333222k.',
      '.kk333333333333322kk',
      'k43k33333333333k31k.',
      'k33k233333333321k1k.',
      'k31k223333333221k1k.',
      '.kkk222333332221kkk.',
      '...k22223332221k....',
      '...k22221k12221k....',
      '...k3321k.k2331k....',
      '...k4331k.k2341k....',
      '...k3311k.k1331k....',
      '...kkkkkk.kkkkkk....',
    ],
    [
      '..kk............kk..',
      '.k44k..........k33k.',
      '.k43k.kkkkkkkk.k32k.',
      '..k3kk44444333kk2k..',
      '..kk4443333333332kk.',
      '..k4433w3333w33332k.',
      '..k443ww3333ww3332k.',
      '..k43333kkkk333322k.',
      '..k4333kwkwk333222k.',
      '.kk333333333333322kk',
      'k43k33333333333k31k.',
      'k33k233333333321k1k.',
      'k31k223333333221k1k.',
      '.kkk222333332221kkk.',
      '...k22223332221k....',
      '...k3321k.12221k....',
      '...k4331k.k2331k....',
      '...k3311k.k2341k....',
      '...kkkkkk.k1331k....',
      '..........kkkkkk....',
    ],
  ],
  archer: [
    [
      '......kk......',
      '.....k44k.....',
      '....k4433k....',
      '...k443333k...',
      '..k43kkkk32k..',
      '..k4kwkkwk2k..',
      '..k33kkkk22k..',
      '.k4333333321k.',
      '.k4332332221k.',
      '..k43321221k..',
      '..k4321k121k..',
      '...k31k.k1k...',
      '...k11k.k1k...',
      '...kkk..kkk...',
    ],
    [
      '......kk......',
      '.....k44k.....',
      '....k4433k....',
      '...k443333k...',
      '..k43kkkk32k..',
      '..k4kwkkwk2k..',
      '..k33kkkk22k..',
      '.k4333333321k.',
      '.k4332332221k.',
      '..k43321221k..',
      '...k31kk121k..',
      '...k11k.k1k...',
      '...kkk..k1k...',
      '........kkk...',
    ],
  ],
  charger: [
    [
      'k..........k',
      'k4k......k3k',
      '.k4kkkkkk3k.',
      '..k444333k..',
      '.k44w33w32k.',
      '.k4wk33wk2k.',
      'k4333333321k',
      'k3331kk1331k',
      'k331kwwk231k',
      '.k31k..k11k.',
      '.k1k....k1k.',
      '.kk......kk.',
    ],
    [
      'k..........k',
      'k4k......k3k',
      '.k4kkkkkk3k.',
      '..k444333k..',
      '.k44w33w32k.',
      '.k4wk33wk2k.',
      'k4333333321k',
      'k3331kk1331k',
      'k331kwwk231k',
      '.k31k..k11k.',
      '..k1k...k1k.',
      '..kk.....kk.',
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
    'kPPkRRk',
    'kPRRRrk',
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

// Bouclier rond généré au pixel près : contour, bord métallique éclairé en haut à gauche
// (lumière unique de tout le jeu), ombre en bas à droite, croix claire au centre.
// En vol, il tourne à plat (vu du dessus) : la croix alterne « + » et « × ».
function shieldRows(r, frame) {
  const d = r * 2, rows = [], arm = r - 2.6;
  for (let py = 0; py < d; py++) {
    let line = '';
    for (let px = 0; px < d; px++) {
      const cx = px - r + 0.5, cy = py - r + 0.5;
      const dist = Math.hypot(cx, cy);
      const diag = cx + cy;                       // < 0 : côté éclairé
      const plus = (Math.abs(cx) < 1 || Math.abs(cy) < 1) && Math.max(Math.abs(cx), Math.abs(cy)) < arm;
      // × net : diagonales d'un pixel (jamais lissées), centre 2×2
      const times = (px === py || px + py === d - 1) && dist < arm + 0.3;
      const cross = frame ? times : plus;
      if (dist > r - 0.2) line += '.';
      else if (dist > r - 1.2) line += 'k';
      else if (dist > r - 2.2) line += diag < -r * 0.35 ? '4' : diag > r * 0.35 ? '1' : '2';
      else if (cross) line += diag > r * 0.5 ? '3' : '4';
      else line += diag > r * 0.3 ? '2' : '3';
    }
    rows.push(line);
  }
  return rows;
}
const SHIELD_FRAMES = 2;
function shieldSprite(id, r, frame, solid) {
  const f = (frame || 0) % SHIELD_FRAMES;
  const key = 'shield:' + id + ':' + r + ':' + f;
  return getSprite(key, shieldRows(r, f), SHIELD_RAMPS[id] || SHIELD_RAMPS.novice, solid);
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
