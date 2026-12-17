# Idées de jeux mobiles (perso, PWA sur GitHub Pages)

Issues d'une analyse TRIZ : comment rendre un jeu **profond** (rejouable longtemps) sans le rendre **compliqué** (jouable à une main, en 2 min, sans serveur).
Principes TRIZ retenus : #15 Dynamisme, #34 Rejet et récupération, #29 Pneumatique/hydraulique, #1 Segmentation, #37 Dilatation thermique.

| # | Jeu | Principe TRIZ | Fichier |
|---|---|---|---|
| 4 | Cendres | #34 Rejet et récupération | [04-cendres.md](04-cendres.md) |
| 5 | Donjon taquin | #1 Segmentation + #15 Dynamisme | [05-donjon-taquin.md](05-donjon-taquin.md) |
| 8 | Jardin lent | #34 Récupérer pendant le fonctionnement | [08-jardin-lent.md](08-jardin-lent.md) |
| 10 | Fantômes | #34 Réutiliser ce qui a déjà servi | [10-fantomes.md](10-fantomes.md) |

## Contraintes communes

- HTML + JS + Canvas, sans framework obligatoire, une page par jeu, hébergée sur GitHub Pages (HTTPS).
- PWA : `manifest.json` + service worker pour jouer hors ligne et en plein écran (« Ajouter à l'écran d'accueil »).
- Sauvegarde : `localStorage` (ou IndexedDB si les données grossissent).
- iPhone : pas d'API Vibration sur Safari iOS, donc le retour passe par le son et le visuel. Le son ne démarre qu'après un premier tap (règle d'iOS).
- Pas de serveur : le « hasard du jour » vient d'une graine tirée de la date (`AAAA-MM-JJ`) passée dans un générateur pseudo-aléatoire (par ex. mulberry32).
- Une main : toutes les commandes tiennent dans le tiers bas de l'écran, à portée du pouce.

## Méthode de test

Prototype du cœur du jeu en une soirée, sans graphismes. Si j'y rejoue spontanément 5 fois d'affilée, l'idée tient.
