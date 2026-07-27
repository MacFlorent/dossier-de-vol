# Persistance des dossiers de vol

## Contexte

Aujourd'hui, un `FlightDossier` en cours d'édition ne vit qu'en mémoire (`state.dossier` dans `App.tsx`). Fermer l'onglet ou revenir à l'accueil (`GO_HOME` / `CLOSE_DOSSIER`) le perd définitivement ; seule une action explicite d'export JSON (`downloadDossier`) permet de le conserver. `Aircraft` et les aérodromes, eux, sont déjà persistés en localStorage via `src/lib/storage.ts` et `src/lib/icao/aerodromeDb.ts`, avec un pattern stable : clé `<prefix>:<id>`, index des ids, migration inline à la lecture.

Ce document couvre uniquement la persistance des dossiers. La refonte de l'écran d'accueil (liste des vols récents, disambiguation à l'affichage) fait l'objet d'un document séparé.

## Objectif

Sauvegarder implicitement tout dossier ouvert ou créé, sans bouton de sauvegarde, sur le même modèle que les avions. L'export/import JSON explicite reste disponible en parallèle, inchangé, pour le partage et la sauvegarde externe.

## API de stockage (`src/lib/storage.ts`)

Quatre fonctions, calquées sur les fonctions équivalentes pour `Aircraft` :

- `listDossiers(): FlightDossier[]` — lit l'index des ids, charge et migre chaque dossier, trie par `updatedAt` décroissant.
- `getDossier(id: string): FlightDossier | null` — lit un dossier, applique `migrateDossier()` (la même fonction déjà utilisée par `loadDossierFromFile`, donc un seul chemin de migration pour les deux sources).
- `saveDossier(dossier: FlightDossier): void` — écrit `dossier:<id>` en localStorage et met à jour l'index des ids si absent.
- `deleteDossier(id: string): void` — supprime l'entrée et la retire de l'index.

Clés localStorage : `dossier-de-vol:dossier:<id>` et `dossier-de-vol:dossier:index`, en cohérence avec le préfixage existant (`dossier-de-vol:aircraft:*`).

## Identité

Le stockage et l'import JSON sont tous deux indexés sur `dossier.id` :
- `saveDossier` fait un upsert par id (comme `saveAircraft`), pas par nom.
- Importer un fichier dont l'`id` correspond à un dossier déjà en localStorage écrase ce dossier en place (rouvrir le même export = mise à jour). Si l'`id` est absent du fichier, un nouvel id est généré. Un `id` inconnu localement crée une nouvelle entrée.
- Deux dossiers peuvent partager le même `name` sans collision de stockage. La désambiguïsation à l'affichage (nom + date, éventuellement un fragment d'id en dernier recours) est traitée dans le document sur l'écran d'accueil.

## Câblage dans `App.tsx`

Un unique `useEffect` gardé sur `state.dossier` :

```ts
useEffect(() => {
  if (state.dossier) saveDossier(state.dossier)
}, [state.dossier])
```

C'est le seul point d'écriture : toute action qui modifie `state.dossier` (`OPEN_DOSSIER`, `UPDATE_DOSSIER`, et toute action future) déclenche automatiquement la sauvegarde, sans avoir à instrumenter chaque site d'appel individuellement. Pas de debounce — les écritures sont synchrones ; même sur les champs texte libres (notes de branche, libellés d'extras carburant) où l'autosave se déclenche à chaque frappe, un dossier sérialisé reste de l'ordre de quelques Ko, donc le coût est négligeable.

Un dossier ouvert depuis un fichier JSON (`loadDossierFromFile`) suit le même chemin : dès qu'il devient `state.dossier`, il est persisté comme n'importe quel autre dossier.

`downloadDossier` (export explicite) n'est pas modifié par ce changement.

## Gestion d'erreurs

Aucune gestion nouvelle : lecture/parsing best-effort, sans try/catch, en cohérence avec le reste de `storage.ts` (`getAircraft`, `getAerodromeDb`). Ne pas introduire un pattern de robustesse différent pour une seule entité.

## Tests

- `storage.test.ts` / `storage.migration.test.ts` : aller-retour `saveDossier`/`getDossier`, tri de `listDossiers` par `updatedAt`, application de la migration à la lecture, `deleteDossier`.
- Nouveau `App.test.tsx` (n'existe pas encore) : ouvrir un dossier le persiste ; le modifier persiste la mise à jour. Couvre le point de câblage unique de l'effet.

## Hors périmètre

- Écran d'accueil / liste des vols récents / disambiguation à l'affichage → document séparé.
- Compatibilité avec d'anciens modèles de données non nécessaire (application en cours de construction).
