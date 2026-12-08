# Terminer la configuration

## 1. GitHub Pages
Remplacer `index.html` et `scripts/build.mjs`, ajouter `presentation.html` et `confidentialite.html` à la racine du dépôt. Attendre le succès du déploiement GitHub Pages. Les pages sont publiques, sans connexion, et intégrées au cache de chaque version.

Avant publication publique, relire la politique : identité et contact de Jérémy Le Gac repris du projet. Vérifier les durées effectives des journaux/sauvegardes et les garanties de transfert auprès des prestataires ; la page ne promet pas de délai non vérifié. Cette notice doit rester cohérente avec l’exploitation réelle.

Dans les paramètres Pages, sélectionner GitHub Actions. Le workflow construit le site, lance les contrôles puis publie le dossier `_site`.
