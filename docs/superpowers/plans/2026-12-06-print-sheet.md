# Feuille d'impression — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** Migrer la feuille d'impression dans la structure cible. C'est l'étape 2.4 du design, dernier onglet, et elle clôt l'étape 2. À la fin :
- le code vit dans `src/features/dossier/print/` ;
- une branche sans saisies carburant imprime les valeurs par défaut au lieu de « — » ;
- l'en-tête n'imprime plus « · UTC » quand l'heure de départ n'est pas saisie ;
- la documentation annonce que l'étape 2 est terminée et liste ce que l'étape 3 doit nettoyer.

**Architecture :**
1. La recherche « saisies carburant d'une branche, défaut sinon » est faite aujourd'hui à trois endroits par `fuelInputs[id] ?? createFuelInputs()`. Elle devient une seule fonction de `lib/fuel.ts`, utilisée partout, y compris par la feuille.
2. La feuille (195 lignes, deux pages) est déplacée. Elle est découpée en un composant par page, et le carburant de chaque branche est calculé une seule fois.
3. La documentation est mise à jour.

**Tech Stack :** React 19, TypeScript 6, Vitest 5 + Testing Library.

**Spec :** `docs/superpowers/specs/2026-12-01-project-structure-design.md`, en particulier :
- « Arborescence » : `features/dossier/print/` ;
- « Ordre de migration » : étape 2.4 (« impression ») et étape 3 (nettoyage final).

Conventions : `docs/conventions.md`. Elles disent notamment, en section 4 : « Pas de route d'impression : l'impression reste celle du dossier (CSS `print-only`) ». Onglets déjà migrés : `src/features/dossier/branches/`, `fuel/`, `wb/` et `perf/`.

## Global Constraints

- **Branche :** `refactor/print`. Avant chaque commit, `git branch --show-current` doit afficher `refactor/print`.
- **Commandes des sous-agents :** chaque commande commence par `cd "D:/Projects/React/dossier-de-vol" &&`, avec la lettre de lecteur **en majuscule**, sinon Vitest échoue avec « reading 'config' ».
- **Après chaque tâche :** `npm run lint`, `npm run typecheck`, `npx vitest run` et `npm run build` passent.
- **Calculs :** `src/lib/aviation/` ne change pas, à une exception près. `dossierTotals.ts` peut seulement remplacer `dossier.fuelInputs[branch.id] ?? createFuelInputs()` par la nouvelle fonction. Aucune formule ne change.
- **Rendu :** il reste le même (textes, colonnes, ordre des sections, classes `print-sheet` et `no-print-break`). Seules exceptions : les deux corrections listées dans *Goal*.
- **Impression :** pas de route d'impression, et `DossierScreen` garde le bloc `print-only`.
- **Imports :** via `@/`, directs, sans barrel.
- **Tests :** dans l'arbre miroir. `src/__tests__/dossier/DossierPrintSheet.test.tsx` devient `src/__tests__/features/dossier/print/DossierPrintSheet.test.tsx`, et le dossier `src/__tests__/dossier/` disparaît.
- **Pas de conversion** des dossiers enregistrés ni des anciens fichiers.
- **Commits :** conventionnels, avec le trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push et PR seulement **après confirmation de l'utilisateur**.

## Décisions prises dans ce plan (à valider à la relecture)

1. **Saisies carburant absentes = défaut.** `branchFuelInputs(fuelInputs, branchId)` renvoie l'entrée si elle existe, sinon `createFuelInputs()`. La feuille l'utilise comme l'onglet Carbu et les totaux. Aujourd'hui elle affiche « — » pour une branche sans entrée, alors que l'onglet Carbu affiche un chiffre : c'était le point différé de la migration Carbu.
2. **Découpage :** `DossierPrintSheet.tsx` assemble deux composants, un par page imprimée :
   - `PrintBranchesSheet.tsx`, l'en-tête et le tableau des branches ;
   - `PrintWbFuelSheet.tsx`, la masse et centrage, le carburant par branche et les remarques.

   Le carburant par branche est calculé une seule fois, par `printBranchFuel(dossier)` dans `printBranchFuel.ts`. C'est une fonction pure, testée seule. Elle renvoie, pour chaque branche, un `BranchFuelResult` ou `undefined` quand il manque le régime ou un segment complet.
3. **Durées :** le `fmtTime` local disparaît au profit de `formatDuration` (`src/lib/format.ts`), qui donne le même texte pour une durée finie.
4. **En-tête :** la date seule quand `departureTime` est vide, et sinon « date · HH:MM UTC ».
5. **Le nettoyage de l'étape 3 n'est pas fait ici.** Il est seulement listé dans `CLAUDE.md` (tâche 3). Il comprend :
   - `src/lib/format.ts`, `src/lib/format/`, `src/lib/nanoid.ts` et `src/lib/useMediaQuery.ts`, qui sont des utilitaires génériques à placer selon la règle (`utils/`, ou hook partagé) ;
   - l'import `@/app/AppChrome` et `@/app/AppLayout` par `features/dossier/DossierRoute.tsx` ;
   - la relecture de `docs/conventions.md` contre le code.

## Review Focus

- **Une branche sans entrée dans `fuelInputs`** (dossier enregistré avant la synchronisation, ou import) imprime le carburant calculé avec les valeurs par défaut, dans le tableau comme dans la colonne carburant. Elle n'imprime pas « — ».
- **Une heure de départ vide** n'imprime pas « · UTC ».
- **Aucune branche :** les deux messages existants (« Aucune branche définie. » et « Aucune branche. ») sont gardés, sans erreur.
- **Une charge absente pour une station** s'imprime 0.0 et jamais `NaN`. C'est déjà le cas, et le test doit le garder.
- **Une branche incomplète au milieu de branches complètes** s'imprime « — » pour elle seule. Les autres branches impriment leurs chiffres.

---

### Task 1 : `branchFuelInputs` dans `lib/fuel.ts`

**Files :**
- Modify : `src/lib/fuel.ts`, `src/features/dossier/fuel/FuelPanel.tsx`, `src/lib/aviation/dossierTotals.ts`
- Test : `src/__tests__/lib/fuel.test.ts`

**Interfaces :**
- Produces : `branchFuelInputs(fuelInputs: Record<string, FuelInputs>, branchId: string): FuelInputs`.

- [ ] **Step 1 : tests** dans `fuel.test.ts`.
  - L'entrée existante est renvoyée telle quelle (`toBe`).
  - Un id absent donne `createFuelInputs()` (`toEqual`).
  - L'id `'__proto__'` sur `{}` donne aussi le défaut. La recherche se fait sur une propriété propre, par `Object.hasOwn`.
- [ ] **Step 2 :** lancer `npx vitest run src/__tests__/lib/fuel.test.ts`. Échec attendu.
- [ ] **Step 3 : implémenter.**
  - Écrire `branchFuelInputs`.
  - L'utiliser dans `syncFuelInputs`, `FuelPanel` (le `useMemo` garde ses dépendances) et `computeDossierTotals`.
- [ ] **Step 4 :** vert, puis le gate complet.
- [ ] **Step 5 :** commit `refactor(fuel): one lookup for a branch's fuel inputs`.

### Task 2 : feuille d'impression dans `features/dossier/print/`

**Files :**
- Move (`git mv`) : `src/features/dossier/DossierPrintSheet.tsx` → `src/features/dossier/print/DossierPrintSheet.tsx`
- Create : `src/features/dossier/print/PrintBranchesSheet.tsx`, `PrintWbFuelSheet.tsx`, `printBranchFuel.ts`
- Modify : `src/features/dossier/DossierScreen.tsx` (import)
- Test :
  - `git mv src/__tests__/dossier/DossierPrintSheet.test.tsx src/__tests__/features/dossier/print/DossierPrintSheet.test.tsx` ;
  - create `src/__tests__/features/dossier/print/printBranchFuel.test.ts`.

**Interfaces :**
- Consumes :
  - `branchFuelInputs` (tâche 1) ;
  - `computeBranchFuel(branch: CompleteBranch, fi: FuelInputs, regime)` et son type de résultat (`src/lib/aviation/fuelCalc.ts`) ;
  - `completeBranch`, `enrouteDistanceNm` (`@/lib/branch`) ;
  - `formatDuration` (`@/lib/format`).
- Produces :
  - `printBranchFuel(dossier: FlightDossier): Record<string, BranchFuelResult | undefined>`, indexé par id de branche ;
  - `DossierPrintSheet({ dossier })`, avec une signature inchangée.

  `BranchFuelResult` est exporté par `src/lib/aviation/fuelCalc.ts`.

- [ ] **Step 1 : tests.**
  - `printBranchFuel` :
    - Une branche complète avec régime donne `requiredFuelL` égal à `computeBranchFuel(complete, createFuelInputs(), regime).requiredFuelL` quand `fuelInputs` n'a pas d'entrée.
    - Sans régime, toutes les branches sont `undefined`.
    - Une branche sans distance est `undefined` et une autre, complète, a son résultat.
  - `DossierPrintSheet` (fichier déplacé, tests existants gardés) :
    - Avec `fuelInputs: {}`, le tableau des branches affiche « N.N L » (chiffre du défaut), pas « — », et la colonne carburant affiche ce même chiffre suivi de « L ».
    - Avec `departureTime: ''`, l'en-tête affiche `2026-07-19`, et le texte du document ne contient pas `UTC`.
    - Avec `departureTime: '09:00'`, il affiche `2026-07-19 · 09:00 UTC`.
    - Avec `branches: []` : « Aucune branche définie. » et « Aucune branche. ».
    - Avec `loading: { dryKg: {}, fuelL: {} }`, la ligne « Carburant » affiche `0.0` et aucun `NaN`.
- [ ] **Step 2 :** lancer `npx vitest run src/__tests__/features/dossier/print`. Échec attendu.
- [ ] **Step 3 : implémenter** selon la décision 2.
  - `DossierPrintSheet` calcule `printBranchFuel(dossier)` une fois et le passe aux deux pages.
  - Remplacer les imports relatifs (`../../lib/...`, `../../components/...`) par `@/`.
  - Supprimer `src/__tests__/dossier/`.
- [ ] **Step 4 :** vert, puis le gate complet.
- [ ] **Step 5 :** commit `refactor(print): print sheet in features/dossier/print, default fuel inputs`.

### Task 3 : Documentation

**Files :**
- Modify : `CLAUDE.md` (« Refonte en cours »), `docs/conventions.md` (paragraphe d'état en tête)

- [ ] **Step 1 : `CLAUDE.md`.**
  - L'impression rejoint les parties migrées (`src/features/dossier/print/`).
  - « Reste à migrer » est remplacé par « Étape 2 terminée ; reste l'étape 3 (nettoyage final) », avec la liste de la décision 5.
  - La phrase sur `isDossier` reste.
- [ ] **Step 2 : `docs/conventions.md`.**
  - Le paragraphe d'état dit que toutes les fonctionnalités sont migrées.
  - Il dit que seuls subsistent les utilitaires de `lib/` à replacer (décision 5).
  - La phrase sur « l'ancien chemin » disparaît.
  - Vérifier que la mention « Pas de route d'impression » reste exacte.
- [ ] **Step 3 :** `npm run lint`, puis commit `docs: conventions and CLAUDE.md after the print sheet migration`.
