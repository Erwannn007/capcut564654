// Sauvegarde locale (pas de serveur). Aucune partie en cours n'est sauvegardée : c'est voulu.
const KEY = 'cendres.v1';

const defaults = () => ({ unlocked: [], daily: {}, bestFree: 0, runsPlayed: 0, runsWon: 0, sound: true });

export function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d) return { ...defaults(), ...d };
  } catch {}
  return defaults();
}

export function store(d) {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {}
}
