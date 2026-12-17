# 8. Jardin lent

> Un petit écosystème qui évolue en temps réel, même quand l'app est fermée. Tu fais des visites de 2 minutes : tailler, déplacer une pierre, détourner un ruisseau.

**Principe TRIZ #34 : Rejet et récupération.** Restaurer sur place pendant que le système tourne. Le jardin se reconstitue sans toi, et chaque visite consomme puis laisse se recharger tes gestes.
**Esprit :** un jeu contemplatif, à l'opposé du score. On ne gagne pas, on observe ce qu'on a provoqué.

## Le cœur du jeu

1. Un terrain en grille (environ **12×20 cases**, au format portrait de l'iPhone).
2. Le monde se simule **en temps réel** : l'eau s'écoule, les plantes poussent et se propagent, les insectes se déplacent, les champignons recyclent ce qui meurt.
3. Tu as **3 gestes par visite**. Ils se rechargent avec le temps (1 geste par heure, 3 au maximum).
4. Chaque geste est petit mais a des conséquences : déplacer une pierre détourne l'eau, qui assèche une zone, qui fait fuir les grenouilles, ce qui laisse proliférer les moustiques…
5. Tu reviens plus tard voir ce qui s'est passé.

**La tension :** avec seulement 3 gestes, chaque action compte. On réfléchit à la visite d'avant, on fait des hypothèses. C'est la profondeur sans complexité de commandes.

## Les éléments du monde

| Élément | Comportement |
|---|---|
| Eau | Coule vers le bas du terrain, remplit les creux, s'évapore au soleil |
| Herbe | Pousse près de l'eau, se propage lentement |
| Fleurs | Ont besoin d'herbe et de lumière, attirent les abeilles |
| Abeilles | Pollinisent, ce qui fait apparaître de nouvelles fleurs |
| Arbres | Poussent très lentement, font de l'ombre (qui tue les fleurs dessous) |
| Champignons | Naissent dans l'ombre humide, transforment le bois mort en terre riche |
| Grenouilles | Ont besoin d'une mare, mangent les moustiques |
| Moustiques | Naissent de l'eau stagnante |
| Pierres | Bloquent l'eau, abritent des insectes dessous |

## Les gestes possibles

- **Déplacer** une pierre d'une case.
- **Creuser** une case : créer un creux où l'eau s'accumule.
- **Tailler** une plante ou un arbre.
- **Planter** une graine trouvée (on en ramasse en visitant).
- **Observer** (gratuit) : tap sur une case pour voir ce qu'il s'y passe et ce qui y vit.

## Ce qui fait la rejouabilité

- **Carnet de découvertes** : des espèces rares n'apparaissent que sous certaines conditions (« une luciole apparaît la nuit, près d'une mare entourée de 3 fleurs »). Le carnet affiche des indices flous pour les espèces pas encore vues. C'est le moteur de la curiosité.
- **Le vrai calendrier** :
  - le jour et la nuit suivent l'heure réelle de l'iPhone ;
  - les saisons suivent le mois réel (neige en hiver, floraison au printemps).
- **Plusieurs jardins** : on peut en commencer un nouveau avec un terrain différent (graine aléatoire) : prairie, falaise, marais.
- **Photo** : un bouton qui exporte une belle image du jardin (pour garder une trace de son évolution).

## Commandes (une main)

- **Tap** sur une case : observer (bulle d'info).
- **Appui long** sur une case : ouvrir la roue des gestes (déplacer, creuser, tailler, planter).
- Pour déplacer une pierre : appui long, puis glisser vers la case voisine.
- Les 3 gestes restants sont affichés en bas, sous forme de 3 petites feuilles.

## Le temps hors de l'app

C'est le point technique central.

- À l'ouverture, on lit l'heure de la dernière visite et on **rattrape** la simulation : un « tick » toutes les 10 minutes de temps réel écoulé.
- **Plafond de 7 jours** de rattrapage : au-delà, le jardin s'endort (on ne revient pas à un désert après des vacances).
- **Simulation déterministe** (même graine, mêmes ticks = même résultat) : pas de triche possible par erreur, et facile à déboguer.
- Quand on rattrape plusieurs jours, on montre un **résumé en accéléré** : 5 secondes d'animation de ce qui s'est passé. C'est le moment le plus gratifiant de la visite.

Note iPhone : les notifications push pour une PWA existent depuis iOS 16.4, mais il faut un serveur pour les envoyer. Donc **pas de notifications**, et c'est très bien pour un jeu calme.

## Direction artistique

- Vue du dessus, pixel art doux ou aquarelle, palette qui change avec l'heure (aube rosée, midi lumineux, nuit bleutée avec lucioles).
- Son d'ambiance qui suit le jardin : plus il y a d'eau, plus on l'entend ; grenouilles la nuit, abeilles le jour.
- Aucun chiffre à l'écran. Tout se lit visuellement.

## Technique

```
jardin-lent/
  index.html
  manifest.json
  sw.js
  js/
    world.js     // grille, types de cases, données par case
    sim.js       // un tick de simulation (fonction pure : monde -> monde)
    catchup.js   // rattrapage du temps écoulé
    actions.js   // les gestes
    journal.js   // carnet de découvertes et conditions
    render.js    // Canvas, palette selon l'heure
    save.js      // IndexedDB (le monde complet + historique)
```

- **IndexedDB** plutôt que localStorage : le monde peut peser lourd, surtout avec plusieurs jardins et l'historique.
- Simulation sous forme d'**automate cellulaire** : chaque case regarde ses voisines et applique des règles simples. Les règles sont des données, donc faciles à ajuster.
- Le rattrapage de 7 jours, c'est environ 1 000 ticks : à faire en un seul bloc au chargement, avec un écran « le jardin se réveille… ».

## Version minimale (prototype d'une soirée)

- Eau, herbe, pierre seulement. Le rattrapage du temps écoulé. 3 gestes.
- **Question à valider :** est-ce que j'ai envie de rouvrir l'app le lendemain pour voir ce qu'a fait l'eau ? Pour tester plus vite, ajouter un mode debug où 1 minute réelle = 1 jour.

## Extensions plus tard

- Météo du jour (pluie qui remplit les mares, sécheresse).
- Visiteurs rares (un cerf qui mange tout, un oiseau qui sème des graines venues d'ailleurs).
- Partager son jardin par lien : tout le monde est encodé dans l'URL, l'autre peut le regarder (sans serveur).

## Risques

- **Rien ne se passe** : si les changements entre deux visites sont trop petits, l'ennui gagne. Le résumé en accéléré et le carnet sont là pour ça.
- **Effondrement** : un écosystème qui meurt entièrement est frustrant. Prévoir des « graines dormantes » qui relancent la vie.
- **Équilibrage** : à faire avec le mode debug accéléré, en laissant tourner des centaines de jours simulés.
