// Le Paladin Ricochet — prototype étape 2 : lancer, ricochets, rappel,
// monstres qui attaquent (contact + archers), 3 cœurs, fin de partie.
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
  spawnEvery: 1.5,
  maxMonsters: 6,
  hitStop: 0.05,         // petit arrêt à l'impact (s)
  shakeHit: 3,
  shakeBounce: 1,
  hitCooldown: 0.25,     // un monstre ne peut être touché qu'une fois par passage

  hearts: 3,
  invulnTime: 1.0,       // invincibilité après un coup reçu (s)
  hurtStop: 0.09,        // arrêt sur image quand on est touché
  blockKnock: 22,        // recul d'un monstre repoussé par le bouclier en main
  archerChance: 0.25,    // part des archers parmi les monstres
  archerStopMin: 40,     // hauteur où l'archer s'arrête pour tirer
  archerStopMax: 120,
  archerFireEvery: 2.6,  // secondes entre deux flèches
  arrowSpeed: 70,
};

const COL = {
  bg: '#0d0b1a', wall: '#1d1933', brick: '#151229',
  paladin: '#9aa6d0', paladinDark: '#5c6490', gold: '#f2c14e', goldLight: '#fff0b0',
  monster: '#d8434b', monsterDark: '#7a1f33', archer: '#9b5de5', archerDark: '#5a2d8c',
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
let monsters, arrows, particles, texts;
let kills, throwKills, hearts, invuln, gameOver, gameOverTime;
let spawnTimer, freeze = 0, shake = 0, time = 0, hurtFlash = 0;
// tutoriel : compteurs gardés entre les parties
let throws = 0, recalls = 0, blocks = 0;

function resetGame() {
  paladin.x = W / 2; paladin.y = H - 40;
  Object.assign(shield, { state: 'held', trail: [] });
  monsters = []; arrows = []; particles = []; texts = [];
  kills = 0; throwKills = 0; hearts = CFG.hearts; invuln = 0;
  gameOver = false; gameOverTime = 0; spawnTimer = 0.5; hurtFlash = 0;
}
resetGame();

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
  } else if (input.mode === 'aim' && shield.state === 'held') {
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
  if (roll < CFG.archerChance) type = 'archer';
  else if (roll < CFG.archerChance + 0.2) type = 'brute';
  const r = type === 'brute' ? 10 : 7;
  monsters.push({
    type, x: rand(WALL + r + 4, W - WALL - r - 4), y: -r, r,
    hp: type === 'brute' ? 2 : 1, maxHp: type === 'brute' ? 2 : 1,
    speed: CFG.monsterSpeed * (type === 'brute' ? 0.7 : 1) * rand(0.8, 1.3) * (type === 'archer' ? 2 : 1),
    phase: Math.random() * 6.28, hitCd: 0, flash: 0, dead: false,
    stopY: rand(CFG.archerStopMin, CFG.archerStopMax), fireTimer: rand(1, CFG.archerFireEvery), aim: 0,
  });
}

function hitMonster(m) {
  m.hp--; m.hitCd = CFG.hitCooldown; m.flash = 0.12;
  freeze = Math.max(freeze, CFG.hitStop); shake = Math.max(shake, CFG.shakeHit);
  m.y -= 6; // petit recul
  if (m.hp <= 0) {
    m.dead = true; kills++; throwKills++;
    burst(m.x, m.y, 12, m.type === 'archer' ? COL.archer : COL.monster, 90);
    addText(m.x, m.y - 8, '+1', COL.text, 1);
  } else {
    burst(m.x, m.y, 5, COL.goldLight, 60);
  }
}

function updateMonsters(dt) {
  spawnTimer -= dt;
  if (spawnTimer <= 0 && monsters.length < CFG.maxMonsters) { spawnMonster(); spawnTimer = CFG.spawnEvery * rand(0.7, 1.3); }
  const hand = shieldHandPos();
  for (const m of monsters) {
    m.hitCd = Math.max(0, m.hitCd - dt); m.flash = Math.max(0, m.flash - dt);
    m.phase += dt * 2;
    if (m.type === 'archer') updateArcher(m, dt);
    else {
      m.y += m.speed * dt;
      m.x = clamp(m.x + Math.sin(m.phase) * 8 * dt, WALL + m.r, W - WALL - m.r);
    }
    // bouclier en main : il repousse le monstre
    if (shield.state === 'held' && Math.hypot(m.x - hand.x, m.y - hand.y) < m.r + CFG.shieldR) {
      m.y -= CFG.blockKnock; m.flash = 0.08;
      burst(hand.x, hand.y - 3, 5, COL.gold, 50); shake = Math.max(shake, 2);
    } else if (Math.hypot(m.x - paladin.x, m.y - paladin.y) < m.r + CFG.paladinR) {
      // contact avec le paladin
      if (hurtPaladin()) m.y -= 26;
    }
    if (m.y > H + 20) m.dead = true;
  }
  monsters = monsters.filter((m) => !m.dead);
}

function updateArcher(m, dt) {
  if (m.y < m.stopY) { m.y += m.speed * dt; return; }
  m.x = clamp(m.x + Math.sin(m.phase * 0.6) * 14 * dt, WALL + m.r, W - WALL - m.r);
  m.fireTimer -= dt;
  m.aim = m.fireTimer < 0.5 ? 1 - m.fireTimer / 0.5 : 0; // il « bande son arc » avant de tirer
  if (m.fireTimer <= 0) {
    m.fireTimer = CFG.archerFireEvery * rand(0.8, 1.2);
    const dx = paladin.x - m.x, dy = paladin.y - m.y, d = Math.hypot(dx, dy);
    arrows.push({ x: m.x, y: m.y + m.r, vx: dx / d * CFG.arrowSpeed, vy: dy / d * CFG.arrowSpeed, dead: false });
  }
}

function updateArrows(dt) {
  const hand = shieldHandPos();
  for (const a of arrows) {
    if (a.dead) continue;
    a.x += a.vx * dt; a.y += a.vy * dt;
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
  }
  return true;
}

// ---------- effets ----------
function burst(x, y, n, color, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = speed * rand(0.3, 1);
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.25, 0.5), max: 0.5, color });
  }
}
function addText(x, y, str, color, size) { texts.push({ x, y, str, color, size, life: 0.8 }); }

function updateFx(dt) {
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9; p.life -= dt; }
  particles = particles.filter((p) => p.life > 0);
  for (const t of texts) { t.y -= 20 * dt; t.life -= dt; }
  texts = texts.filter((t) => t.life > 0);
  shake = Math.max(0, shake - dt * 20);
  hurtFlash = Math.max(0, hurtFlash - dt);
  invuln = Math.max(0, invuln - dt);
}

// ---------- aperçu de visée (avec rebonds) ----------
function aimPreview(dx, dy) {
  const pts = [], r = CFG.shieldR;
  let { x, y } = shieldHandPos(), vx = dx, vy = dy;
  for (let i = 0; i < 70; i++) {
    x += vx * 4; y += vy * 4;
    if (x < WALL + r || x > W - WALL - r) { vx = -vx; x = clamp(x, WALL + r, W - WALL - r); }
    if (y < WALL + r || y > H - WALL - r) { vy = -vy; y = clamp(y, WALL + r, H - WALL - r); }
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

  // salle
  ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
  ctx.fillStyle = COL.brick;
  for (let y = 0; y < H; y += 16) for (let x = (y / 16) % 2 ? -8 : 0; x < W; x += 16) ctx.fillRect(x + 1, y + 1, 14, 14);
  ctx.restore();
  ctx.fillStyle = 'rgba(13,11,26,0.75)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = COL.wall;
  ctx.fillRect(0, 0, WALL, H); ctx.fillRect(W - WALL, 0, WALL, H);
  ctx.fillRect(0, 0, W, WALL); ctx.fillRect(0, H - WALL, W, WALL);
  // torches
  for (const [tx, ty] of [[WALL + 2, 90], [W - WALL - 2, 90], [WALL + 2, 220], [W - WALL - 2, 220]]) {
    const f = 0.8 + Math.sin(time * 9 + tx + ty) * 0.1 + Math.random() * 0.08;
    const g = ctx.createRadialGradient(tx, ty, 0, tx, ty, 40 * f);
    g.addColorStop(0, 'rgba(255,154,60,0.22)'); g.addColorStop(1, 'rgba(255,154,60,0)');
    ctx.fillStyle = g; ctx.fillRect(tx - 45, ty - 45, 90, 90);
    ctx.fillStyle = COL.torch; ctx.fillRect(tx - 1.5, ty - 3 * f, 3, 3 * f);
  }
  // limite de la zone du paladin
  ctx.strokeStyle = 'rgba(154,166,208,0.08)'; ctx.setLineDash([3, 4]);
  ctx.beginPath(); ctx.moveTo(WALL, CFG.moveZoneTop - CFG.paladinR); ctx.lineTo(W - WALL, CFG.moveZoneTop - CFG.paladinR); ctx.stroke();
  ctx.setLineDash([]);

  // monstres
  for (const m of monsters) {
    if (m.type === 'archer') { drawArcher(m); continue; }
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
  if (input.mode === 'aim' && shield.state === 'held' && !gameOver) {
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

  // HUD
  ctx.textAlign = 'left'; ctx.fillStyle = COL.text; ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.fillText('Monstres : ' + kills, WALL + 4, WALL + 9);
  for (let i = 0; i < CFG.hearts; i++) drawHeart(W - WALL - 10 - i * 12, WALL + 9, i < hearts);
  ctx.textAlign = 'center'; ctx.font = '7px system-ui, sans-serif'; ctx.fillStyle = 'rgba(201,195,230,0.75)';
  if (!gameOver) {
    if (shield.state === 'held' && throws < 2) ctx.fillText('Tire le doigt vers le bas, puis lâche', W / 2, H - WALL - 6);
    else if (shield.state === 'flying' && recalls < 2) ctx.fillText('Glisse pour bouger · Tape pour rappeler', W / 2, H - WALL - 6);
    else if (shield.state === 'held' && arrows.length && blocks < 1) ctx.fillText('Bouclier en main = les flèches sont bloquées', W / 2, H - WALL - 6);
  }

  if (gameOver) drawGameOver();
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

function drawHeart(x, y, full) {
  ctx.fillStyle = full ? COL.heart : COL.heartEmpty;
  circle(x - 2, y - 1.5, 2.6); circle(x + 2, y - 1.5, 2.6);
  ctx.beginPath(); ctx.moveTo(x - 4.6, y - 0.5); ctx.lineTo(x + 4.6, y - 0.5); ctx.lineTo(x, y + 4.5); ctx.closePath(); ctx.fill();
}

function drawGameOver() {
  ctx.fillStyle = `rgba(7,6,13,${Math.min(0.8, gameOverTime * 1.5)})`; ctx.fillRect(0, 0, W, H);
  if (gameOverTime < 0.4) return;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = COL.heart; ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('Tombé au combat', W / 2, H * 0.4);
  ctx.fillStyle = COL.text; ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillText('Monstres vaincus : ' + kills, W / 2, H * 0.4 + 22);
  if (gameOverTime > 0.8) {
    ctx.globalAlpha = 0.6 + Math.sin(time * 4) * 0.3; ctx.fillStyle = COL.gold; ctx.font = '8px system-ui, sans-serif';
    ctx.fillText('Touche pour recommencer', W / 2, H * 0.4 + 48);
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
  }
  updateFx(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
