# Langues de l'application

La langue source est le français. Le sélecteur du Profil mémorise uniquement le choix de cet appareil (`auto`, `fr`, `en`). Avec cette version, la sélection « English » est conservée mais tout reste en français, y compris les dates et le lexique. La préférence ne fait pas partie des exports ou des sauvegardes cloud.

## Ajouter l'anglais, puis éventuellement le portugais

1. Copier le dossier `fr/` dans `en/` (ou `pt/`).
2. Dans **interface.json**, traduire les valeurs. Garder les clés stables, même si le texte français change. Les paramètres `{1}`, `{2}`… représentent des valeurs dynamiques : on peut les déplacer, mais il faut les conserver. Les identifiants commençant par `symbols.icon.` correspondent au caractère Unicode ; traduire ses mots-clés uniquement.
3. Dans **exemples-visite.json**, traduire titres, descriptions, exemples et moments de la semaine. Garder les `id`, les clés JSON et les codes d'usage `personnel` et `professionnel`. Les jours du scénario sont des exemples affichés, pas des dates de planification.
4. Dans **lexique.json**, traduire les textes et les synonymes de recherche. Garder les identifiants des rubriques et des termes et les références dans `voirAussi`.
5. Lancer `npm run check`, `npm test` et `npm run build`. Le build détecte les dossiers de langue et génère **languages.json**. Rien à modifier dans le JavaScript pour ajouter une langue. Ne pas publier de dossier provisoire avant de vouloir activer sa langue. Pour une traduction progressive, les clés manquantes retombent sur le français.
6. Le workflow Pages publie les catalogues et les inclut dans le précache. Après la mise à jour de la PWA, la nouvelle langue fonctionne également hors connexion. « Automatique » parcourt les langues préférées du navigateur dans l'ordre et retient la première disponible ; à défaut, le français.

Les contenus personnels restent tels que leurs auteurs les ont saisis. Une traduction ne doit jamais changer un identifiant utilisé par les routes, les sauvegardes, les scénarios ou les liens du lexique. Pour ajouter un nouveau scénario ou terme, commence par le fichier français : c'est lui qui fixe la liste et l'ordre.

[Modifier les exemples de visite](fr/README.md)
