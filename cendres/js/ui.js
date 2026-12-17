// Interface : aucun sprite, uniquement des formes, du texte et trois couleurs de cendre.
// Toute la logique de jeu est dans rules.js ; ici on affiche l'état et on envoie les actions.
//
// Principe de lecture : la couleur d'une carte = la couleur de la cendre qu'elle laisse.
// Les creux en bas d'une carte = les cendres qu'il faut pour qu'elle revienne.
// Les animations (cendre qui vole carte -> Foyer -> creux) expliquent la règle.

import * as R from './rules.js';
import { CARDS, STARTER, UNLOCK_ORDER, COLORS, describe, producedColors } from './cards.js';
import { ENEMIES, RULES } from './enemies.js';
import { todayKey } from './rng.js';
import * as Save from './save.js';
import * as Sfx from './sfx.js';
import * as Tuto from './tuto.js';

const app = document.getElementById('app');
let save = Save.load();
Sfx.setOn(save.sound);

let run = null; // état de la partie en cours (renvoyé par rules.js)
let screen = 'menu'; // menu | game | collection | history
let rewardTab = null; // null | add | upgrade | remove
let abandonArmed = false;
let ruleOpen = false;
let lastPlayed = null; // uid de la carte que le joueur vient de taper
let busyUntil = 0; // verrou court pendant les animations
let prevBars = null; // PV avant le coup, pour animer les barres
let holdCombat = false; // garde l'écran de combat le temps de voir le coup final

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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

const ashList = (a) => COLORS.flatMap((c) => Array((a && a[c]) || 0).fill(c));
const dots = (a, cls = 'small') => h('span', { class: 'slots', style: 'display:inline-flex;gap:4px' }, ashList(a).map((c) => h('i', { class: `ashdot ${cls} ${c}` })));

function bar(v, max, kind, from) {
  const pct = (x) => `${Math.max(0, (100 * x) / max)}%`;
  const fill = h('div', { style: `width:${pct(from ?? v)}` });
  if (from != null && from !== v) requestAnimationFrame(() => requestAnimationFrame(() => (fill.style.width = pct(v))));
  return h('div', { class: `bar ${kind}` }, fill, h('span', {}, `${Math.max(0, v)} / ${max}`));
}

const unlockedIds = () => [...new Set([...STARTER, ...save.unlocked])];

// ---------- Navigation ----------

function go(s) {
  screen = s;
  rewardTab = null;
  abandonArmed = false;
  render();
}

function clearFx() {
  document.querySelectorAll('.float, .ghost, .spark, .vignette').forEach((el) => el.remove());
}

function render() {
  closeInfo();
  if (screen === 'menu') return renderMenu();
  if (screen === 'collection') return renderCollection();
  if (screen === 'history') return renderHistory();
  if (!run) return go('menu');
  if (run.phase === 'combat' || (holdCombat && run.combat)) return renderCombat();
  if (Tuto.isTuto(run)) return renderTutoEnd();
  if (run.phase === 'reward') return renderReward();
  return renderEnd();
}

function startRun(mode) {
  Sfx.unlock();
  clearFx();
  ruleOpen = false;
  prevBars = null;
  if (mode === 'tuto') {
    run = Tuto.newTutoRun();
    return go('game');
  }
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
  const before = run;
  prevBars = before.combat && before.phase === 'combat' ? { e: before.combat.enemy.hp, me: before.hp } : null;
  run = Tuto.isTuto(next) ? Tuto.afterPlay(next) : next;
  if (!Tuto.isTuto(run) && (run.phase === 'won' || run.phase === 'lost') && !run.recorded) recordResult();
  if (run.phase !== 'reward') rewardTab = null;
  if (before.combat?.enemy.id !== run.combat?.enemy.id) ruleOpen = false;
  abandonArmed = false;
  clearFx();
  const ended = before.phase === 'combat' && run.phase !== 'combat';
  holdCombat = ended;
  render();
  const dur = animate(run.events);
  prevBars = null;
  if (ended) {
    const won = run.combat.enemy.hp <= 0;
    later(Math.max(dur, 500), () => {
      const el = byId(won ? 'ebody' : 'me');
      if (el) el.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.6)' }], { duration: 500, easing: 'ease-in', fill: 'forwards' });
    });
    busyUntil = Infinity;
    later(Math.max(dur, 500) + 700, () => {
      holdCombat = false;
      busyUntil = 0;
      clearFx();
      render();
    });
    return true;
  }
  busyUntil = performance.now() + (Tuto.isTuto(run) ? dur : Math.min(dur, 350));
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
  clearFx();
  const key = todayKey();
  const d = save.daily[key];
  app.replaceChildren(
    h('div', { class: 'screen menu' },
      h('div', { class: 'logo' }, 'CENDRES'),
      h('button', { class: 'big main', onclick: () => startRun('free') },
        'Jouer',
        h('small', {}, `${unlockedIds().length} cartes débloquées · record ${save.bestFree}`),
      ),
      h('button', { class: 'big', onclick: () => startRun('daily') },
        'Défi du jour',
        h('small', {}, d ? `Meilleur score ${d.best} · ${d.attempts} essai(s)${d.won ? ' · gagné' : ''}` : 'Le même pour tout le monde aujourd’hui'),
      ),
      h('div', { class: 'row3' },
        h('button', { onclick: () => startRun('tuto') }, 'Entraînement'),
        h('button', { onclick: () => go('collection') }, 'Collection'),
        h('button', { onclick: () => go('history') }, 'Historique'),
      ),
      h('div', { class: 'row3' },
        h('button', { onclick: toggleSound }, save.sound ? 'Son : oui' : 'Son : non'),
      ),
      h('p', { class: 'stats' }, `Parties : ${save.runsPlayed} · Victoires : ${save.runsWon}`),
    ),
  );
}

function toggleSound() {
  save.sound = !save.sound;
  Sfx.setOn(save.sound);
  Save.store(save);
  render();
}

// ---------- Cartes ----------

const SIMPLE_FX = ['dmg', 'hits', 'block', 'heal', 'gold', 'burn', 'pierce'];

// Effet en gros chiffres quand c'est possible, sinon phrase courte
function cardBody(def) {
  const f = def.fx;
  if (def.replay || !Object.keys(f).every((k) => SIMPLE_FX.includes(k))) {
    return h('div', { class: 'ctext' }, describe(def).replace(/\.$/, ''));
  }
  return h('div', { class: 'cbig' },
    f.dmg ? h('div', {}, `⚔ ${f.dmg}${f.hits > 1 ? '×' + f.hits : ''}`) : null,
    f.block ? h('div', {}, `🛡 ${f.block}`) : null,
    f.heal ? h('div', {}, `✚ ${f.heal}`) : null,
    f.burn ? h('div', {}, `🔥 ${f.burn}`) : null,
    f.gold ? h('div', { class: 'gold' }, `+${f.gold} or`) : null,
    f.pierce ? h('div', { class: 'note' }, 'perce') : null,
  );
}

function mainColor(def) {
  const c = producedColors(def)[0];
  return c ? `c-${c}` : '';
}

// ash : cendres du Foyer (pour remplir les creux d'une carte brûlée)
function cardEl(card, cs, ash, extra = {}) {
  const def = R.cardDef(card);
  const burned = !!cs?.burned;
  const have = { ...(ash || {}) };
  const socks = ashList(def.cost).map((c) => {
    const full = burned && have[c] > 0;
    if (full) have[c]--;
    return h('i', { class: `sock ${c} ${full ? 'full' : ''}` });
  });
  return h('div', { class: `card ${mainColor(def)} ${burned ? 'burned' : ''} ${card.up ? 'up' : ''} ${extra.cls || ''}`, dataset: { uid: card.uid } },
    h('div', { class: 'band' }, ashList(def.ash).map(() => h('i'))),
    h('div', { class: 'cname' }, R.cardDef({ ...card, up: false }).name),
    cardBody(def),
    h('div', { class: 'sockets' }, socks),
    burned && extra.order ? h('div', { class: 'order' }, extra.order) : null,
    extra.hint ? h('div', { class: `hint ${extra.hintUp ? 'up' : ''}` }, extra.hint) : null,
  );
}

// ---------- Combat ----------

function intentEl(e, E, tutoMsg) {
  const it = E.pattern[e.step];
  const n = it.n + (it.type === 'atk' ? e.str : 0);
  const what = {
    atk: [`⚔ ${n}`, it.hits > 1 ? `×${it.hits}` : null],
    block: [`🛡 ${it.n}`],
    steal: [`✋ ${it.n}`, ' cendre'],
    smother: ['💨', ' étouffe'],
    buff: [`▲ +${it.n}`, ' force'],
    heal: [`✚ ${it.n}`],
  }[it.type];
  const pips = Array.from({ length: E.every }, (_, i) => h('i', { class: i < e.countdown ? 'on' : '' }));
  return h('div', { class: `intent ${it.type} ${e.countdown === 1 ? 'soon' : ''}`, id: 'intent' },
    h('div', { class: 'what' }, what[0], what[1] ? h('small', {}, what[1]) : null),
    h('div', { class: 'count' }, pips),
    tutoMsg ? h('div', { class: 'hint up' }, tutoMsg) : null,
  );
}

function renderCombat() {
  const c = run.combat;
  const e = c.enemy;
  const E = ENEMIES[e.id];
  const tuto = Tuto.isTuto(run);
  const st = tuto && !holdCombat ? Tuto.step(run) : null;
  const cap = R.ashCap(run);

  // Ordre de retour des cartes brûlées (les plus anciennes d'abord)
  const burnedOrder = c.cards.filter((x) => x.burned).sort((a, b) => a.burnedAt - b.burnedAt).map((x) => x.uid);

  const hand = h('div', { class: 'hand', id: 'hand' },
    run.deck.map((card) => {
      const cs = c.cards.find((x) => x.uid === card.uid);
      if (st && !st.show.includes(card.uid)) return h('div', { class: 'card hidden' });
      const lead = st && st.only === card.uid;
      const dim = st && st.only != null && !lead && !cs.burned;
      const idx = burnedOrder.indexOf(card.uid);
      return cardEl(card, cs, c.ash, {
        cls: `${lead ? 'lead' : ''} ${dim ? 'dim' : ''}`,
        hint: st?.hint && st.hint[0] === card.uid ? st.hint[1] : null,
        hintUp: true,
        order: burnedOrder.length > 1 && idx >= 0 ? (idx ? `${idx + 1}ᵉ` : '1ᵉʳ') : null,
      });
    }),
  );
  bindHand(hand);

  const asleep = tuto && Tuto.intentHidden(run);
  const pips = Array.from({ length: R.FIGHTS }, (_, i) =>
    h('i', { class: `pip ${i < run.floor ? 'done' : i === run.floor ? 'now' : ''} ${i === R.FIGHTS - 1 ? 'boss' : ''}` }));
  const slots = [...ashList(c.ash).map((col) => h('i', { class: `ashdot ${col}`, dataset: { c: col } }))];
  while (slots.length < cap) slots.push(h('i', { class: 'ashdot' }));
  const showPass = !tuto || run.combat.turn > 6;

  app.replaceChildren(
    h('div', { class: 'game' },
      h('div', { class: 'top' },
        tuto ? h('div', { class: 'pips' }, 'Entraînement') : h('div', { class: 'pips' }, pips),
        run.gold ? h('span', { class: 'gold-n' }, `${run.gold} or`) : null,
        tuto ? null : h('button', { class: 'quit', onclick: onAbandon }, abandonArmed ? 'Quitter ?' : '✕'),
      ),
      h('div', { class: 'enemy', id: 'enemy' },
        h('div', { class: `body ${e.countdown === 1 && !asleep ? 'angry' : ''}`, id: 'ebody' }, E.name[0]),
        h('div', { class: 'ename' }, E.name),
        bar(e.hp, e.maxHp, 'foe', prevBars?.e),
        h('div', { class: 'tags' },
          e.block ? h('span', { class: 'tag' }, `🛡 ${e.block}`) : null,
          e.burn ? h('span', { class: 'tag' }, `🔥 ${e.burn}`) : null,
          e.str ? h('span', { class: 'tag' }, `▲ +${e.str}`) : null,
        ),
        asleep
          ? h('div', { class: 'intent sleep', id: 'intent' }, h('div', { class: 'what' }, '…'))
          : intentEl(e, E, st?.intent),
        E.rule ? h('button', {
          class: 'rulebadge',
          onclick: (ev) => {
            ruleOpen = !ruleOpen;
            ev.currentTarget.textContent = ruleOpen ? RULES[E.rule].text : `⚠ ${RULES[E.rule].name}`;
          },
        },
          ruleOpen ? RULES[E.rule].text : `⚠ ${RULES[E.rule].name}`) : null,
      ),
      h('div', { class: 'spacer' }),
      h('div', { class: 'foyer', id: 'foyer' }, h('div', { class: 'slots' }, slots)),
      h('div', { class: 'me-row', id: 'me' },
        bar(run.hp, run.maxHp, 'me', prevBars?.me),
        h('span', { class: 'shield', id: 'shield' }, c.block ? `🛡 ${c.block}` : ''),
      ),
      hand,
      h('div', { class: 'bottom' },
        showPass ? h('button', { class: 'pass', id: 'pass', onclick: onPass }, 'Passer', h('i', { class: 'ashdot small r' })) : null,
        h('span', { class: 'turn' }, `Coup ${c.turn}`),
      ),
    ),
  );
}

function onPass() {
  if (performance.now() < busyUntil) return;
  Sfx.unlock();
  lastPlayed = 'pass';
  act(R.stoke(run));
}

function onAbandon() {
  if (!abandonArmed) {
    abandonArmed = true;
    render();
    setTimeout(() => {
      if (abandonArmed) {
        abandonArmed = false;
        if (screen === 'game' && run && run.phase === 'combat') render();
      }
    }, 2500);
    return;
  }
  act(R.abandon(run));
}

function refuse(el) {
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
}

// Tap = jouer, appui long = infos
function bindHand(hand) {
  let timer = null;
  let uid = null;
  let fired = false;
  hand.addEventListener('pointerdown', (ev) => {
    const el = ev.target.closest('.card');
    if (!el || !el.dataset.uid) return;
    Sfx.unlock();
    uid = Number(el.dataset.uid);
    fired = false;
    timer = setTimeout(() => {
      fired = true;
      showInfo(uid);
    }, 420);
  });
  hand.addEventListener('pointerup', (ev) => {
    clearTimeout(timer);
    if (fired || uid == null) return;
    const el = ev.target.closest('.card');
    const target = uid;
    uid = null;
    if (!el || Number(el.dataset.uid) !== target) return;
    if (performance.now() < busyUntil) return;
    const st = Tuto.isTuto(run) ? Tuto.step(run) : null;
    if (st && st.only != null && st.only !== target) return refuse(el);
    lastPlayed = target;
    if (!act(R.play(run, target))) refuse(el);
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
  document.querySelectorAll('.card.focus, .card.feeds').forEach((el) => el.classList.remove('focus', 'feeds'));
}

function showInfo(uid) {
  closeInfo();
  const card = run.deck.find((c) => c.uid === uid);
  const def = R.cardDef(card);
  const needs = COLORS.filter((c) => def.cost[c]);
  const elOf = (u) => document.querySelector(`.card[data-uid="${u}"]`);
  elOf(uid)?.classList.add('focus');
  // Seules les cartes en main qui produisent une cendre utile s'allument
  const states = run.combat?.cards || [];
  const helpers = run.deck.filter((c) => c.uid !== uid && !states.find((x) => x.uid === c.uid)?.burned
    && producedColors(R.cardDef(c)).some((col) => needs.includes(col)));
  helpers.forEach((c) => elOf(c.uid)?.classList.add('feeds'));
  const upDef = R.canUpgrade(card) ? R.cardDef({ ...card, up: true }) : null;

  infoLayer = h('div', { class: 'info-layer', onclick: closeInfo },
    h('div', { class: 'info-panel' },
      h('b', {}, def.name),
      h('div', {}, describe(def)),
      h('div', { class: 'line' }, 'Laisse', dots(def.ash), ashList(def.ash).length ? null : 'rien'),
      h('div', { class: 'line' }, 'Revient avec', dots(def.cost), ashList(def.cost).length ? null : 'rien (revient seule)'),
      helpers.length ? h('div', { class: 'feeds-t' }, `Cartes qui l’aident : ${[...new Set(helpers.map((c) => R.cardDef(c).name))].join(', ')}`) : null,
      upDef ? h('div', { class: 'muted' }, `Améliorée : ${describe(upDef)}`) : null,
    ),
  );
  document.body.append(infoLayer);
}

// ---------- Fin du combat guidé ----------

function renderTutoEnd() {
  save.tutoDone = true;
  Save.store(save);
  app.replaceChildren(
    h('div', { class: 'screen menu' },
      h('div', { class: 'logo won' }, 'VICTOIRE'),
      h('p', { class: 'stats' }, `${run.turnsTotal} coups`),
      h('button', { class: 'big main', onclick: () => startRun('free') }, 'Partie complète', h('small', {}, '3 combats puis un boss')),
      h('button', { onclick: () => go('menu') }, 'Menu'),
    ),
  );
}

// ---------- Récompense ----------

function renderReward() {
  const next = ENEMIES[run.encounters[run.floor]];
  const deckFull = run.deck.length >= R.DECK_MAX;
  let body;
  if (!rewardTab) {
    body = h('div', { class: 'list' },
      h('button', { class: 'big main', disabled: deckFull, onclick: () => { rewardTab = 'add'; render(); } },
        'Nouvelle carte', h('small', {}, deckFull ? `Deck plein (${R.DECK_MAX} max)` : '1 carte parmi 3')),
      h('button', { class: 'big', disabled: !run.deck.some(R.canUpgrade), onclick: () => { rewardTab = 'upgrade'; render(); } },
        'Améliorer une carte', h('small', {}, 'Elle devient « + »')),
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
      h('button', { disabled: run.gold < R.REROLL_COST, onclick: () => act(R.rewardReroll(run)) }, `Autres cartes (${R.REROLL_COST} or)`),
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
          h('span', { class: 'muted' }, after ? `Devient : ${describe(after)}` : describe(def)),
        );
      }),
      h('button', { onclick: () => { rewardTab = null; render(); } }, 'Retour'),
    );
  }
  app.replaceChildren(
    h('div', { class: 'screen' },
      h('h2', {}, 'Combat gagné'),
      h('div', { class: 'muted' }, `PV ${run.hp}/${run.maxHp} · ${run.gold} or · ${run.deck.length} cartes`),
      h('div', { class: 'next' },
        `Prochain : ${next.name}${run.floor === R.FIGHTS - 1 ? ' (boss)' : ''}`,
        next.rule ? h('small', {}, `⚠ ${RULES[next.rule].name} : ${RULES[next.rule].text}`) : null,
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
      h('div', { class: `logo ${r.won ? 'won' : 'lost'}` }, r.won ? 'VICTOIRE' : 'DÉFAITE'),
      h('h2', { style: 'text-align:center' }, `${r.score} points`),
      h('div', { class: 'list muted', style: 'align-items:center' },
        h('div', {}, `Combats gagnés : ${r.won ? R.FIGHTS : r.floor} / ${R.FIGHTS}`),
        h('div', {}, `PV restants : ${r.hp} (×10) · Or : ${r.gold} (×5)`),
        h('div', {}, `Coups : ${r.turns} · objectif ${r.par}${r.won ? ' (+5 par coup économisé)' : ''}`),
        isDaily ? h('div', {}, r.score > (run.prevBest || 0) ? 'Nouveau record du jour !' : `Record du jour : ${d.best}`) : null,
        !isDaily && run.unlockedNow?.length ? h('div', { class: 'unlock' }, 'Débloqué : ', run.unlockedNow.map((id) => CARDS[id].name).join(', ')) : null,
      ),
      h('button', { class: 'big main', onclick: () => startRun(run.mode) }, isDaily ? 'Rejouer le défi du jour' : 'Rejouer'),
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
      h('p', { class: 'muted' }, '2 cartes débloquées par victoire, 1 si tu atteins le boss. Le défi du jour utilise toutes les cartes.'),
      h('div', { class: 'offers' }, ids.map((id) =>
        owned.has(id)
          ? cardEl({ uid: 0, id, up: false }, null, null)
          : h('div', { class: 'card burned' }, h('div', { class: 'band' }), h('div', { class: 'cname' }, '?')),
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

// ---------- Effets (game feel) ----------
// Trois niveaux : faible (jouer une carte), moyen (toucher, retour de carte), fort (l'ennemi frappe).

const center = (el) => {
  const r = el.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2];
};
const byId = (id) => document.getElementById(id);
const cardNode = (uid) => document.querySelector(`.card[data-uid="${uid}"]`);
const later = (ms, fn) => setTimeout(fn, ms);

function floatAt(el, text, cls, ms, dx = 0) {
  if (!el) return;
  later(ms, () => {
    if (!el.isConnected) return;
    const [x, y] = center(el);
    const f = h('div', { class: `float ${cls}`, style: `left:${x + dx}px;top:${y - 16}px` }, text);
    document.body.append(f);
    later(1500, () => f.remove());
  });
}

// Secousse à trauma décroissant (sinusoïdes sommées, pas de bruit blanc)
function shake(el, trauma, ms = 0) {
  if (!el || reduceMotion()) return;
  later(ms, () => {
    if (!el.isConnected) return;
    const frames = [];
    for (let i = 0; i <= 10; i++) {
      const t = trauma * (1 - i / 10) ** 2;
      frames.push({ transform: `translate(${(Math.sin(i * 1.7) * 10 * t).toFixed(1)}px, ${(Math.sin(i * 2.3) * 6 * t).toFixed(1)}px)` });
    }
    el.animate(frames, { duration: 260 + 200 * trauma, easing: 'linear' });
  });
}

// Écrasement + rebond (back easing) sur un élément visuel
function squash(el, ms = 0, big = false) {
  if (!el) return;
  later(ms, () => el.animate(
    [{ transform: big ? 'scale(1.18, .86)' : 'scale(.9, 1.06)' }, { transform: 'scale(1)' }],
    { duration: 260, easing: 'cubic-bezier(.34, 1.56, .64, 1)' },
  ));
}

function sparks(el, n, ms = 0) {
  if (!el || reduceMotion()) return;
  later(ms, () => {
    if (!el.isConnected) return;
    const [x, y] = center(el);
    for (let i = 0; i < n; i++) {
      const s = h('div', { class: 'spark', style: `left:${x}px;top:${y}px` });
      document.body.append(s);
      const a = (Math.PI * 2 * i) / n + Math.random() * 0.6;
      const d = 30 + Math.random() * 30;
      s.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d - 20}px)`, opacity: 0 }],
        { duration: 450, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => s.remove();
    }
  });
}

// Une cendre qui vole en arc d'un point à un autre : c'est elle qui explique la règle
function fly(color, from, to, ms, dur = 380) {
  later(ms, () => {
    if (!from || !to) return;
    const g = h('div', { class: `ghost ${color}` });
    document.body.append(g);
    const mx = (from[0] + to[0]) / 2 + (to[0] > from[0] ? -30 : 30);
    const my = Math.min(from[1], to[1]) - 50;
    g.animate([
      { transform: `translate(${from[0]}px, ${from[1]}px) scale(.6)` },
      { transform: `translate(${mx}px, ${my}px) scale(1.2)`, offset: 0.45 },
      { transform: `translate(${to[0]}px, ${to[1]}px) scale(1)` },
    ], { duration: reduceMotion() ? 1 : dur, easing: 'cubic-bezier(.45,0,.3,1)' }).onfinish = () => g.remove();
  });
}

// Renvoie la durée totale de la séquence (ms)
function animate(events) {
  const tuto = Tuto.isTuto(run);
  const T_ASH = 120;
  const T_RET = 560;
  const actsAt = events.findIndex((e) => e.t === 'enemyAct');
  const T_ENEMY = events.some((e) => e.t === 'return') ? 1000 : 600;
  let end = 300;
  const src = lastPlayed === 'pass' ? byId('pass') : cardNode(lastPlayed);
  const foyer = byId('foyer');
  const foyerC = foyer ? center(foyer) : null;
  const enemy = byId('enemy');
  const me = byId('me');
  // Points d'arrivée des cendres nouvelles : les derniers points de chaque couleur du Foyer
  const landing = {};
  for (const col of COLORS) landing[col] = [...document.querySelectorAll(`#foyer .ashdot[data-c="${col}"]`)];
  let hitN = 0;
  let firstAsh = true;

  events.forEach((e, i) => {
    switch (e.t) {
      case 'burn':
        if (e.uid === lastPlayed) {
          squash(cardNode(e.uid), 0);
          sparks(cardNode(e.uid), 6, 40);
          Sfx.play('burn');
        } else {
          // Étouffée par l'ennemi : pas de cendre
          floatAt(cardNode(e.uid), 'Étouffée', 'say', T_ENEMY);
          shake(cardNode(e.uid), 0.4, T_ENEMY);
        }
        break;
      case 'ash': {
        for (let k = 0; k < e.n; k++) {
          const target = landing[e.color].pop();
          const to = target ? center(target) : foyerC;
          if (target) {
            target.style.opacity = '0';
            later(T_ASH + 380 + k * 70, () => {
              target.style.opacity = '';
              squash(target, 0, true);
            });
          }
          fly(e.color, src ? center(src) : foyerC, to, T_ASH + k * 70);
        }
        if (tuto && firstAsh && run.combat?.turn === 2) floatAt(foyer, 'Cendre', 'say', T_ASH + 400);
        firstAsh = false;
        end = Math.max(end, T_ASH + 500);
        break;
      }
      case 'return': {
        const el = cardNode(e.uid);
        if (!el) break;
        const card = run.deck.find((c) => c.uid === e.uid);
        const def = R.cardDef(card);
        const socks = [...el.querySelectorAll('.sock')];
        el.classList.add('burned');
        ashList(def.cost).forEach((col, k) => {
          fly(col, foyerC, socks[k] ? center(socks[k]) : center(el), T_RET + k * 80);
          later(T_RET + 380 + k * 80, () => socks[k]?.classList.add('full'));
        });
        const done = T_RET + 420 + ashList(def.cost).length * 80;
        later(done, () => {
          el.classList.remove('burned');
          socks.forEach((s) => s.classList.remove('full'));
          squash(el, 0, true);
          sparks(el, 8, 0);
          Sfx.play('ret');
        });
        floatAt(el, 'Revient !', 'say', done);
        end = Math.max(end, done + 500);
        break;
      }
      case 'hitEnemy': {
        const at = 80 + hitN * 120;
        floatAt(byId('ebody'), `-${e.n}`, 'dmg', at, ((hitN % 3) - 1) * 26);
        shake(byId('ebody'), 0.45, at);
        squash(byId('ebody'), at, true);
        Sfx.play('hit', at / 1000);
        hitN++;
        end = Math.max(end, at + 300);
        break;
      }
      case 'hitPlayer': {
        const at = actsAt >= 0 && i < actsAt ? T_ENEMY : 100;
        if (e.n > 0) {
          floatAt(me, `-${e.n}`, 'hurt', at);
          Sfx.play('hurt', at / 1000);
          later(at, () => {
            shake(byId('app'), 0.7, 0);
            if (!reduceMotion()) document.body.append(h('div', { class: 'vignette' }));
          });
        }
        if (e.blocked) {
          floatAt(byId('shield'), `🛡 -${e.blocked}`, 'info', at + 60);
          shake(byId('shield'), 0.4, at);
        }
        end = Math.max(end, at + 450);
        break;
      }
      case 'block': floatAt(byId('shield'), `+${e.n}`, 'info', 120); squash(byId('shield'), 120, true); Sfx.play('block'); break;
      case 'heal': if (e.n) floatAt(me, `+${e.n}`, 'heal', 120); break;
      case 'gold': floatAt(me, `+${e.n} or`, 'gold', 200, 60); break;
      case 'ashLost': floatAt(foyer, `-${e.n} cendre${e.n > 1 ? 's' : ''}`, 'info', actsAt >= 0 ? T_ENEMY : 200); Sfx.play('lost'); break;
      case 'enemyAct':
        squash(byId('intent'), T_ENEMY - 120, true);
        end = Math.max(end, T_ENEMY + 400);
        break;
      case 'winFight': case 'runWon': Sfx.play('win'); break;
      case 'runLost': Sfx.play('lose'); break;
    }
  });
  return end;
}

// ---------- Démarrage ----------

document.addEventListener('gesturestart', (e) => e.preventDefault());
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
if (!save.tutoDone) startRun('tuto');
else render();
