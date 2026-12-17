// Données des cartes. Couleurs de cendre : r = rouge, b = bleue, g = dorée.
// fx   : effets quand la carte est jouée
// ash  : cendres laissées quand elle brûle
// cost : cendres à payer pour qu'elle revienne dans la main
// up   : ce qui change quand la carte est améliorée (remplace les clés données)

export const COLORS = ['r', 'b', 'g'];
export const SYM = { r: '🔴', b: '🔵', g: '🟡' };
export const ASH_NAME = { r: 'rouge', b: 'bleue', g: 'dorée' };

export const CARDS = {
  // --- Deck de départ ---
  etincelle: { name: 'Étincelle', fx: { dmg: 2 }, ash: { r: 1 }, cost: { b: 1 }, up: { fx: { dmg: 3 } } },
  brasier: { name: 'Brasier', fx: { dmg: 6 }, ash: { r: 2 }, cost: { r: 2, b: 1 }, up: { fx: { dmg: 8 } } },
  givre: { name: 'Givre', fx: { block: 4 }, ash: { b: 1 }, cost: { r: 1 }, up: { fx: { block: 6 } } },
  souffle: {
    name: 'Souffle', fx: { convert: { from: 'r', to: 'b', n: 2 } }, ash: {}, cost: { b: 1 },
    up: { fx: { convert: { from: 'r', to: 'b', n: 3 }, block: 2 } },
  },
  braise_or: { name: "Braise d'or", fx: { dmg: 3, gold: 1 }, ash: { g: 1 }, cost: { g: 1, r: 1 }, up: { fx: { dmg: 4, gold: 1 } } },
  tison: { name: 'Tison', fx: { dmg: 3 }, ash: { b: 1 }, cost: { r: 1 }, up: { fx: { dmg: 4 } } },

  // --- Cartes à débloquer ---
  eclat: { name: 'Éclats', fx: { dmg: 1, hits: 3 }, ash: { r: 1 }, cost: { r: 1 }, up: { fx: { dmg: 2, hits: 3 } } },
  glacier: { name: 'Glacier', fx: { block: 3, dmg: 2 }, ash: { b: 1 }, cost: { b: 1 }, up: { fx: { block: 4, dmg: 3 } } },
  brulure: { name: 'Brûlure', fx: { burn: 3 }, ash: { r: 1 }, cost: { r: 1 }, up: { fx: { burn: 5 } } },
  foyer: { name: 'Foyer', fx: { dmgPerAsh: { color: 'r', mult: 2 } }, ash: {}, cost: { b: 2 }, up: { fx: { dmgPerAsh: { color: 'r', mult: 3 } } } },
  bouclier_braise: { name: 'Bouclier de braise', fx: { block: 6 }, ash: { r: 1 }, cost: { b: 2 }, up: { fx: { block: 8 } } },
  soufflet: { name: 'Soufflet', fx: { gain: { r: 2 } }, ash: {}, cost: { b: 1 }, up: { fx: { gain: { r: 3 } } } },
  fumee: { name: 'Fumée', fx: { delay: 1 }, ash: { b: 1 }, cost: { r: 2 }, up: { fx: { delay: 1, block: 3 } } },
  or_fondu: { name: 'Or fondu', fx: { gold: 3 }, ash: { g: 1 }, cost: { r: 1, b: 1 }, up: { fx: { gold: 4 } } },
  creuset: {
    name: 'Creuset', fx: { convert: { from: 'g', to: 'r', n: 99, mult: 2 } }, ash: {}, cost: { r: 1 },
    up: { fx: { convert: { from: 'g', to: 'r', n: 99, mult: 2 }, dmg: 2 } },
  },
  soin: { name: 'Cendre tiède', fx: { heal: 4 }, ash: { g: 1 }, cost: { g: 2 }, up: { fx: { heal: 6 } } },
  tempete: { name: 'Tempête de cendres', fx: { dmgAllAsh: 2 }, ash: {}, cost: { g: 1 }, up: { fx: { dmgAllAsh: 3 } } },
  rempart: { name: 'Rempart', fx: { block: 10 }, ash: {}, cost: { b: 3 }, up: { fx: { block: 14 } } },
  sacrifice: { name: 'Sacrifice', fx: { selfDmg: 3, gain: { g: 2 } }, ash: {}, cost: {}, up: { fx: { selfDmg: 2, gain: { g: 2 } } } },
  braise_vive: { name: 'Braise vive', fx: { gain: { r: 1, b: 1 } }, ash: {}, cost: { g: 1 }, up: { fx: { gain: { r: 1, b: 1, g: 1 } } } },
  miroir: { name: 'Miroir', fx: { copyLast: true }, ash: {}, cost: { b: 1, g: 1 }, up: { cost: { b: 1 } } },
  lance: { name: 'Lance de feu', fx: { dmg: 10, pierce: true }, ash: { r: 1 }, cost: { r: 2, g: 1 }, up: { fx: { dmg: 13, pierce: true } } },
  phenix: { name: 'Phénix', fx: { dmg: 8 }, ash: {}, cost: { r: 3 }, replay: true, up: { fx: { dmg: 10 } } },
};

export const STARTER = ['etincelle', 'etincelle', 'brasier', 'givre', 'givre', 'souffle', 'braise_or', 'tison'];

// Ordre dans lequel les cartes se débloquent en partie libre
export const UNLOCK_ORDER = [
  'eclat', 'glacier', 'brulure', 'foyer', 'bouclier_braise', 'soufflet', 'fumee', 'or_fondu', 'creuset',
  'soin', 'tempete', 'rempart', 'sacrifice', 'braise_vive', 'miroir', 'lance', 'phenix',
];

export function ashStr(a) {
  const s = COLORS.map((c) => SYM[c].repeat((a && a[c]) || 0)).join('');
  return s || '—';
}

export function describe(def) {
  const f = def.fx;
  const p = [];
  if (f.copyLast) p.push('Copie la dernière carte jouée (effet et cendres)');
  if (f.selfDmg) p.push(`Perds ${f.selfDmg} PV`);
  if (f.dmg) p.push(`${f.dmg} dégâts${f.hits > 1 ? ` ×${f.hits}` : ''}${f.pierce ? ' (perce bouclier et carapace)' : ''}`);
  if (f.dmgPerAsh) p.push(`Dégâts = ${f.dmgPerAsh.mult} × tes ${SYM[f.dmgPerAsh.color]}`);
  if (f.dmgAllAsh) p.push(`Consomme toutes tes cendres : ${f.dmgAllAsh} dégâts par cendre`);
  if (f.block) p.push(`Bouclier ${f.block}`);
  if (f.heal) p.push(`Soigne ${f.heal}`);
  if (f.gold) p.push(`+${f.gold} or`);
  if (f.burn) p.push(`Brûlure ${f.burn}`);
  if (f.delay) p.push(`L'ennemi agit ${f.delay} coup plus tard`);
  if (f.convert) {
    const { from, to, n, mult = 1 } = f.convert;
    p.push(`Change ${n >= 99 ? 'toutes tes' : `jusqu'à ${n}`} ${SYM[from]} en ${mult > 1 ? mult + '× ' : ''}${SYM[to]}`);
  }
  if (f.gain) p.push(`Gagne ${ashStr(f.gain)}`);
  if (def.replay) p.push('Renaît : se rejoue quand elle revient');
  return p.length ? p.join('. ') + '.' : '—';
}

// Couleurs de cendre que la carte peut faire apparaître (pour les flèches « nourrit »)
export function producedColors(def) {
  const out = new Set();
  for (const c of COLORS) {
    if (def.ash[c]) out.add(c);
    if (def.fx.gain && def.fx.gain[c]) out.add(c);
  }
  if (def.fx.convert) out.add(def.fx.convert.to);
  return [...out];
}
