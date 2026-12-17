// Bot de test : joue des milliers de parties avec le moteur pour repérer
// les combos trop forts, les cartes inutiles et les ennemis trop durs.
// Usage : node cendres/tools/bot.mjs [nombre de parties]

import * as R from '../js/rules.js';
import { CARDS } from '../js/cards.js';
import { ENEMIES } from '../js/enemies.js';
import { seedFromString, nextRand } from '../js/rng.js';

const N = Number(process.argv[2]) || 2000;
const TURN_LIMIT = 400;

function makeRnd(seed) {
  let st = seedFromString(seed);
  return () => {
    const [v, n] = nextRand(st);
    st = n;
    return v;
  };
}

function hand(s) {
  return s.combat.cards.filter((c) => !c.burned);
}

// Politique 1 : au hasard
function randomPolicy(s, rnd) {
  const h = hand(s);
  if (!h.length || rnd() < 0.03) return R.stoke(s);
  return R.play(s, h[Math.floor(rnd() * h.length)].uid);
}

// Politique 2 : regarde un coup à l'avance et garde le meilleur résultat
function value(prev, s) {
  if (s.phase === 'lost') return -1e6;
  if (s.phase === 'won' || s.phase === 'reward' || s.floor > prev.floor) return 1e6 + s.hp;
  const c = s.combat;
  return (
    -c.enemy.hp * 3 + s.hp * 4 + c.block * 1.2 + hand(s).length * 1.5 + R.ashTotal(c.ash) * 0.5 + c.enemy.burn
  );
}
function greedyPolicy(s) {
  const options = hand(s).map((c) => R.play(s, c.uid));
  options.push(R.stoke(s));
  let best = options[0];
  let bestV = -Infinity;
  for (const o of options) {
    const v = value(s, o);
    if (v > bestV) {
      bestV = v;
      best = o;
    }
  }
  return best;
}

function rewardPolicy(s, rnd, smart) {
  const r = s.reward;
  if (smart) {
    const up = s.deck.find((c) => R.canUpgrade(c) && /dmg|block/.test(JSON.stringify(CARDS[c.id].fx)));
    if (up && rnd() < 0.5) return R.rewardUpgrade(s, up.uid);
    if (s.deck.length < R.DECK_MAX) return R.rewardAdd(s, r.offers[Math.floor(rnd() * r.offers.length)]);
    return R.rewardSkip(s);
  }
  const x = rnd();
  if (x < 0.6 && s.deck.length < R.DECK_MAX) return R.rewardAdd(s, r.offers[Math.floor(rnd() * r.offers.length)]);
  if (x < 0.85) {
    const ups = s.deck.filter(R.canUpgrade);
    if (ups.length) return R.rewardUpgrade(s, ups[Math.floor(rnd() * ups.length)].uid);
  }
  if (s.deck.length > R.DECK_MIN && rnd() < 0.5) return R.rewardRemove(s, s.deck[Math.floor(rnd() * s.deck.length)].uid);
  return R.rewardSkip(s);
}

function simulate(name, policy, smart) {
  const stats = { wins: 0, turns: 0, hpWin: 0, stuck: 0, deaths: {}, reached: [0, 0, 0, 0], plays: {}, score: 0 };
  for (let i = 0; i < N; i++) {
    const rnd = makeRnd(`${name}-${i}`);
    let s = R.newRun({ mode: 'free', seed: `${name}-${i}`, pool: Object.keys(CARDS) });
    let guard = 0;
    while (s.phase === 'combat' || s.phase === 'reward') {
      if (++guard > TURN_LIMIT) {
        stats.stuck++;
        break;
      }
      if (s.phase === 'reward') {
        s = rewardPolicy(s, rnd, smart);
        continue;
      }
      const before = s;
      s = policy(s, rnd);
      if (s === before) {
        stats.stuck++;
        break;
      }
      for (const e of s.events) if (e.t === 'burn') {
        const card = before.deck.find((c) => c.uid === e.uid);
        if (card) stats.plays[card.id] = (stats.plays[card.id] || 0) + 1;
        break;
      }
    }
    if (s.phase === 'won') {
      stats.wins++;
      stats.hpWin += s.hp;
    } else if (s.phase === 'lost') {
      const id = s.encounters[s.floor];
      stats.deaths[id] = (stats.deaths[id] || 0) + 1;
    }
    for (let f = 0; f < s.floor + (s.phase === 'won' ? 0 : 1) && f < 4; f++) stats.reached[f]++;
    stats.turns += s.turnsTotal;
    stats.score += s.result ? s.result.score : 0;
  }
  return stats;
}

function report(name, st) {
  const pct = (n) => ((100 * n) / N).toFixed(1) + '%';
  console.log(`\n=== ${name} (${N} parties) ===`);
  console.log(`Victoires : ${pct(st.wins)} | PV moyens en cas de victoire : ${(st.hpWin / Math.max(1, st.wins)).toFixed(1)}`);
  console.log(`Coups moyens par partie : ${(st.turns / N).toFixed(1)} | Score moyen : ${(st.score / N).toFixed(0)} | Parties bloquées : ${st.stuck}`);
  console.log(`Atteint combat 1/2/3/boss : ${st.reached.map(pct).join(' / ')}`);
  const deaths = Object.entries(st.deaths).sort((a, b) => b[1] - a[1]);
  console.log('Morts par ennemi : ' + deaths.map(([id, n]) => `${ENEMIES[id].name} ${n}`).join(', '));
  const plays = Object.entries(st.plays).sort((a, b) => b[1] - a[1]);
  console.log('Cartes jouées : ' + plays.map(([id, n]) => `${CARDS[id].name} ${n}`).join(', '));
  const never = Object.keys(CARDS).filter((id) => !st.plays[id]);
  if (never.length) console.log('Jamais jouées : ' + never.join(', '));
}

report('Bot au hasard', simulate('random', randomPolicy, false));
report('Bot glouton (1 coup d’avance)', simulate('greedy', (s) => greedyPolicy(s), true));
