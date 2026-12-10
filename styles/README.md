# Ambiances et styles

Les couleurs modifiables se trouvent dans `ambiances.json`. Chaque ambiance porte un identifiant unique, un nom et ses palettes `light` et `dark` ; les ambiances uniquement sombres n'ont qu'une palette `dark`. Toutes les couleurs sont au format `#rrggbb`. La liste de variables doit être complète pour chaque mode.

Pour ajouter une ambiance : copier une entrée, changer son identifiant, son nom et ses couleurs, puis ajouter le même identifiant et son niveau dans `src/data/recompenses.json`. Le nom est utilisé tel quel, sauf si une clé `traduction` est renseignée. Les vignettes et la liste sont créées automatiquement.

Lancer `node scripts/ambiances.mjs --write` pour générer `04-ambiances.css`, puis `npm run check` et `npm test`. Le contrôle vérifie les champs et plusieurs couples selon WCAG 2 : 4,5:1 pour les textes et 3:1 pour les contours déclarés. Ces contrôles ne couvrent pas les images, dégradés, jeux, ni tous les états des interfaces : un contrôle navigateur reste nécessaire.

Ordre CSS : `01-base.css`, `02-composants.css`, `03-recompenses.css`, `04-ambiances.css`. `styles.css` les importe en développement. La construction les assemble dans le même ordre, les minifie et les intègre dans la page, avec les fichiers de styles inclus dans le cache de la release. Modifier `ambiances.json`, pas le fichier CSS généré.

## Examiner les couleurs encore présentes

La commande `python scripts/audit-couleurs.py` produit un résumé sans modifier le projet. Ajouter `--json` pour voir les fichiers, lignes et sélecteurs : `python scripts/audit-couleurs.py --json > audit-couleurs.json`.

Le rapport répertorie aussi les fonds transparents, ombres et dessins de jeux. Ils ne constituent pas tous des défauts ; le contexte, la cascade et le contraste effectif doivent être vérifiés. Les palettes comprennent aussi les couleurs des cases du calendrier, les créneaux, les niveaux d'effort et les icônes. Les couples correspondants sont vérifiés dans `scripts/ambiances.mjs`.
