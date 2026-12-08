<a href="README.en.md"><img src="docs/images/flag-gb.svg" width="24" height="16" alt=""> English version</a>

# Un pas après l'autre

**Et si ton prochain grand changement commençait par un tout petit pas ?**

Tu as des envies, des projets ou des habitudes que tu aimerais faire avancer, mais tu ne sais pas toujours par où commencer ? **Un pas après l'autre** t'aide à clarifier ce qui compte pour toi et à le transformer en actions concrètes, à ton rythme.

👉 **[Essayer l'application](https://jlegac.github.io/onestepafteranother/)**  
📖 **[Consulter le guide d'utilisation](https://github.com/JLEGAC/onestepafteranother/wiki)**

## Ton chemin, un pas à la fois

1. **Imagine ta direction** : décris ta vision et ce qui compte pour toi.
2. **Donne-lui une forme** : crée des identités et organise-les en piliers. Dans chaque pilier, ouvre un objectif pour voir ses étapes.
3. **Choisis un petit pas** : découpe ce que tu veux accomplir en micro-actions réalisables.
4. **Prépare ta semaine** : place les actions qui comptent dans ton **Cap Hebdo**.
5. **Observe ton chemin** : suis tes habitudes, note tes victoires et prends le temps de faire le point.

> Par exemple : « Je prends soin de mon énergie » → « Bouger régulièrement » → « Marcher 10 minutes mercredi après le déjeuner ».

Tu peux commencer simplement, modifier ton parcours et y revenir quand tu le souhaites. Une visite guidée et un lexique sont disponibles dans **Paramètres → Aide et découverte**.

## Un espace qui t'appartient

- **Sur téléphone et ordinateur** : utilise l'application dans ton navigateur ou installe-la si celui-ci le propose.
- **Sans compte obligatoire** : commence directement en mode local.
- **Hors connexion** : après un premier chargement en ligne, les fonctions locales restent accessibles.
- **À ton image** : personnalise tes identités, piliers, étapes et habitudes avec des émojis ou des symboles recolorables.
- **Avec tes données sous la main** : exporte une sauvegarde JSON ou conserve une copie dans ton Dropbox.

[Installer l'application](https://jlegac.github.io/onestepafteranother/?installer=1) · [Lire la politique de confidentialité](https://jlegac.github.io/onestepafteranother/confidentialite.html)

## À l'origine du projet

Un grand merci à ma femme, **Délia Le Gac**, qui est à l'origine de ce projet. Son idée : aider chacun à trouver ce qui compte pour lui et à avancer à son rythme, par de petits pas concrets.

Découvre ses articles, ses livres et ses outils sur [unpasapreslautre.fr](https://unpasapreslautre.fr/).

## Fais-nous ton retour

Tu as essayé l'application ? Ton expérience peut nous aider à la faire évoluer. Et si elle peut aider quelqu'un autour de toi, partage-lui [le lien vers l'application](https://jlegac.github.io/onestepafteranother/).

[🐛 Signaler un bug](https://github.com/JLEGAC/onestepafteranother/issues/new?template=bug.yml) · [💡 Proposer une amélioration](https://github.com/JLEGAC/onestepafteranother/issues/new?template=enhancement.yml) · [📖 Guide d'utilisation](https://github.com/JLEGAC/onestepafteranother/wiki)

Pour proposer un changement, consulte le [guide de contribution](CONTRIBUTING.md). Pour signaler une faille de sécurité, utilise le [contact privé](SECURITY.md).

## Développement local

Avec Node.js 24 :

```bash
npm ci
npm run check
npm test
npm run build
python3 -m http.server 4173 --directory _site
```

Ouvre [localhost:4173](http://localhost:4173). Le build produit le service worker et ses fichiers de cache dans `_site/`.

Pour les tests navigateur, après le build :

```bash
npx playwright install --with-deps chromium
npm run test:browser
```

- [Mise en ligne sur GitHub Pages](docs/MISE_EN_LIGNE.md)
- [Notice utilisateur](https://github.com/JLEGAC/onestepafteranother/wiki)
- [Audit et validation](docs/AUDIT_ET_VALIDATION.md)
- [Modifier les exemples de visite](src/locales/fr/README.md)
- [Ajouter une langue avec des fichiers JSON](src/locales/README.md)

Le mode local permet de développer sans configurer de service cloud. Ne place jamais de clé secrète ou de jeton d'accès dans `src/cloud/config.js` ou dans le dépôt. Le choix de langue dans **Paramètres → Langue** est propre à l'appareil.

## Publication

Un push sur `main` ou un lancement manuel démarre trois jobs indépendants : contrôles locaux, tests Chromium et production des captures. Le déploiement attend leur réussite et publie l'artefact final. Un nouveau lancement annule le précédent.

## Vie du projet

[Code de conduite](CODE_OF_CONDUCT.md) · [Sécurité](SECURITY.md) · [Conditions de réutilisation](LICENSE.md)

## Interface

Depuis **Accueil**, « Noter un petit pas » permet de garder ou planifier une action avant de lui attribuer une identité. **Plus** regroupe la réserve, les outils, la recherche et les archives. Sous **Paramètres → Ambiance**, Sous-bois nocturne et Encre douce sont sombres ; Papier doux et Horizon bleu suivent le réglage clair ou sombre.

Voir [le protocole de validation produit et mobile](docs/VALIDATION_PRODUIT.md).
