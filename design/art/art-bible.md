# Art Bible: Le Paladin Ricochet

> **Status**: Approved (version express : sections 1–4)
> **Owned By**: art-director
> **Last Updated**: 2026-12-17
> **Art Director Sign-Off (AD-ART-BIBLE)**: SKIPPED 2026-12-17 — solo mode

Direction choisie : **Crypte froide**.

## 1. Visual Identity Statement

**Règle unique : dans la nuit froide de la tour, seul ce qui compte brille.**
L'or appartient au paladin et à son bouclier, le rouge au danger, le feu aux torches ;
tout le reste reste dans les bleus-violets sombres.

- **L'or, c'est toi.** Quand un doute se pose sur la couleur d'un élément, s'il n'est ni
  le paladin, ni son bouclier, ni une récompense, il n'est pas doré.
  (Sert le crochet : on suit toujours son bouclier des yeux.)
- **La silhouette d'abord.** Chaque sprite doit se reconnaître rempli d'une seule couleur,
  à 1x. Si deux monstres se confondent en silhouette, on change la forme, pas la couleur.
  (Sert les parties nerveuses : lire l'écran en une fraction de seconde.)
- **Le décor se tait.** Le fond est plus sombre et moins contrasté que tout ce qui bouge ;
  un élément de décor ne prend jamais une couleur de gameplay.

## 2. Mood & Atmosphere

| État | Émotion visée | Lumière | Mots-clés | Énergie |
|---|---|---|---|---|
| Combat | tension, maîtrise | nuit froide, contraste fort sur les sprites, lueurs de torches chaudes | froid, étouffé, menaçant, vif | rapide |
| Étage nettoyé / montée | soulagement, élan | même nuit, étincelles dorées, défilement vers le haut | respiration, ascension | courte pause |
| Défaite | gravité | voile presque noir, seul le chiffre de l'étage reste lumineux | silence, poids | immobile |
| Record / déblocage | triomphe | éclat doré au centre, gerbe d'étincelles | éclat, fierté | pic bref |
| Menus (armurerie, bestiaire) | calme, collection | fond uni très sombre, cartes en pierre | ordonné, feutré | lente |

## 3. Shape Language

- **Paladin** : silhouette verticale et carrée (casque, épaules), panache doré en haut :
  c'est la seule forme « droite et noble » de l'écran.
- **Bouclier** : le seul disque parfait du jeu. Rond = toi.
- **Monstres** : chacun a une forme qu'aucun autre n'a.
  Goule = masse voûtée aux bras tendus ; Brute = gros carré à cornes ;
  Archer maudit = capuche en pointe (losange) avec un arc en dessous ;
  Chargeur = bête basse à cornes et défenses.
- **Décor** : rectangles de pierre (briques, piliers). Aucune courbe dans le décor,
  pour que les courbes appartiennent au gameplay.
- **Interface** : cadres rectangulaires fins façon pierre ; boutons pleins seulement pour
  l'action principale (Rejouer, en or).

## 4. Color System

Palette maîtresse (environ 20 couleurs), lumière venant d'en haut à gauche,
ombres qui virent vers le bleu, lumières vers le jaune :

| Rôle | Couleurs | Sens dans le jeu |
|---|---|---|
| Nuit / contours | `#0d0b1a` `#1d1933` | le vide, les contours de tous les sprites |
| Pierre | `#2e2950` `#3b3563` `#5c5a8a` | décor, piliers, cadres d'interface |
| Armure du paladin | `#262c5e` `#3a4486` (cape) · `#4a5590` `#9aa6d0` `#e8ecff` | le héros |
| Or | `#b5761e` `#f2c14e` `#fff0b0` | le bouclier, le panache, les récompenses, le record |
| Danger | `#7a1f33` `#d8434b` `#ff9a9a` | monstres de base, cœurs, coups reçus |
| Feu | `#ff9a3c` `#ffe08a` | torches uniquement |
| Âmes | `#4fa8d8` `#c8f0ff` | monnaie (âmes, pastilles) |

- **Monstres** : chaque type a une rampe de 3 couleurs (sombre / moyen / clair),
  et sa variante rare garde le même dessin avec une autre rampe (ivoire, fer, spectral, braise).
- **Boucliers** : rampe de 4 couleurs par bouclier (or, acier, braise, turquoise).
- **Interface** : mêmes couleurs que le monde ; le texte est lavande clair `#c9c3e6`,
  l'or est réservé au titre, au record et au bouton principal.
- **Daltonisme** : le danger ne repose jamais sur le seul rouge — chaque monstre a une
  silhouette propre, les flèches sont claires, et les coups reçus déclenchent aussi
  tremblement + clignotement.

## 5. Character Design Direction

Tous les personnages ont une base générée avec **PixelLab** (pixen), puis ramenée à la palette du jeu
(rampes de 4 teintes par famille de couleurs, pixels isolés retirés, lumière en haut à gauche).
Aperçu : `design/art/previews/sprites_pixellab_sheet.png`.

- **Paladin** (16×22) : vu de dos (il fait face aux monstres, vers le haut). Heaume d'acier à crête dorée,
  grosses épaulières, cape bleue à croix dorée, ourlet doré. Le bouclier tenu est dessiné par-dessus.
  2 images : une jambe se lève.
- **Monstres** : vus de face (ils descendent vers le paladin), yeux clairs bien visibles.
  - Goule (18×18) : tête basse entre de hautes épaules, longs bras, griffes blanches.
  - Brute (24×22) : gros bloc à cornes, poings énormes, yeux jaunes.
  - Chargeur (14×14) : bête basse à cornes et défenses ; ses yeux et défenses virent à l'or avant la charge.
  - Archer maudit (22×24) : capuche en pointe éclairée à gauche, visage noir, arc horizontal tenu à deux
    mains ; 3 images : 2 de marche (la pointe oscille), 1 de visée (yeux rouges, flèche encochée).
  - 2 images de marche chacun (une jambe levée d'1 pixel), 2 à 4 images/s, 12 quand le chargeur fonce.
- **Variantes rares** : même dessin, autre rampe de 4 teintes (échange de palette) + halo.

### Effets visuels

Faits avec le VFX Creator de **PixelLab** (presets réduits à l'échelle du jeu), stockés dans `FX` de
`paladin/sprites.js` en chiffres 1-4 : la rampe est choisie au moment du dessin. Aperçu :
`design/art/previews/vfx_pixellab_sheet.png`.

- **Impact** (`hit`, 5 images) : éclair + rayons, aux couleurs du bouclier équipé (coups, blocages).
- **Disparition** (`poof`, 5 images) : bouffée aux couleurs du monstre vaincu.
- **Explosion** (`blast`, 7 images) : Bouclier de Braise, onde + flamme + fumée violette.
- Particules : jamais de fondu transparent, elles parcourent leur rampe du clair au sombre ;
  les débris tombent (gravité). Poussière lumineuse très discrète dans la tour.

## 6. Environment Design Language

[To be designed]

## 7. UI/HUD Visual Direction

[To be designed]

## 8. Asset Standards

Sprites dessinés en code (tableaux de pixels, `paladin/sprites.js`), monde rendu à 180×320
puis agrandi au plus proche voisin, une seule densité de pixel. Règles (skills pixel-art,
pixel-art-studio) :

- **Lumière unique en haut à gauche** pour tout : clair en haut/gauche, teinte la plus sombre
  en bas/droite, jamais d'ombrage « coussin » (sombre tout autour, clair au centre).
- **Contour complet** `#0d0b1a` (plus sombre que toute couleur d'objet) : lisibilité en action.
- **Rampes de 4 teintes** avec décalage de teinte ≥ 30° : ombres vers le violet, lumières vers le chaud.
- **Pas de pixel isolé** (< 5 %), sauf yeux, griffes et étincelles voulues ; pas de lignes doublées ;
  diagonales à 45° d'un pixel, jamais lissées.
- **Jamais de rotation d'image** : le bouclier en vol alterne 2 images dessinées (croix « + » puis « × »).
- Contrôle : script `quality_check.py` du skill pixel-art-studio, score ≥ 80 visé. Faux positifs
  connus : sprites clairs à contour noir (cœur, archer spectral) vus comme « coussin ».

## 9. Reference Direction

[To be designed]
