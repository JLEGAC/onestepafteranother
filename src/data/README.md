# Régler les récompenses
Dans [recompenses.json](recompenses.json), change le nombre associé à une ambiance ou à une expérience pour déplacer son niveau de déblocage. Garde **Forêt** au niveau 1 pour l’accès au mode testeur. Les identifiants sont stables, même si les noms affichés changent. L’ambiance déjà sélectionnée reste utilisable après une hausse de son seuil, tant que la personne en garde la sélection ou qu’elle atteint le nouveau niveau.

Pour retirer temporairement un élément du catalogue, remplace son nombre par `{"niveau": 10, "actif": false}` (adapte le niveau). La règle vaut pour les sections `ambiances` et `experiences`. Forêt reste disponible au niveau 1.
## Réussites
Dans `badges`, les seuils modifiables sont dans `condition.nombre`. Pour masquer une réussite sans effacer son obtention, ajoute `"actif": false`. Pour ajouter un palier, donne-lui un identifiant unique, choisis une famille existante et ajoute ses libellés `rewards.badge.<id>` et `rewards.desc.<id>` aux dictionnaires d’interface. `{1}` dans la description affiche le seuil. Monter un seuil ne retire pas les réussites déjà acquises. Les badges historiques de `gamification.js` gardent leurs règles et ces nouvelles réussites ne rapportent pas d’XP.

| Type de condition | Ce que l’application compte |
| --- | --- |
| `niveau`, `identites`, `habitudes`, `actions`, `validations`, `caps`, `victoires` | Niveau atteint ; identités ou habitudes créées (y compris les éléments supprimés après la mise à jour) ; micro-actions terminées ; validations d’habitudes au total ; Caps clôturés ; victoires notées. |
| `vision`, `planification` | Première vision renseignée, première action placée à une date. Seuil 1. |
| `caps-prepares` | Semaines où tu as défini un objectif, placé une action dans ton Cap ou réalisé le bilan. Une semaine compte une seule fois. |
| `visite`, `lexique`, `dropbox`, `export`, `personnalisation`, `spirograph`, `outil`, `livre`, `bug`, `idee` | Actions ponctuelles, seuil 1. Pour les deux contributions, seul le clic d’ouverture compte. |

## Easter eggs
Le champ `secret` laisse apparaître l’icône, le titre et l’état de découverte. La condition reste masquée dans l’interface, même une fois la réussite obtenue ou en mode testeur. Le JSON reste lisible par qui consulte le dépôt.

- `heure` : ouverture entre `debut` (inclus) et `fin` (exclue), en heure locale. Une plage peut traverser minuit.
- `ambiances`, `rosaces`, `definitions` : nombre de choix distincts. Les aperçus du mode testeur ne comptent pas.
- `espaces` : visite de toutes les routes de `valeurs` ; garde les identifiants techniques dans la liste.
- `pause` : nombre de jours entiers entre deux ouvertures enregistrées, à partir de la mise à jour.

Les jalons anciens calculables à partir des données existantes sont reconnus sans inventer de date. Une ancienne interaction pas enregistrée devra être refaite. Les événements et les réussites sont conservés dans les sauvegardes. Une condition entièrement nouvelle exige du code.

Après un changement, lance `npm run check`, `npm test` et `npm run build` depuis la racine.
