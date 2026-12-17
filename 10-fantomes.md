# 10. Fantômes

> Une course quotidienne contre tes 5 dernières tentatives, rejouées en fantômes. Ça crée une rivalité sans serveur. Tes vieux fantômes servent aussi d'obstacles ou de tremplins.

**Principe TRIZ #34 : Rejet et récupération.** Ce qui a déjà servi (tes essais ratés) n'est pas jeté : il devient une partie du terrain.
**Proche de :** Wordle (2021) pour le défi du jour tiré de la date, et des jeux de course avec « ghost ». La nouveauté ici : les fantômes deviennent **physiques**.

## Le cœur du jeu

1. Un **parcours du jour**, généré à partir de la date : le même toute la journée.
2. Ton coureur avance tout seul vers la droite. **Tap = sauter**, **appui long = saut plus haut**. C'est tout.
3. Une course dure **20 à 40 secondes**.
4. À chaque nouvel essai, tes **5 essais précédents** courent avec toi en fantômes translucides.
5. **Les fantômes sont solides par le dessus** : tu peux atterrir sur la tête d'un ancien toi et rebondir dessus.

**La tension :** un essai raté qui est mort au bon endroit devient une marche pour atteindre un raccourci. Les mauvais essais servent. On se met à rater **exprès** pour se construire un chemin.

## Format d'une session (environ 2 min)

- 3 à 5 essais sur le parcours du jour.
- Le meilleur temps du jour est affiché, avec l'historique des jours précédents (calendrier avec un point de couleur par jour).
- Le lendemain, nouveau parcours. Les fantômes du jour précédent disparaissent.

## Les éléments du parcours

| Élément | Effet |
|---|---|
| Trou | Mort, fin de l'essai (le fantôme tombera aussi au même endroit) |
| Pics | Mort |
| Plateforme haute | Raccourci, souvent atteignable seulement en rebondissant sur un fantôme |
| Ressort | Saut très haut |
| Porte à interrupteur | Un fantôme qui passe sur l'interrupteur ouvre la porte pour toi |
| Pièce | Bonus de score, souvent placée là où seul un fantôme peut t'aider |

La **porte à interrupteur** est la mécanique clé : tu fais un essai « sacrifié » qui va appuyer sur l'interrupteur, puis l'essai suivant profite de la porte ouverte. Ça devient un puzzle de coopération avec soi-même.

## Ce qui fait la rejouabilité

- **Un parcours neuf chaque jour**, sans serveur.
- **Plusieurs façons de jouer le même parcours** : le plus rapide, toutes les pièces, ou en un seul essai (sans aucun fantôme, mode « pur »).
- **Défi entre amis sans serveur** : à la fin d'une course, un bouton « Partager » encode tes appuis dans un lien (`…/fantomes/#d=2026-12-17&r=…`). L'ami qui ouvre le lien court contre ton fantôme. C'est du multijoueur asynchrone, entièrement gratuit.
- **Archive** : on peut rejouer les parcours des jours passés (ils se régénèrent à partir de leur date).

## Commandes (une main)

- **Tap n'importe où** : sauter.
- **Maintenir** : saut plus haut (durée limitée).
- C'est volontairement minimal : toute la profondeur vient des fantômes, pas des commandes.

## Direction artistique

- Silhouettes noires sur un fond dégradé qui change de couleur chaque jour (la couleur du jour fait partie de son identité).
- Fantômes : la même silhouette, en translucide, chacun d'une couleur pâle différente. Le plus ancien est le plus transparent.
- Un petit « pouf » de fumée quand un fantôme meurt, qui reste comme une trace sur le parcours.
- Musique rythmée dont le tempo est fixé par la graine du jour.

## Technique (le point crucial : le déterminisme)

```
fantomes/
  index.html
  manifest.json
  sw.js
  js/
    rng.js       // mulberry32, graine = date
    level.js     // génération du parcours à partir de la graine
    physics.js   // physique à pas fixe, en entiers
    replay.js    // enregistrement et relecture des appuis
    share.js     // encodage/décodage du lien
    game.js
    render.js    // Canvas 2D
```

- **On enregistre les appuis, pas les positions.** Un essai, c'est une liste de « appui au tick 132, relâché au tick 150 ». C'est minuscule (quelques dizaines d'octets) et ça tient dans une URL.
- **Physique à pas fixe (60 ticks par seconde), en nombres entiers** (par exemple en 1/256e de pixel). Avec des nombres à virgule, deux iPhones peuvent calculer des résultats légèrement différents, et le fantôme partagé ne suivrait plus le même chemin.
- **Les fantômes sont rejoués par la même physique**, tick après tick, en parallèle du joueur. Quand le joueur rebondit sur un fantôme, ça ne change pas la trajectoire du fantôme (il est déjà « écrit »).
- **Génération du parcours** : assembler des morceaux préfabriqués (une vingtaine de « blocs » de 2 secondes) choisis par la graine, en vérifiant que le parcours reste faisable sans fantôme (avec un bot qui teste les sauts).
- Sauvegarde : `localStorage`, les 5 derniers essais du jour + le meilleur temps par date.

## Version minimale (prototype d'une soirée)

- Un parcours fixe (pas encore généré), sol + trous + une plateforme haute.
- Enregistrement des appuis et un seul fantôme solide.
- **Question à valider :** est-ce que l'idée de rebondir sur mon ancien moi déclenche le « ah, je pourrais faire exprès de… » ? Si oui, tout le reste suit.

## Extensions plus tard

- Fantômes d'amis importés par lien qui courent avec les miens.
- Éléments qui réagissent aux fantômes (un pont qui s'effondre après le passage de 3 coureurs).
- Mode « relais » : chaque essai doit commencer là où le précédent est mort.

## Risques

- **Désynchronisation** : si la physique n'est pas parfaitement déterministe, tout s'écroule. Écrire `physics.js` en entiers dès le départ.
- **Écran chargé** : 5 fantômes + le joueur sur un petit écran, il faut une hiérarchie visuelle claire (le joueur opaque et contrasté, les fantômes pâles).
- **Parcours impossibles** : le bot de vérification des sauts doit valider chaque parcours généré.
