# Vérifier la prochaine version

## Observer les usages

Faire essayer ces tâches sans indiquer quels boutons utiliser. Relever si la personne termine seule, quand elle hésite et ce qu'elle pense avoir enregistré.

| Situation | Tâche |
| --- | --- |
| Premier soir | Noter « Marcher dix minutes » et trouver comment le prévoir demain. |
| Retour après une pause | Reprendre une action en retard et en écarter une autre. |
| Espace déjà rempli | Retrouver un objectif à partir d'un mot, puis retrouver un élément archivé. |

## Sur Android

Sur un téléphone réel, tester Chrome et la PWA installée : premier lancement, retour depuis une fenêtre, raccourcis, espace chargé, démarrage hors ligne et notification de victoire. Refaire le parcours avec TalkBack, le texte agrandi et sans glisser-déposer. Pour une mesure de performances, comparer plusieurs ouvertures avec un profil neuf et un réseau lent, puis mesurer la réactivité d'un planning rempli.

## Sauvegardes et isolation

Tester l'export, la réimportation et la restauration Dropbox avec un compte dédié. Les tests réseau simulés ne remplacent pas cet essai. La politique de sécurité du contenu est appliquée au build et limite les scripts et destinations réseau. Elle ne sépare pas les applications servies sur un même hôte.

Avant de déplacer la production vers un domaine dédié : faire exporter les espaces depuis l'ancienne adresse, configurer la nouvelle URI de retour Dropbox et tester la reconnexion, puis faire importer les sauvegardes. Les données liées à l'ancienne origine ne sont pas transférées par une redirection. Ne pas modifier le domaine de production avant d'avoir préparé ce parcours.

## Ajouter une récompense interactive

- Place le module dans `src/rewards/modules/<identifiant>/index.js`, puis inscris son identifiant, son icône, son niveau et sa fonction de montage dans `src/rewards/rewards.js`.
- Ajoute ses libellés dans les dictionnaires d’interface et ses styles, préfixés par le nom de la récompense, dans `styles.css`.
- Monte l’activité dans le conteneur fourni et renvoie une fonction de nettoyage. Elle doit libérer les écouteurs, temporisations et animations. Le module ne reçoit pas l’état de progression.
- Les modules importés sont inclus dans le bundle de la version et disponibles hors connexion après sa mise en cache. Vérifie le lancement normal et l’aperçu testeur : pour ce dernier, ouvre **Paramètres** et appuie 20 fois sur **Forêt** sous le choix d’ambiance.
