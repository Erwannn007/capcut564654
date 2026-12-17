# Game Brief: Le Paladin Ricochet

## In your words
Partie courte nerveuse. Pas de rogue like. Ambiance : sombre / mystérieux + action / épique. Incarner : un héros fantastique. Gestes : viser et tirer + glisser le doigt. Rejouer pour : battre mon record, débloquer des choses, compléter une collection. Choix : « 2. Le paladin au bouclier ». Retour du bouclier : tap pour le rappeler. Défaite : 3 cœurs. Structure : montée sans fin. Titre : Le Paladin Ricochet.

**Pitch:** Lance ton bouclier, fais-le ricocher dans une tour maudite et rappelle-le à temps : c'est ta seule arme… et ta seule protection.

**Genre:** Arcade d'action verticale à score

**Controls:** Bouclier en main : tirer le doigt vers l'arrière puis lâcher = lancer. Bouclier en vol : glisser = déplacer le paladin, tap = rappeler le bouclier. *(guessed)*

**Question:** Est-ce que lancer, faire ricocher et rappeler le bouclier est amusant 2 minutes d'affilée ? *(guessed)*

**Hooks:** Lancer ton bouclier te laisse sans défense ; le rappel tranche aussi au retour, donc tout se joue sur le timing du rappel. *(guessed)*

**Intent:**

## Look and references
- Look: pixel art sombre ; donjon vertical en pierre éclairé de torches ; palette froide bleu-violet, avec l'or réservé au paladin et au bouclier et le rouge au danger. Détail signature : la traînée dorée du bouclier à chaque ricochet. *(guessed)*
- References: —
- View: 2D · Camera: fixe verticale, monte d'un étage quand il est nettoyé. *(guessed)*

## First minute
Tutoriel en jouant : un squelette immobile en face, une flèche montre « tire le doigt » → le bouclier ricoche et le tue. Le 2ᵉ monstre arrive pendant que le bouclier vole : on apprend à glisser pour esquiver puis à taper pour le rappeler. Étage nettoyé, la caméra monte, le vrai premier étage commence. *(guessed)*

## Challenge
Dès l'étage 3 (~30 s), des monstres tirent des projectiles à esquiver pendant que le bouclier est en vol. Un coup reçu = 1 cœur sur 3. Plus haut : monstres blindés à toucher de dos, monstres rapides qui foncent quand tu n'as plus ton bouclier. *(guessed)*

## Core loop
- Viser et lancer le bouclier → il ricoche et tranche les monstres
- Glisser pour esquiver pendant que tu es sans défense
- Taper pour le rappeler au bon moment (il tranche au retour)
- Étage nettoyé → on monte, c'est plus dur *(guessed)*

## Goal & fail state
- But : monter le plus haut possible (record = étage atteint).
- Défaite : 3 cœurs ; chaque coup reçu en retire un ; 0 = fin de partie. Les âmes récoltées sont gardées pour débloquer des boucliers.

## Features
- [ ] Lancer visé + ricochets sur les murs + rappel au tap qui tranche au retour
- [ ] Déplacement au glisser quand le bouclier est en vol
- [ ] Montée sans fin d'étages générés, 4 types de monstres pour commencer *(guessed)*
- [ ] 3 cœurs, écran de fin, record sauvegardé
- [ ] Âmes gagnées en jouant → débloquer des boucliers à pouvoirs (3 au départ) *(guessed)*
- [ ] Bestiaire : chaque monstre vu/tué s'inscrit, avec des variantes rares *(guessed)*
- [ ] Pixel art + game feel (arrêt à l'impact, tremblement, traînée dorée) *(guessed)*

## Keep
-

## Avoid
- Pas de roguelike (pas d'améliorations aléatoires à choisir pendant la partie)

## Out of scope
- Histoire et dialogues *(guessed)*
- Boss (peut-être plus tard) *(guessed)*
- Multijoueur, comptes, sauvegarde en ligne *(guessed)*
- Musique au début (bruitages simples seulement) *(guessed)*

## Build order
1. Lancer + ricochets + rappel avec un seul monstre, en formes simples (prouver que le geste est fun)
2. Déplacement sans bouclier, monstres qui attaquent, 3 cœurs
3. Montée d'étages générés et difficulté croissante
4. Écran de fin + record
5. Âmes + boucliers à débloquer
6. Bestiaire
7. Pixel art et game feel

---
**Kill condition:** si le lancer-rappel n'est pas agréable après deux séries de réglages. *(guessed)*

**Who it's for / what they feel:** pour moi seul ; le frisson du pari réussi : lancer, être à découvert, rappeler pile à temps. *(guessed)*

**Games you love / don't:** —
