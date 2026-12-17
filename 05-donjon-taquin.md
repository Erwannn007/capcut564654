# 5. Donjon taquin

> Le donjon tient en 9 tuiles que tu fais glisser comme un taquin. Le héros avance tout seul, et c'est à toi de réorganiser les salles devant lui.

**Principes TRIZ #1 Segmentation** (diviser en parties indépendantes, faciles à assembler et démonter) **et #15 Dynamisme** (rendre mobile ce qui était fixe).
**Proche de :** Threes (2014) pour le glissé à un doigt. Le principe du héros qui avance seul pendant qu'on modifie le terrain rappelle les jeux de « tuyaux » où l'eau coule pendant qu'on pose les morceaux.

## Le cœur du jeu

1. Une grille **3×3** : 8 salles et **1 case vide**, comme un vrai taquin.
2. Chaque salle a des **portes** sur certains côtés (nord, sud, est, ouest).
3. Le héros est dans une salle et **avance tout seul** toutes les 2 secondes, par la porte ouverte qu'il a devant lui.
4. Toi, tu fais glisser les salles voisines de la case vide pour **construire le chemin juste devant lui**.
5. **On ne peut pas déplacer la salle où se trouve le héros.** C'est la contrainte qui crée tout le jeu.
6. Une salle traversée **s'effondre** et une nouvelle salle tombe du haut pour la remplacer. Le donjon se renouvelle en continu.

**La tension :** il avance, que tu sois prêt ou non. S'il arrive devant un mur, il se cogne et perd 1 PV. Le bon joueur prépare 2 ou 3 salles à l'avance.

## Les salles

| Salle | Effet quand le héros entre |
|---|---|
| Couloir | Rien, mais passage sûr |
| Monstre | Combat automatique : perd des PV selon la force du monstre, gagne de l'XP |
| Coffre | Or ou objet |
| Piège | -2 PV, sauf si une salle « Levier » a été traversée juste avant |
| Fontaine | +3 PV |
| Boutique | Pause : acheter un objet avec l'or |
| Escalier | Fin de l'étage |
| Salle à clé | Fermée tant que la clé n'a pas été ramassée |

Le choix intéressant : faut-il passer par le monstre pour l'XP, ou le contourner en déplaçant 3 salles ?

## Format d'une partie

- **1 étage ≈ 30 à 60 secondes.** L'escalier apparaît après X salles traversées.
- **Une partie = 3 à 4 étages**, soit environ 2 minutes. À chaque étage, les salles sont plus dangereuses et le héros plus rapide.
- Le héros monte en niveau avec l'XP (+PV max, +attaque) : une progression simple, sans menus.

## Ce qui fait la rejouabilité

- **Héros différents**, débloqués au fil des parties :
  - le Chevalier (classique) ;
  - la Voleuse : traverse les pièges sans dégâts mais fuit les monstres ;
  - le Moine : avance en diagonale ;
  - l'Ivrogne : choisit sa porte au hasard ;
  - le Fantôme : traverse les murs une fois par étage.
- **Objets** qui changent les règles : bottes (le héros attend 1 tour de plus), lanterne (on voit les 3 prochaines salles qui tomberont), pioche (casser un mur une fois).
- **Défi du jour** à partir de la date : même suite de salles pour tout le monde.

## Commandes (une main)

- **Swipe** sur la grille, dans la direction du glissement. Pour aller vite, toute la zone du pouce compte, pas seulement la salle précise.
- **Tap** sur la case vide : rien. **Tap** sur une salle voisine du vide : elle glisse dedans (alternative au swipe).
- **Bouton pause** en haut (hors de la zone du pouce, exprès).

## Direction artistique

- Vue du dessus en pixel art 16×16 : chaque salle est une petite vignette avec ses portes bien visibles.
- Le héros laisse une traînée de pas : on voit d'où il vient.
- L'effondrement d'une salle : petits gravats, léger tremblement de l'écran, puis la nouvelle salle tombe du haut.
- Musique en boucle qui accélère avec les étages.

## Technique

```
donjon-taquin/
  index.html
  manifest.json
  sw.js
  js/
    grid.js     // grille 3x3, case vide, règles de glissement
    rooms.js    // types de salles + portes (masque de 4 bits : N=1, E=2, S=4, O=8)
    hero.js     // déplacement auto, choix de porte
    game.js     // boucle, étages, timer
    rng.js
    render.js   // Canvas 2D
  assets/
```

- **Portes en masque de bits** : la connexion entre deux salles se teste en une ligne (`a.doors & E && b.doors & O`).
- **Pas de temps fixe** pour le héros (un « tick » toutes les X ms) : le jeu reste juste et facile à rejouer.
- **Test automatique** : générer 1 000 étages et vérifier qu'un chemin vers l'escalier existe toujours en moins de N glissements (recherche en largeur sur les états du taquin 3×3, il y en a 9!/2 = 181 440 au maximum, c'est rapide).

## Version minimale (prototype d'une soirée)

- Grille 3×3, 4 types de salles (couloir, monstre, fontaine, escalier), un héros qui avance toutes les 2 s.
- Des carrés de couleur avec des traits pour les portes.
- **Question à valider :** est-ce que j'arrive à « lire » où va le héros et à préparer le chemin avant qu'il arrive ? Si c'est trop stressant, ralentir. Si c'est trop facile, passer à 4×4.

## Extensions plus tard

- Grille 4×4 pour les étages avancés.
- Salles « jumelles » : déplacer l'une déplace l'autre.
- Boss qui occupe 2 salles à la fois.

## Risques

- **Lisibilité** : sur un petit écran, il faut voir les portes au premier coup d'œil. Les portes doivent être très contrastées.
- **Difficulté du taquin** : certaines positions demandent beaucoup de coups. La salle du héros bloquée aide (moins de possibilités), et la vitesse du héros est le vrai réglage de difficulté.
