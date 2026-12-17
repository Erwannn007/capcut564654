# 4. Cendres

> Un jeu de cartes en parties de 2 minutes. Chaque carte jouée brûle et laisse une cendre qui recharge une autre carte. Toute la profondeur vient de l'ordre dans lequel tu joues.

**Principe TRIZ #34 : Rejet et récupération.** Jeter une pièce une fois qu'elle a servi, et la restaurer sur place pendant que le système tourne.
**Proche de :** la mécanique « Exhaust » de Slay the Spire (2017), mais ici rien n'est perdu pour de bon : tout se transforme.

## Le cœur du jeu

1. Tu as un petit deck de **8 cartes**, toutes visibles en éventail en bas de l'écran (pas de pioche cachée, donc pas de hasard dans la main).
2. Tu tapes une carte : elle agit (dégâts, bouclier, soin…), puis elle **brûle**.
3. En brûlant, elle laisse une **cendre** d'une couleur : rouge, bleue ou dorée.
4. Chaque carte brûlée a besoin d'une cendre précise pour **revenir** dans la main. Par exemple, *Brasier* revient avec 2 cendres rouges.
5. L'ennemi agit tous les **N tours** (son intention est affichée au-dessus de lui, comme un compte à rebours).

**La tension :** jouer ta meilleure carte maintenant, ou d'abord produire les cendres qui la rendront rejouable deux fois ?

## Format d'une partie (environ 2 min)

- **3 combats** à la suite, de difficulté croissante, puis un boss.
- Entre deux combats, un seul choix parmi 3 : une nouvelle carte, améliorer une carte, ou retirer une carte.
- Les PV sont conservés d'un combat à l'autre.
- Défaite = recommencer depuis le début. Pas de sauvegarde en cours de partie, c'est voulu.

## Exemples de cartes (deck de départ)

| Carte | Effet | Cendre laissée | Revient avec |
|---|---|---|---|
| Étincelle | 2 dégâts | 🔴 rouge | 1 🔵 |
| Brasier | 6 dégâts | 🔴 | 2 🔴 |
| Givre | Bouclier 4 | 🔵 bleue | 1 🔴 |
| Tison | 3 dégâts | 🔵 bleue | 1 🔴 |
| Braise d'or | 3 dégâts, +1 or | 🟡 dorée | 1 🔴 |
| Phénix | Se rejoue seule si tu as 3 🔴 | 🔴🔴🔴 | ne revient pas (consommée pour de bon) |

Règle de lecture : **une carte n'a qu'une couleur de coût** (deck de départ). Souffle est passée dans les cartes à débloquer : trop abstraite pour un premier deck, et presque jamais jouée par le bot.

Le deck forme un **graphe** : chaque carte nourrit d'autres cartes. Construire son deck, c'est construire des boucles. La meilleure boucle possible est une machine infinie, et les boss existent pour la casser (« les cendres rouges s'éteignent à la fin de chaque tour »).

## Ce qui fait la rejouabilité

- **Défi du jour** : deck et ennemis tirés de la date, le même pour tout le monde (donc pour moi : un nouveau puzzle chaque jour). Score = PV restants + tours économisés.
- **Mode libre** : graine aléatoire, déblocages de cartes au fil des victoires (une cinquantaine de cartes à terme).
- **Ennemis à règles** : chaque ennemi modifie une règle de cendre (« la cendre bleue compte double », « tu ne peux garder que 4 cendres »). C'est ce qui renouvelle la réflexion sans ajouter de commandes.

## Premier combat guidé

À la première ouverture, un combat contre l'Épouvantail (14 PV) apprend les règles sans texte d'aide : les cartes apparaissent une par une (Étincelle, Tison, Givre, Brasier) et seule la carte qui enseigne la règle suivante est jouable. Il est impossible de le gagner sans faire revenir une carte. Les ennemis du premier palier ont plus de PV (21, 20 et 23) que les 19 dégâts d'un seul passage du deck : là aussi, il faut boucler.

## Commandes (une main)

- **Tap** sur une carte : la jouer.
- **Appui long** sur une carte : voir son effet et ce qu'elle recharge (flèches vers les cartes concernées).
- Rien d'autre. Pas de glisser-déposer, pas de cible à choisir (un seul ennemi à la fois).

## Direction artistique

- Fond noir, cartes comme des allumettes ou des parchemins, et des particules de braise quand une carte brûle.
- Les cendres sont des petits tas de poussière colorée qui volent vers la carte qu'elles rechargent : c'est l'animation qui explique la règle.
- Son : crépitement, souffle, petit « tink » quand une carte revient.

## Technique

```
cendres/
  index.html
  manifest.json
  sw.js
  js/
    rules.js     // moteur pur : state + action -> nouveau state (aucun DOM)
    cards.js     // données des cartes (JSON)
    enemies.js
    rng.js       // mulberry32 + graine depuis la date
    ui.js        // rendu Canvas ou DOM + animations
  sfx/
```

- **Moteur de règles pur** (`rules.js`) : une fonction `play(state, cardId) -> state`. Facile à tester et à rejouer.
- **Bot de test automatique** : un script qui joue 10 000 parties au hasard avec le moteur, pour repérer les combos infinis, les cartes jamais utiles et les ennemis impossibles. C'est le meilleur outil d'équilibrage sans testeurs.
- Rendu en DOM + CSS suffit (peu d'objets à l'écran), le Canvas n'est utile que pour les particules.
- Sauvegarde : cartes débloquées, meilleur score du jour, historique des défis du jour.

## Version minimale (prototype d'une soirée)

- 6 cartes, 3 couleurs de cendre, 1 ennemi qui tape 5 dégâts tous les 3 tours.
- Pas de graphismes : des rectangles avec du texte.
- **Question à valider :** est-ce que je cherche naturellement des enchaînements ? Si oui, le jeu tient.

## Extensions plus tard

- Cartes « fusion » : deux cartes brûlées ensemble donnent une cendre nouvelle (violette…).
- Reliques passives qui changent une règle de cendre pour toute la partie.
- Codex des boucles découvertes.

## Risques

- **Trop calculatoire** : si on doit compter 5 coups à l'avance, ce n'est plus du 2 minutes. Garder 8 cartes maximum en main.
- **Boucle infinie dominante** : le bot de test et les règles de boss sont là pour ça.
