# Accueil et coquille du dossier — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** Passer l'accueil et la coquille du dossier dans la nouvelle structure (étape 2.3 du design). Cela comprend :
- les types du dossier dans `src/types/dossier.ts`, avec factory et garde de forme ;
- un store IndexedDB `dossiers`, un repository et des hooks TanStack Query ;
- l'accueil dans `features/home/` (liste, création, import/export, duplication, suppression) ;
- la coquille du dossier dans `features/dossier/` : chargement par l'URL, sauvegarde implicite par mutation, en-tête séparé de la barre de l'app.

À la fin, `src/lib/storage.ts`, `src/lib/dossierTransforms.ts` et `src/screens/` n'existent plus.

**Architecture :** On suit le schéma d'Aircraft et d'Aérodromes :
1. types et fonctions ;
2. données ;
3. fichier d'échange ;
4. écran d'accueil ;
5. en-tête ;
6. route du dossier sur les hooks.

Les **onglets** (Vols, Carbu, M&C, Perf, impression) ne sont pas migrés ici. Ils changent seulement leurs chemins d'import, mécaniquement.

**Tech Stack :** React 19, TypeScript 6, TanStack Query 5, React Router 7 (`createHashRouter`), idb 8 + fake-indexeddb, Vitest 5 + Testing Library.

**Spec :** `docs/superpowers/specs/2026-12-01-project-structure-design.md`, en particulier :
- « Types et classes » : `types/dossier.ts`, l'état d'écran quitte `types/` ;
- « Données » : export/import en `version: 2` ;
- « Navigation » : dossier chargé par son id, sauvegarde implicite par mutation ;
- « Ordre de migration », étape 2.3.

Conventions : `docs/conventions.md`. Features de référence : `src/features/aircraft/` et `src/features/aerodromes/`.

## Global Constraints

- Branche `refactor/dossier-shell`. Avant chaque commit, `git branch --show-current` doit afficher `refactor/dossier-shell`. Les sous-agents préfixent chaque commande par `cd "D:/Projects/React/dossier-de-vol" &&`, avec la lettre de lecteur **en majuscule** : sinon Vitest échoue avec « reading 'config' ».
- Après chaque tâche : `npm run lint`, `npm run typecheck`, `npx vitest run` et `npm run build` passent.
- `src/lib/aviation/` et les panneaux des onglets (`features/branches`, `fuel`, `wb`, `perf`, `dossier/DossierPrintSheet.tsx`) ne changent **que leurs imports**. Pas de renommage de champ ni de changement de comportement : ils viennent avec la migration de chaque onglet.
- Imports via `@/`. Imports directs, sans barrel ; seule exception : `@/lib/database`.
- Tests dans l'arbre miroir `src/__tests__/` : par exemple `src/features/home/HomeScreen.tsx` → `src/__tests__/features/home/HomeScreen.test.tsx`. Un fichier déplacé = son test déplacé.
- Textes de l'interface en français.
- Pas de compatibilité avec les anciennes données : les dossiers en localStorage et les fichiers de dossier sans `version: 2` ne sont pas repris. L'utilisateur l'a validé le 2026-12-05 : l'app n'a jamais vraiment servi.
- Ne jamais modifier une migration IndexedDB déjà publiée sur `master` (v1 à v3). La v4 de ce plan n'est pas publiée tant que la branche n'est pas mergée.
- Commits conventionnels. Push et PR seulement **après confirmation de l'utilisateur**.

## Décisions prises dans ce plan (à valider à la relecture)

1. **Types déplacés tels quels.** Les types du dossier passent de `src/types/index.ts` à `src/types/dossier.ts`, sans renommage de champ (`headingMag`, `toda`, `windKt`…). `Wind` y va aussi : il n'est partagé qu'à l'intérieur du dossier.
   - Ce qui reste dans `types/index.ts` : seulement `WBResult` et `PerfConditions`. Ce sont des résultats de calcul, qui partiront avec leur onglet.
   - `DossierTab` va dans `features/dossier/tabs.ts`. `Screen` est supprimé.

   *Pourquoi :* renommer les champs des onglets maintenant mélangerait deux migrations. Chaque onglet renommera ses champs en migrant, **sans convertir les dossiers enregistrés** : l'utilisateur ne créera de vrais dossiers qu'une fois la refonte terminée (validé le 2026-12-05). Un dossier dont la forme ne correspond plus est simplement ignoré (décision 2).
2. **Garde de forme `isDossier` à profondeur limitée.** Elle vérifie :
   - les champs racine ;
   - l'avion (`isAircraft` plus `snapshotAt`) ;
   - que `branches` est un tableau d'objets avec `id`, `label`, et `aerodromes`/`segments` en tableaux ;
   - que `fuelInputs`, `loading` et `perfInputs` sont des objets ;
   - que `perfExtraAerodromes` est un tableau de chaînes.

   Le repository **ignore** un dossier enregistré qui échoue à `isDossier` : `list` l'écarte, `get` renvoie `undefined`, comme l'actuel `getDossier`. Quand un onglet renforce la garde en migrant, les dossiers à l'ancienne forme disparaissent donc d'eux-mêmes, sans code de migration.

   Chaque onglet approfondira la vérification de ses sous-objets en migrant.
3. **Le dossier ouvert vit dans un état local, enregistré à chaque modification.**
   - La route charge le dossier une fois via `useDossier(id)`, puis monte `DossierEditor` avec `key={id}`.
   - Chaque modification met à jour l'état local puis appelle `useSaveDossier().mutate(d)`.
   - La mutation met à jour le cache de détail (`setQueryData`) au lieu de l'invalider. Sinon une relecture pourrait écraser une frappe en cours.

   *Pourquoi :* les onglets modifient le dossier à chaque frappe. IndexedDB exécute les écritures d'un même store dans l'ordre : la dernière gagne. Une erreur d'écriture remonte au bandeau global.
4. **Import d'un fichier de dossier :** si un dossier de même id existe déjà, le dossier importé reçoit un **nouvel id**. Aucun dossier n'est écrasé. Aujourd'hui, l'import écrase silencieusement le dossier existant.
5. **En-tête séparé de la barre de l'app.**
   - `AppChrome` va dans `src/app/AppChrome.tsx` et ne garde que la barre du haut : logo, « Avions », « Aérodromes », « ← Accueil ».
   - Le bloc du dossier (nom, date, avion, « Changer », synthèse, Imprimer/JSON, onglets desktop et mobile) devient `features/dossier/DossierHeader.tsx`.
   - `ChangeAircraftModal` passe de `components/ui/` à `features/dossier/` : il importait des hooks de feature, ce que `components/ui/` ne doit pas faire (point reporté de la migration Aircraft).
6. **Anciennes clés localStorage supprimées au démarrage :** `dossier-de-vol:dossiers:index` et toutes les clés `dossier-de-vol:dossier:*`, comme pour les aérodromes.

## Review Focus

1. **Recharger la page juste après une modification** (nom, branche) : la modification est là. → test de la tâche 6.
2. **Modifications rapides successives** (frappe dans le nom) : la base garde la dernière, pas une précédente. → test de la tâche 6.
3. **Adresse d'un dossier inexistant** : « Dossier introuvable » s'affiche, et seulement une fois le chargement fini, sans clignotement pendant le chargement. → test de la tâche 6.
4. **Importer deux fois le même fichier** : deux dossiers, aucun écrasement. Un ancien fichier sans `version` est refusé avec un message. → tests des tâches 3 et 4.
5. **Dupliquer puis modifier la copie** : l'original reste inchangé en base. → test de la tâche 4.

---

### Task 1 : Types du dossier, factory, garde et fonctions

**Files :**
- Create : `src/types/dossier.ts`, `src/lib/dossier.ts`, `src/__tests__/fixtures/dossier.ts`
- Modify :
  - `src/types/index.ts` : ne garde que `WBResult`, `PerfConditions`, `DossierTab` et `Screen`, ces deux derniers jusqu'aux tâches 5 et 6 ;
  - tous les importeurs des types déplacés (liste par `grep -rn "from '\(\.\./\)*types'\|from '@/types'" src`), qui passent à `@/types/dossier`.
- Delete : `src/lib/dossierTransforms.ts` et `src/__tests__/lib/dossierTransforms.test.ts`, dont les tests passent dans `src/__tests__/lib/dossier.test.ts`.
- Test : `src/__tests__/types/dossier.test.ts`, `src/__tests__/lib/dossier.test.ts`

**Interfaces :**
- Produces (`@/types/dossier`) : `AircraftSnapshot`, `FlightAerodrome`, `Wind`, `FlightSegmentRole`, `FlightSegment`, `FlightBranch`, `FuelExtra`, `FuelInputs`, `StationLoading`, `TerrainPerfInputs`, `FlightDossier`. Leurs champs sont identiques à ceux d'aujourd'hui. Plus :
  ```ts
  const DossierFactory: { create(aircraft: Aircraft, now: Date): FlightDossier }  // = l'actuel createNewDossier
  ```
- Produces (`@/lib/dossier`) :
  - `isDossier(value: unknown): value is FlightDossier` (décision 2) ;
  - `applyAircraftChange(dossier, aircraft): FlightDossier`, déplacé sans changement ;
  - `duplicateDossier(dossier: FlightDossier, now: Date): FlightDossier` : nouvel id, nom suivi de « (copie) », `createdAt`/`updatedAt` = `now`.
- Produces (fixture) : `makeDossier(overrides?: Partial<FlightDossier>): FlightDossier`, construit par `DossierFactory.create(makeAircraft(), new Date('2026-12-05T10:00:00Z'))`.

- [ ] **Step 1 : Tests**
  - `create` : une branche « Aller » avec un segment « Vol », `fuelInputs` indexé par l'id de la branche, `loading` à 0 pour chaque station, nom `« <libellé avion> 2026-12-05 »`. Ce sont les tests actuels de `createNewDossier`.
  - `isDossier(makeDossier())` → `true`.
  - `isDossier` → `false` pour :
    - un avion à l'ancien format ;
    - `snapshotAt` absent ;
    - `branches` absent ;
    - une branche sans `segments` ;
    - `perfExtraAerodromes` contenant un nombre ;
    - `null`.
  - `duplicateDossier` : id différent, nom suffixé, original non modifié.
  - Les tests actuels d'`applyAircraftChange`, inchangés.
- [ ] **Step 2 : Vérifier qu'ils échouent, puis implémenter et mettre à jour les imports.**
- [ ] **Step 3 : Vérifier** : lint, typecheck, tests et build au vert.
- [ ] **Step 4 : Commit** : `feat(dossier): dossier types, factory, shape guard and helpers`

---

### Task 2 : Données — store, repository, hooks

**Files :**
- Modify : `src/lib/database/schema.ts`, `migrations.ts`, `index.ts` ; `src/__tests__/lib/database/database.test.ts` (version attendue 4)
- Create : `src/lib/database/dossierRepository.ts`, `src/features/dossier/queries.ts`
- Test : `src/__tests__/lib/database/dossierRepository.test.ts`, `src/__tests__/lib/database/migrations.test.ts` (ajout v4), `src/__tests__/features/dossier/queries.test.tsx`

**Interfaces :**
- Consumes : tâche 1.
- Produces :
  - schéma : `dossiers: { key: string; value: FlightDossier }`. La migration v4 fait `createObjectStore('dossiers', { keyPath: 'id' })`.
  - `class DossierRepository { constructor(database: DdvDatabase); list(): Promise<FlightDossier[]>; get(id: string): Promise<FlightDossier | undefined>; save(d: FlightDossier): Promise<FlightDossier>; delete(id: string): Promise<void> }`
    - `list` est trié par `updatedAt` décroissant ;
    - `list` écarte et `get` ignore (`undefined`) un dossier enregistré qui échoue à `isDossier` (décision 2) ;
    - `save` ne touche pas à `updatedAt`.
  - `@/lib/database` exporte en plus `dossierRepository` et `DossierRepository`.
  - `@/features/dossier/queries` :
    - `dossierKeys = { all: ['dossiers'] as const, detail: (id: string) => ['dossiers', id] as const }` ;
    - `useDossierList()` ;
    - `useDossier(id)` : `data` vaut `FlightDossier | null`, `null` si le dossier est absent ;
    - `useSaveDossier()` : `setQueryData(detail(id), saved)`, puis invalide `dossierKeys.all` **sans** relire le détail (`exact`, ou un prédicat qui exclut les détails) ;
    - `useDeleteDossier()` : retire le détail du cache et invalide la liste.

- [ ] **Step 1 : Tests**
  - Migration v4 : une base v3 qui contient un avion passe en v4 ; l'avion est conservé et le store `dossiers` est vide.
  - Repository :
    - `save` puis `get` donne le même dossier ;
    - `list` est trié par `updatedAt` décroissant (3 dossiers) ;
    - `delete` le retire ;
    - un objet à l'ancienne forme écrit directement dans le store (sans `branches`) n'apparaît ni dans `list` ni par `get`.
  - Hooks :
    - `useDossier('inconnu')` → `null` ;
    - après `useSaveDossier`, `useDossierList` contient le dossier, et `useDossier(id)` donne la version enregistrée sans nouvelle lecture en base (espion sur `dossierRepository.get` : un seul appel).
- [ ] **Step 2 : Vérifier qu'ils échouent, puis implémenter.**
- [ ] **Step 3 : Vérifier** : lint, typecheck, tests et build au vert.
- [ ] **Step 4 : Commit** : `feat(dossier): IndexedDB dossier store, repository and hooks`

---

### Task 3 : Fichier de dossier (export / import)

**Files :**
- Create : `src/features/dossier/dossierFile.ts`
- Test : `src/__tests__/features/dossier/dossierFile.test.ts`

**Interfaces :**
- Consumes : tâche 1 (`isDossier`).
- Produces :
  - `DOSSIER_FILE_VERSION = 2` ;
  - `serializeDossier(d: FlightDossier): string` produit `{ version: 2, dossier }`, indenté de 2 ;
  - `dossierFileName(d: FlightDossier): string` : `dossier-de-vol-<nom, caractères hors [a-zA-Z0-9-] remplacés par _>-<date>.json`, comme aujourd'hui ;
  - `class DossierFileError extends Error` ;
  - `parseDossierFile(text: string): FlightDossier`, avec ces messages :
    - JSON malformé → « Fichier invalide — JSON malformé » ;
    - `version !== 2` → « Fichier de dossier d'un format non pris en charge (version attendue : 2) » ;
    - `dossier` qui échoue à `isDossier` → « Fichier de dossier invalide ».

- [ ] **Step 1 : Tests**
  - aller-retour `serializeDossier` → `parseDossierFile` ;
  - JSON tronqué → message JSON ;
  - dossier brut sans `version` (format actuel) → message de format ;
  - `version: 2` avec une branche sans `segments` → « Fichier de dossier invalide » ;
  - `dossierFileName` d'un dossier nommé « F-BPCT · DR400 » daté du 2026-12-05 → `dossier-de-vol-F-BPCT___DR400-2026-12-05.json`.
- [ ] **Step 2 : Vérifier qu'ils échouent, puis implémenter.**
- [ ] **Step 3 : Vérifier** : lint, typecheck, tests et build au vert.
- [ ] **Step 4 : Commit** : `feat(dossier): versioned dossier file format`

---

### Task 4 : Écran d'accueil

**Files :**
- Create : `src/features/home/HomeScreen.tsx`, qui remplace `src/screens/HomeScreen.tsx`
- Move : `src/features/dossier/NewDossierModal.tsx` → `src/features/home/NewDossierModal.tsx`, avec son test
- Modify : `src/app/routes.tsx` (`/` → nouvel écran)
- Delete : `src/screens/HomeScreen.tsx` ; `src/__tests__/screens/HomeScreen.test.tsx`, dont le contenu utile passe dans le nouveau test
- Test : `src/__tests__/features/home/HomeScreen.test.tsx`, `src/__tests__/features/home/NewDossierModal.test.tsx`

**Interfaces :**
- Consumes : tâches 1 à 3 ; `downloadJson` (`@/utils/downloadJson`) ; `useAircraftList`.

**Comportement :** l'écran reprend l'actuel (titre, recherche, cartes, identifiant court en cas de collision nom + date, « Aucun dossier… »). Les changements :
- les données viennent de `useDossierList()` ; « Chargement… » pendant la requête ;
- « + Nouveau dossier » → `DossierFactory.create(aircraft, new Date())`, `mutateAsync`, puis navigation vers `/dossier/<id>/branches` ;
- « Dupliquer » → `duplicateDossier`, enregistrement, puis ouverture de la copie ;
- « ↓ Exporter » → `downloadJson(dossierFileName(d), serializeDossier(d))` ;
- « ↑ Charger un json » :
  - les erreurs `DossierFileError` vont dans le bandeau rouge, toute autre erreur remonte ;
  - si l'id existe déjà, le dossier importé reçoit `crypto.randomUUID()` (décision 4) ;
  - après l'enregistrement, le dossier importé s'ouvre ;
- un clic sur une carte navigue sans réenregistrer.

- [ ] **Step 1 : Tests**, avec la base vidée par `resetDatabase()` et des dossiers enregistrés via le repository :
  - liste triée par date de modification, et la recherche filtre par nom ;
  - « + Nouveau dossier » → avion choisi → le dossier est en base et l'URL est `/dossier/<id>/branches` ;
  - « Dupliquer » → deux dossiers en base ; modifier la copie via le repository laisse l'original inchangé ;
  - supprimer avec confirmation → retiré ; avec annulation → conservé ;
  - importer deux fois le même fichier v2 → trois dossiers en base au total, ids distincts ;
  - importer un fichier sans `version` → bandeau rouge, rien d'enregistré ;
  - les tests actuels de `NewDossierModal`, déplacés.
- [ ] **Step 2 : Vérifier qu'ils échouent, puis implémenter.** Brancher la route et supprimer l'ancien écran.
- [ ] **Step 3 : Vérifier** : lint, typecheck, tests et build au vert. Les tests de `src/__tests__/App.test.tsx` qui lisaient le localStorage passent à la base. Ceux qui parlent du dossier ouvert restent sur l'ancienne route jusqu'à la tâche 6 : les adapter au strict nécessaire.
- [ ] **Step 4 : Commit** : `feat(home): home screen on IndexedDB with versioned import and export`

---

### Task 5 : Barre de l'app et en-tête du dossier

**Files :**
- Create :
  - `src/app/AppChrome.tsx`, qui remplace `src/components/AppChrome.tsx` ;
  - `src/features/dossier/DossierHeader.tsx` ;
  - `src/features/dossier/tabs.ts`.
- Move : `src/components/ui/ChangeAircraftModal.tsx` → `src/features/dossier/ChangeAircraftModal.tsx`, avec son test
- Modify :
  - `src/app/AppLayout.tsx` (plus de `screenFromPath` ni de `Screen`) ;
  - `src/app/DossierRoute.tsx` (utilise `AppChrome` + `DossierHeader`) ;
  - `src/types/index.ts` (supprimer `Screen` et `DossierTab`) ;
  - `src/screens/DossierScreen.tsx` (import de `DossierTab`).
- Delete : `src/components/AppChrome.tsx`, `src/__tests__/components/AppChrome.test.tsx`, dont les tests sont répartis entre les deux nouveaux fichiers de test
- Test : `src/__tests__/app/AppChrome.test.tsx`, `src/__tests__/features/dossier/DossierHeader.test.tsx`, `src/__tests__/features/dossier/ChangeAircraftModal.test.tsx`

**Interfaces :**
- `tabs.ts` : `type DossierTab = 'branches' | 'fuel' | 'wb' | 'perf'` ; `DOSSIER_TABS: readonly { key: DossierTab; label: string }[]`, avec les libellés Vols, Carbu, M&C, Perf ; `isDossierTab(v: string | undefined): v is DossierTab`.
- `AppChrome` : props `{ isHome: boolean; compact?: boolean }`. La navigation se fait par `useNavigate` à l'intérieur ; `useChromeNavigation` est supprimé. `compact` masque le sous-titre « préparation de vol VFR » et ajoute la bordure, comme aujourd'hui quand un dossier est ouvert.
- `DossierHeader` : props `{ dossier: FlightDossier; tab: DossierTab; onSetTab(t: DossierTab): void; onUpdate(d: FlightDossier): void; onDownload(): void }`.
  - Le renommage, le changement de date et le changement d'avion appellent `onUpdate`. Le nouveau `updatedAt` est calculé dans l'en-tête, et `applyAircraftChange` sert au changement d'avion.

**Comportement :** le rendu est identique à aujourd'hui, simplement réparti entre `AppChrome` et `DossierHeader`.

- [ ] **Step 1 : Tests** : ceux de l'actuel `AppChrome.test.tsx`, répartis entre les deux fichiers. Plus :
  - `AppChrome` avec `isHome` n'affiche pas « ← Accueil » ;
  - les boutons « Avions » et « Aérodromes » naviguent vers `/aircraft` et `/aerodromes`.
- [ ] **Step 2 : Vérifier qu'ils échouent, puis implémenter.**
- [ ] **Step 3 : Vérifier** : `grep -rn "screenFromPath\|useChromeNavigation\|components/AppChrome\|ui/ChangeAircraftModal" src` ne renvoie rien. Lint, typecheck, tests et build au vert.
- [ ] **Step 4 : Commit** : `refactor(dossier): split the app bar from the dossier header`

---

### Task 6 : Route du dossier sur les hooks, suppression de l'ancien stockage

**Files :**
- Create :
  - `src/features/dossier/DossierRoute.tsx`, qui remplace `src/app/DossierRoute.tsx` ;
  - `src/features/dossier/DossierScreen.tsx`, qui remplace `src/screens/DossierScreen.tsx`.
- Modify :
  - `src/app/routes.tsx` ;
  - `src/main.tsx` (anciennes clés localStorage, décision 6) ;
  - `src/__tests__/App.test.tsx`, `src/__tests__/app/routes.test.tsx` (le localStorage devient le repository).
- Delete :
  - `src/lib/storage.ts`, `src/__tests__/lib/storage.test.ts`, `src/__tests__/lib/storage.migration.test.ts` ;
  - `src/screens/` et `src/__tests__/screens/`, avec le test de `DossierScreen` déplacé dans `src/__tests__/features/dossier/` ;
  - `src/app/DossierRoute.tsx`.

**Interfaces :**
- Consumes : `useDossier`, `useSaveDossier` (tâche 2) ; `DossierHeader`, `isDossierTab` (tâche 5) ; `serializeDossier`, `dossierFileName` (tâche 3).
- `DossierRoute` :
  - `tab` invalide → redirection vers `branches` ;
  - pendant le chargement, « Chargement… », jamais « Dossier introuvable » ;
  - `null` → l'écran « Dossier introuvable » actuel ;
  - sinon `<DossierEditor key={id} initial={dossier} tab={tab} />` (décision 3) : état local, `onUpdate = d => { setDossier(d); save.mutate(d) }`.

- [ ] **Step 1 : Tests**
  - Les tests actuels de `routes.test.tsx` et `App.test.tsx` sur le dossier, avec des dossiers enregistrés via `dossierRepository`.
  - Renommer dans l'en-tête, démonter, puis remonter la route → le nouveau nom s'affiche et il est en base.
  - Deux renommages successifs sans attente → la base contient le second nom.
  - `/dossier/inconnu/branches` : « Dossier introuvable » apparaît après le chargement, et pas pendant (le repository est rendu lent par un `get` qui attend une promesse contrôlée par le test).
  - Changer d'onglet ne relit pas le dossier en base (espion sur `dossierRepository.get` : un appel).
- [ ] **Step 2 : Vérifier qu'ils échouent, puis implémenter.** Basculer la route, supprimer l'ancien stockage et ajouter le nettoyage dans `main.tsx`.
- [ ] **Step 3 : Vérifier**
  - `grep -rnE "lib/storage|dossierTransforms|src/screens|screens/|dossier-de-vol:dossier" src` ne renvoie que la ligne de nettoyage de `main.tsx`.
  - Lint, typecheck, tests et build au vert.
- [ ] **Step 4 : Vérification manuelle** (headless, navigateur vierge) :
  1. créer un avion depuis DR221 ;
  2. créer un dossier : l'URL est `/dossier/<id>/branches` ;
  3. renommer le dossier, ajouter LFPN au départ, recharger la page : le nom et LFPN sont toujours là ;
  4. revenir à l'accueil : le dossier est listé ;
  5. l'exporter, puis le réimporter : deux dossiers ;
  6. aucune erreur dans la console.
- [ ] **Step 5 : Commit** : `refactor(dossier): dossier route on the query hooks, legacy storage removed`

---

### Task 7 : Documentation

**Files :**
- Modify : `docs/conventions.md`, `CLAUDE.md`

- [ ] **Step 1 : `docs/conventions.md`**
  - Introduction : accueil et coquille du dossier migrés.
  - Section données : le motif « état local + mutation à chaque modification » pour un document édité en continu (décision 3), avec son pourquoi.
  - Tableau des routes : `/` → `features/home/HomeScreen`, `/dossier/:id/:tab` → `features/dossier/DossierRoute`.
- [ ] **Step 2 : `CLAUDE.md`** (« Refonte en cours ») : l'accueil et la coquille sont migrés, `src/lib/storage.ts` et `src/screens/` n'existent plus. Les onglets restent à migrer : chaque onglet renomme ses champs et renforce `isDossier` pour ses sous-objets, sans convertir les dossiers enregistrés (décisions 1 et 2).
- [ ] **Step 3 : Vérification finale** : `npm run lint && npm run typecheck && npx vitest run && npm run build && npm audit --audit-level=high`
- [ ] **Step 4 : Commit** : `docs: conventions and CLAUDE.md after the home and dossier shell migration`
- [ ] **Step 5 : Publication, après confirmation de l'utilisateur.**
  1. Push, puis PR vers `master`, avec un corps terminé par « 🤖 Generated with [Claude Code](https://claude.com/claude-code) ».
  2. Attendre que la CI passe.
  3. Après le merge, vérifier le déploiement et refaire la vérification manuelle de la tâche 6 sur le site publié.
