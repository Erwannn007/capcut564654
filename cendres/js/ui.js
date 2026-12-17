// Interface : uniquement des placeholders (rectangles, texte, ronds de couleur).
// Toute la logique de jeu est dans rules.js ; ici on affiche l'état et on envoie les actions.

import * as R from './rules.js';
import { CARDS, STARTER, UNLOCK_ORDER, COLORS, SYM, describe, ashStr, producedColors } from './cards.js';
import { ENEMIES, RULES } from './enemies.js';
import { todayKey } from './rng.js';
import * as Save from './save.js';
import * as Sfx from './sfx.js';

const app = document.getElementById('app');
let save = Save.load();
Sfx.setOn(save.sound);

let run = null; // état de la partie en cours (renvoyé par rules.js)
let screen = 'menu'; // menu | game | collection | history
let rewardTab = null; // null | add | upgrade | remove
let abandonArmed = false;

// ---------- Petit utilitaire DOM ----------

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

const chips = (ash, have) =>
  h('span', { class: 'chips' },
    COLORS.flatMap((c) =>
      Array.from({ length: ash[c] || 0 }, (_, i) =>
        h('span', { class: `chip chip-${c} ${have && (have[c] || 0) <= i ? 'missing' : ''}` }),
      ),
    ),
    COLORS.every((c) => !ash[c]) ? '—' : null,
  );

const bar = (v, max, kind) =>
  h('div', { class: `bar ${kind}` }, h('div', { style: `width:${Math.max(0, (100 * v) / max)}%` }), h('span', {}, `${v} / ${max}`));

const unlockedIds = () => [...new Set([...STARTER, ...save.unlocked])];

// ---------- Navigation ----------

function go(s) {
  screen = s;
  rewardTab = null;
  abandonArmed = false;
  render();
}

function render() {
  closeInfo();
  if (screen === 'menu') return renderMenu();
  if (screen === 'collection') return renderCollection();
  if (screen === 'history') return renderHistory();
  if (!run) return go('menu');
  if (run.phase === 'combat') return renderCombat();
  if (run.phase === 'reward') return renderReward();
  return renderEnd();
}

function startRun(mode) {
  Sfx.unlock();
  const key = todayKey();
  const seed = mode === 'daily' ? `daily-${key}` : `free-${Date.now()}-${Math.random()}`;
  const pool = mode === 'daily' ? Object.keys(CARDS) : unlockedIds();
  run = R.newRun({ mode, seed, pool });
  run.dayKey = key;
  save.runsPlayed++;
  if (mode === 'daily') {
    const d = (save.daily[key] ||= { best: 0, attempts: 0, won: false });
    d.attempts++;
  }
  Save.store(save);
  go('game');
}

// Applique une action du moteur. Renvoie false si l'action était interdite.
function act(next) {
  if (next === run) return false;
  run = next;
  if ((run.phase === 'won' || run.phase === 'lost') && !run.recorded) recordResult();
  if (run.phase !== 'reward') rewardTab = null;
  abandonArmed = false;
  render();
  animate(run.events);
  return true;
}

function recordResult() {
  run.recorded = true;
  const r = run.result;
  if (r.won) save.runsWon++;
  run.unlockedNow = [];
  if (run.mode === 'free') {
    save.bestFree = Math.max(save.bestFree, r.score);
    const n = r.won ? 2 : r.floor >= 3 ? 1 : 0;
    for (const id of UNLOCK_ORDER) {
      if (run.unlockedNow.length >= n) break;
      if (!save.unlocked.includes(id)) {
        save.unlocked.push(id);
        run.unlockedNow.push(id);
      }
    }
  } else {
    const d = (save.daily[run.dayKey] ||= { best: 0, attempts: 1, won: false });
    run.prevBest = d.best;
    d.best = Math.max(d.best, r.score);
    d.won = d.won || r.won;
  }
  Save.store(save);
}

// ---------- Menu ----------

function renderMenu() {
  const key = todayKey();
  const d = save.daily[key];
  app.replaceChildren(
    h('div', { class: 'screen menu' },
      h('div', { class: 'ph logo' }, 'CENDRES'),
      h('p', { class: 'sub' }, 'Prototype · placeholders'),
      h('button', { class: 'big', onclick: () => startRun('daily') },
        `Défi du jour · ${key}`,
        h('small', {}, d ? `Meilleur score : ${d.best} · ${d.attempts} essai(s)${d.won ? ' · gagné' : ''}` : 'Même deck et mêmes ennemis toute la journée'),
      ),
      h('button', { class: 'big', onclick: () => startRun('free') },
        'Partie libre',
        h('small', {}, `${unlockedIds().length} cartes dans le pool · record ${save.bestFree}`),
      ),
      h('div', { class: 'row2' },
        h('button', { onclick: () => go('collection') }, 'Collection'),
        h('button', { onclick: () => go('history') }, 'Historique'),
        h('button', { onclick: toggleSound }, save.sound ? 'Son : oui' : 'Son : non'),
      ),
      h('p', { class: 'stats' }, `Parties : ${save.runsPlayed} · Victoires : ${save.runsWon}`),
      h('details', { class: 'howto' },
        h('summary', {}, 'Comment jouer'),
        h('p', {}, 'Tape une carte pour la jouer : elle agit, puis brûle et laisse des cendres (ronds de couleur).'),
        h('p', {}, 'Une carte brûlée revient dans ta main au coup suivant si tes cendres paient son coût (⟲). Les plus anciennes reviennent en premier.'),
        h('p', {}, 'L’ennemi agit tous les N coups : son intention est affichée. Ton bouclier dure jusqu’à sa prochaine action.'),
        h('p', {}, 'Appui long sur une carte : détails, cartes qu’elle nourrit (vert) et cartes qui la nourrissent (orange).'),
        h('p', {}, '3 combats puis un boss. Entre deux combats : ajoute, améliore ou retire une carte. Tes PV ne remontent pas.'),
      ),
    ),
  );
}

function toggleSound() {
  save.sound = !save.sound;
  Sfx.setOn(save.sound);
  Save.store(save);
  render();
}

// ---------- Combat ----------

function intentText(it, e) {
  switch (it.type) {
    case 'atk': return `⚔ Attaque ${it.n + e.str}${it.hits > 1 ? ' ×' + it.hits : ''}`;
    case 'block': return `🛡 Se protège ${it.n}`;
    case 'steal': return `✋ Vole ${it.n} cendre(s)`;
    case 'smother': return '💨 Étouffe une de tes cartes';
    case 'buff': return `▲ Force +${it.n}`;
    case 'heal': return `✚ Se soigne ${it.n}`;
  }
  return '?';
}

function cardEl(card, cs, ash) {
  const def = R.cardDef(card);
  const ready = cs && cs.burned && R.canPay(ash, def.cost);
  return h('div', { class: `card ${cs?.burned ? 'burned' : ''} ${card.up ? 'up' : ''}`, dataset: { uid: card.uid } },
    h('div', { class: 'cname' }, def.name),
    h('div', { class: 'cdesc' }, describe(def)),
    h('div', { class: 'cfoot' },
      h('span', {}, 'laisse ', chips(def.ash)),
      h('span', {}, '⟲ ', chips(def.cost, cs?.burned ? ash : null)),
    ),
    cs?.burned ? h('div', { class: `burnlabel ${ready ? 'ready' : ''}` }, ready ? 'revient' : 'brûlée') : null,
  );
}

function renderCombat() {
  const c = run.combat;
  const e = c.enemy;
  const E = ENEMIES[e.id];
  const it = R.currentIntent(run);
  const cap = R.ashCap(run);

  const hand = h('div', { class: 'hand', id: 'hand' },
    run.deck.map((card) => cardEl(card, c.cards.find((x) => x.uid === card.uid), c.ash)),
  );
  bindHand(hand);

  app.replaceChildren(
    h('div', { class: 'game' },
      h('div', { class: 'top' },
        h('span', {}, `${run.mode === 'daily' ? 'Défi du jour' : 'Libre'} · Combat ${run.floor + 1}/${R.FIGHTS}`),
        h('span', {}, `Coup ${c.turn}`),
        h('span', {}, `Or ${run.gold}`),
        h('button', { class: 'small', onclick: onAbandon }, abandonArmed ? 'Abandonner ?' : '✕'),
      ),
      h('div', { class: 'enemy', id: 'enemy' },
        h('div', { class: 'ph enemy-ph' }, E.name),
        bar(e.hp, e.maxHp, 'enemy'),
        h('div', { class: 'tags' },
          e.block ? h('span', { class: 'tag' }, `🛡 ${e.block}`) : null,
          e.burn ? h('span', { class: 'tag' }, `🔥 Brûlure ${e.burn}`) : null,
          e.str ? h('span', { class: 'tag' }, `▲ Force +${e.str}`) : null,
        ),
        h('div', { class: 'intent' },
          intentText(it, e), h('small', {}, e.countdown === 1 ? ' · après ton prochain coup' : ` · dans ${e.countdown} coups`),
        ),
        E.rule ? h('div', { class: 'rule' }, `${RULES[E.rule].name} : ${RULES[E.rule].text}`) : null,
      ),
      h('div', { class: 'log' }, run.log.slice(-3).map((l) => h('div', {}, l))),
      h('div', { class: 'player', id: 'player' },
        h('span', { class: 'plabel' }, 'Toi'),
        bar(run.hp, run.maxHp, 'player'),
        c.block ? h('span', { class: 'tag' }, `🛡 ${c.block}`) : null,
      ),
      h('div', { class: 'ashes', id: 'ashes' },
        COLORS.map((col) => h('div', { class: `ash ash-${col}` }, h('span', { class: 'dot' }), c.ash[col])),
        h('span', { class: 'cap' }, `${R.ashTotal(c.ash)} / ${cap}`),
      ),
      hand,
      h('div', { class: 'actions' },
        h('button', { onclick: () => { Sfx.unlock(); act(R.stoke(run)); } }, 'Attiser (+1 🔴, passe ton coup)'),
      ),
    ),
  );
}

function onAbandon() {
  if (!abandonArmed) {
    abandonArmed = true;
    render();
    setTimeout(() => {
      if (abandonArmed) {
        abandonArmed = false;
        if (screen === 'game' && run && (run.phase === 'combat' || run.phase === 'reward')) render();
      }
    }, 2500);
    return;
  }
  act(R.abandon(run));
}

// Tap = jouer, appui long = infos
function bindHand(hand) {
  let timer = null;
  let uid = null;
  let fired = false;
  hand.addEventListener('pointerdown', (ev) => {
    const el = ev.target.closest('.card');
    if (!el) return;
    Sfx.unlock();
    uid = Number(el.dataset.uid);
    fired = false;
    timer = setTimeout(() => {
      fired = true;
      showInfo(uid);
    }, 380);
  });
  hand.addEventListener('pointerup', (ev) => {
    clearTimeout(timer);
    if (fired || uid == null) return;
    const el = ev.target.closest('.card');
    const target = uid;
    uid = null;
    if (!el || Number(el.dataset.uid) !== target) return;
    if (!act(R.play(run, target))) {
      el.classList.remove('shake');
      void el.offsetWidth;
      el.classList.add('shake');
    }
  });
  const cancel = () => {
    clearTimeout(timer);
    uid = null;
  };
  hand.addEventListener('pointercancel', cancel);
  hand.addEventListener('contextmenu', (ev) => ev.preventDefault());
}

// ---------- Infos (appui long) ----------

let infoLayer = null;

function closeInfo() {
  if (infoLayer) infoLayer.remove();
  infoLayer = null;
  document.querySelectorAll('.card.focus, .card.feeds, .card.fedby').forEach((el) => el.classList.remove('focus', 'feeds', 'fedby'));
}

function showInfo(uid) {
  closeInfo();
  const card = run.deck.find((c) => c.uid === uid);
  const def = R.cardDef(card);
  const prod = producedColors(def);
  const needs = COLORS.filter((c) => def.cost[c]);
  const others = run.deck.filter((c) => c.uid !== uid);
  const feeds = others.filter((c) => COLORS.some((col) => R.cardDef(c).cost[col] && prod.includes(col)));
  const fedBy = others.filter((c) => producedColors(R.cardDef(c)).some((col) => needs.includes(col)));
  const upDef = R.canUpgrade(card) ? R.cardDef({ ...card, up: true }) : null;

  const elOf = (u) => document.querySelector(`.card[data-uid="${u}"]`);
  elOf(uid)?.classList.add('focus');
  feeds.forEach((c) => elOf(c.uid)?.classList.add('feeds'));
  fedBy.forEach((c) => elOf(c.uid)?.classList.add('fedby'));

  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  const center = (u) => {
    const r = elOf(u)?.getBoundingClientRect();
    return r ? [r.left + r.width / 2, r.top + r.height / 2] : null;
  };
  const line = (a, b, color, dashed) => {
    if (!a || !b) return;
    const l = document.createElementNS(NS, 'line');
    l.setAttribute('x1', a[0]); l.setAttribute('y1', a[1]);
    l.setAttribute('x2', b[0]); l.setAttribute('y2', b[1]);
    l.setAttribute('stroke', color);
    l.setAttribute('stroke-width', '3');
    if (dashed) l.setAttribute('stroke-dasharray', '6 5');
    svg.append(l);
  };
  const me = center(uid);
  feeds.forEach((c) => line(me, center(c.uid), '#4d4', false));
  fedBy.forEach((c) => line(center(c.uid), me, '#f93', true));

  const names = (list) => (list.length ? list.map((c) => R.cardDef(c).name).join(', ') : 'aucune');
  infoLayer = h('div', { class: 'info-layer', onclick: closeInfo },
    svg,
    h('div', { class: 'info-panel' },
      h('b', {}, def.name),
      h('div', {}, describe(def)),
      h('div', {}, 'Laisse : ', ashStr(def.ash), ' · Revient avec : ', ashStr(def.cost)),
      h('div', { class: 'feeds-t' }, 'Nourrit (vert) : ', names(feeds)),
      h('div', { class: 'fedby-t' }, 'Nourrie par (orange) : ', names(fedBy)),
      upDef ? h('div', { class: 'muted' }, `Améliorée : ${describe(upDef)} ⟲ ${ashStr(upDef.cost)}`) : null,
      h('div', { class: 'muted' }, 'Touchez pour fermer'),
    ),
  );
  document.body.append(infoLayer);
}

// ---------- Récompense ----------

function renderReward() {
  const next = ENEMIES[run.encounters[run.floor]];
  const deckFull = run.deck.length >= R.DECK_MAX;
  let body;
  if (!rewardTab) {
    body = h('div', { class: 'list' },
      h('button', { class: 'big', disabled: deckFull, onclick: () => { rewardTab = 'add'; render(); } },
        'Nouvelle carte', h('small', {}, deckFull ? `Deck plein (${R.DECK_MAX} max)` : 'Choisir 1 carte parmi 3')),
      h('button', { class: 'big', disabled: !run.deck.some(R.canUpgrade), onclick: () => { rewardTab = 'upgrade'; render(); } },
        'Améliorer une carte', h('small', {}, 'Une carte devient « + »')),
      h('button', { class: 'big', disabled: run.deck.length <= R.DECK_MIN, onclick: () => { rewardTab = 'remove'; render(); } },
        'Retirer une carte', h('small', {}, `Minimum ${R.DECK_MIN} cartes`)),
      h('button', { onclick: () => act(R.rewardSkip(run)) }, 'Passer'),
    );
  } else if (rewardTab === 'add') {
    body = h('div', { class: 'list' },
      h('div', { class: 'offers' }, run.reward.offers.map((id) => {
        const el = cardEl({ uid: 0, id, up: false }, null, null);
        el.addEventListener('click', () => act(R.rewardAdd(run, id)));
        return el;
      })),
      h('button', { disabled: run.gold < R.REROLL_COST, onclick: () => act(R.rewardReroll(run)) }, `Relancer les offres (${R.REROLL_COST} or)`),
      h('button', { onclick: () => { rewardTab = null; render(); } }, 'Retour'),
    );
  } else {
    const list = rewardTab === 'upgrade' ? run.deck.filter(R.canUpgrade) : run.deck;
    body = h('div', { class: 'list' },
      list.map((card) => {
        const def = R.cardDef(card);
        const after = rewardTab === 'upgrade' ? R.cardDef({ ...card, up: true }) : null;
        return h('button', {
          class: 'row',
          onclick: () => act(rewardTab === 'upgrade' ? R.rewardUpgrade(run, card.uid) : R.rewardRemove(run, card.uid)),
        },
          h('b', {}, def.name),
          h('span', { class: 'muted' }, after ? `→ ${describe(after)} ⟲ ${ashStr(after.cost)}` : `${describe(def)} ⟲ ${ashStr(def.cost)}`),
        );
      }),
      h('button', { onclick: () => { rewardTab = null; render(); } }, 'Retour'),
    );
  }
  app.replaceChildren(
    h('div', { class: 'screen' },
      h('h2', {}, 'Combat gagné !'),
      h('div', { class: 'muted' }, `PV ${run.hp}/${run.maxHp} · Or ${run.gold} · Deck ${run.deck.length} cartes · ${run.turnsTotal} coups`),
      h('div', { class: 'ph next' },
        `Prochain : ${next.name}${run.floor === R.FIGHTS - 1 ? ' (BOSS)' : ''}`,
        next.rule ? h('small', {}, `${RULES[next.rule].name} : ${RULES[next.rule].text}`) : null,
      ),
      body,
    ),
  );
}

// ---------- Fin de partie ----------

function renderEnd() {
  const r = run.result;
  const isDaily = run.mode === 'daily';
  const d = isDaily ? save.daily[run.dayKey] : null;
  app.replaceChildren(
    h('div', { class: 'screen menu' },
      h('div', { class: `ph logo ${r.won ? 'won' : 'lost'}` }, r.won ? 'VICTOIRE' : 'DÉFAITE'),
      h('h2', {}, `${r.score} points`),
      h('div', { class: 'list muted' },
        h('div', {}, `Combats gagnés : ${r.won ? R.FIGHTS : r.floor} / ${R.FIGHTS}`),
        h('div', {}, `PV restants : ${r.hp} (×10)`),
        h('div', {}, `Or : ${r.gold} (×5)`),
        h('div', {}, `Coups : ${r.turns} · objectif ${r.par}${r.won ? ` (+5 par coup économisé)` : ''}`),
        isDaily ? h('div', {}, r.score > (run.prevBest || 0) ? 'Nouveau record du jour !' : `Record du jour : ${d.best}`) : null,
        !isDaily && run.unlockedNow?.length ? h('div', { class: 'unlock' }, 'Débloqué : ', run.unlockedNow.map((id) => CARDS[id].name).join(', ')) : null,
      ),
      h('div', { class: 'log endlog' }, run.log.slice(-6).map((l) => h('div', {}, l))),
      h('button', { class: 'big', onclick: () => startRun(run.mode) }, isDaily ? 'Rejouer le défi du jour' : 'Nouvelle partie libre'),
      h('button', { onclick: () => go('menu') }, 'Menu'),
    ),
  );
}

// ---------- Collection et historique ----------

function renderCollection() {
  const owned = new Set(unlockedIds());
  const ids = [...new Set([...STARTER, ...UNLOCK_ORDER])];
  app.replaceChildren(
    h('div', { class: 'screen' },
      h('h2', {}, `Collection · ${owned.size} / ${ids.length}`),
      h('p', { class: 'muted' }, 'Partie libre : 2 cartes débloquées par victoire, 1 si tu atteins le boss. Le défi du jour utilise toutes les cartes.'),
      h('div', { class: 'offers coll' }, ids.map((id) =>
        owned.has(id)
          ? cardEl({ uid: 0, id, up: false }, null, null)
          : h('div', { class: 'card locked' }, h('div', { class: 'cname' }, '???'), h('div', { class: 'cdesc' }, 'À débloquer')),
      )),
      h('button', { onclick: () => go('menu') }, 'Menu'),
    ),
  );
}

function renderHistory() {
  const days = [];
  const now = new Date();
  for (let i = 0; i < 21; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    days.push(todayKey(d));
  }
  app.replaceChildren(
    h('div', { class: 'screen' },
      h('h2', {}, 'Défis du jour'),
      h('div', { class: 'list' }, days.map((k) => {
        const d = save.daily[k];
        return h('div', { class: 'row hist' },
          h('span', { class: `dotday ${d ? (d.won ? 'won' : 'tried') : ''}` }),
          h('span', {}, k),
          h('span', { class: 'muted' }, d ? `${d.best} pts · ${d.attempts} essai(s)${d.won ? ' · gagné' : ''}` : '—'),
        );
      })),
      h('button', { onclick: () => go('menu') }, 'Menu'),
    ),
  );
}

// ---------- Animations placeholder ----------

function floatAt(id, text, cls, i) {
  const el = document.getElementById(id);
  if (!el) return;
  const r = el.getBoundingClientRect();
  setTimeout(() => {
    const f = h('div', { class: `float ${cls}`, style: `left:${r.left + r.width / 2 + (i % 3 - 1) * 24}px;top:${r.top + r.height / 3}px` }, text);
    document.body.append(f);
    setTimeout(() => f.remove(), 1000);
  }, i * 110);
}

function animate(events) {
  let i = 0;
  for (const e of events) {
    switch (e.t) {
      case 'burn': Sfx.play('burn'); break;
      case 'hitEnemy': floatAt('enemy', `-${e.n}`, 'dmg', i++); Sfx.play('hit', i * 0.1); break;
      case 'hitPlayer':
        if (e.n > 0) { floatAt('player', `-${e.n}`, 'hurt', i++); Sfx.play('hurt', i * 0.1); }
        if (e.blocked) floatAt('player', `🛡 -${e.blocked}`, 'info', i++);
        break;
      case 'block': floatAt('player', `+🛡 ${e.n}`, 'info', i++); Sfx.play('block'); break;
      case 'heal': if (e.n) floatAt('player', `+${e.n} PV`, 'heal', i++); break;
      case 'gold': floatAt('player', `+${e.n} or`, 'gold', i++); break;
      case 'ashLost': floatAt('ashes', `-${e.n} cendre(s)`, 'info', i++); Sfx.play('lost'); break;
      case 'return': {
        const el = document.querySelector(`.card[data-uid="${e.uid}"]`);
        if (el) el.classList.add('returned');
        Sfx.play('ret', 0.15);
        break;
      }
      case 'runWon': Sfx.play('win'); break;
      case 'runLost': Sfx.play('lose'); break;
      case 'winFight': Sfx.play('win'); break;
    }
  }
  if (events.some((e) => e.t === 'enemyAct')) {
    const el = document.getElementById('enemy');
    el?.classList.add('flash');
  }
}

// ---------- Démarrage ----------

document.addEventListener('gesturestart', (e) => e.preventDefault());
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
render();
