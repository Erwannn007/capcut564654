// Le Paladin Ricochet — étape 7 : pixel art (direction « Crypte froide »), sprites retravaillés.
// Lancer, ricochets, rappel, monstres qui attaquent, 3 cœurs, montée sans fin
// d'étages générés, record, âmes, armurerie, bestiaire.
// Le monde est dessiné à 180×320 puis agrandi sans lissage ; les textes sont
// dessinés par-dessus en pleine résolution. Sprites : voir sprites.js.
// Tous les réglages de jeu sont dans CFG.
'use strict';

const W = 180, H = 320;          // monde logique (portrait) = résolution du pixel art
const WALL = 8;                  // épaisseur des murs

const CFG = {
  paladinR: 7,
  minDrag: 14,           // longueur minimale du geste pour lancer
  maxDrag: 60,           // au-delà, la visée ne s'allonge plus
  tapMaxMs: 250,         // un tap = appui court…
  tapMaxMove: 9,         // …et presque immobile
  moveZoneTop: H * 0.55, // le paladin reste dans le bas de l'écran
  monsterSpeed: 9,
  hitStop: 0.05,         // petit arrêt à l'impact (s)
  shakeHit: 3,
  shakeBounce: 1,
  hitCooldown: 0.25,     // un monstre ne peut être touché qu'une fois par passage

  hearts: 3,
  invulnTime: 1.0,       // invincibilité après un coup reçu (s)
  hurtStop: 0.09,        // arrêt sur image quand on est touché
  blockKnock: 22,        // recul d'un monstre repoussé par le bouclier en main
  archerStopMin: 40,     // hauteur où l'archer s'arrête pour tirer
  archerStopMax: 120,
  arrowSpeed: 70,

  chargerWind: 0.4,      // temps où le chargeur se ramasse avant de foncer
  chargerDashSpeed: 95,
  chargerDashTime: 1.1,

  introTime: 0.55,      // entrée du paladin en début de partie
  climbTime: 1.0,        // durée du défilement entre deux étages
  floorBanner: 1.4,      // durée d'affichage « Étage N »
  healEvery: 5,          // un cœur regagné tous les N étages

  soulValue: { grunt: 1, brute: 2, archer: 2, charger: 3 },
  blastRadius: 24,       // explosion du Bouclier de Braise

  rareChance: 0.04,      // chance qu'un monstre soit une variante rare…
  rarePerFloor: 0.005,   // …un peu plus à chaque étage…
  rareMax: 0.1,          // …sans dépasser ça
  rareSouls: 5,          // multiplicateur d'âmes des rares
};

// ---------- boucliers ----------
const SHIELDS = [
  { id: 'novice', name: 'Bouclier du Novice', cost: 0, speed: 260, recall: 400, r: 6,
    desc: ['Équilibré.', 'Le bouclier de tes débuts.'] },
  { id: 'geant', name: 'Bouclier Géant', cost: 30, speed: 225, recall: 360, r: 9,
    desc: ['Plus gros : touche plus', 'facilement. Un peu plus lent.'] },
  { id: 'braise', name: 'Bouclier de Braise', cost: 75, speed: 260, recall: 400, r: 6, fire: true,
    desc: ['Les monstres tués explosent', 'et blessent leurs voisins.'] },
  { id: 'sanctuaire', name: 'Bouclier du Sanctuaire', cost: 150, speed: 260, recall: 420, r: 6, ward: true,
    desc: ['Quand il vole, une aura', 'bloque un coup par lancer.'] },
];
SHIELDS.forEach((s) => { const rp = SHIELD_RAMPS[s.id]; s.color = rp[2]; s.light = rp[3]; });
const shieldById = (id) => SHIELDS.find((s) => s.id === id) || SHIELDS[0];

// ---------- bestiaire ----------
const BESTIARY = [
  { id: 'grunt', type: 'grunt', rare: false, name: 'Goule',
    desc: ['Errante affamée de la tour.', 'Lente, mais ne s\'arrête jamais.'] },
  { id: 'grunt_rare', type: 'grunt', rare: true, name: 'Goule d\'ivoire',
    desc: ['Blanchie par les siècles.', 'Rare : +1 PV, 5x les âmes.'] },
  { id: 'brute', type: 'brute', rare: false, name: 'Brute',
    desc: ['Masse de chair et de rage.', 'Il faut deux coups pour l\'abattre.'] },
  { id: 'brute_rare', type: 'brute', rare: true, name: 'Brute de fer',
    desc: ['Bardée de fer, elle encaisse.', 'Rare : +1 PV, 5x les âmes.'] },
  { id: 'archer', type: 'archer', rare: false, name: 'Archer maudit',
    desc: ['Il tire depuis les hauteurs.', 'Ses yeux rougissent avant le tir.'] },
  { id: 'archer_rare', type: 'archer', rare: true, name: 'Archer spectral',
    desc: ['Un archer devenu pur esprit.', 'Rare : +1 PV, 5x les âmes.'] },
  { id: 'charger', type: 'charger', rare: false, name: 'Chargeur',
    desc: ['Il guette ta faiblesse.', 'Fonce dès que tu lances.'] },
  { id: 'charger_rare', type: 'charger', rare: true, name: 'Chargeur de braise',
    desc: ['Sa charge laisse des cendres.', 'Rare : +1 PV, 5x les âmes.'] },
];
const beastId = (m) => m.type + (m.rare ? '_rare' : '');
const beastInfo = (id) => BESTIARY.find((b) => b.id === id);
const beastColor = (id) => MONSTER_RAMPS[id][1];       // couleur moyenne
const beastLight = (id) => MONSTER_RAMPS[id][2];       // couleur claire

// Difficulté selon l'étage (1, 2, 3…)
function floorRules(f) {
  return {
    quota: Math.min(4 + f, 14),                              // monstres à vaincre
    maxAlive: Math.min(3 + Math.floor(f / 2), 8),            // en même temps
    spawnEvery: Math.max(0.6, 1.6 - f * 0.08),
    speedMul: 1 + f * 0.06,
    archer: f < 2 ? 0 : Math.min(0.15 + f * 0.03, 0.35),
    brute: f < 2 ? 0 : Math.min(0.1 + f * 0.02, 0.3),
    charger: f < 4 ? 0 : Math.min(0.12 + (f - 4) * 0.02, 0.25),
    archerFireEvery: Math.max(1.4, 2.8 - f * 0.1),
    pillars: f < 2 ? 0 : Math.min(1 + Math.floor((f - 2) / 2), 3),
  };
}

// ---------- sauvegarde (sur l'appareil, localStorage) ----------
const SAVE_KEY = 'paladin-ricochet-v1';
const save = loadSave();
function loadSave() {
  const base = { bestFloor: 0, bestKills: 0, runs: 0, souls: 0, owned: ['novice'], equipped: 'novice',
    bestiary: {}, bestiaryNew: false };
  try {
    const s = Object.assign(base, JSON.parse(localStorage.getItem(SAVE_KEY)) || {});
    if (!s.bestiary || typeof s.bestiary !== 'object') s.bestiary = {};
    if (!Array.isArray(s.owned) || !s.owned.includes('novice')) s.owned = ['novice'];
    if (!s.owned.includes(s.equipped)) s.equipped = 'novice';
    return s;
  } catch (e) { return base; }
}
function writeSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* navigation privée : tant pis */ }
}

// couleurs de l'interface (les sprites ont leur palette dans sprites.js)
const COL = {
  gold: PAL.g, goldLight: PAL.G, text: '#c9c3e6', heart: PAL.R, soul: PAL.u, soulLight: PAL.W,
  panel: '#17142b', panelLine: '#2e2950', arrow: PAL.A, letterbox: '#07060d',
};
const ARROW_RAMP = [PAL.b, PAL.a, PAL.A];                // éclats de flèche
const HURT_RAMP = ['#5a1424', PAL.r, PAL.R, PAL.P];          // coup reçu
const FONT = 'system-ui, sans-serif';
const FONT_TITLE = 'Georgia, "Times New Roman", serif';

// ---------- canvas : écran + image basse résolution ----------
const canvas = document.getElementById('game');
const sctx = canvas.getContext('2d');          // écran (pleine résolution)
const low = document.createElement('canvas');   // monde en pixel art
low.width = W; low.height = H;
const lctx = low.getContext('2d');
let ctx = lctx;                                 // contexte de dessin courant
let pxScale = 1, offXd = 0, offYd = 0;          // en pixels physiques
let scale = 1, offX = 0, offY = 0, dpr = 1;     // en pixels CSS (pour le toucher)

function resize() {
  dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  let s = Math.min(canvas.width / W, canvas.height / H);
  const si = Math.floor(s);
  if (si >= 1 && si / s >= 0.85) s = si;        // agrandissement entier = pixels réguliers
  pxScale = s;
  offXd = Math.round((canvas.width - W * s) / 2);
  offYd = Math.round((canvas.height - H * s) / 2);
  scale = s / dpr; offX = offXd / dpr; offY = offYd / dpr;
}
window.addEventListener('resize', resize);
resize();

function toWorld(clientX, clientY) {
  return { x: (clientX - offX) / scale, y: (clientY - offY) / scale };
}

const bgCanvas = buildBackground(W, H, WALL);

// ---------- état ----------
const paladin = { x: W / 2, y: H - 40 };
const shield = { state: 'held', x: 0, y: 0, vx: 0, vy: 0, trail: [] };
let SH = shieldById(save.equipped);   // bouclier équipé pour la partie
let monsters, arrows, particles, texts, pillars, oldPillars, wisps, fxs, motes;
let kills, throwKills, hearts, invuln, gameOver, gameOverTime;
let floor, rules, spawned, floorKills, phase, phaseTime, scroll;
let spawnTimer, freeze = 0, shake = 0, time = 0, hurtFlash = 0, bannerTime = 0;
let recordAnnounced, lastRun = null, recordBurstDone = false;
let runSouls, ward, screen = 'game', armoryMsg = null, beastSel = null, screenFade = 0, intro = 0;
function goScreen(s) { screen = s; screenFade = 1; }
// tutoriel : compteurs gardés entre les parties
let throws = 0, recalls = 0, blocks = 0;

function resetGame() {
  SH = shieldById(save.equipped);
  if (!motes) motes = Array.from({ length: 14 }, () => ({ x: rand(WALL + 2, W - WALL - 2), y: rand(WALL, H - WALL), vy: -rand(2, 5), ph: Math.random() * 6.28 }));
  paladin.x = W / 2; paladin.y = H - 40;
  Object.assign(shield, { state: 'held', trail: [] });
  monsters = []; arrows = []; particles = []; texts = []; pillars = []; oldPillars = []; wisps = []; fxs = [];
  kills = 0; throwKills = 0; hearts = CFG.hearts; invuln = 0; runSouls = 0; ward = false;
  gameOver = false; gameOverTime = 0; hurtFlash = 0; scroll = 0; goScreen('game'); intro = CFG.introTime;
  recordAnnounced = false; lastRun = null; recordBurstDone = false;
  startFloor(1);
}

// phase : 'fight' (on combat) · 'clearing' (étage fini, on attend le bouclier) · 'climb' (défilement)
function startFloor(f) {
  floor = f; rules = floorRules(f);
  spawned = 0; floorKills = 0; spawnTimer = 0.8;
  phase = 'fight'; phaseTime = 0; bannerTime = CFG.floorBanner;
  if (f > 1 && f % CFG.healEvery === 1 && hearts < CFG.hearts) {
    hearts++; addText(paladin.x, paladin.y - 24, '+1 ♥', COL.heart, 1.2);
  }
  // on dépasse son meilleur étage : on le dit une fois
  if (!recordAnnounced && save.bestFloor > 0 && f > save.bestFloor) {
    recordAnnounced = true;
    texts.push({ x: W / 2, y: H * 0.3 + 22, str: 'Nouveau record !', color: COL.gold, size: 1.1, life: 2 });
    burst(W / 2, H * 0.3, 24, SHIELD_RAMPS.novice, 100, true);
  }
}

// fin de partie : record + âmes
function endRun() {
  for (const w of wisps) runSouls += w.v; // les âmes encore en vol comptent aussi
  wisps = [];
  const newRecord = floor > save.bestFloor;
  lastRun = { floor, kills, newRecord, prevBest: save.bestFloor, bestKillsBeaten: kills > save.bestKills, souls: runSouls };
  save.runs++;
  save.bestFloor = Math.max(save.bestFloor, floor);
  save.bestKills = Math.max(save.bestKills, kills);
  save.souls += runSouls;
  writeSave();
}

function floorCleared() {
  phase = 'clearing'; phaseTime = 0;
  arrows.forEach((a) => burst(a.x, a.y, 3, ARROW_RAMP, 30));
  arrows = [];
  addText(W / 2, H * 0.35, 'Étage nettoyé !', COL.goldLight, 1.3);
  runSouls += floor;
  addText(W / 2, H * 0.35 + 14, '+' + floor + ' âmes', COL.soul, 1);
  if (shield.state === 'flying') shield.state = 'recall';
}

function startClimb() {
  phase = 'climb'; phaseTime = 0;
  oldPillars = pillars;
  pillars = makePillars(floorRules(floor + 1).pillars);
}

// ---------- génération des piliers ----------
function makePillars(n) {
  const list = [];
  let tries = 0;
  while (list.length < n && tries++ < 200) {
    const w = Math.round(rand(14, 30)), h = Math.round(rand(10, 16));
    const x = Math.round(rand(WALL + 18, W - WALL - 18 - w));
    const y = Math.round(rand(55, CFG.moveZoneTop - 30 - h));
    const p = { x, y, w, h };
    // pas collé à un autre pilier : on laisse passer monstres et bouclier
    if (list.some((q) => x < q.x + q.w + 20 && x + w + 20 > q.x && y < q.y + q.h + 20 && y + h + 20 > q.y)) continue;
    list.push(p);
  }
  return list;
}

// cercle contre rectangle : renvoie la normale de sortie si contact
function circleRect(cx, cy, r, p) {
  const nx = clamp(cx, p.x, p.x + p.w), ny = clamp(cy, p.y, p.y + p.h);
  const dx = cx - nx, dy = cy - ny;
  const d = Math.hypot(dx, dy);
  if (d >= r) return null;
  if (d === 0) { // centre dans le pilier : sortir par le côté le plus proche
    const left = cx - p.x, right = p.x + p.w - cx, top = cy - p.y, bottom = p.y + p.h - cy;
    const m = Math.min(left, right, top, bottom);
    if (m === left) return { nx: -1, ny: 0, push: left + r };
    if (m === right) return { nx: 1, ny: 0, push: right + r };
    if (m === top) return { nx: 0, ny: -1, push: top + r };
    return { nx: 0, ny: 1, push: bottom + r };
  }
  return { nx: dx / d, ny: dy / d, push: r - d };
}

// ---------- entrées ----------
const input = { id: null, mode: null, sx: 0, sy: 0, lx: 0, ly: 0, t0: 0, moved: 0, aimX: 0, aimY: 0 };

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (input.id !== null) return;
  input.id = e.pointerId;
  const p = toWorld(e.clientX, e.clientY);
  input.sx = input.lx = p.x; input.sy = input.ly = p.y;
  input.t0 = performance.now(); input.moved = 0;
  input.aimX = input.aimY = 0;
  if (gameOver) input.mode = 'menu';
  else input.mode = shield.state === 'held' ? 'aim' : 'fly';
});

canvas.addEventListener('pointermove', (e) => {
  if (e.pointerId !== input.id) return;
  e.preventDefault();
  const p = toWorld(e.clientX, e.clientY);
  input.moved = Math.max(input.moved, Math.hypot(p.x - input.sx, p.y - input.sy));
  if (input.mode === 'aim') {
    // lance-pierre : on tire à l'opposé du geste
    let ax = input.sx - p.x, ay = input.sy - p.y;
    const len = Math.hypot(ax, ay);
    if (len > CFG.maxDrag) { ax *= CFG.maxDrag / len; ay *= CFG.maxDrag / len; }
    input.aimX = ax; input.aimY = ay;
  } else if (input.mode === 'fly' || input.mode === 'move') {
    if (input.moved > CFG.tapMaxMove) input.mode = 'move';
    if (input.mode === 'move') movePaladin(p.x - input.lx, p.y - input.ly);
  }
  input.lx = p.x; input.ly = p.y;
});

function endPointer(e) {
  if (e.pointerId !== input.id) return;
  e.preventDefault();
  const dt = performance.now() - input.t0;
  if (input.mode === 'menu') {
    if (gameOver && gameOverTime > 0.8) menuTap(input.lx, input.ly);
  } else if (input.mode === 'aim' && shield.state === 'held' && phase === 'fight' && intro === 0) {
    const len = Math.hypot(input.aimX, input.aimY);
    if (len >= CFG.minDrag) throwShield(input.aimX / len, input.aimY / len);
  } else if (input.mode === 'fly' && dt <= CFG.tapMaxMs && input.moved <= CFG.tapMaxMove) {
    recallShield();
  }
  input.id = null; input.mode = null;
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

function movePaladin(dx, dy) {
  const r = CFG.paladinR;
  paladin.x = clamp(paladin.x + dx, WALL + r, W - WALL - r);
  paladin.y = clamp(paladin.y + dy, CFG.moveZoneTop, H - WALL - 13);
}

// ---------- menus (fin de partie, armurerie, bestiaire) ----------
const inRect = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
const GO_Y = H * 0.3;
const BTN_REPLAY = { x: W / 2 - 50, y: GO_Y + 150, w: 100, h: 22 };
const BTN_ARMORY = { x: W / 2 - 80, y: GO_Y + 178, w: 76, h: 21 };
const BTN_BESTIARY = { x: W / 2 + 4, y: GO_Y + 178, w: 76, h: 21 };
const BTN_BACK = { x: W / 2 - 40, y: H - 35, w: 80, h: 22 };
const cardRect = (i) => ({ x: 12, y: 46 + i * 58, w: W - 24, h: 52 });
const beastCardRect = (i) => ({ x: 12 + (i % 2) * 80, y: 42 + Math.floor(i / 2) * 54, w: 76, h: 50 });

function menuTap(x, y) {
  if (screen === 'game') {
    if (inRect(x, y, BTN_REPLAY)) resetGame();
    else if (inRect(x, y, BTN_ARMORY)) { goScreen('armory'); armoryMsg = null; }
    else if (inRect(x, y, BTN_BESTIARY)) {
      goScreen('bestiary'); beastSel = null;
      if (save.bestiaryNew) { save.bestiaryNew = false; writeSave(); }
    }
  } else if (screen === 'bestiary') {
    if (inRect(x, y, BTN_BACK)) { goScreen('game'); return; }
    BESTIARY.forEach((b, i) => { if (inRect(x, y, beastCardRect(i))) beastSel = b.id; });
  } else if (screen === 'armory') {
    if (inRect(x, y, BTN_BACK)) { goScreen('game'); return; }
    SHIELDS.forEach((s, i) => { if (inRect(x, y, cardRect(i))) armoryChoose(s); });
  }
}

function armoryChoose(s) {
  if (save.owned.includes(s.id)) {
    save.equipped = s.id; writeSave();
    armoryMsg = { str: s.name + ' équipé', color: COL.goldLight, life: 1.5 };
  } else if (save.souls >= s.cost) {
    save.souls -= s.cost; save.owned.push(s.id); save.equipped = s.id; writeSave();
    armoryMsg = { str: s.name + ' débloqué !', color: s.color, life: 2 };
    const r = cardRect(SHIELDS.indexOf(s));
    burst(r.x + 22, r.y + r.h / 2, 24, SHIELD_RAMPS[s.id], 90, true);
  } else {
    armoryMsg = { str: 'Il manque ' + (s.cost - save.souls) + ' âmes', color: COL.heart, life: 1.5 };
  }
}

const canBuySomething = () => SHIELDS.some((s) => !save.owned.includes(s.id) && save.souls >= s.cost);

// ---------- bouclier ----------
function shieldHandPos() { return { x: paladin.x, y: paladin.y - CFG.paladinR - 3 }; }

function throwShield(dx, dy) {
  const h = shieldHandPos();
  Object.assign(shield, { state: 'flying', x: h.x, y: h.y, vx: dx * SH.speed, vy: dy * SH.speed, trail: [] });
  throwKills = 0; throws++;
  if (SH.ward) ward = true;
}

function recallShield() {
  if (shield.state === 'flying') { shield.state = 'recall'; recalls++; }
}

function catchShield() {
  shield.state = 'held'; shield.trail = []; ward = false;
  if (throwKills >= 2) addText(paladin.x, paladin.y - 22, 'x' + throwKills + ' !', COL.goldLight, 1 + throwKills * 0.15);
  burst(paladin.x, paladin.y - 10, 5, SHIELD_RAMPS[SH.id], 40);
}

function updateShield(dt) {
  if (shield.state === 'held') return;
  const r = SH.r;
  if (shield.state === 'recall') {
    const h = shieldHandPos();
    const dx = h.x - shield.x, dy = h.y - shield.y, d = Math.hypot(dx, dy);
    if (d < CFG.paladinR + r) { catchShield(); return; }
    shield.vx = dx / d * SH.recall; shield.vy = dy / d * SH.recall;
  }
  shield.x += shield.vx * dt; shield.y += shield.vy * dt;
  if (shield.state === 'flying') {
    let bounced = false;
    if (shield.x < WALL + r) { shield.x = WALL + r; shield.vx = Math.abs(shield.vx); bounced = true; }
    if (shield.x > W - WALL - r) { shield.x = W - WALL - r; shield.vx = -Math.abs(shield.vx); bounced = true; }
    if (shield.y < WALL + r) { shield.y = WALL + r; shield.vy = Math.abs(shield.vy); bounced = true; }
    if (shield.y > H - WALL - r) { shield.y = H - WALL - r; shield.vy = -Math.abs(shield.vy); bounced = true; }
    // ricochet sur les piliers (le rappel, lui, passe à travers)
    for (const p of pillars) {
      const c = circleRect(shield.x, shield.y, r, p);
      if (!c) continue;
      shield.x += c.nx * c.push; shield.y += c.ny * c.push;
      const dot = shield.vx * c.nx + shield.vy * c.ny;
      if (dot < 0) { shield.vx -= 2 * dot * c.nx; shield.vy -= 2 * dot * c.ny; }
      bounced = true;
    }
    if (bounced) { burst(shield.x, shield.y, 4, SHIELD_RAMPS[SH.id], 50); shake = Math.max(shake, CFG.shakeBounce); }
  }
  shield.trail.push({ x: shield.x, y: shield.y });
  if (shield.trail.length > 10) shield.trail.shift();

  for (const m of monsters) {
    if (m.hitCd > 0 || m.dead) continue;
    if (Math.hypot(m.x - shield.x, m.y - shield.y) < m.r + r) hitMonster(m);
  }
  // le bouclier en vol détruit les flèches qu'il croise
  for (const a of arrows) {
    if (!a.dead && Math.hypot(a.x - shield.x, a.y - shield.y) < r + 2) { a.dead = true; burst(a.x, a.y, 4, ARROW_RAMP, 40); }
  }
}

// ---------- monstres ----------
function spawnMonster() {
  const roll = Math.random();
  let type = 'grunt';
  if (roll < rules.archer) type = 'archer';
  else if (roll < rules.archer + rules.brute) type = 'brute';
  else if (roll < rules.archer + rules.brute + rules.charger) type = 'charger';
  const r = type === 'brute' ? 10 : type === 'charger' ? 6 : type === 'archer' ? 8 : 7;
  let speed = CFG.monsterSpeed * rules.speedMul * rand(0.8, 1.3);
  if (type === 'brute') speed *= 0.7;
  if (type === 'archer') speed *= 2;
  const rare = Math.random() < Math.min(CFG.rareMax, CFG.rareChance + floor * CFG.rarePerFloor);
  const hp = (type === 'brute' ? 2 : 1) + (rare ? 1 : 0);
  monsters.push({
    type, rare, x: rand(WALL + r + 4, W - WALL - r - 4), y: -r, r,
    hp, maxHp: hp, speed,
    phase: Math.random() * 6.28, hitCd: 0, flash: 0, dead: false, seen: false,
    stopY: rand(CFG.archerStopMin, CFG.archerStopMax), fireTimer: rand(1, rules.archerFireEvery), aim: 0,
    mode: 'walk', modeTime: 0, dvx: 0, dvy: 0,
  });
  spawned++;
}

// bestiaire : un monstre aperçu ou vaincu pour la première fois
function beastEntry(id) { return save.bestiary[id] || (save.bestiary[id] = { seen: false, kills: 0 }); }
function registerSeen(m) {
  const id = beastId(m), e = beastEntry(id);
  if (m.rare) { addText(clamp(m.x, 30, W - 30), 40, 'Rare !', beastLight(id), 1); burst(m.x, 30, 10, MONSTER_RAMPS[id], 50); }
  if (!e.seen) { e.seen = true; save.bestiaryNew = true; }
}
function registerKill(m) {
  const id = beastId(m), e = beastEntry(id);
  e.seen = true;
  if (e.kills === 0) {
    save.bestiaryNew = true;
    texts.push({ x: W / 2, y: H * 0.45, str: 'Nouveau : ' + beastInfo(id).name + ' !', color: beastLight(id), size: 1, life: 1.6 });
  }
  e.kills++;
}

function hitMonster(m, fromBlast = false) {
  m.hp--; m.hitCd = CFG.hitCooldown; m.flash = 0.12;
  freeze = Math.max(freeze, CFG.hitStop); shake = Math.max(shake, CFG.shakeHit);
  m.y -= 6; // petit recul
  if (m.mode === 'dash' || m.mode === 'wind') m.mode = 'walk';
  if (m.hp <= 0) {
    m.dead = true; kills++; floorKills++; throwKills++;
    const id = beastId(m);
    spawnFx('poof', m.x, m.y, MONSTER_RAMPS[id]);
    spawnFx('hit', m.x, m.y, SHIELD_RAMPS[SH.id]);
    burst(m.x, m.y, m.rare ? 18 : 9, MONSTER_RAMPS[id], m.rare ? 110 : 80, true);
    registerKill(m);
    dropSoul(m);
    if (SH.fire && !fromBlast) blast(m.x, m.y);
  } else {
    spawnFx('hit', m.x, m.y, SHIELD_RAMPS[SH.id]);
    burst(m.x, m.y, 5, SHIELD_RAMPS[SH.id], 60);
  }
}

// Bouclier de Braise : explosion qui blesse les voisins (pas de réaction en chaîne)
function blast(x, y) {
  spawnFx('blast', x, y, SHIELD_RAMPS.braise);
  burst(x, y, 12, SHIELD_RAMPS.braise, 110, true);
  shake = Math.max(shake, 4);
  for (const o of monsters) {
    if (!o.dead && Math.hypot(o.x - x, o.y - y) < CFG.blastRadius + o.r) hitMonster(o, true);
  }
}

function dropSoul(m) {
  const v = (CFG.soulValue[m.type] || 1) * (m.rare ? CFG.rareSouls : 1);
  wisps.push({ x: m.x, y: m.y, v, t: 0, sx: m.x, sy: m.y, rare: m.rare });
  if (m.rare) addText(m.x, m.y - 10, '+' + v + ' âmes', COL.soul, 1);
}

function updateMonsters(dt) {
  if (phase === 'fight') {
    spawnTimer -= dt;
    if (spawnTimer <= 0 && spawned < rules.quota && monsters.length < rules.maxAlive) {
      spawnMonster(); spawnTimer = rules.spawnEvery * rand(0.7, 1.3);
    }
  }
  const hand = shieldHandPos();
  for (const m of monsters) {
    m.hitCd = Math.max(0, m.hitCd - dt); m.flash = Math.max(0, m.flash - dt);
    m.phase += dt * 2;
    if (!m.seen && m.y > 0) { m.seen = true; registerSeen(m); }
    if (m.rare && Math.random() < dt * 6) { // scintillement des rares
      particles.push({ x: m.x + rand(-m.r, m.r), y: m.y + rand(-m.r, m.r), vx: 0, vy: -12, life: 0.4, max: 0.4, color: beastLight(beastId(m)) });
    }
    if (m.type === 'archer') updateArcher(m, dt);
    else if (m.type === 'charger') updateCharger(m, dt);
    else {
      m.y += m.speed * dt;
      m.x = clamp(m.x + Math.sin(m.phase) * 8 * dt, WALL + m.r, W - WALL - m.r);
    }
    // les monstres contournent les piliers par le côté
    for (const p of pillars) {
      if (!circleRect(m.x, m.y, m.r, p)) continue;
      const goLeft = m.x < p.x + p.w / 2;
      m.x = goLeft ? Math.min(m.x, p.x - m.r) : Math.max(m.x, p.x + p.w + m.r);
      if (m.x < WALL + m.r || m.x > W - WALL - m.r) m.x = goLeft ? p.x + p.w + m.r : p.x - m.r;
    }
    // bouclier en main : il repousse le monstre
    if (shield.state === 'held' && Math.hypot(m.x - hand.x, m.y - hand.y) < m.r + SH.r) {
      m.y -= CFG.blockKnock; m.flash = 0.08;
      if (m.mode === 'dash') { m.mode = 'walk'; m.y -= 10; }
      burst(hand.x, hand.y - 3, 5, SHIELD_RAMPS[SH.id], 50); spawnFx('hit', hand.x, hand.y - 3, SHIELD_RAMPS[SH.id]); shake = Math.max(shake, 2);
    } else if (Math.hypot(m.x - paladin.x, m.y - paladin.y) < m.r + CFG.paladinR) {
      if (hurtPaladin()) { m.y -= 26; if (m.mode === 'dash') m.mode = 'walk'; }
    }
    // un monstre qui s'échappe par le bas revient par le haut
    if (m.y > H + 20) { m.y = -m.r; m.mode = 'walk'; }
  }
  monsters = monsters.filter((m) => !m.dead);
  if (phase === 'fight' && spawned >= rules.quota && monsters.length === 0) floorCleared();
}

function updateArcher(m, dt) {
  if (m.y < m.stopY) { m.y += m.speed * dt; return; }
  m.x = clamp(m.x + Math.sin(m.phase * 0.6) * 14 * dt, WALL + m.r, W - WALL - m.r);
  if (phase !== 'fight') { m.aim = 0; return; }
  m.fireTimer -= dt;
  m.aim = m.fireTimer < 0.5 ? 1 - m.fireTimer / 0.5 : 0; // il « bande son arc » avant de tirer
  if (m.fireTimer <= 0) {
    m.fireTimer = rules.archerFireEvery * rand(0.8, 1.2);
    const dx = paladin.x - m.x, dy = paladin.y - m.y, d = Math.hypot(dx, dy);
    arrows.push({ x: m.x, y: m.y + m.r + 2, vx: dx / d * CFG.arrowSpeed, vy: dy / d * CFG.arrowSpeed, dead: false });
  }
}

// Le chargeur avance doucement, mais fonce sur toi quand tu n'as plus ton bouclier.
function updateCharger(m, dt) {
  m.modeTime += dt;
  if (m.mode === 'walk') {
    m.y += m.speed * 0.8 * dt;
    m.x = clamp(m.x + Math.sin(m.phase) * 6 * dt, WALL + m.r, W - WALL - m.r);
    if (shield.state !== 'held' && m.y > 20 && phase === 'fight') { m.mode = 'wind'; m.modeTime = 0; }
  } else if (m.mode === 'wind') {
    m.x += (Math.random() - 0.5) * 1.2; // il tremble : il va charger
    if (m.modeTime >= CFG.chargerWind) {
      const dx = paladin.x - m.x, dy = paladin.y - m.y, d = Math.hypot(dx, dy) || 1;
      m.dvx = dx / d * CFG.chargerDashSpeed; m.dvy = dy / d * CFG.chargerDashSpeed;
      m.mode = 'dash'; m.modeTime = 0;
    }
  } else if (m.mode === 'dash') {
    m.x = clamp(m.x + m.dvx * dt, WALL + m.r, W - WALL - m.r);
    m.y += m.dvy * dt;
    if (m.modeTime >= CFG.chargerDashTime) { m.mode = 'walk'; m.modeTime = 0; }
  }
}

function updateArrows(dt) {
  const hand = shieldHandPos();
  for (const a of arrows) {
    if (a.dead) continue;
    a.x += a.vx * dt; a.y += a.vy * dt;
    if (pillars.some((p) => a.x > p.x && a.x < p.x + p.w && a.y > p.y && a.y < p.y + p.h)) {
      a.dead = true; burst(a.x, a.y, 3, [PAL.m, PAL.s, PAL.S], 30); continue;
    }
    if (shield.state === 'held' && Math.hypot(a.x - hand.x, a.y - hand.y) < SH.r + 2) {
      a.dead = true; blocks++;
      burst(a.x, a.y, 6, SHIELD_RAMPS[SH.id], 60); spawnFx('hit', a.x, a.y, SHIELD_RAMPS[SH.id]); shake = Math.max(shake, 1.5);
      if (blocks <= 2) addText(hand.x, hand.y - 14, 'Bloqué !', COL.goldLight, 0.9);
    } else if (Math.hypot(a.x - paladin.x, a.y - paladin.y) < CFG.paladinR + 1) {
      a.dead = true; hurtPaladin();
    }
    if (a.x < WALL || a.x > W - WALL || a.y < 0 || a.y > H - WALL) a.dead = true;
  }
  arrows = arrows.filter((a) => !a.dead);
}

// renvoie true si le coup a porté (ou a été absorbé par l'aura)
function hurtPaladin() {
  if (invuln > 0 || gameOver) return false;
  if (ward && shield.state !== 'held') { // aura du Sanctuaire
    ward = false; invuln = 0.6;
    burst(paladin.x, paladin.y, 16, SHIELD_RAMPS[SH.id], 80);
    particles.push({ ring: true, x: paladin.x, y: paladin.y, r: 6, max: 0.35, life: 0.35, color: SH.light });
    addText(paladin.x, paladin.y - 20, 'Protégé !', SH.light, 0.9);
    shake = Math.max(shake, 2);
    return true;
  }
  hearts--; invuln = CFG.invulnTime; hurtFlash = 0.3;
  freeze = Math.max(freeze, CFG.hurtStop); shake = Math.max(shake, 6);
  burst(paladin.x, paladin.y, 10, HURT_RAMP, 70, true); spawnFx('hit', paladin.x, paladin.y - 2, HURT_RAMP);
  if (hearts <= 0) {
    gameOver = true; gameOverTime = 0;
    burst(paladin.x, paladin.y, 30, [PAL.c, PAL.b, PAL.a, PAL.A], 110, true);
    burst(paladin.x, paladin.y, 12, SHIELD_RAMPS.novice, 80, true); spawnFx('poof', paladin.x, paladin.y, [PAL.c, PAL.b, PAL.a, PAL.A]);
    endRun();
  }
  return true;
}

// ---------- étages ----------
function updateFloor(dt) {
  phaseTime += dt;
  bannerTime = Math.max(0, bannerTime - dt);
  if (phase === 'clearing' && shield.state === 'held' && phaseTime > 0.5) startClimb();
  else if (phase === 'climb') {
    scroll += (H / CFG.climbTime) * dt;
    if (phaseTime >= CFG.climbTime) { oldPillars = []; startFloor(floor + 1); }
  }
}

// ---------- effets ----------
const SOUL_HUD = { x: W - WALL - 22, y: WALL + 20 };

// color : une couleur, ou une rampe [sombre … clair] parcourue du clair au sombre pendant la vie
// heavy : débris qui retombent (gravité) et dont certains font 2 pixels
function burst(x, y, n, color, speed, heavy) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = speed * rand(0.3, 1), life = rand(0.25, heavy ? 0.7 : 0.5);
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (heavy ? 25 : 0), life, max: life, color,
      g: heavy ? 180 : 0, size: heavy && Math.random() < 0.35 ? 2 : 1 });
  }
}
// effets dessinés (sprites.js, FX) : ils jouent leurs images une fois puis disparaissent
function spawnFx(kind, x, y, ramp) { fxs.push({ kind, x, y, ramp, t: 0 }); }
function addText(x, y, str, color, size) { texts.push({ x, y, str, color, size, life: 0.9 }); }

function updateFx(dt) {
  for (const p of particles) {
    p.life -= dt;
    if (p.ring) { p.r += 140 * dt; continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9;
    if (p.g) p.vy += p.g * dt;
  }
  particles = particles.filter((p) => p.life > 0);
  for (const f of fxs) f.t += dt;
  fxs = fxs.filter((f) => f.t * FX[f.kind].fps < FX[f.kind].frames.length);
  // poussière qui flotte dans la tour (le décor respire, sans attirer l'œil)
  for (const d of motes) {
    d.y += d.vy * dt; d.x += Math.sin(time * 0.7 + d.ph) * 3 * dt;
    if (d.y < WALL) { d.y = H - WALL; d.x = rand(WALL + 2, W - WALL - 2); }
  }
  // traînée des âmes
  for (const w of wisps) if (Math.random() < dt * 30) particles.push({ x: w.x + rand(-1, 1), y: w.y + rand(-1, 1), vx: 0, vy: 0, life: 0.3, max: 0.3, color: [PAL.u, PAL.W] });
  for (const t of texts) { t.y -= 20 * dt; t.life -= dt; }
  texts = texts.filter((t) => t.life > 0);
  // âmes : elles flottent un instant puis filent vers le compteur
  for (const w of wisps) {
    w.t += dt;
    if (w.t < 0.25) { w.y -= 25 * dt; w.sx = w.x; w.sy = w.y; continue; }
    const k = Math.min(1, (w.t - 0.25) / 0.45), e = k * k;
    w.x = w.sx + (SOUL_HUD.x - w.sx) * e; w.y = w.sy + (SOUL_HUD.y - w.sy) * e;
    if (k >= 1) { w.done = true; runSouls += w.v; }
  }
  wisps = wisps.filter((w) => !w.done);
  shake = Math.max(0, shake - dt * 20);
  hurtFlash = Math.max(0, hurtFlash - dt);
  invuln = Math.max(0, invuln - dt);
  if (armoryMsg) { armoryMsg.life -= dt; if (armoryMsg.life <= 0) armoryMsg = null; }
  screenFade = Math.max(0, screenFade - dt * 5);
}

// ---------- aperçu de visée (avec rebonds, piliers compris) ----------
function aimPreview(dx, dy) {
  const pts = [], r = SH.r;
  let { x, y } = shieldHandPos(), vx = dx, vy = dy;
  for (let i = 0; i < 70; i++) {
    x += vx * 4; y += vy * 4;
    if (x < WALL + r || x > W - WALL - r) { vx = -vx; x = clamp(x, WALL + r, W - WALL - r); }
    if (y < WALL + r || y > H - WALL - r) { vy = -vy; y = clamp(y, WALL + r, H - WALL - r); }
    for (const p of pillars) {
      const c = circleRect(x, y, r, p);
      if (!c) continue;
      x += c.nx * c.push; y += c.ny * c.push;
      const dot = vx * c.nx + vy * c.ny;
      if (dot < 0) { vx -= 2 * dot * c.nx; vy -= 2 * dot * c.ny; }
    }
    if (i % 3 === 0) pts.push({ x, y });
  }
  return pts;
}

// ---------- outils de dessin au pixel ----------
function blit(cv, x, y) { ctx.drawImage(cv, Math.round(x - cv.width / 2), Math.round(y - cv.height / 2)); }
function pxDisc(cx, cy, r) {
  const x0 = Math.round(cx), y0 = Math.round(cy), R = Math.round(r);
  for (let dy = -R; dy <= R; dy++) {
    const hw = Math.floor(Math.sqrt(R * R - dy * dy) + 0.3);
    ctx.fillRect(x0 - hw, y0 + dy, hw * 2 + 1, 1);
  }
}
function pxRing(cx, cy, r) {
  const n = Math.max(12, Math.round(Math.PI * 2 * r));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1);
  }
}
function pxRect(x, y, w, h) { ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }

// ---------- dessin ----------
function draw() {
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.fillStyle = COL.letterbox;
  sctx.fillRect(0, 0, canvas.width, canvas.height);
  sctx.imageSmoothingEnabled = false;

  if (screen === 'game') {
    ctx = lctx;
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.imageSmoothingEnabled = false;
    drawWorld();
    // le monde en pixel art, agrandi sans lissage (et secoué au pixel près)
    const sx = Math.round((Math.random() - 0.5) * shake * 2), sy = Math.round((Math.random() - 0.5) * shake * 2);
    sctx.drawImage(low, offXd + sx * pxScale, offYd + sy * pxScale, W * pxScale, H * pxScale);
  }

  // couche du dessus : textes nets, interface, menus
  ctx = sctx;
  sctx.setTransform(pxScale, 0, 0, pxScale, offXd, offYd);
  sctx.imageSmoothingEnabled = false;
  if (screen === 'armory') drawArmory();
  else if (screen === 'bestiary') drawBestiary();
  else {
    drawTexts();
    drawHud();
    if (gameOver) drawGameOver();
  }
  if (screenFade > 0) { ctx.fillStyle = `rgba(7,6,13,${screenFade})`; ctx.fillRect(0, 0, W, H); }
}

function drawWorld() {
  // fond de la tour (défile pendant la montée)
  const off = Math.floor(scroll % H);
  ctx.drawImage(bgCanvas, 0, off - H);
  ctx.drawImage(bgCanvas, 0, off);
  // plafond et sol
  ctx.fillStyle = PAL.k; pxRect(0, 0, W, WALL); pxRect(0, H - WALL, W, WALL);
  ctx.fillStyle = PAL.m; pxRect(0, 1, W, WALL - 2); pxRect(0, H - WALL + 1, W, WALL - 1);
  ctx.fillStyle = PAL.s; pxRect(0, H - WALL + 1, W, 1);
  ctx.fillStyle = PAL.n; pxRect(0, WALL - 2, W, 1);

  // torches et leur lueur
  [[WALL + 3, 90], [W - WALL - 3, 90], [WALL + 3, 220], [W - WALL - 3, 220]].forEach(([tx, by], i) => {
    const ty = Math.round(((by + scroll) % (H + 40)) - 20);
    const f = 0.85 + Math.sin(time * 9 + i * 2) * 0.08 + Math.random() * 0.05;
    const g = ctx.createRadialGradient(tx, ty, 0, tx, ty, 38 * f);
    g.addColorStop(0, 'rgba(255,154,60,0.20)'); g.addColorStop(1, 'rgba(255,154,60,0)');
    ctx.fillStyle = g; ctx.fillRect(tx - 42, ty - 42, 84, 84);
    blit(getSprite('torch' + (fi(time * 6 + i, 2)), SPR.torch[fi(time * 6 + i, 2)]), tx, ty);
  });

  // limite de la zone du paladin (pointillés discrets)
  ctx.fillStyle = 'rgba(154,166,208,0.10)';
  const ly = Math.round(CFG.moveZoneTop - CFG.paladinR);
  for (let x = WALL + 2; x < W - WALL; x += 6) ctx.fillRect(x, ly, 3, 1);

  // piliers (pendant la montée : les anciens descendent, les nouveaux arrivent d'en haut)
  if (phase === 'climb') {
    const t = Math.min(1, phaseTime / CFG.climbTime);
    for (const p of oldPillars) drawPillar(p, t * H);
    for (const p of pillars) drawPillar(p, -(1 - t) * H);
  } else for (const p of pillars) drawPillar(p, 0);

  // poussière en suspension
  ctx.fillStyle = PAL.S;
  for (const d of motes) { ctx.globalAlpha = 0.25 + 0.2 * Math.sin(time * 2 + d.ph); ctx.fillRect(Math.round(d.x), Math.round(d.y), 1, 1); }
  ctx.globalAlpha = 1;

  for (const m of monsters) drawMonster(m);

  // flèches : pointe claire, hampe, empennage rouge
  for (const a of arrows) {
    const d = Math.hypot(a.vx, a.vy), ux = a.vx / d, uy = a.vy / d;
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i === 0 ? PAL.A : i >= 4 ? PAL.R : PAL.a;
      ctx.fillRect(Math.round(a.x - ux * i), Math.round(a.y - uy * i), 1, 1);
    }
  }

  // visée
  if (input.mode === 'aim' && shield.state === 'held' && !gameOver && phase === 'fight') {
    const len = Math.hypot(input.aimX, input.aimY);
    if (len >= 3) {
      const ok = len >= CFG.minDrag;
      ctx.fillStyle = ok ? SH.light : 'rgba(201,195,230,0.35)';
      aimPreview(input.aimX / len, input.aimY / len).forEach((p, i) => {
        ctx.globalAlpha = ok ? Math.max(0.25, 1 - i / 26) : 1;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      });
      ctx.globalAlpha = 1;
    }
  }

  // traînée + bouclier en vol (il tourne : face, trois-quarts, tranche)
  if (shield.state !== 'held') {
    const n = shield.trail.length;
    shield.trail.forEach((p, i) => {
      ctx.globalAlpha = (i / n) * 0.45; ctx.fillStyle = SH.color;
      pxDisc(p.x, p.y, Math.max(1, SH.r * (0.3 + 0.5 * i / n)));
    });
    ctx.globalAlpha = 1;
    const fr = fi(time * 16, SHIELD_FRAMES); // il tourne à plat : « + » puis « × »
    blit(shieldSprite(SH.id, SH.r, fr), shield.x, shield.y);
  }

  drawPaladin();

  // âmes qui volent
  for (const w of wisps) {
    ctx.globalAlpha = 0.3; ctx.fillStyle = COL.soul; pxDisc(w.x, w.y, w.rare ? 4 : 3);
    ctx.globalAlpha = 1; blit(getSprite('wisp', SPR.wisp), w.x, w.y);
  }

  drawFx();
  drawParticles();

  // voile rouge quand on est touché
  if (hurtFlash > 0) { ctx.fillStyle = `rgba(229,57,74,${hurtFlash * 0.45})`; ctx.fillRect(0, 0, W, H); }
}

function drawPaladin() {
  if (gameOver) return;
  if (invuln > 0 && fi(time * 16, 2) === 0) return; // clignote
  if (ward && shield.state !== 'held') { // aura du Sanctuaire
    ctx.fillStyle = SH.light; ctx.globalAlpha = 0.5 + Math.sin(time * 8) * 0.25;
    pxRing(paladin.x, paladin.y - 1, 11); ctx.globalAlpha = 1;
  }
  // ombre au sol
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; pxRect(paladin.x - 6, paladin.y + 11, 12, 2);
  const fr = fi(time * 2, 2);
  const solid = hurtFlash > 0 ? '#ff8080' : null;
  blit(getSprite('paladin' + fr, SPR.paladin[fr], null, solid), paladin.x, paladin.y + 2);
  if (shield.state === 'held') { const h = shieldHandPos(); blit(shieldSprite(SH.id, SH.r, 0), h.x, h.y); }
}

// m.sil : couleur unie (silhouette du bestiaire)
function drawMonster(m) {
  const id = beastId(m), ramp = MONSTER_RAMPS[id];
  const solid = m.sil || (m.flash > 0 ? '#ffffff' : null);
  let oy = 0;
  if (!m.sil) {
    if (m.type === 'grunt' || m.type === 'brute') oy = fi(time * 4 + m.phase, 2);
    else if (m.type === 'archer') oy = fi(time * 2 + m.phase, 2);
  }
  if (m.rare && !m.sil) { // halo des rares
    ctx.globalAlpha = 0.16 + Math.sin(time * 5 + m.phase) * 0.07; ctx.fillStyle = ramp[2];
    pxDisc(m.x, m.y, m.r + 4); ctx.globalAlpha = 1;
  }
  // pas : 2 images par monstre (le chargeur galope quand il fonce)
  const fps = m.type === 'charger' ? (m.mode === 'dash' ? 12 : 4) : m.type === 'grunt' ? 3 : 2;
  let gf = m.sil ? 0 : fi(time * fps + m.phase, 2);
  if (m.type === 'archer' && !m.sil && m.aim > 0.4) gf = 2; // il bande son arc : image de visée
  const over = m.type === 'charger' && m.mode === 'wind' && !solid ? { w: PAL.g } : null;
  const cv = getSprite(id + gf, SPR[m.type][gf], ramp, solid, over);
  if (!m.sil) { ctx.fillStyle = 'rgba(0,0,0,0.3)'; pxRect(m.x - m.r + 2, m.y + cv.height / 2 - 2, m.r * 2 - 4, 2); } // ombre
  if (m.type === 'charger' && m.mode === 'dash' && !m.sil) { // image rémanente
    ctx.globalAlpha = 0.35; blit(cv, m.x - m.dvx * 0.06, m.y - m.dvy * 0.06); ctx.globalAlpha = 1;
  }
  blit(cv, m.x, m.y + oy);
  // points de vie restants (au-delà d'un)
  if (!m.sil && m.hp > 1) {
    ctx.fillStyle = ramp[2];
    for (let i = 0; i < m.hp; i++) ctx.fillRect(Math.round(m.x - m.hp + i * 2), Math.round(m.y + oy - cv.height / 2 - 3), 1, 1);
  }
}

function drawPillar(p, dy) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; pxRect(p.x + 2, p.y + dy + p.h, p.w, 3); // ombre portée
  ctx.drawImage(pillarSprite(p.w, p.h), Math.round(p.x), Math.round(p.y + dy));
}

function drawParticles() {
  for (const p of particles) {
    const k = Math.max(0, p.life / p.max);
    if (Array.isArray(p.color)) { // rampe : du clair au sombre, sans transparence (pixel art net)
      ctx.fillStyle = p.color[Math.min(p.color.length - 1, Math.floor(k * p.color.length))];
    } else { ctx.globalAlpha = k; ctx.fillStyle = p.color; }
    if (p.ring) pxRing(p.x, p.y, p.r);
    else { const sz = p.size === 2 && k > 0.4 ? 2 : 1; ctx.fillRect(Math.round(p.x), Math.round(p.y), sz, sz); }
    ctx.globalAlpha = 1;
  }
}

function drawFx() {
  for (const f of fxs) {
    const fx = FX[f.kind], i = Math.min(fx.frames.length - 1, Math.floor(f.t * fx.fps));
    const cv = getSprite('fx:' + f.kind + i + ':' + f.ramp.join(), fx.frames[i], f.ramp);
    ctx.drawImage(cv, Math.round(f.x - fx.ax), Math.round(f.y - fx.ay));
  }
}

function drawTexts() {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const t of texts) {
    ctx.globalAlpha = Math.min(1, t.life * 2);
    ctx.font = `bold ${Math.round(9 * t.size)}px ${FONT}`;
    ctx.fillStyle = PAL.k; ctx.fillText(t.str, t.x + 0.6, t.y + 0.6); // petite ombre
    ctx.fillStyle = t.color; ctx.fillText(t.str, t.x, t.y);
  }
  ctx.globalAlpha = 1;
}

function drawHud() {
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left'; ctx.fillStyle = COL.text; ctx.font = `bold 9px ${FONT}`;
  ctx.fillText('Étage ' + floor, WALL + 4, WALL + 9);
  if (save.bestFloor > 0) {
    ctx.font = `7px ${FONT}`;
    ctx.fillStyle = floor > save.bestFloor ? COL.gold : 'rgba(201,195,230,0.55)';
    ctx.fillText('Record ' + Math.max(save.bestFloor, floor), WALL + 4, WALL + 19);
  }
  const heartFull = getSprite('heart', SPR.heart);
  const heartEmpty = getSprite('heart', SPR.heart, null, null, { P: PAL.s, R: PAL.m, r: PAL.n });
  for (let i = 0; i < CFG.hearts; i++) blit(i < hearts ? heartFull : heartEmpty, W - WALL - 10 - i * 10, WALL + 9);
  // âmes de la partie
  blit(getSprite('soul', SPR.soul), SOUL_HUD.x, SOUL_HUD.y);
  ctx.fillStyle = COL.soulLight; ctx.textAlign = 'left'; ctx.font = `bold 7px ${FONT}`;
  ctx.fillText(String(runSouls), SOUL_HUD.x + 5, SOUL_HUD.y + 0.5);
  // jauge de l'étage : monstres restants
  if (phase === 'fight') {
    const bw = 60, bx = Math.round(W / 2 - bw / 2), by = WALL + 6;
    ctx.fillStyle = PAL.k; ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
    ctx.fillStyle = PAL.m; ctx.fillRect(bx, by, bw, 3);
    ctx.fillStyle = PAL.g; ctx.fillRect(bx, by, Math.round(bw * (floorKills / rules.quota)), 3);
    ctx.fillStyle = PAL.G; ctx.fillRect(bx, by, Math.round(bw * (floorKills / rules.quota)), 1);
  }
  // bannière « Étage N »
  if (bannerTime > 0 && !gameOver) {
    const a = Math.min(1, bannerTime * 2, (CFG.floorBanner - bannerTime) * 4);
    ctx.globalAlpha = a; ctx.textAlign = 'center';
    ctx.font = `bold 20px ${FONT_TITLE}`;
    ctx.fillStyle = PAL.k; ctx.fillText('Étage ' + floor, W / 2 + 1, H * 0.3 + 1);
    ctx.fillStyle = COL.goldLight; ctx.fillText('Étage ' + floor, W / 2, H * 0.3);
    ctx.globalAlpha = 1;
  }
  // aides du tutoriel
  ctx.textAlign = 'center'; ctx.font = `7px ${FONT}`; ctx.fillStyle = 'rgba(201,195,230,0.8)';
  if (!gameOver && phase === 'fight') {
    if (shield.state === 'held' && throws < 2) ctx.fillText('Tire le doigt vers le bas, puis lâche', W / 2, H - WALL - 6);
    else if (shield.state === 'flying' && recalls < 2) ctx.fillText('Glisse pour bouger · Tape pour rappeler', W / 2, H - WALL - 6);
    else if (shield.state === 'held' && arrows.length && blocks < 1) ctx.fillText('Bouclier en main = les flèches sont bloquées', W / 2, H - WALL - 6);
  }
}

function drawPanel(r, border, thick) {
  ctx.fillStyle = PAL.k; ctx.fillRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2);
  ctx.fillStyle = COL.panel; ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.fillStyle = border;
  ctx.fillRect(r.x, r.y, r.w, 1); ctx.fillRect(r.x, r.y + r.h - 1, r.w, 1);
  ctx.fillRect(r.x, r.y, 1, r.h); ctx.fillRect(r.x + r.w - 1, r.y, 1, r.h);
  if (thick) { ctx.fillRect(r.x + 1, r.y + 1, r.w - 2, 1); ctx.fillRect(r.x + 1, r.y + r.h - 2, r.w - 2, 1); }
}

function drawButton(r, label, main, badge) {
  if (main) {
    ctx.fillStyle = PAL.k; ctx.fillRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2);
    ctx.fillStyle = PAL.o; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = PAL.g; ctx.fillRect(r.x, r.y, r.w, r.h - 2);
    ctx.fillStyle = PAL.G; ctx.fillRect(r.x, r.y, r.w, 1);
  } else drawPanel(r, PAL.s);
  ctx.fillStyle = main ? '#1a1300' : COL.text; ctx.font = `bold ${main ? 10 : 8}px ${FONT}`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + (main ? -0.5 : 0.5));
  if (badge) { ctx.globalAlpha = 0.7 + Math.sin(time * 6) * 0.3; blit(getSprite('soul', SPR.soul), r.x + r.w - 3, r.y + 2); ctx.globalAlpha = 1; }
}

function drawGameOver() {
  ctx.fillStyle = `rgba(7,6,13,${Math.min(0.85, gameOverTime * 1.5)})`; ctx.fillRect(0, 0, W, H);
  if (gameOverTime < 0.4 || !lastRun) return;
  const cy = GO_Y;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.heart; ctx.font = `bold 16px ${FONT_TITLE}`;
  ctx.fillText('Tombé au combat', W / 2, cy);

  // grand chiffre : l'étage atteint (apparaît avec un petit rebond)
  const pop = Math.min(1, (gameOverTime - 0.4) / 0.3);
  const s = 1 + (1 - pop) * 0.6;
  ctx.save(); ctx.translate(W / 2, cy + 40); ctx.scale(s, s);
  ctx.globalAlpha = pop;
  ctx.fillStyle = COL.text; ctx.font = `8px ${FONT}`;
  ctx.fillText('ÉTAGE ATTEINT', 0, -16);
  ctx.fillStyle = COL.goldLight; ctx.font = `bold 30px ${FONT_TITLE}`;
  ctx.fillText(String(lastRun.floor), 0, 6);
  ctx.restore(); ctx.globalAlpha = 1;

  if (lastRun.newRecord && gameOverTime > 0.7) {
    if (!recordBurstDone) { recordBurstDone = true; burst(W / 2, cy + 46, 30, SHIELD_RAMPS.novice, 120, true); shake = Math.max(shake, 3); }
    ctx.globalAlpha = 0.75 + Math.sin(time * 6) * 0.25;
    ctx.fillStyle = COL.gold; ctx.font = `bold 11px ${FONT}`;
    ctx.fillText(lastRun.prevBest > 0 ? 'Nouveau record !' : 'Premier record !', W / 2, cy + 72);
    ctx.globalAlpha = 1;
  } else if (!lastRun.newRecord) {
    ctx.fillStyle = 'rgba(201,195,230,0.7)'; ctx.font = `9px ${FONT}`;
    const gap = save.bestFloor - lastRun.floor;
    ctx.fillText('Record : étage ' + save.bestFloor + (gap > 0 ? '  (encore ' + gap + ')' : ''), W / 2, cy + 72);
  }

  // détails
  ctx.fillStyle = COL.text; ctx.font = `9px ${FONT}`;
  ctx.fillText('Monstres vaincus : ' + lastRun.kills + (lastRun.bestKillsBeaten ? '  ★' : ''), W / 2, cy + 94);
  ctx.fillStyle = COL.soulLight; ctx.font = `bold 9px ${FONT}`;
  ctx.fillText('+' + lastRun.souls + ' âmes  (total ' + save.souls + ')', W / 2, cy + 110);
  ctx.fillStyle = 'rgba(201,195,230,0.55)'; ctx.font = `7px ${FONT}`;
  ctx.fillText('Meilleur total : ' + save.bestKills + ' · Parties : ' + save.runs, W / 2, cy + 124);

  drawParticles(); // les étincelles du record par-dessus le voile

  if (gameOverTime > 0.8) {
    drawButton(BTN_REPLAY, 'Rejouer', true);
    drawButton(BTN_ARMORY, 'Armurerie', false, canBuySomething());
    drawButton(BTN_BESTIARY, 'Bestiaire', false, save.bestiaryNew);
  }
}

function drawMenuBackground(title) {
  ctx.fillStyle = PAL.k; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 0.35; ctx.drawImage(bgCanvas, 0, 0); ctx.globalAlpha = 1;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `bold 15px ${FONT_TITLE}`;
  ctx.fillStyle = PAL.k; ctx.fillText(title, W / 2 + 1, 17);
  ctx.fillStyle = COL.goldLight; ctx.fillText(title, W / 2, 16);
}

function drawBestiary() {
  drawMenuBackground('Bestiaire');
  const found = BESTIARY.filter((b) => (save.bestiary[b.id] || {}).kills > 0).length;
  ctx.fillStyle = COL.text; ctx.font = `8px ${FONT}`;
  ctx.fillText(found + ' / ' + BESTIARY.length + ' vaincus', W / 2, 30);

  BESTIARY.forEach((b, i) => {
    const r = beastCardRect(i), e = save.bestiary[b.id] || { seen: false, kills: 0 };
    drawPanel(r, beastSel === b.id ? PAL.g : (b.rare && e.kills ? beastLight(b.id) : PAL.m), beastSel === b.id);
    // le monstre (silhouette tant qu'il n'est pas vaincu)
    const fake = { type: b.type, rare: b.rare, x: r.x + r.w / 2, y: r.y + 17, r: b.type === 'brute' ? 10 : b.type === 'charger' ? 6 : b.type === 'archer' ? 8 : 7,
      hp: 1, maxHp: 1, flash: 0, aim: 0, mode: 'walk', dvx: 0, dvy: 0, phase: i,
      sil: e.kills > 0 ? null : (e.seen ? '#3a3360' : '#221e3a') };
    drawMonster(fake);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = e.kills > 0 ? (b.rare ? beastLight(b.id) : COL.goldLight) : e.seen ? COL.text : 'rgba(201,195,230,0.35)';
    ctx.font = `bold 6.5px ${FONT}`;
    ctx.fillText(e.seen || e.kills ? b.name : '???', r.x + r.w / 2, r.y + 35);
    ctx.fillStyle = 'rgba(201,195,230,0.6)'; ctx.font = `6px ${FONT}`;
    ctx.fillText(e.kills > 0 ? 'Vaincus : ' + e.kills : e.seen ? 'Aperçu' : (b.rare ? 'Variante rare' : 'Inconnu'), r.x + r.w / 2, r.y + 44);
  });

  // détail de la fiche touchée
  ctx.textAlign = 'center'; ctx.font = `7px ${FONT}`;
  if (beastSel) {
    const b = beastInfo(beastSel), e = save.bestiary[b.id] || { seen: false, kills: 0 };
    ctx.fillStyle = COL.text;
    if (e.kills > 0) { ctx.fillText(b.desc[0], W / 2, H - 56); ctx.fillText(b.desc[1], W / 2, H - 46); }
    else ctx.fillText(e.seen ? 'Bats-le une fois pour en savoir plus.' : 'Pas encore rencontré.', W / 2, H - 51);
  } else {
    ctx.fillStyle = 'rgba(201,195,230,0.5)';
    ctx.fillText('Touche une fiche pour la lire', W / 2, H - 51);
  }
  drawButton(BTN_BACK, 'Retour', false);
}

function drawArmory() {
  drawMenuBackground('Armurerie');
  blit(getSprite('soul', SPR.soul), W / 2 - 18, 32);
  ctx.textAlign = 'left'; ctx.fillStyle = COL.soulLight; ctx.font = `bold 9px ${FONT}`;
  ctx.fillText(save.souls + ' âmes', W / 2 - 12, 32.5);

  SHIELDS.forEach((s, i) => {
    const r = cardRect(i);
    const owned = save.owned.includes(s.id), equipped = save.equipped === s.id;
    const affordable = !owned && save.souls >= s.cost;
    drawPanel(r, equipped ? PAL.g : affordable ? COL.soul : PAL.m, equipped);

    ctx.globalAlpha = owned || affordable ? 1 : 0.45;
    blit(shieldSprite(s.id, 9, owned ? 0 : fi(time * 4, SHIELD_FRAMES)), r.x + 20, r.y + r.h / 2);
    ctx.globalAlpha = 1;

    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = owned ? COL.goldLight : COL.text; ctx.font = `bold 8px ${FONT}`;
    ctx.fillText(s.name, r.x + 38, r.y + 11);
    ctx.fillStyle = 'rgba(201,195,230,0.75)'; ctx.font = `6.5px ${FONT}`;
    ctx.fillText(s.desc[0], r.x + 38, r.y + 23);
    ctx.fillText(s.desc[1], r.x + 38, r.y + 31);

    let status, color;
    if (equipped) { status = 'Équipé'; color = COL.gold; }
    else if (owned) { status = 'Toucher pour équiper'; color = COL.text; }
    else { status = s.cost + ' âmes' + (affordable ? ' · Toucher pour acheter' : ''); color = affordable ? COL.soulLight : COL.heart; }
    ctx.fillStyle = color; ctx.font = `bold 7px ${FONT}`;
    ctx.fillText(status, r.x + 38, r.y + 43);
  });

  drawParticles();
  if (armoryMsg) {
    ctx.globalAlpha = Math.min(1, armoryMsg.life * 2); ctx.textAlign = 'center';
    ctx.fillStyle = armoryMsg.color; ctx.font = `bold 8px ${FONT}`;
    ctx.fillText(armoryMsg.str, W / 2, H - 46);
    ctx.globalAlpha = 1;
  }
  drawButton(BTN_BACK, 'Retour', false);
}

function fi(t, n) { return ((Math.floor(t) % n) + n) % n; } // indice d'image toujours positif
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function rand(a, b) { return a + Math.random() * (b - a); }

// ---------- boucle ----------
resetGame();
let last = performance.now();
function frame(now) {
  let dt = clamp((now - last) / 1000, 0, 0.05); last = now;
  time += dt;
  if (gameOver) gameOverTime += dt;
  if (freeze > 0) { freeze -= dt; dt = 0; }
  if (intro > 0) {
    intro = Math.max(0, intro - dt);
    const k = 1 - intro / CFG.introTime, e = 1 - (1 - k) * (1 - k) * (1 - k); // arrivée amortie
    paladin.y = H + 20 + (H - 40 - (H + 20)) * e;
    if (intro === 0) {
      burst(paladin.x, paladin.y + 10, 14, [PAL.m, PAL.s, PAL.S, PAL.a], 60, true);
      burst(paladin.x, paladin.y - 10, 16, SHIELD_RAMPS[SH.id], 90, true);
      spawnFx('hit', paladin.x, paladin.y - 10, SHIELD_RAMPS[SH.id]);
      shake = Math.max(shake, 3);
    }
  }
  if (!gameOver) {
    // sous-pas pour éviter que le bouclier rapide traverse un monstre
    const steps = 3;
    for (let i = 0; i < steps; i++) updateShield(dt / steps);
    updateMonsters(dt);
    updateArrows(dt);
    updateFloor(dt);
  }
  updateFx(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
