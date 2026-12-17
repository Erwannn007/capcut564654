// Le Paladin Ricochet — prototype étape 4 (record sauvegardé) : lancer, ricochets, rappel,
// monstres qui attaquent, 3 cœurs, montée sans fin d'étages générés
// (piliers, quota de monstres, difficulté croissante, chargeur).
// Formes simples, pas encore de pixel art. Tous les réglages sont dans CFG.
'use strict';

const W = 180, H = 320;          // monde logique (portrait)
const WALL = 8;                  // épaisseur des murs

const CFG = {
  shieldSpeed: 260,      // vitesse du bouclier lancé (unités/s)
  recallSpeed: 400,      // vitesse du bouclier rappelé
  shieldR: 6,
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

  climbTime: 1.0,        // durée du défilement entre deux étages
  floorBanner: 1.4,      // durée d'affichage « Étage N »
  healEvery: 5,          // un cœur regagné tous les N étages
};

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
  const base = { bestFloor: 0, bestKills: 0, runs: 0 };
  try { return Object.assign(base, JSON.parse(localStorage.getItem(SAVE_KEY)) || {}); }
  catch (e) { return base; }
}
function writeSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* navigation privée : tant pis */ }
}

const COL = {
  bg: '#0d0b1a', wall: '#1d1933', brick: '#151229', pillar: '#2a2547', pillarTop: '#3b3563',
  paladin: '#9aa6d0', paladinDark: '#5c6490', gold: '#f2c14e', goldLight: '#fff0b0',
  monster: '#d8434b', monsterDark: '#7a1f33', archer: '#9b5de5', archerDark: '#5a2d8c',
  charger: '#ff7a3c', chargerDark: '#9c3d14',
  eye: '#ffe9e0', text: '#c9c3e6', torch: '#ff9a3c', arrow: '#e8d9ff', heart: '#e5394a', heartEmpty: '#3a2540',
};

// ---------- canvas & échelle ----------
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let scale = 1, offX = 0, offY = 0, dpr = 1;

function resize() {
  dpr = window.devicePixelRatio || 1;
  const cw = window.innerWidth, ch = window.innerHeight;
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  scale = Math.min(cw / W, ch / H);
  offX = (cw - W * scale) / 2;
  offY = (ch - H * scale) / 2;
}
window.addEventListener('resize', resize);
resize();

function toWorld(clientX, clientY) {
  return { x: (clientX - offX) / scale, y: (clientY - offY) / scale };
}

// ---------- état ----------
const paladin = { x: W / 2, y: H - 40 };
const shield = { state: 'held', x: 0, y: 0, vx: 0, vy: 0, trail: [] };
let monsters, arrows, particles, texts, pillars, oldPillars;
let kills, throwKills, hearts, invuln, gameOver, gameOverTime;
let floor, rules, spawned, floorKills, phase, phaseTime, scroll;
let spawnTimer, freeze = 0, shake = 0, time = 0, hurtFlash = 0, bannerTime = 0;
let recordAnnounced, lastRun = null, recordBurstDone = false;
// tutoriel : compteurs gardés entre les parties
let throws = 0, recalls = 0, blocks = 0;

function resetGame() {
  paladin.x = W / 2; paladin.y = H - 40;
  Object.assign(shield, { state: 'held', trail: [] });
  monsters = []; arrows = []; particles = []; texts = []; pillars = []; oldPillars = [];
  kills = 0; throwKills = 0; hearts = CFG.hearts; invuln = 0;
  gameOver = false; gameOverTime = 0; hurtFlash = 0; scroll = 0;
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
    burst(W / 2, H * 0.3, 24, COL.gold, 100);
  }
}

// fin de partie : on met à jour le record
function endRun() {
  const newRecord = floor > save.bestFloor;
  lastRun = { floor, kills, newRecord, prevBest: save.bestFloor, bestKillsBeaten: kills > save.bestKills };
  save.runs++;
  save.bestFloor = Math.max(save.bestFloor, floor);
  save.bestKills = Math.max(save.bestKills, kills);
  writeSave();
}

function floorCleared() {
  phase = 'clearing'; phaseTime = 0;
  arrows.forEach((a) => burst(a.x, a.y, 3, COL.arrow, 30));
  arrows = [];
  addText(W / 2, H * 0.35, 'Étage nettoyé !', COL.goldLight, 1.3);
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
  let dx = cx - nx, dy = cy - ny;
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
  if (gameOver) input.mode = 'restart';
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
  if (input.mode === 'restart') {
    if (gameOver && gameOverTime > 0.8) resetGame();
  } else if (input.mode === 'aim' && shield.state === 'held' && phase === 'fight') {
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
  paladin.y = clamp(paladin.y + dy, CFG.moveZoneTop, H - WALL - r);
}

// ---------- bouclier ----------
function shieldHandPos() { return { x: paladin.x, y: paladin.y - CFG.paladinR - 3 }; }

function throwShield(dx, dy) {
  const h = shieldHandPos();
  Object.assign(shield, { state: 'flying', x: h.x, y: h.y, vx: dx * CFG.shieldSpeed, vy: dy * CFG.shieldSpeed, trail: [] });
  throwKills = 0; throws++;
}

function recallShield() {
  if (shield.state === 'flying') { shield.state = 'recall'; recalls++; }
}

function catchShield() {
  shield.state = 'held'; shield.trail = [];
  if (throwKills >= 2) addText(paladin.x, paladin.y - 22, 'x' + throwKills + ' !', COL.goldLight, 1 + throwKills * 0.15);
  burst(paladin.x, paladin.y - 10, 5, COL.gold, 40);
}

function updateShield(dt) {
  if (shield.state === 'held') return;
  const r = CFG.shieldR;
  if (shield.state === 'recall') {
    const h = shieldHandPos();
    const dx = h.x - shield.x, dy = h.y - shield.y, d = Math.hypot(dx, dy);
    if (d < CFG.paladinR + r) { catchShield(); return; }
    shield.vx = dx / d * CFG.recallSpeed; shield.vy = dy / d * CFG.recallSpeed;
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
    if (bounced) { burst(shield.x, shield.y, 4, COL.gold, 50); shake = Math.max(shake, CFG.shakeBounce); }
  }
  shield.trail.push({ x: shield.x, y: shield.y });
  if (shield.trail.length > 10) shield.trail.shift();

  for (const m of monsters) {
    if (m.hitCd > 0 || m.dead) continue;
    if (Math.hypot(m.x - shield.x, m.y - shield.y) < m.r + r) hitMonster(m);
  }
  // le bouclier en vol détruit les flèches qu'il croise
  for (const a of arrows) {
    if (!a.dead && Math.hypot(a.x - shield.x, a.y - shield.y) < r + 2) { a.dead = true; burst(a.x, a.y, 4, COL.arrow, 40); }
  }
}

// ---------- monstres ----------
function spawnMonster() {
  const roll = Math.random();
  let type = 'grunt';
  if (roll < rules.archer) type = 'archer';
  else if (roll < rules.archer + rules.brute) type = 'brute';
  else if (roll < rules.archer + rules.brute + rules.charger) type = 'charger';
  const r = type === 'brute' ? 10 : type === 'charger' ? 6 : 7;
  let speed = CFG.monsterSpeed * rules.speedMul * rand(0.8, 1.3);
  if (type === 'brute') speed *= 0.7;
  if (type === 'archer') speed *= 2;
  monsters.push({
    type, x: rand(WALL + r + 4, W - WALL - r - 4), y: -r, r,
    hp: type === 'brute' ? 2 : 1, maxHp: type === 'brute' ? 2 : 1, speed,
    phase: Math.random() * 6.28, hitCd: 0, flash: 0, dead: false,
    stopY: rand(CFG.archerStopMin, CFG.archerStopMax), fireTimer: rand(1, rules.archerFireEvery), aim: 0,
    mode: 'walk', modeTime: 0, dvx: 0, dvy: 0,
  });
  spawned++;
}

function hitMonster(m) {
  m.hp--; m.hitCd = CFG.hitCooldown; m.flash = 0.12;
  freeze = Math.max(freeze, CFG.hitStop); shake = Math.max(shake, CFG.shakeHit);
  m.y -= 6; // petit recul
  if (m.mode === 'dash' || m.mode === 'wind') m.mode = 'walk';
  if (m.hp <= 0) {
    m.dead = true; kills++; floorKills++; throwKills++;
    const c = m.type === 'archer' ? COL.archer : m.type === 'charger' ? COL.charger : COL.monster;
    burst(m.x, m.y, 12, c, 90);
    addText(m.x, m.y - 8, '+1', COL.text, 1);
  } else {
    burst(m.x, m.y, 5, COL.goldLight, 60);
  }
}

function updateMonsters(dt) {
  if (phase === 'fight') {
    spawnTimer -= dt;
    const alive = monsters.length;
    if (spawnTimer <= 0 && spawned < rules.quota && alive < rules.maxAlive) {
      spawnMonster(); spawnTimer = rules.spawnEvery * rand(0.7, 1.3);
    }
  }
  const hand = shieldHandPos();
  for (const m of monsters) {
    m.hitCd = Math.max(0, m.hitCd - dt); m.flash = Math.max(0, m.flash - dt);
    m.phase += dt * 2;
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
    if (shield.state === 'held' && Math.hypot(m.x - hand.x, m.y - hand.y) < m.r + CFG.shieldR) {
      m.y -= CFG.blockKnock; m.flash = 0.08;
      if (m.mode === 'dash') { m.mode = 'walk'; m.y -= 10; }
      burst(hand.x, hand.y - 3, 5, COL.gold, 50); shake = Math.max(shake, 2);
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
    arrows.push({ x: m.x, y: m.y + m.r, vx: dx / d * CFG.arrowSpeed, vy: dy / d * CFG.arrowSpeed, dead: false });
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
      a.dead = true; burst(a.x, a.y, 3, COL.pillarTop, 30); continue;
    }
    if (shield.state === 'held' && Math.hypot(a.x - hand.x, a.y - hand.y) < CFG.shieldR + 2) {
      a.dead = true; blocks++;
      burst(a.x, a.y, 6, COL.gold, 60); shake = Math.max(shake, 1.5);
      if (blocks <= 2) addText(hand.x, hand.y - 14, 'Bloqué !', COL.goldLight, 0.9);
    } else if (Math.hypot(a.x - paladin.x, a.y - paladin.y) < CFG.paladinR + 1) {
      a.dead = true; hurtPaladin();
    }
    if (a.x < WALL || a.x > W - WALL || a.y < 0 || a.y > H - WALL) a.dead = true;
  }
  arrows = arrows.filter((a) => !a.dead);
}

// renvoie true si le coup a porté
function hurtPaladin() {
  if (invuln > 0 || gameOver) return false;
  hearts--; invuln = CFG.invulnTime; hurtFlash = 0.3;
  freeze = Math.max(freeze, CFG.hurtStop); shake = Math.max(shake, 6);
  burst(paladin.x, paladin.y, 10, COL.heart, 70);
  if (hearts <= 0) {
    gameOver = true; gameOverTime = 0;
    burst(paladin.x, paladin.y, 30, COL.paladin, 110);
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
function burst(x, y, n, color, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = speed * rand(0.3, 1);
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.25, 0.5), max: 0.5, color });
  }
}
function addText(x, y, str, color, size) { texts.push({ x, y, str, color, size, life: 0.9 }); }

function updateFx(dt) {
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9; p.life -= dt; }
  particles = particles.filter((p) => p.life > 0);
  for (const t of texts) { t.y -= 20 * dt; t.life -= dt; }
  texts = texts.filter((t) => t.life > 0);
  shake = Math.max(0, shake - dt * 20);
  hurtFlash = Math.max(0, hurtFlash - dt);
  invuln = Math.max(0, invuln - dt);
}

// ---------- aperçu de visée (avec rebonds, piliers compris) ----------
function aimPreview(dx, dy) {
  const pts = [], r = CFG.shieldR;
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

// ---------- dessin ----------
function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#07060d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const sx = (Math.random() - 0.5) * shake * 2, sy = (Math.random() - 0.5) * shake * 2;
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, (offX + sx * scale) * dpr, (offY + sy * scale) * dpr);

  // salle (les briques et les torches défilent pendant la montée)
  ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  ctx.fillStyle = COL.brick;
  const s16 = scroll % 32;
  for (let y = -32; y < H; y += 16) {
    const row = (y + 32) / 16;
    for (let x = row % 2 ? -8 : 0; x < W; x += 16) ctx.fillRect(x + 1, y + s16 + 1, 14, 14);
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(13,11,26,0.75)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = COL.wall;
  ctx.fillRect(0, 0, WALL, H); ctx.fillRect(W - WALL, 0, WALL, H);
  ctx.fillRect(0, 0, W, WALL); ctx.fillRect(0, H - WALL, W, WALL);
  for (const [tx, by] of [[WALL + 2, 90], [W - WALL - 2, 90], [WALL + 2, 220], [W - WALL - 2, 220]]) {
    const ty = ((by + scroll) % (H + 40)) - 20;
    const f = 0.8 + Math.sin(time * 9 + tx + by) * 0.1 + Math.random() * 0.08;
    const g = ctx.createRadialGradient(tx, ty, 0, tx, ty, 40 * f);
    g.addColorStop(0, 'rgba(255,154,60,0.22)'); g.addColorStop(1, 'rgba(255,154,60,0)');
    ctx.fillStyle = g; ctx.fillRect(tx - 45, ty - 45, 90, 90);
    ctx.fillStyle = COL.torch; ctx.fillRect(tx - 1.5, ty - 3 * f, 3, 3 * f);
  }
  // limite de la zone du paladin
  ctx.strokeStyle = 'rgba(154,166,208,0.08)'; ctx.setLineDash([3, 4]);
  ctx.beginPath(); ctx.moveTo(WALL, CFG.moveZoneTop - CFG.paladinR); ctx.lineTo(W - WALL, CFG.moveZoneTop - CFG.paladinR); ctx.stroke();
  ctx.setLineDash([]);

  // piliers (pendant la montée : les anciens descendent, les nouveaux arrivent d'en haut)
  if (phase === 'climb') {
    const t = Math.min(1, phaseTime / CFG.climbTime);
    for (const p of oldPillars) drawPillar(p, t * H);
    for (const p of pillars) drawPillar(p, -(1 - t) * H);
  } else for (const p of pillars) drawPillar(p, 0);

  // monstres
  for (const m of monsters) {
    if (m.type === 'archer') { drawArcher(m); continue; }
    if (m.type === 'charger') { drawCharger(m); continue; }
    ctx.fillStyle = m.flash > 0 ? '#ffffff' : (m.maxHp > 1 ? COL.monsterDark : COL.monster);
    circle(m.x, m.y, m.r);
    if (m.maxHp > 1 && m.hp > 1) { ctx.strokeStyle = COL.monster; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(m.x, m.y, m.r - 1, 0, 7); ctx.stroke(); }
    ctx.fillStyle = COL.eye;
    ctx.fillRect(m.x - m.r * 0.45 - 1, m.y - 1, 2, 2); ctx.fillRect(m.x + m.r * 0.45 - 1, m.y - 1, 2, 2);
  }

  // flèches
  ctx.strokeStyle = COL.arrow; ctx.lineWidth = 1.5;
  for (const a of arrows) {
    const d = Math.hypot(a.vx, a.vy);
    ctx.beginPath(); ctx.moveTo(a.x - a.vx / d * 5, a.y - a.vy / d * 5); ctx.lineTo(a.x, a.y); ctx.stroke();
  }

  // visée
  if (input.mode === 'aim' && shield.state === 'held' && !gameOver && phase === 'fight') {
    const len = Math.hypot(input.aimX, input.aimY);
    if (len >= 3) {
      const ok = len >= CFG.minDrag;
      ctx.fillStyle = ok ? 'rgba(242,193,78,0.7)' : 'rgba(201,195,230,0.3)';
      for (const p of aimPreview(input.aimX / len, input.aimY / len)) ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
    }
  }

  // traînée + bouclier en vol
  if (shield.state !== 'held') {
    shield.trail.forEach((p, i) => {
      ctx.fillStyle = `rgba(242,193,78,${(i / shield.trail.length) * 0.45})`;
      circle(p.x, p.y, CFG.shieldR * (0.4 + 0.6 * i / shield.trail.length));
    });
    drawShield(shield.x, shield.y, time * (shield.state === 'recall' ? -25 : 18));
  }

  // paladin (clignote pendant l'invincibilité)
  const blink = invuln > 0 && Math.floor(time * 16) % 2 === 0;
  if (!gameOver && !blink) {
    ctx.fillStyle = hurtFlash > 0 ? COL.monster : COL.paladinDark;
    ctx.fillRect(paladin.x - 6, paladin.y - 2, 12, 9);
    ctx.fillStyle = hurtFlash > 0 ? '#ff8080' : COL.paladin;
    circle(paladin.x, paladin.y - 4, 5);
    ctx.fillStyle = '#2a2d45'; ctx.fillRect(paladin.x - 3, paladin.y - 5, 6, 1.5); // visière
    if (shield.state === 'held') { const h = shieldHandPos(); drawShield(h.x, h.y, 0); }
  }

  // effets
  for (const p of particles) { ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color; ctx.fillRect(p.x - 1, p.y - 1, 2, 2); }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const t of texts) {
    ctx.globalAlpha = Math.min(1, t.life * 2); ctx.fillStyle = t.color;
    ctx.font = `bold ${Math.round(9 * t.size)}px system-ui, sans-serif`;
    ctx.fillText(t.str, t.x, t.y);
  }
  ctx.globalAlpha = 1;

  // voile rouge quand on est touché
  if (hurtFlash > 0) { ctx.fillStyle = `rgba(229,57,74,${hurtFlash * 0.5})`; ctx.fillRect(0, 0, W, H); }

  drawHud();
  if (gameOver) drawGameOver();
}

function drawHud() {
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left'; ctx.fillStyle = COL.text; ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.fillText('Étage ' + floor, WALL + 4, WALL + 9);
  if (save.bestFloor > 0) {
    ctx.font = '7px system-ui, sans-serif';
    ctx.fillStyle = floor > save.bestFloor ? COL.gold : 'rgba(201,195,230,0.55)';
    ctx.fillText('Record ' + Math.max(save.bestFloor, floor), WALL + 4, WALL + 19);
  }
  for (let i = 0; i < CFG.hearts; i++) drawHeart(W - WALL - 10 - i * 12, WALL + 9, i < hearts);
  // jauge de l'étage : monstres restants
  if (phase === 'fight') {
    const bw = 60, bx = W / 2 - bw / 2, by = WALL + 6;
    ctx.fillStyle = COL.heartEmpty; ctx.fillRect(bx, by, bw, 4);
    ctx.fillStyle = COL.gold; ctx.fillRect(bx, by, bw * (floorKills / rules.quota), 4);
  }
  // bannière « Étage N »
  if (bannerTime > 0 && !gameOver) {
    const a = Math.min(1, bannerTime * 2, (CFG.floorBanner - bannerTime) * 4);
    ctx.globalAlpha = a; ctx.textAlign = 'center';
    ctx.fillStyle = COL.goldLight; ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('Étage ' + floor, W / 2, H * 0.3);
    ctx.globalAlpha = 1;
  }
  // aides du tutoriel
  ctx.textAlign = 'center'; ctx.font = '7px system-ui, sans-serif'; ctx.fillStyle = 'rgba(201,195,230,0.75)';
  if (!gameOver && phase === 'fight') {
    if (shield.state === 'held' && throws < 2) ctx.fillText('Tire le doigt vers le bas, puis lâche', W / 2, H - WALL - 6);
    else if (shield.state === 'flying' && recalls < 2) ctx.fillText('Glisse pour bouger · Tape pour rappeler', W / 2, H - WALL - 6);
    else if (shield.state === 'held' && arrows.length && blocks < 1) ctx.fillText('Bouclier en main = les flèches sont bloquées', W / 2, H - WALL - 6);
  }
}

function drawPillar(p, dy) {
  ctx.fillStyle = COL.pillar; ctx.fillRect(p.x, p.y + dy, p.w, p.h);
  ctx.fillStyle = COL.pillarTop; ctx.fillRect(p.x, p.y + dy, p.w, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(p.x, p.y + dy + p.h, p.w, 3); // ombre
}

function drawArcher(m) {
  ctx.fillStyle = m.flash > 0 ? '#ffffff' : COL.archer;
  // corps en losange
  ctx.beginPath(); ctx.moveTo(m.x, m.y - m.r); ctx.lineTo(m.x + m.r, m.y); ctx.lineTo(m.x, m.y + m.r); ctx.lineTo(m.x - m.r, m.y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = COL.eye; ctx.fillRect(m.x - 3, m.y - 1, 2, 2); ctx.fillRect(m.x + 1, m.y - 1, 2, 2);
  // arc qui se tend avant le tir
  ctx.strokeStyle = m.aim > 0 ? COL.goldLight : COL.archerDark; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(m.x, m.y + m.r - 1, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  if (m.aim > 0) {
    ctx.fillStyle = `rgba(255,240,176,${m.aim})`; circle(m.x, m.y + m.r + 3, 1.5);
  }
}

function drawCharger(m) {
  // triangle pointé vers le paladin, plus vif quand il charge
  const ang = m.mode === 'dash' ? Math.atan2(m.dvy, m.dvx) : Math.atan2(paladin.y - m.y, paladin.x - m.x);
  ctx.save(); ctx.translate(m.x, m.y); ctx.rotate(ang);
  ctx.fillStyle = m.flash > 0 ? '#ffffff' : (m.mode === 'walk' ? COL.chargerDark : COL.charger);
  ctx.beginPath(); ctx.moveTo(m.r + 2, 0); ctx.lineTo(-m.r, -m.r); ctx.lineTo(-m.r + 3, 0); ctx.lineTo(-m.r, m.r); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = m.mode === 'wind' ? COL.goldLight : COL.eye;
  ctx.fillRect(m.x - 1, m.y - 1, 2, 2);
  if (m.mode === 'dash') { ctx.fillStyle = 'rgba(255,122,60,0.35)'; circle(m.x - m.dvx * 0.06, m.y - m.dvy * 0.06, m.r * 0.8); }
}

function drawHeart(x, y, full) {
  ctx.fillStyle = full ? COL.heart : COL.heartEmpty;
  circle(x - 2, y - 1.5, 2.6); circle(x + 2, y - 1.5, 2.6);
  ctx.beginPath(); ctx.moveTo(x - 4.6, y - 0.5); ctx.lineTo(x + 4.6, y - 0.5); ctx.lineTo(x, y + 4.5); ctx.closePath(); ctx.fill();
}

function drawGameOver() {
  ctx.fillStyle = `rgba(7,6,13,${Math.min(0.8, gameOverTime * 1.5)})`; ctx.fillRect(0, 0, W, H);
  if (gameOverTime < 0.4 || !lastRun) return;
  const cy = H * 0.3;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.heart; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('Tombé au combat', W / 2, cy);

  // grand chiffre : l'étage atteint (apparaît avec un petit rebond)
  const pop = Math.min(1, (gameOverTime - 0.4) / 0.3);
  const s = 1 + (1 - pop) * 0.6;
  ctx.save(); ctx.translate(W / 2, cy + 40); ctx.scale(s, s);
  ctx.globalAlpha = pop;
  ctx.fillStyle = COL.text; ctx.font = '8px system-ui, sans-serif';
  ctx.fillText('ÉTAGE ATTEINT', 0, -16);
  ctx.fillStyle = COL.goldLight; ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(String(lastRun.floor), 0, 6);
  ctx.restore(); ctx.globalAlpha = 1;

  if (lastRun.newRecord && gameOverTime > 0.7) {
    if (!recordBurstDone) { recordBurstDone = true; burst(W / 2, cy + 46, 30, COL.gold, 120); shake = Math.max(shake, 3); }
    ctx.globalAlpha = 0.75 + Math.sin(time * 6) * 0.25;
    ctx.fillStyle = COL.gold; ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(lastRun.prevBest > 0 ? 'Nouveau record !' : 'Premier record !', W / 2, cy + 72);
    ctx.globalAlpha = 1;
  } else if (!lastRun.newRecord) {
    ctx.fillStyle = 'rgba(201,195,230,0.7)'; ctx.font = '9px system-ui, sans-serif';
    const gap = save.bestFloor - lastRun.floor;
    ctx.fillText('Record : étage ' + save.bestFloor + (gap > 0 ? '  (encore ' + gap + ')' : ''), W / 2, cy + 72);
  }

  // détails
  ctx.fillStyle = COL.text; ctx.font = '9px system-ui, sans-serif';
  ctx.fillText('Monstres vaincus : ' + lastRun.kills + (lastRun.bestKillsBeaten ? '  ★' : ''), W / 2, cy + 96);
  ctx.fillStyle = 'rgba(201,195,230,0.55)'; ctx.font = '7px system-ui, sans-serif';
  ctx.fillText('Meilleur total : ' + save.bestKills + ' · Parties : ' + save.runs, W / 2, cy + 110);

  if (gameOverTime > 0.8) {
    ctx.globalAlpha = 0.6 + Math.sin(time * 4) * 0.3; ctx.fillStyle = COL.gold; ctx.font = '8px system-ui, sans-serif';
    ctx.fillText('Touche pour recommencer', W / 2, cy + 140);
    ctx.globalAlpha = 1;
  }
}

function drawShield(x, y, angle) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = COL.gold; circle(0, 0, CFG.shieldR);
  ctx.fillStyle = COL.goldLight; ctx.fillRect(-1, -CFG.shieldR + 1.5, 2, CFG.shieldR * 2 - 3); ctx.fillRect(-CFG.shieldR + 1.5, -1, CFG.shieldR * 2 - 3, 2);
  ctx.restore();
}

function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function rand(a, b) { return a + Math.random() * (b - a); }

// ---------- boucle ----------
resetGame();
let last = performance.now();
function frame(now) {
  let dt = Math.min(0.05, (now - last) / 1000); last = now;
  time += dt;
  if (gameOver) gameOverTime += dt;
  if (freeze > 0) { freeze -= dt; dt = 0; }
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
