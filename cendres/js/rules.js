// Moteur de règles pur : chaque action prend un état et renvoie un NOUVEL état (aucun DOM).
// Utilisé par l'interface (ui.js) et par le bot de test (tools/bot.mjs).
//
// Déroulé d'un coup :
//   1. tu joues une carte (ou tu attises) : elle agit puis brûle et laisse ses cendres
//   2. passe de recharge : les cartes brûlées lors d'un coup PRÉCÉDENT reviennent,
//      de la plus ancienne à la plus récente, si les cendres permettent de payer leur coût
//   3. fin du coup : brûlure de l'ennemi, règle de l'ennemi, compte à rebours ;
//      à 0, l'ennemi exécute son intention

import { CARDS, STARTER, COLORS } from './cards.js';
import { ENEMIES, TIERS } from './enemies.js';
import { seedFromString, nextRand } from './rng.js';

export const MAX_HP = 30;
export const DECK_MAX = 10;
export const DECK_MIN = 4;
export const ASH_CAP = 12;
export const REROLL_COST = 2;
export const FIGHTS = TIERS.length;

const clone = (o) => structuredClone(o);

function rand(s) {
  const [v, st] = nextRand(s.rng);
  s.rng = st;
  return v;
}
const randInt = (s, n) => Math.floor(rand(s) * n);
const pick = (s, arr) => arr[randInt(s, arr.length)];

function log(s, msg) {
  s.log.push(msg);
  if (s.log.length > 40) s.log.shift();
}
const ev = (s, e) => s.events.push(e);

// ---------- Lecture ----------

export function cardDef(card) {
  const base = CARDS[card.id];
  if (!card.up || !base.up) return base;
  return {
    ...base,
    name: base.name + '+',
    fx: { ...base.fx, ...(base.up.fx || {}) },
    cost: base.up.cost ?? base.cost,
    ash: base.up.ash ?? base.ash,
  };
}
export const canUpgrade = (card) => !card.up && !!CARDS[card.id].up;
export const enemyDef = (s) => ENEMIES[s.combat.enemy.id];
export const enemyRule = (s) => (s.combat ? ENEMIES[s.combat.enemy.id].rule : null);
export const ashCap = (s) => (enemyRule(s) === 'ashCap4' ? 4 : ASH_CAP);
export const ashTotal = (a) => a.r + a.b + a.g;
export const canPay = (ash, cost) => COLORS.every((c) => (ash[c] || 0) >= (cost[c] || 0));
export function currentIntent(s) {
  const e = s.combat.enemy;
  return ENEMIES[e.id].pattern[e.step];
}
export function parTurns(s) {
  return s.encounters.reduce((t, id) => t + Math.ceil(ENEMIES[id].hp / 3), 0);
}

// ---------- Création ----------

export function newRun({ mode = 'free', seed = 'seed', pool }) {
  const s = {
    mode, seed: String(seed), rng: seedFromString(String(seed)),
    hp: MAX_HP, maxHp: MAX_HP, gold: 0,
    deck: [], nextUid: 1,
    floor: 0, encounters: [],
    phase: 'combat', combat: null, reward: null, result: null,
    turnsTotal: 0, pool: [...new Set(pool || Object.keys(CARDS))],
    events: [], log: [],
  };
  for (const id of STARTER) s.deck.push({ uid: s.nextUid++, id, up: false });
  s.encounters = TIERS.map((t) => pick(s, t));
  startCombat(s);
  return s;
}

function startCombat(s) {
  const id = s.encounters[s.floor];
  const E = ENEMIES[id];
  s.combat = {
    enemy: { id, hp: E.hp, maxHp: E.hp, block: 0, str: 0, burn: 0, step: 0, countdown: E.every },
    cards: s.deck.map((c) => ({ uid: c.uid, burned: false, burnedTurn: 0, burnedAt: 0 })),
    ash: { r: 0, b: 0, g: 0 },
    block: 0, turn: 1, burnSeq: 0, lastPlayed: null,
  };
  log(s, `Combat ${s.floor + 1}/${FIGHTS} : ${E.name}.`);
}

// ---------- Mécaniques ----------

function addAsh(s, color, n) {
  const rule = enemyRule(s);
  if (rule === 'goldless' && color === 'g') color = 'r';
  if (rule === 'blueDouble' && color === 'b') n *= 2;
  const a = s.combat.ash;
  const room = Math.max(0, ashCap(s) - ashTotal(a));
  const added = Math.min(room, n);
  a[color] += added;
  if (added) ev(s, { t: 'ash', color, n: added });
  if (n > added) {
    log(s, `${n - added} cendre(s) perdue(s) : plus de place.`);
    ev(s, { t: 'ashLost', n: n - added });
  }
}
function produce(s, ash) {
  for (const c of COLORS) if (ash[c]) addAsh(s, c, ash[c]);
}

function hurtPlayer(s, n) {
  const c = s.combat;
  const blocked = Math.min(c.block, n);
  c.block -= blocked;
  s.hp -= n - blocked;
  ev(s, { t: 'hitPlayer', n: n - blocked, blocked });
}

function hitEnemy(s, n, { pierce = false, dot = false } = {}) {
  const e = s.combat.enemy;
  const rule = enemyRule(s);
  if (rule === 'armor' && !pierce && !dot) n = Math.max(0, n - 1);
  if (!pierce && !dot) {
    const blocked = Math.min(e.block, n);
    e.block -= blocked;
    n -= blocked;
  }
  e.hp -= n;
  ev(s, { t: 'hitEnemy', n });
  if (rule === 'thorns' && !dot) hurtPlayer(s, 1);
}

function applyFx(s, fx) {
  const c = s.combat;
  const a = c.ash;
  if (fx.selfDmg) {
    s.hp -= fx.selfDmg;
    ev(s, { t: 'hitPlayer', n: fx.selfDmg, blocked: 0 });
  }
  if (fx.dmgPerAsh) {
    const n = a[fx.dmgPerAsh.color] * fx.dmgPerAsh.mult;
    if (n > 0) hitEnemy(s, n);
  }
  if (fx.dmgAllAsh) {
    const tot = ashTotal(a);
    a.r = a.b = a.g = 0;
    if (tot) hitEnemy(s, tot * fx.dmgAllAsh);
  }
  if (fx.dmg) for (let i = 0; i < (fx.hits || 1); i++) hitEnemy(s, fx.dmg, { pierce: !!fx.pierce });
  if (fx.block) {
    c.block += fx.block;
    ev(s, { t: 'block', n: fx.block });
  }
  if (fx.heal) {
    const before = s.hp;
    s.hp = Math.min(s.maxHp, s.hp + fx.heal);
    ev(s, { t: 'heal', n: s.hp - before });
  }
  if (fx.gold) {
    s.gold += fx.gold;
    ev(s, { t: 'gold', n: fx.gold });
  }
  if (fx.burn) c.enemy.burn += fx.burn;
  if (fx.delay) c.enemy.countdown += fx.delay;
  if (fx.convert) {
    const { from, to, n, mult = 1 } = fx.convert;
    const k = Math.min(a[from], n);
    a[from] -= k;
    if (k) addAsh(s, to, k * mult);
  }
  if (fx.gain) produce(s, fx.gain);
}

function burnCard(s, cs) {
  const c = s.combat;
  cs.burned = true;
  cs.burnedTurn = c.turn;
  cs.burnedAt = ++c.burnSeq;
  ev(s, { t: 'burn', uid: cs.uid });
}

function rechargePass(s) {
  const c = s.combat;
  const waiting = c.cards
    .filter((x) => x.burned && x.burnedTurn < c.turn)
    .sort((a, b) => a.burnedAt - b.burnedAt);
  for (const cs of waiting) {
    const def = cardDef(s.deck.find((x) => x.uid === cs.uid));
    if (!canPay(c.ash, def.cost)) continue;
    for (const col of COLORS) c.ash[col] -= def.cost[col] || 0;
    cs.burned = false;
    ev(s, { t: 'return', uid: cs.uid });
    log(s, `${def.name} revient.`);
    if (def.replay) {
      log(s, `${def.name} renaît et se rejoue !`);
      applyFx(s, def.fx);
      if (s.hp <= 0 || c.enemy.hp <= 0) return;
    }
  }
}

function enemyAct(s) {
  const c = s.combat;
  const e = c.enemy;
  const E = ENEMIES[e.id];
  const it = E.pattern[e.step];
  e.block = 0;
  switch (it.type) {
    case 'atk': {
      const hits = it.hits || 1;
      const n = it.n + e.str;
      log(s, `${E.name} attaque : ${n}${hits > 1 ? ' ×' + hits : ''}.`);
      for (let i = 0; i < hits; i++) hurtPlayer(s, n);
      break;
    }
    case 'block':
      e.block = it.n;
      log(s, `${E.name} se protège (${it.n}).`);
      break;
    case 'steal': {
      let taken = 0;
      for (let k = 0; k < it.n && ashTotal(c.ash) > 0; k++) {
        const col = COLORS.reduce((m, x) => (c.ash[x] > c.ash[m] ? x : m), 'r');
        c.ash[col]--;
        taken++;
      }
      log(s, `${E.name} vole ${taken} cendre(s).`);
      if (taken) ev(s, { t: 'ashLost', n: taken });
      break;
    }
    case 'smother': {
      const hand = c.cards.filter((x) => !x.burned);
      if (hand.length) {
        const t = pick(s, hand);
        burnCard(s, t);
        log(s, `${E.name} étouffe ${cardDef(s.deck.find((x) => x.uid === t.uid)).name} (aucune cendre).`);
      } else log(s, `${E.name} ne trouve rien à étouffer.`);
      break;
    }
    case 'buff':
      e.str += it.n;
      log(s, `${E.name} gagne +${it.n} de force.`);
      break;
    case 'heal':
      e.hp = Math.min(e.maxHp, e.hp + it.n);
      log(s, `${E.name} se soigne (${it.n}).`);
      break;
  }
  c.block = 0;
  ev(s, { t: 'enemyAct', type: it.type });
}

function endTurn(s) {
  const c = s.combat;
  const e = c.enemy;
  const E = ENEMIES[e.id];
  if (e.burn > 0) {
    log(s, `Brûlure : ${e.burn} dégât(s).`);
    hitEnemy(s, e.burn, { dot: true });
    e.burn--;
    if (e.hp <= 0) return;
  }
  if (E.rule === 'redFade' && c.ash.r > 0) {
    log(s, `Le vent froid éteint ${c.ash.r} cendre(s) 🔴.`);
    ev(s, { t: 'ashLost', n: c.ash.r });
    c.ash.r = 0;
  }
  e.countdown--;
  if (e.countdown <= 0) {
    enemyAct(s);
    e.step = (e.step + 1) % E.pattern.length;
    e.countdown = E.every;
  }
  c.turn++;
}

function checkEnd(s) {
  if (s.hp <= 0) {
    s.hp = 0;
    finishRun(s, false);
    return true;
  }
  if (s.combat.enemy.hp <= 0) {
    winCombat(s);
    return true;
  }
  return false;
}

function resolveTurn(s) {
  if (checkEnd(s)) return;
  rechargePass(s);
  if (checkEnd(s)) return;
  endTurn(s);
  checkEnd(s);
}

function drawOffers(s) {
  const out = [];
  while (out.length < 3 && out.length < s.pool.length) {
    const id = pick(s, s.pool);
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

function winCombat(s) {
  const E = enemyDef(s);
  s.combat.enemy.hp = 0;
  log(s, `${E.name} est vaincu !`);
  ev(s, { t: 'winFight' });
  s.floor++;
  if (s.floor >= FIGHTS) return finishRun(s, true);
  s.phase = 'reward';
  s.reward = { offers: drawOffers(s), rerolls: 0 };
}

function finishRun(s, won) {
  s.phase = won ? 'won' : 'lost';
  const par = parTurns(s);
  const score = won
    ? 100 + s.hp * 10 + s.gold * 5 + Math.max(0, par - s.turnsTotal) * 5
    : s.floor * 25 + s.gold * 5;
  s.result = { won, floor: s.floor, score, par, turns: s.turnsTotal, hp: s.hp, gold: s.gold };
  ev(s, { t: won ? 'runWon' : 'runLost' });
}

// ---------- Actions du joueur (renvoient un nouvel état, ou le même si l'action est interdite) ----------

export function play(state, uid) {
  if (state.phase !== 'combat') return state;
  const cs0 = state.combat.cards.find((x) => x.uid === uid);
  if (!cs0 || cs0.burned) return state;
  const s = clone(state);
  s.events = [];
  s.turnsTotal++;
  const c = s.combat;
  const cs = c.cards.find((x) => x.uid === uid);
  const card = s.deck.find((x) => x.uid === uid);
  const def = cardDef(card);
  let fx = def.fx;
  let ash = def.ash;
  let played = { id: card.id, up: card.up };
  log(s, `Tu joues ${def.name}.`);
  if (fx.copyLast) {
    if (c.lastPlayed) {
      const ld = cardDef(c.lastPlayed);
      fx = ld.fx;
      ash = ld.ash;
      played = c.lastPlayed;
      log(s, `Le Miroir copie ${ld.name}.`);
    } else {
      fx = {};
      log(s, 'Le Miroir ne reflète rien.');
    }
  }
  burnCard(s, cs);
  applyFx(s, fx);
  produce(s, ash);
  c.lastPlayed = played;
  resolveTurn(s);
  return s;
}

// Attiser : coup de secours toujours possible (+1 🔴), utile quand toute la main a brûlé
export function stoke(state) {
  if (state.phase !== 'combat') return state;
  const s = clone(state);
  s.events = [];
  s.turnsTotal++;
  log(s, 'Tu attises les braises.');
  addAsh(s, 'r', 1);
  resolveTurn(s);
  return s;
}

function leaveReward(s) {
  s.reward = null;
  s.phase = 'combat';
  startCombat(s);
}
function rewardStep(state, ok, fn) {
  if (state.phase !== 'reward' || !ok) return state;
  const s = clone(state);
  s.events = [];
  fn(s);
  return s;
}

export const rewardAdd = (state, id) =>
  rewardStep(state, state.reward?.offers.includes(id) && state.deck.length < DECK_MAX, (s) => {
    s.deck.push({ uid: s.nextUid++, id, up: false });
    log(s, `${CARDS[id].name} rejoint ton deck.`);
    leaveReward(s);
  });

export const rewardUpgrade = (state, uid) =>
  rewardStep(state, state.deck.some((c) => c.uid === uid && canUpgrade(c)), (s) => {
    const card = s.deck.find((c) => c.uid === uid);
    card.up = true;
    log(s, `${CARDS[card.id].name} est améliorée.`);
    leaveReward(s);
  });

export const rewardRemove = (state, uid) =>
  rewardStep(state, state.deck.length > DECK_MIN && state.deck.some((c) => c.uid === uid), (s) => {
    const i = s.deck.findIndex((c) => c.uid === uid);
    log(s, `${cardDef(s.deck[i]).name} quitte ton deck.`);
    s.deck.splice(i, 1);
    leaveReward(s);
  });

export const rewardReroll = (state) =>
  rewardStep(state, state.gold >= REROLL_COST, (s) => {
    s.gold -= REROLL_COST;
    s.reward.offers = drawOffers(s);
    s.reward.rerolls++;
  });

export const rewardSkip = (state) => rewardStep(state, true, (s) => leaveReward(s));

export function abandon(state) {
  if (state.phase !== 'combat' && state.phase !== 'reward') return state;
  const s = clone(state);
  s.events = [];
  log(s, 'Partie abandonnée.');
  finishRun(s, false);
  return s;
}
