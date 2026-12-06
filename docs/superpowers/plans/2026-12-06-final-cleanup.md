# Nettoyage final (étape 3) — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** Terminer la refonte (étape 3 du design). À la fin :
- `src/` suit la règle de placement ;
- l'arbre `src/__tests__/` reflète exactement `src/` ;
- le code mort a disparu ;
- l'impression saute bien une page entre ses deux feuilles ;
- `CLAUDE.md` et `docs/conventions.md` décrivent le code tel qu'il est.

**Architecture :** que des déplacements, des suppressions et deux règles CSS. Aucun comportement ne change, hormis le saut de page à l'impression. Chaque tâche laisse le gate au vert.

**Tech Stack :** React 19, TypeScript 6, Vite, Tailwind 4, Vitest 5.

**Spec :** `docs/superpowers/specs/2026-12-01-project-structure-design.md`, « Ordre de migration », étape 3 : « suppression … de tout code mort ; relecture de `docs/conventions.md` contre le code réel ». Liste de départ : `CLAUDE.md`, section « Refonte en cours », vérifiée contre le code le 2026-12-06.

## Global Constraints

- **Branche et commandes.** Travailler sur la branche `refactor/cleanup`. Avant chaque commit, `git branch --show-current` doit afficher `refactor/cleanup`. Les sous-agents préfixent chaque commande par `cd "D:/Projects/React/dossier-de-vol" &&`, avec la lettre de lecteur en majuscule.
- **Gate.** Après chaque tâche, `npm run lint`, `npm run typecheck`, `npx vitest run` et `npm run build` passent. Le nombre de tests ne baisse que du nombre de tests du code supprimé, et le rapport donne ce compte.
- **Déplacements.** Les fichiers se déplacent avec `git mv`, pour garder l'historique. Un fichier déplacé entraîne son test déplacé au même chemin relatif.
- **Comportement.** `src/lib/aviation/` ne change pas : aucune formule, aucun nom. Les textes de l'interface ne changent pas.
- **Imports.** Ils passent par `@/`, directement, sans barrel. La seule exception est un import `./` entre fichiers d'un même dossier, comme dans le code existant.
- **Commits.** Ils sont conventionnels, avec le trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push seulement après confirmation de l'utilisateur.

## Décisions prises dans ce plan (à valider à la relecture)

1. **L'exception `DossierRoute` est gardée.** `features/dossier/DossierRoute.tsx` importe `AppChrome` et `AppFrame` depuis `app/`. Les conventions (section 1) le justifient déjà : la route compose sa propre barre compacte collée en haut. Déplacer cette composition dans `app/` ajouterait une indirection pour un seul écran.
2. **Les onglets comptent comme des fonctionnalités** pour la règle de placement, puisque les conventions parlent de `features/dossier/fuel/` comme d'une fonctionnalité. `FlightTabStrip`, `TimelineDot`, `MissingAircraftData`, `NumberInput`, `WindInput` et `WindDialModal` servent plusieurs onglets ou d'autres composants partagés, et restent dans `components/ui/`. `Tabs` est une primitive générique et reste aussi.
3. **Placement des modules :**
   - `src/lib/format.ts` devient `src/utils/format.ts` (`formatDuration` est générique et partagé) ;
   - `src/lib/format/axisTicks.ts` devient `src/features/dossier/wb/axisTicks.ts` (un seul utilisateur, `EnvelopeChart`), et `src/lib/format/` disparaît ;
   - `src/lib/useMediaQuery.ts` devient `src/features/dossier/useMediaQuery.ts` (un seul utilisateur, `DossierHeader`) ;
   - `src/App.tsx` devient `src/app/App.tsx`, puisque l'assemblage vit dans `app/`.
4. **Code mort supprimé**, avec ses tests :
   - `TabPanel` (`components/ui/Tabs.tsx`) ;
   - `CloseIcon` (`components/ui/icons.tsx`) ;
   - `components/ui/Select.tsx`, que plus rien n'importe ;
   - `src/assets/` (`react.svg`, `vite.svg`, `hero.png`, restes du modèle Vite).
5. **Impression :** on garde les classes et on leur donne leurs règles, dans le bloc `@media print` de `src/index.css` :
   - `.print-sheet + .print-sheet { break-before: page; }`
   - `.no-print-break { break-inside: avoid; }`

   La seconde feuille (masse et centrage, carburant) commence ainsi sur une nouvelle page, ce qui était l'intention des classes.
6. **Deux tests restent à la racine de `__tests__/`**, et les conventions le disent : ils ne testent pas un fichier de `src/`.
   - `alias.test.ts` teste l'alias `@/` de la configuration ;
   - `index-css-tokens.test.ts` teste `src/index.css`.

## Review Focus

- **Un import oublié vers un chemin déplacé.** Le typecheck et le build le trouvent. Les tests aussi : `vi.mock` avec un chemin en chaîne n'est **pas** vérifié par le typecheck, donc chercher les `vi.mock(` sur les anciens chemins.
- **Un test déplacé qui ne s'exécute plus,** par exemple parce qu'il tombe hors du motif `include` de Vitest. Comparer le nombre de fichiers de test avant et après chaque tâche.
- **`headwind.test.ts` fusionné dans `coordinates.test.ts`.** Aucun cas de test ne doit être perdu.
- **Une règle d'impression qui s'applique à l'écran.** Elle doit rester dans `@media print`.
- **Le code supprimé.** Chaque suppression est précédée d'un `grep` sur tout `src/` (hors `__tests__`), dont le résultat va dans le rapport.

---

### Task 1 : code mort et règles d'impression

**Files :**
- Modify : `src/components/ui/Tabs.tsx` (retirer `TabPanel` et son interface), `src/components/ui/icons.tsx` (retirer `CloseIcon`), `src/index.css`
- Delete : `src/components/ui/Select.tsx`, `src/assets/`
- Test : `src/__tests__/components/Tabs.test.tsx`, `icons.test.tsx` et `Select.test.tsx` (retirer les cas de ce qui est supprimé, et supprimer `Select.test.tsx`) ; `src/__tests__/index-css-tokens.test.ts`

- [ ] **Step 1 :** pour chaque élément de la décision 4, lancer `grep -rn` sur `src/` hors `__tests__`, et sur `index.html`. Résultat attendu : aucune utilisation. Noter la sortie dans le rapport.
- [ ] **Step 2 : test.** Dans `index-css-tokens.test.ts`, ajouter un cas qui lit `src/index.css`, comme le font les cas existants, et vérifie deux choses :
  - le bloc `@media print` contient `.print-sheet + .print-sheet` avec `break-before: page`, et `.no-print-break` avec `break-inside: avoid` ;
  - ces sélecteurs n'apparaissent pas hors de ce bloc.
- [ ] **Step 3 :** lancer ce test. Échec attendu.
- [ ] **Step 4 :** ajouter les deux règles (décision 5), puis faire les suppressions de la décision 4.
- [ ] **Step 5 :** lancer le test (vert), puis le gate complet.
- [ ] **Step 6 :** commit `chore: remove dead code, print page break rules`.

### Task 2 : modules à leur place

**Files :**
- Move (`git mv`), avec leurs tests :

  | Fichier | Nouveau chemin | Test, nouveau chemin |
  |---|---|---|
  | `src/lib/format.ts` | `src/utils/format.ts` | `src/__tests__/utils/format.test.ts` |
  | `src/lib/format/axisTicks.ts` | `src/features/dossier/wb/axisTicks.ts` | `src/__tests__/features/dossier/wb/axisTicks.test.ts` |
  | `src/lib/useMediaQuery.ts` | `src/features/dossier/useMediaQuery.ts` | `src/__tests__/features/dossier/useMediaQuery.test.ts` |
  | `src/App.tsx` | `src/app/App.tsx` | `src/__tests__/app/App.test.tsx` |

- Modify : tous les importeurs. `main.tsx` et `__tests__/app/routeErrors.test.tsx` importent `App`.

- [ ] **Step 1 :** compter les fichiers de test (`npx vitest run` → « Test Files N »).
- [ ] **Step 2 :** faire les déplacements et corriger les imports. Les imports dans les fichiers touchés passent par `@/`. Chercher aussi les `vi.mock(` et les commentaires qui citent les anciens chemins, par exemple le commentaire de `src/__tests__/setup.ts` sur `useMediaQuery`.
- [ ] **Step 3 :** lancer le gate complet. Le nombre de fichiers de test doit être égal à celui du Step 1.
- [ ] **Step 4 :** commit `refactor: shared helpers in utils, single-use modules in their feature, App in app/`.

### Task 3 : arbre de tests miroir

**Files :**
- Move (`git mv`) :
  - `src/__tests__/aviation/*.test.ts` → `src/__tests__/lib/aviation/` ;
  - `src/__tests__/components/*.test.tsx` → `src/__tests__/components/ui/`.
- Merge : les cas de `src/__tests__/aviation/headwind.test.ts` vont dans `src/__tests__/lib/aviation/coordinates.test.ts`, sous un `describe('headwindKt / crosswindKt')`. Supprimer ensuite `headwind.test.ts`.
- Modify :
  - tous les imports relatifs vers `src/` dans `src/__tests__/` (`../`, `../../`, `../../../src/…`) passent en `@/`, y compris l'import des fixtures (`@/__tests__/fixtures/…`) ;
  - `src/__tests__/features/dossier/print/DossierPrintSheet.test.tsx` utilise `makeDossier` de `src/__tests__/fixtures/dossier.ts` au lieu de sa fonction locale. Il garde les mêmes valeurs par des overrides.

- [ ] **Step 1 :** compter les fichiers et les tests (« Test Files N », « Tests M »). Compter les cas de `headwind.test.ts`.
- [ ] **Step 2 :** faire les déplacements, la fusion et le passage en `@/`.
- [ ] **Step 3 : vérifications.**
  - `grep -rnE "from '\.\./|from \"\.\./|\.\./\.\./src" src/__tests__` ne renvoie rien.
  - Chaque fichier `src/__tests__/X.test.ts(x)` a son fichier `src/X.ts(x)`, sauf les deux tests de la décision 6. Les fixtures et `setup.ts`, `renderWithRouter.tsx` ne sont pas des tests.
  - Mettre la commande utilisée et sa sortie dans le rapport.
- [ ] **Step 4 :** lancer le gate complet. Le nombre de tests est égal à M. Le nombre de fichiers est N − 1, à cause de la fusion.
- [ ] **Step 5 :** commit `test: test tree mirrors src, @/ imports, shared dossier fixture`.

### Task 4 : documentation

**Files :**
- Modify : `CLAUDE.md`, `docs/conventions.md`

- [ ] **Step 1 : `CLAUDE.md`.**
  - La section « Refonte en cours » devient une courte section « Refonte terminée (2026-12-06) ». Elle garde ce qui sert encore pour travailler :
    - où vit chaque fonctionnalité ;
    - les dossiers à l'ancienne forme sont ignorés ;
    - `isDossier` vérifie toute la forme ;
    - `src/lib/aviation/` porte les calculs ;
    - pas de `eslint-disable … TODO(refactor)`.
  - La liste de l'étape 3 disparaît.
  - L'arborescence en tête ne dit plus « (cible) ».
- [ ] **Step 2 : `docs/conventions.md`.**
  - Le paragraphe d'état en tête dit que la structure décrite est celle du code.
  - Relire chaque section contre le code, et corriger tout chemin, nom ou exemple faux. Sont déjà connus :
    - les exemples qui citent `lib/format`, `lib/useMediaQuery` et `App.tsx` ;
    - la section 7, qui doit citer les deux tests hors miroir (décision 6) ;
    - la section 1, qui garde l'exception `DossierRoute` (décision 1).
  - Lister dans le rapport chaque correction, avec la ligne.
- [ ] **Step 3 :** `npm run lint`, puis commit `docs: CLAUDE.md and conventions after the final cleanup`.
