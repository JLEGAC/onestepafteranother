# Version 0.7.0 — synchronisation et identités

Base : branche main, f8487bbf6e4e799d8db0525fb7de6af8b0492845.
Décompresser l’archive et placer son contenu à la racine du dépôt en conservant .github.
Le workflow existant construit la PWA. Pour vérifier localement : npm ci, npm run check, npm test, npm run build, puis npm run test:browser avec Chromium Playwright installé.

## Avant la mise à jour

1. Si les deux appareils affichent des données différentes, exporter les deux espaces séparément (Paramètres → Mes données). Identifier les fichiers PC et téléphone. Conserver aussi une copie du fichier pas-a-pas-latest.json de Dropbox si disponible.
2. Mettre à jour les deux appareils avant de poursuivre les modifications. Fermer les onglets restés sur une ancienne version.
3. Vérifier le compte et le stockage actif. Au démarrage, au retour au premier plan, à la reconnexion ou après une sauvegarde, la PWA compare les révisions. Une saisie ouverte reporte l’application d’une version distante. L’indicateur nuage donne accès à la dernière synchronisation et à la relance.

## Si les objectifs sont toujours différents

Dans Paramètres → Dropbox → Restaurer depuis Dropbox, choisir le fichier le plus récent, comparer les nombres d’objectifs et privilégier la fusion après vérification. La fusion manuelle peut réintroduire des éléments supprimés. Annuler en cas de doute. Si aucun fichier ne contient un objectif, la synchronisation ne peut pas le recréer. Examiner les autres versions Dropbox et les deux exports.

Une copie locale est créée dans IndexedDB sur l’appareil avant application automatique de changements distants. La dernière est accessible par Paramètres → Restaurer la dernière copie locale. La restauration manuelle crée également une copie sur Dropbox dans Backups. La base de comparaison reste locale. Si l’ancienne révision est introuvable ou si les deux appareils changent le même ensemble de données liées, la synchronisation s’arrête pour comparaison manuelle. Aucune synchronisation en continu lorsque l’application est fermée.

## Test sur les deux appareils

- Créer un objectif de test sur le téléphone. Attendre « Synchronisé ». Revenir sur le PC, synchroniser puis retrouver l’objectif sans filtre de pilier.
- Modifier la vision sur PC. Attendre la confirmation puis revenir sur le téléphone et vérifier que la vision et l’objectif sont présents.
- Si une erreur est affichée, conserver le message et les exports séparés. Ne pas remplacer un espace complet pour tester.

## Identités

Le titre ouvre ou replie un seul niveau. Le crayon ouvre le formulaire. Ajouter plusieurs étapes ou actions avec le bouton ou Entrée dans le dernier intitulé ajouté. Les dépendances sont facultatives et multiples. Le cadenas présente les prérequis. Une étape peut contenir des actions et un niveau de sous-étapes. Le compteur concerne les enfants directs actifs. L’option de clôture sans XP retire les actions restantes du suivi sans les créditer comme réalisées. Une action requise par une autre branche ne peut pas être abandonnée en laissant un lien invalide.

## Vérifications

Tests de fusion avec API Dropbox simulée, aucune connexion à un compte personnel. Tests navigateur sur Chromium avec format mobile et bureau, sans dispositif Android physique.
