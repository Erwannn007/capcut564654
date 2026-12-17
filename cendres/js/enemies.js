// Ennemis : PV, fréquence d'action (every = nombre de tes coups entre deux actions),
// cycle d'intentions, et une règle qui modifie les cendres.

export const RULES = {
  redFade: { name: 'Vent froid', text: 'Tes cendres 🔴 s’éteignent à la fin de chaque coup.' },
  blueDouble: { name: 'Gel', text: 'Chaque cendre 🔵 produite compte double.' },
  ashCap4: { name: 'Étouffoir', text: 'Tu ne peux garder que 4 cendres.' },
  thorns: { name: 'Épines', text: 'Chaque coup que tu portes t’inflige 1 dégât.' },
  armor: { name: 'Carapace', text: 'Chaque coup que tu portes est réduit de 1.' },
  goldless: { name: 'Plomb', text: 'Les cendres 🟡 deviennent 🔴.' },
};

export const ENEMIES = {
  // Premier combat guidé (hors paliers)
  epouvantail: { name: 'Épouvantail', hp: 14, every: 3, rule: null, pattern: [{ type: 'atk', n: 3 }] },
  // Combat 1
  rat: { name: 'Rat des cendres', hp: 21, every: 2, rule: null, pattern: [{ type: 'atk', n: 3 }, { type: 'atk', n: 3 }, { type: 'steal', n: 1 }] },
  follet: { name: 'Feu follet', hp: 20, every: 2, rule: 'goldless', pattern: [{ type: 'atk', n: 2, hits: 2 }, { type: 'block', n: 4 }] },
  gargouille: { name: 'Gargouille', hp: 23, every: 3, rule: null, pattern: [{ type: 'atk', n: 5 }, { type: 'block', n: 5 }] },
  // Combat 2
  spectre: { name: 'Spectre de givre', hp: 24, every: 2, rule: 'blueDouble', pattern: [{ type: 'atk', n: 4 }, { type: 'smother' }, { type: 'atk', n: 4 }] },
  golem: { name: 'Golem de suie', hp: 28, every: 3, rule: 'armor', pattern: [{ type: 'block', n: 6 }, { type: 'atk', n: 8 }] },
  ronces: { name: 'Ronces ardentes', hp: 22, every: 2, rule: 'thorns', pattern: [{ type: 'atk', n: 3 }, { type: 'buff', n: 1 }] },
  // Combat 3
  avaleur: { name: 'Avaleur de braises', hp: 32, every: 2, rule: 'ashCap4', pattern: [{ type: 'steal', n: 2 }, { type: 'atk', n: 6 }, { type: 'atk', n: 4 }] },
  chevalier: { name: 'Chevalier noir', hp: 36, every: 3, rule: 'armor', pattern: [{ type: 'atk', n: 9 }, { type: 'block', n: 6 }, { type: 'atk', n: 3, hits: 3 }] },
  sorciere: { name: 'Sorcière des cendres', hp: 30, every: 2, rule: 'blueDouble', pattern: [{ type: 'smother' }, { type: 'atk', n: 5 }, { type: 'heal', n: 5 }] },
  // Boss
  roi: { name: 'Le Roi éteint', hp: 50, every: 2, rule: 'redFade', pattern: [{ type: 'atk', n: 6 }, { type: 'smother' }, { type: 'atk', n: 4, hits: 2 }, { type: 'buff', n: 2 }] },
  dragon: { name: 'Dragon de cendre', hp: 55, every: 3, rule: 'ashCap4', pattern: [{ type: 'atk', n: 12 }, { type: 'steal', n: 3 }, { type: 'block', n: 10 }] },
};

// Un ennemi tiré dans chaque palier : 3 combats puis 1 boss
export const TIERS = [
  ['rat', 'follet', 'gargouille'],
  ['spectre', 'golem', 'ronces'],
  ['avaleur', 'chevalier', 'sorciere'],
  ['roi', 'dragon'],
];
