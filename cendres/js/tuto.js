// Premier combat guidé : un vrai combat du moteur (rules.js), mais l'interface
// ne montre les cartes qu'une par une et n'autorise que la carte qui enseigne la règle.
//
// Déroulé (14 PV, l'Épouvantail tape 3) :
//   coup 1  Étincelle  -> laisse 🔴
//   coup 2  Tison      -> laisse 🔵, qui fait revenir Étincelle
//   coup 3  Étincelle  -> laisse 🔴, qui fait revenir Tison : la boucle
//   coup 4  Givre      -> l'intention apparaît, on pare
//   coup 5  libre      -> l'Épouvantail frappe dans le bouclier
//   coup 6  Brasier    -> on achève

import * as R from './rules.js';
import { ENEMIES } from './enemies.js';

const DECK = ['etincelle', 'tison', 'givre', 'brasier'];

// show : cartes visibles (uid) ; only : seule carte jouable ; hint : bulle sur une carte
const STEPS = [
  { show: [1], only: 1, hint: [1, 'Tape'] },
  { show: [1, 2], only: 2, hint: [2, 'Tape'] },
  { show: [1, 2], only: 1, hint: [1, 'Encore'] },
  { show: [1, 2, 3], only: 3, hint: [3, 'Pare'], intent: 'Il va frapper' },
  { show: [1, 2, 3], only: null },
  { show: [1, 2, 3, 4], only: 4, hint: [4, 'Achève-le'] },
];
const FREE = { show: [1, 2, 3, 4], only: null };

export function newTutoRun() {
  const s = R.newRun({ mode: 'tuto', seed: 'tuto', pool: [] });
  const E = ENEMIES.epouvantail;
  s.deck = DECK.map((id, i) => ({ uid: i + 1, id, up: false }));
  s.nextUid = DECK.length + 1;
  s.encounters = ['epouvantail'];
  s.combat.enemy = { id: 'epouvantail', hp: E.hp, maxHp: E.hp, block: 0, str: 0, burn: 0, step: 0, countdown: 99 };
  s.combat.cards = s.deck.map((c) => ({ uid: c.uid, burned: false, burnedTurn: 0, burnedAt: 0 }));
  s.log = [];
  return s;
}

export const isTuto = (s) => s && s.mode === 'tuto';

// Étape courante = nombre de coups déjà joués
export function step(s) {
  return STEPS[s.combat.turn - 1] || FREE;
}

// L'intention n'existe qu'à partir de l'étape 4 : avant, l'ennemi « dort »
export const intentHidden = (s) => s.combat.turn < 4;

// À appeler sur le nouvel état après chaque coup : réveille l'ennemi au bon moment
export function afterPlay(s) {
  if (s.phase === 'combat' && s.combat.turn === 4) s.combat.enemy.countdown = 2;
  return s;
}
