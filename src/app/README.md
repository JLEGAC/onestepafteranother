# Organisation de l’application

`src/app.js` démarre l’application, charge l’espace de travail, gère les routes et assemble les contrôleurs ci-dessous.

| Fichier | Responsabilité |
| --- | --- |
| `interactions.js` | Relie les clics et les formulaires aux actions. |
| `planning.js` | Micro-actions, réserve, glisser-déposer, planification et bilan du Cap Hebdo. |
| `identities.js` | Identités, piliers, étapes et formulaires de vision. |
| `engagement.js` | Habitudes, défis, capsules, outils et livre de victoires. |
| `backup.js` | Export, import, fusion, restauration par fichier et réinitialisation. |
| `rewards.js` | Réussites, annonces, sélection d’ambiance et aperçu testeur. |
| `reward-feedback.js` | Présente les points gagnés et les annonces de réussites. |

Les contrôleurs lisent l’espace actif via `context.state` : une restauration peut remplacer cet objet pendant que l’application reste ouverte. Les règles de domaine et les vues restent dans leurs modules existants. Les seuils de récompense se règlent toujours dans [recompenses.json](../data/recompenses.json).

Le build conserve `src/app.js` comme point d’entrée et regroupe le JavaScript dans un seul fichier publié.
