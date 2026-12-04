# Migration de la fonctionnalité Aérodromes — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** Passer la base d'aérodromes dans la nouvelle structure (étape 2.2 du design). Cela comprend :
- un nouveau modèle `Aerodrome` ;
- un store IndexedDB amorcé une seule fois depuis `resources/aerodromes.json` ;
- un repository et des hooks TanStack Query ;
- l'écran « Base aérodromes » dans `features/aerodromes/`, avec son formulaire et l'import/export ;
- les onglets du dossier, qui lisent les aérodromes via les hooks au lieu de localStorage.

**Architecture :** On suit le même schéma que pour Aircraft, dont le code sert de référence :
1. types et helpers ajoutés à côté de l'ancien code ;
2. données (store, amorçage, repository, hooks) ;
3. écran ;
4. bascule des consommateurs du dossier.

Les aérodromes restent identifiés par leur code OACI, qui est leur clé naturelle (spec). Les dossiers continuent de les référencer par ce code.

**Tech Stack :** React 19, TypeScript 6, TanStack Query 5, idb 8 + fake-indexeddb, Vitest 5 + Testing Library, Leaflet (carte de l'onglet Vols).

**Spec :** `docs/superpowers/specs/2026-12-01-project-structure-design.md`, sections « Types et classes », « Données » (« La base d'aérodromes est amorcée depuis `resources/aerodromes.json` au premier lancement ») et « Ordre de migration », étape 2.2. Conventions : `docs/conventions.md`. Feature de référence : `src/features/aircraft/`.

## Global Constraints

- Branche `refactor/aerodromes`. Avant chaque commit, `git branch --show-current` doit afficher `refactor/aerodromes`. Les sous-agents préfixent chaque commande par `cd "D:/Projects/React/dossier-de-vol" &&`, avec la lettre de lecteur **en majuscule** : sinon Vitest échoue avec « reading 'config' ».
- Après chaque tâche : `npm run lint`, `npm run typecheck`, `npx vitest run` et `npm run build` passent.
- `src/lib/aviation/` n'est pas modifié. Les onglets du dossier ne changent que leur **source** d'aérodromes et les noms de champs. Leur comportement est migré plus tard.
- Une valeur inconnue est **absente**, jamais 0. Les sous-objets sont complets ou absents, comme pour Aircraft. Le formulaire n'invente aucune valeur par défaut.
- Toute grandeur numérique porte son unité dans son nom.
- Imports via `@/`. Imports directs, sans barrel ; seule exception : `@/lib/database`.
- Tests dans l'arbre miroir `src/__tests__/` : par exemple `src/features/aerodromes/x.tsx` → `src/__tests__/features/aerodromes/x.test.tsx`.
- Textes de l'interface en français.
- Pas de compatibilité avec les anciennes données (localStorage, export `version: 1`) : pas de code de migration.
- Ne jamais modifier une migration IndexedDB déjà publiée sur `master` (v1, v2). La v3 de ce plan n'est pas publiée tant que la branche n'est pas mergée ; la tâche 2 l'écrit en entier.
- Commits conventionnels. Push et PR seulement **après confirmation de l'utilisateur**.

## Décisions prises dans ce plan (à valider à la relecture)

1. **Modèle renommé et unités explicites.**
   - `StoredAerodrome` → `Aerodrome`, `RunwayInfo` → `Runway`, `FrequencyInfo` → `Frequency`.
   - `lat`/`lng` deviennent `position?: { latDeg, lonDeg }`.
   - `headingMag` → `headingMagDeg` ; `toda`/`lda` → `todaM`/`ldaM`.
   - `lengthFt` devient optionnel : 22 pistes de la base ont aujourd'hui `lengthFt: 0`, qui signifie « inconnue ».
   - `elevationFt` devient optionnel.
   - `frequencies` devient un tableau obligatoire (éventuellement vide).

   *Pourquoi :* ce sont les mêmes règles que pour Aircraft. Un aérodrome créé à la main depuis l'onglet Perf n'a pas de coordonnées connues : aujourd'hui il reçoit `lat: 0, lng: 0, elevationFt: 0`, donc un point dans le golfe de Guinée et une altitude fausse.
2. **Amorçage dans la migration v3.** La migration qui crée le store y écrit aussi les 1190 aérodromes de `resources/aerodromes.json`, dans la même transaction de mise à niveau.

   *Pourquoi :* une migration ne s'exécute qu'une fois par navigateur. L'amorçage se fait donc exactement une fois, de façon atomique, et un utilisateur qui supprime des aérodromes ne les voit pas revenir. Le JSON était déjà inclus dans le bundle principal (`main.tsx` l'importe aujourd'hui) : la taille ne change pas.
3. **Recherche par OACI côté écran via une `Map`.** `useAerodromeMap()` dérive une `Map<icao, Aerodrome>` de la liste mise en cache. On n'utilise pas une requête par aérodrome.

   *Pourquoi :* les onglets cherchent plusieurs aérodromes à chaque rendu, et la base entière (environ 1200 entrées) tient en mémoire.
4. **Code OACI normalisé** (espaces retirés, majuscules) à l'enregistrement, à la recherche et à l'import.
5. **Ancien format refusé.** Les aérodromes modifiés à la main dans localStorage ne sont pas repris, et un export `version: 1` est refusé avec un message. *Si tu as saisi des TODA/LDA ou des aérodromes que tu veux garder, dis-le avant l'exécution : on ajoutera un import de l'ancien format.*
6. **`findIcaoByCoords` est supprimé.** Rien ne l'utilise.

## Hors périmètre (noté pour la migration de l'onglet Perf)

- `PerfPanel` calcule `elevation = inputs.elevation ?? aero?.elevationFt ?? 0`. Une altitude inconnue y devient 0. On garde ce comportement ici ; il sera corrigé quand l'onglet Perf sera migré.

## Review Focus

1. **Premier lancement dans un navigateur vierge :** les 1190 aérodromes sont présents. Une deuxième ouverture n'amorce pas de nouveau. Une modification ou une suppression survit au rechargement. → tests de la tâche 2.
2. **Code OACI en minuscules ou avec des espaces** (`lfpn `) : trouvé à la recherche, enregistré `LFPN`, reconnu comme existant à l'import. → tests des tâches 1, 3 et 4.
3. **Aérodrome sans position** (créé à la main depuis l'onglet Perf) : absent de la carte de l'onglet Vols, sans plantage et sans marqueur en (0, 0). → test de la tâche 5.
4. **Champ vidé dans le formulaire** (longueur de piste, TODA, altitude) : enregistré absent, pas 0. Une piste sans identifiant ou sans QFU bloque l'enregistrement avec un message. → tests de la tâche 4.
5. **Dossier qui référence un OACI absent de la base** (supprimé) : les onglets affichent le code seul, sans plantage. L'onglet Perf permet toujours la saisie rapide. → test de la tâche 5.

---

### Task 1 : Types du domaine Aérodrome et fonctions partagées

**Files :**
- Create : `src/types/aerodrome.ts`, `src/lib/aerodrome.ts`, `src/__tests__/fixtures/aerodrome.ts`
- Test : `src/__tests__/types/aerodrome.test.ts`, `src/__tests__/lib/aerodrome.test.ts`

**Interfaces :**
- Produces (`@/types/aerodrome`) :
  ```ts
  interface GeoPosition { latDeg: number; lonDeg: number }
  interface Runway { ident: string; headingMagDeg: number; lengthFt?: number; surface: 'hard' | 'grass'; todaM?: number; ldaM?: number }
  interface Frequency { type: string; description: string; frequencyMhz: number }
  interface Aerodrome { icao: string; name: string; position?: GeoPosition; elevationFt?: number; runways: Runway[]; frequencies: Frequency[]; updatedAt: string }
  const AerodromeFactory: { empty(icao: string): Aerodrome; fromObject(partial: Partial<Aerodrome> & { icao: string }): Aerodrome }
  ```
- Produces (`@/lib/aerodrome`) : `normalizeIcao(icao: string): string`, `isAerodrome(value: unknown): value is Aerodrome` (garde structurelle comme `isAircraft` : types, `Number.isFinite`, clés en plus acceptées).
- Produces (fixture) : `makeAerodrome(overrides?: Partial<Aerodrome>): Aerodrome`. Valeurs : `LFPN` « Toussus-le-Noble », position `{ latDeg: 48.7519, lonDeg: 2.1062 }`, `elevationFt: 538`, une piste `{ ident: '07L', headingMagDeg: 70, lengthFt: 3608, surface: 'hard' }`, `frequencies: []`.

- [ ] **Step 1 : Tests**
  - `empty('lfpn ')` → `{ icao: 'LFPN', name: '', runways: [], frequencies: [], updatedAt: <ISO> }`, sans `position` ni `elevationFt`.
  - `fromObject` : complète les tableaux, normalise l'OACI et ne recopie pas une clé inconnue.
  - `normalizeIcao(' lfpn')` → `'LFPN'`.
  - `isAerodrome(makeAerodrome())` → `true`.
  - `isAerodrome` → `false` pour :
    - l'ancien format (`lat`, `lng`, `headingMag`) ;
    - une position sans `lonDeg` ;
    - une piste sans `headingMagDeg` ;
    - une `surface` inconnue ;
    - `frequencies` absent.
- [ ] **Step 2 : Vérifier qu'ils échouent, puis implémenter.** Les anciens types de `@/types` restent en place jusqu'à la tâche 5.
- [ ] **Step 3 : Vérifier** : lint, typecheck, tests et build au vert.
- [ ] **Step 4 : Commit** : `feat(aerodromes): domain types, factory and shape guard`

---

### Task 2 : Données — base convertie, amorçage, repository, hooks

**Files :**
- Modify :
  - `resources/aerodromes.json` (nouveau format) ;
  - `scripts/build-aerodromes.mjs` (produit le nouveau format) ;
  - `src/lib/database/schema.ts`, `migrations.ts`, `index.ts` ;
  - `src/lib/icao/aerodromeDb.ts` : adaptateur **temporaire** `toStoredAerodrome(a: Aerodrome): StoredAerodrome`, utilisé par `initAerodromeDb`, pour que l'ancien code continue d'amorcer localStorage jusqu'à la tâche 5 ;
  - `src/__tests__/lib/database/database.test.ts` (version attendue).
- Create : `src/lib/database/aerodromeRepository.ts`, `src/features/aerodromes/queries.ts`
- Test : `src/__tests__/lib/database/aerodromeRepository.test.ts`, `src/__tests__/lib/database/migrations.test.ts`, `src/__tests__/features/aerodromes/queries.test.tsx`

**Interfaces :**
- Consumes : tâche 1.
- Produces :
  - schéma : store `aerodromes: { key: string; value: Aerodrome }`. La migration v3 fait `createObjectStore('aerodromes', { keyPath: 'icao' })`, puis un `put` de chaque entrée du JSON dans la même transaction.
  - `class AerodromeRepository { constructor(database: DdvDatabase); list(): Promise<Aerodrome[]>; get(icao: string): Promise<Aerodrome | undefined>; save(a: Aerodrome): Promise<Aerodrome>; saveMany(a: Aerodrome[]): Promise<void>; delete(icao: string): Promise<void> }`
    - `list` est trié par OACI ;
    - `get`, `save` et `delete` normalisent l'OACI ;
    - `save` ne touche pas à `updatedAt` : c'est l'appelant qui le fixe.
  - `@/lib/database` exporte en plus `aerodromeRepository` et `AerodromeRepository`.
  - `@/features/aerodromes/queries` :
    - `aerodromeKeys = { all: ['aerodromes'] as const }` ;
    - `useAerodromeList()` ;
    - `useAerodromeMap()` : même requête, `select` vers `Map<string, Aerodrome>` ; `data` reste `undefined` pendant le chargement ;
    - `useSaveAerodrome()`, `useDeleteAerodrome()`, chacun invalidant `aerodromeKeys.all`.

**Conversion du JSON**, mécanique, sans nouveau téléchargement :
- `lat`/`lng` → `position { latDeg, lonDeg }` ;
- `headingMag` → `headingMagDeg` ;
- `lengthFt: 0` → clé absente ;
- `toda`/`lda` → `todaM`/`ldaM`, absents dans la base actuelle ;
- `frequencies` manquant → `[]`.

Contrôle après conversion : 1190 aérodromes, 1250 pistes, 22 pistes sans `lengthFt`, et chaque entrée passe `isAerodrome`. `scripts/build-aerodromes.mjs` applique la même forme en sortie, avec une longueur nulle ou absente à la source → clé absente. Le script n'est pas relancé.

- [ ] **Step 1 : Tests**
  - Base neuve avec `MIGRATIONS` (`migrations.test.ts`) : le store `aerodromes` contient 1190 entrées. `get('LFPN')` renvoie « Toussus-le-Noble Airport », position `{ latDeg: 48.7519, lonDeg: 2.10619 }`, `elevationFt: 538`, 4 pistes dont `{ ident: '07L', headingMagDeg: 70, lengthFt: 3609, surface: 'hard' }`.
  - Persistance : fermer puis rouvrir la même base (même nom) ne réamorce pas. Un aérodrome supprimé avant la fermeture reste absent, un aérodrome modifié garde sa modification.
  - Repository : `save` de `makeAerodrome({ icao: ' lfpn' })` puis `get('LFPN')` → l'aérodrome avec l'OACI `LFPN`. `list()` est trié. `delete` le retire. `saveMany` écrit tout.
  - Chaque entrée de `resources/aerodromes.json` passe `isAerodrome`. Comptes : 1190 aérodromes, 1250 pistes, 22 pistes sans `lengthFt`.
  - Hooks : `useAerodromeMap` renvoie une `Map` où `get('LFPN')` est l'aérodrome enregistré. Après `useSaveAerodrome`, la liste est à jour.
- [ ] **Step 2 : Vérifier qu'ils échouent, puis implémenter.** Convertir le JSON, mettre le script à jour, écrire la migration v3, le repository, le singleton, les hooks et l'adaptateur temporaire.
  - Si l'amorçage rend la suite de tests nettement plus lente, les tests de repository qui n'ont pas besoin des aérodromes peuvent passer `migrations: MIGRATIONS.slice(0, 2)`.
  - `resetDatabase()` vide déjà tous les stores.
- [ ] **Step 3 : Vérifier** : l'app actuelle fonctionne toujours (l'ancien écran lit localStorage, amorcé via l'adaptateur) ; lint, typecheck, tests et build au vert.
- [ ] **Step 4 : Commit** : `feat(aerodromes): IndexedDB store seeded once, repository and hooks`

---

### Task 3 : Formulaire d'aérodrome et règles de saisie

**Files :**
- Create : `src/features/aerodromes/aerodromeForm.ts`
- Test : `src/__tests__/features/aerodromes/aerodromeForm.test.ts`

**Interfaces :**
- Consumes : tâche 1.
- Produces :
  ```ts
  interface RunwayForm { ident: string; headingMagDeg: string; lengthFt: string; surface: 'hard' | 'grass'; todaM: string; ldaM: string }
  interface AerodromeForm { icao: string; name: string; latDeg: string; lonDeg: string; elevationFt: string; runways: RunwayForm[] }
  emptyAerodromeForm(icao?: string): AerodromeForm
  aerodromeToForm(a: Aerodrome): AerodromeForm
  formToAerodrome(form: AerodromeForm, base: Aerodrome | undefined, now: Date):
    { aerodrome: Aerodrome; errors: [] } | { aerodrome?: undefined; errors: string[] }
  ```
  - `base` garde les `frequencies` d'un aérodrome existant (non éditées dans le formulaire) ;
  - `updatedAt` vaut `now.toISOString()`.

**Règles** (une erreur = une phrase en français ; nombres : vide → absent, virgule décimale acceptée, texte → erreur, comme `aircraftForm.ts`) :
- OACI normalisé, obligatoire (« Code OACI obligatoire »). Nom obligatoire (« Nom obligatoire »).
- Position : latitude et longitude toutes deux vides → `position` absent. Une seule remplie → « Position : latitude et longitude obligatoires ensemble ». Latitude hors [-90, 90] ou longitude hors [-180, 180] → erreur.
- Altitude : vide → absente. Valeur négative acceptée (aérodromes sous le niveau de la mer).
- Piste : une ligne entièrement vide est ignorée. Sinon l'identifiant et le QFU sont obligatoires (« Piste 2 : identifiant et QFU obligatoires »). Le QFU doit être dans [0, 360].
- Longueur, TODA, LDA : optionnelles ; si elles sont saisies, elles doivent être > 0 (« Piste 1 : la longueur doit être positive »).

- [ ] **Step 1 : Tests**
  - Aller-retour : `aerodromeToForm(makeAerodrome())` redonne l'aérodrome (avec `updatedAt` = `now`).
  - Longueur vidée → `lengthFt` absent.
  - Latitude seule → erreur.
  - `latDeg: '48,75'` → `48.75`.
  - Une ligne de piste vide est ignorée.
  - Une piste sans QFU → erreur.
  - QFU `400` → erreur.
  - TODA `0` → erreur.
  - OACI `' lfpn'` → `'LFPN'`.
  - Les fréquences de `base` sont conservées.
- [ ] **Step 2 : Vérifier qu'ils échouent, puis implémenter.**
- [ ] **Step 3 : Vérifier** : lint, typecheck, tests et build au vert.
- [ ] **Step 4 : Commit** : `feat(aerodromes): aerodrome form model and validation`

---

### Task 4 : Écran Base aérodromes, import et export

**Files :**
- Create :
  - `src/features/aerodromes/AerodromeList.tsx` (remplace `AerodromeScreen`) ;
  - `src/features/aerodromes/AerodromeEditForm.tsx`, réécrit sur `AerodromeForm` ;
  - `src/features/aerodromes/aerodromeFile.ts` ;
  - ajout de `useImportAerodromes()` dans `queries.ts`.
- Modify : `src/app/routes.tsx` (`/aerodromes` → `AerodromeList`)
- Delete : `src/features/aerodromes/AerodromeScreen.tsx`, `src/__tests__/aerodromes/` (les deux fichiers)
- Test : `src/__tests__/features/aerodromes/AerodromeList.test.tsx`, `AerodromeEditForm.test.tsx`, `aerodromeFile.test.ts`

**Interfaces :**
- Consumes : tâches 1 à 3 ; `downloadJson` (`@/utils/downloadJson`).
- Produces :
  - `aerodromeFile.ts` :
    - `AERODROME_FILE_VERSION = 2` ;
    - `serializeAerodromes(a: Aerodrome[]): string` produit `{ version: 2, aerodromes }`, indenté de 2 ;
    - `class AerodromeFileError extends Error` ;
    - `parseAerodromeFile(text: string): Aerodrome[]` : les entrées qui échouent à `isAerodrome` sont ignorées ; l'OACI est normalisé ; en cas de doublon, la dernière entrée gagne ;
    - `mergeAerodromes(existing: Aerodrome[], incoming: Aerodrome[]): { toSave: Aerodrome[]; added: number; updated: number }`.
  - `useImportAerodromes()` : mutation `(incoming: Aerodrome[]) => Promise<{ added; updated }>`, invalide `aerodromeKeys.all`.
  - `AerodromeEditForm` : props `{ initial: Aerodrome; onSave(a: Aerodrome): void; onCancel(): void }`, avec un état local de type `AerodromeForm`. Il est réutilisé par la tâche 5 pour la saisie rapide de l'onglet Perf.

**Comportement :** l'écran reprend l'actuel (`AerodromeScreen`).
- Recherche sur l'OACI normalisé ou le nom.
- Une carte par aérodrome, avec « Modifier », qui ouvre le formulaire dans la carte, et « Supprimer » avec confirmation.
- « Chargement… » pendant la requête.

Changements par rapport à l'écran actuel :
- Les badges n'affichent que les valeurs connues : pas de « undefined ft ».
- Messages d'import :
  - JSON malformé → « Fichier invalide — JSON malformé » ;
  - `version !== 2` → « Fichier d'aérodromes d'un format non pris en charge (version attendue : 2) » ;
  - aucun aérodrome valide → « Fichier d'aérodromes invalide — aucun aérodrome valide ».
  - Ces messages s'affichent dans le bandeau rouge de l'écran ; toute autre erreur remonte.
- Le succès de l'import s'affiche dans un bandeau vert, « Import terminé — N ajouté(s), M mis à jour », au lieu d'un `alert()`.
- Nom du fichier exporté : `aerodromes-AAAA-MM-JJ.json`.
- Le formulaire montre les erreurs de `formToAerodrome` et n'enregistre rien tant qu'il y en a.

- [ ] **Step 1 : Tests**
  - `aerodromeFile` :
    - aller-retour ;
    - fichier v1 → message de format ;
    - JSON tronqué → message JSON ;
    - entrée à l'ancien format ignorée ;
    - `lfpn` et `LFPN` dans le même fichier → un seul aérodrome ;
    - `mergeAerodromes` compte les ajouts et les mises à jour par OACI normalisé.
  - Écran, avec la base vidée par `resetDatabase()` puis 2 aérodromes enregistrés via le repository :
    - la recherche `lfpn` trouve LFPN ;
    - modifier le nom puis « Enregistrer » → nom mis à jour en base ;
    - vider la longueur de piste → `lengthFt` absent en base ;
    - piste sans QFU → message, rien n'est enregistré ;
    - supprimer → retiré ;
    - import v2 d'un nouvel aérodrome → bandeau « Import terminé — 1 ajouté(s), 0 mis à jour » et aérodrome en base ;
    - import v1 → bandeau rouge ;
    - un aérodrome sans `elevationFt` n'affiche ni « undefined » ni « 0 ft ».
- [ ] **Step 2 : Vérifier qu'ils échouent, puis implémenter.** Brancher la route et supprimer l'ancien écran et ses tests.
- [ ] **Step 3 : Vérifier** : lint, typecheck, tests et build au vert.
- [ ] **Step 4 : Commit** : `feat(aerodromes): aerodrome list, edit form, import and export on IndexedDB`

---

### Task 5 : Bascule des onglets du dossier

**Files :**
- Modify :
  - `src/features/branches/BranchesPanel.tsx` (liste du sélecteur, noms, carte) ;
  - `src/features/fuel/FuelPanel.tsx` (nom du déroutement) ;
  - `src/features/perf/PerfPanel.tsx`, `AddPerfAerodromeModal.tsx`, `AerodromeQuickEditModal.tsx`, `AerodromeTerrainCard.tsx`, `AerodromeWeatherCard.tsx` (noms de champs des pistes) ;
  - `src/main.tsx` (retirer `initAerodromeDb`) ;
  - `src/types/index.ts` (supprimer `StoredAerodrome`, `RunwayInfo`, `FrequencyInfo`) ;
  - leurs tests.
- Delete : `src/lib/icao/aerodromeDb.ts` (avec l'adaptateur temporaire), `src/__tests__/icao/aerodromeDb.test.ts`

**Interfaces :**
- Consumes : `useAerodromeList`, `useAerodromeMap`, `useSaveAerodrome` (tâche 2) ; `AerodromeEditForm` (tâche 4).

**Règles :**
- Les panneaux lisent `useAerodromeMap()`. Pendant le chargement (`data` undefined), un aérodrome est traité comme inconnu : le code OACI est affiché seul.
- `AddPerfAerodromeModal` et le sélecteur de l'onglet Vols lisent `useAerodromeList()`.
- Carte de l'onglet Vols : seuls les aérodromes qui ont une `position` produisent un marqueur ou un point du tracé.
- `AerodromeQuickEditModal` :
  - utilise `AerodromeEditForm`, avec `initial` = l'aérodrome trouvé, sinon `AerodromeFactory.empty(icao)` (sans position ni altitude inventées) ;
  - enregistre via `useSaveAerodrome` ;
  - après l'enregistrement, l'onglet Perf voit la nouvelle valeur (invalidation).
- `AerodromeTerrainCard` et `AerodromeWeatherCard` : `rwy.headingMag` → `rwy.headingMagDeg`, `rwy.toda/lda` → `rwy.todaM/ldaM`. Ils sont recopiés tels quels dans les champs `toda`/`lda` de `TerrainPerfInputs` (type du dossier, inchangé).
- `PerfPanel` : l'altitude de repli devient `aero?.elevationFt`, avec le même `?? 0` qu'aujourd'hui (hors périmètre, voir plus haut).
- Les tests des onglets qui amorçaient localStorage (clé `dossier-de-vol:aerodromes_v2`) enregistrent maintenant via `aerodromeRepository` (après `resetDatabase()`) et entourent le rendu d'un `QueryClientProvider` de test.

- [ ] **Step 1 : Tests du comportement nouveau**
  - Onglet Vols avec un dossier dont l'arrivée est un aérodrome sans `position` : rendu sans erreur, aucun marqueur pour lui. Le départ, qui a une position, a son marqueur.
  - Dossier dont un OACI n'est pas en base : l'onglet Vols et le déroutement de l'onglet Carbu affichent le code seul.
  - Saisie rapide de l'onglet Perf sur un OACI inconnu : le formulaire s'ouvre vide (pas de « 0 » dans Lat, Lon et Altitude). Après saisie d'un nom et « Enregistrer », l'aérodrome est en base, sans `position`.
- [ ] **Step 2 : Vérifier qu'ils échouent, puis basculer** les fichiers listés, supprimer `lib/icao/aerodromeDb.ts`, l'appel dans `main.tsx` et les anciens types.
- [ ] **Step 3 : Vérifier**
  - `grep -rnE "aerodromeDb|StoredAerodrome|RunwayInfo|FrequencyInfo|aerodromes_v2" src` ne renvoie rien.
  - lint, typecheck, tests et build au vert.
- [ ] **Step 4 : Vérification manuelle** (headless) : dans un navigateur vierge, `#/aerodromes` liste 1190 aérodromes. Ensuite :
  1. créer un avion depuis DR221 ;
  2. créer un dossier ;
  3. ajouter LFPN au départ et LFPT à l'arrivée dans l'onglet Vols : la carte montre deux marqueurs ;
  4. dans l'onglet Perf, la piste de LFPN est proposée ;
  5. aucune erreur dans la console.
- [ ] **Step 5 : Commit** : `refactor(aerodromes): dossier tabs read aerodromes through the query hooks`

---

### Task 6 : Documentation et publication

**Files :**
- Modify : `docs/conventions.md`, `CLAUDE.md`

- [ ] **Step 1 : `docs/conventions.md`**
  - Introduction : Aérodromes est migré.
  - Section 3 : l'amorçage d'un store par sa migration (décision 2), avec son pourquoi, et le motif `useXxxMap()` par `select` (décision 3).
  - Tableau des routes : `/aerodromes` → `AerodromeList`.
- [ ] **Step 2 : `CLAUDE.md`** (« Refonte en cours ») : Aérodromes est migré. `src/lib/icao/` n'existe plus. L'ancien `types/index.ts` ne contient plus que les types du dossier.
- [ ] **Step 3 : Vérification finale** : `npm run lint && npm run typecheck && npx vitest run && npm run build && npm audit --audit-level=high`
- [ ] **Step 4 : Commit** : `docs: conventions and CLAUDE.md after the aerodromes migration`
- [ ] **Step 5 : Publication, après confirmation de l'utilisateur.**
  1. Push, puis PR vers `master`, avec un corps terminé par « 🤖 Generated with [Claude Code](https://claude.com/claude-code) ».
  2. Attendre que la CI passe.
  3. Après le merge, vérifier le déploiement, puis sur le site publié : `#/aerodromes` liste la base, et un dossier avec deux aérodromes affiche la carte.
