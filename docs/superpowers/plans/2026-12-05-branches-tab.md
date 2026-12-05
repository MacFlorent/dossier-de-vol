# Onglet Vols (branches) — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** Migrer l'onglet Vols (branches, aérodromes de branche, segments) dans la structure cible (étape 2.4 du design, premier onglet). À la fin :
- les champs des branches et segments suivent les conventions (unité dans le nom, valeur inconnue = absente) ;
- `isDossier` vérifie toute la forme des branches ;
- le code vit dans `src/features/dossier/branches/` et `src/features/dossier/segments/` ;
- la logique d'édition des branches est faite de fonctions pures testées (`src/lib/branch.ts`).

**Architecture :**
1. `Wind` devient un type partagé, et `WindInput` adopte « absent = `undefined` ».
2. Les types renommés et les moteurs de calcul ne reçoivent plus que des segments complets. Les écrans détectent ce qui manque.
3. Les segments (carte et liste) quittent `components/ui/` pour `features/dossier/segments/`. Un champ vidé devient absent.
4. Le panneau des branches est découpé et déplacé ; son édition passe par `lib/branch.ts`.
5. La documentation est mise à jour.

**Tech Stack :** React 19, TypeScript 6, Leaflet / react-leaflet, Vitest 5 + Testing Library.

**Spec :** `docs/superpowers/specs/2026-12-01-project-structure-design.md`, en particulier :
- « Arborescence » : `features/dossier/branches/` ;
- « Types et classes » : unité dans le nom, inconnu = absent, `wind.ts` si partagé ;
- « Ordre de migration », étape 2.4.

Conventions : `docs/conventions.md` (sections 2 et 7). Feature de référence : `src/features/aircraft/`.

## Global Constraints

- Branche `refactor/branches`. Avant chaque commit, `git branch --show-current` doit afficher `refactor/branches`. Les sous-agents préfixent chaque commande par `cd "D:/Projects/React/dossier-de-vol" &&`, avec la lettre de lecteur **en majuscule** : sinon Vitest échoue avec « reading 'config' ».
- Après chaque tâche : `npm run lint`, `npm run typecheck`, `npx vitest run` et `npm run build` passent.
- `src/lib/aviation/` : seuls les noms de champs et les types d'entrée changent. **Aucune formule ne change.**
- Les autres onglets (`features/fuel`, `wb`, `perf`, `dossier/DossierPrintSheet.tsx`) changent seulement ce que le renommage impose, plus l'affichage « données manquantes » décrit à la tâche 2. Pas d'autre refonte.
- Imports via `@/`. Imports directs, sans barrel.
- Tests dans l'arbre miroir `src/__tests__/`. Un fichier déplacé = son test déplacé (exemple : `src/features/dossier/segments/SegmentCard.tsx` → `src/__tests__/features/dossier/segments/SegmentCard.test.tsx`). Les tests de `src/__tests__/aviation/` restent où ils sont : leur déplacement relève du nettoyage final.
- Textes de l'interface en français.
- Pas de conversion des dossiers enregistrés ni des anciens fichiers. Un dossier à l'ancienne forme est ignoré par le repository ; un fichier exporté avant cette branche est refusé avec « Fichier de dossier invalide ». Décision de l'utilisateur du 2026-12-05.
- Ne pas modifier les migrations IndexedDB. Ce plan n'en ajoute pas.
- Commits conventionnels. Push et PR seulement **après confirmation de l'utilisateur**.

## Décisions prises dans ce plan (à valider à la relecture)

1. **Emplacement : `features/dossier/branches/`**, comme dans l'arborescence de la spec (`CLAUDE.md` disait `features/branches`).
   - `SegmentCard` et `SegmentsSection` servent aux onglets Vols et Carbu. Ce sont des composants métier, pas des composants génériques : ils quittent `components/ui/` pour `features/dossier/segments/`, le dossier commun aux deux onglets.
   - `FlightTabStrip`, `TimelineDot`, `WindInput` et `WindDialModal` sont génériques : ils restent dans `components/ui/`.
2. **Renommages :**
   - `FlightAerodrome.identifier` → `icao`, normalisé par `normalizeIcao` à la saisie ;
   - `FlightSegment.headingMag` → `headingMagDeg` ;
   - `distanceNm` et `headingMagDeg` deviennent optionnels : inconnus tant qu'ils ne sont pas saisis, jamais 0 ;
   - `wind: Wind | null` → `wind?: Wind`.

   `Wind` va dans `src/types/wind.ts` : le type sert à `components/ui`, à `lib/aviation` et au dossier. Il garde `directionDeg`, sans « Mag », car `solveWindTriangle` l'emploie aussi en degrés vrais.

   `FlightBranch` (`label`, `notes`), les rôles et les noms de types ne changent pas.
3. **« Segment complet » = distance ET cap saisis.**
   - Les moteurs de calcul ne reçoivent que des données complètes :
     - `computeSegmentTiming` prend un `CompleteSegment` ;
     - `computeBranchFuel` prend une `CompleteBranch`.
   - Les écrans vérifient avant d'appeler un calcul :
     - la carte de segment affiche « — » ;
     - l'onglet Carbu affiche un message et ne calcule pas la branche ;
     - l'en-tête et l'impression affichent « — » pour la distance et les temps.

   *Coût :* un segment sans vent et sans cap n'a pas de durée, alors qu'elle serait calculable. La règle reste simple, et un segment de navigation a toujours un cap.
4. **Pas de factory pour les sous-types** (convention, section 2). La création passe par deux fonctions de `lib/branch.ts` :
   - `createBranch(label)` ;
   - `createSegment(role, name)`.

   Elles remplacent les quatre littéraux dupliqués : `DossierFactory`, ajout de branche, ajout de segment, segment de déroutement.
5. **`isDossier` vérifie toute la forme des branches**, via `isFlightBranch` (`lib/branch.ts`). Le format d'export reste `version: 2`, car le format final n'existe qu'à la fin de la refonte.
6. **`WindInput` sur `Wind | undefined`**, et son `TODO(refactor)` disparaît : on ajuste l'état pendant le rendu quand la valeur change, au lieu d'utiliser un `useEffect`. L'onglet Perf garde `wind: Wind | null` jusqu'à sa migration : il convertit avec `?? undefined` et `?? null` à l'appel.

## Review Focus

1. **Vider le champ distance ou cap** d'un segment : la valeur devient absente, pas 0. La durée affiche « — », sans `NaN` ni `0:00`. → test de la tâche 3.
2. **Dossier neuf** (un segment sans distance ni cap) :
   - l'en-tête affiche « — » pour la distance et les temps ;
   - l'onglet Carbu affiche le message ;
   - l'impression affiche « — » ;
   - rien ne plante.

   → tests de la tâche 2.
3. **Supprimer l'aérodrome de déroutement** retire le segment de déroutement. Un deuxième aérodrome de déroutement n'ajoute pas de deuxième segment. → test de la tâche 4.
4. **Dossier ou fichier à l'ancienne forme** (`headingMag`, `identifier`, `wind: null`) : le repository l'ignore, et l'import le refuse avec « Fichier de dossier invalide ». → tests de la tâche 2.
5. **Changer de branche** : le vent affiché dans `WindInput` est celui du nouveau segment, pas le brouillon de l'ancien. → test de la tâche 1.

---

### Task 1 : Type `Wind` partagé et `WindInput` sans `useEffect`

**Files :**
- Create : `src/types/wind.ts`, `src/lib/wind.ts`, `src/__tests__/lib/wind.test.ts`
- Modify : `src/types/dossier.ts` (retire `Wind`, l'importe), `src/components/ui/WindInput.tsx`, `src/components/ui/WindDialModal.tsx`, les importeurs de `Wind` (`lib/aviation/coordinates.ts`, `windDial.ts`, `windTriangle.ts`, `features/perf/AerodromeWeatherCard.tsx`), `src/components/ui/SegmentCard.tsx` (conversion `?? null` temporaire jusqu'à la tâche 2)
- Test : `src/__tests__/components/WindInput.test.tsx`, `WindDialModal.test.tsx`

**Interfaces :**
- Produces :
  - `interface Wind { directionDeg: number; speedKt: number }` dans `@/types/wind` ;
  - `isWind(value: unknown): value is Wind` dans `@/lib/wind` (nombres finis) ;
  - `WindInput` et `WindDialModal` : `value: Wind | undefined`, `onChange: (wind: Wind | undefined) => void`. `WindDialModal` garde `onChange: (wind: Wind) => void`.

- [ ] **Step 1 : tests.**
  - `isWind` : accepte `{ directionDeg: 270, speedKt: 15 }` ; refuse `null`, `{ directionDeg: 270 }` et `{ directionDeg: '270', speedKt: 15 }`.
  - `WindInput` :
    - « updates the drafts when the value prop changes » : rendu avec `{270, 15}`, puis `rerender` avec `{90, 5}` → les champs affichent `90` et `5` ;
    - vider les deux champs appelle `onChange(undefined)`.
- [ ] **Step 2 :** lancer `npx vitest run src/__tests__/lib/wind.test.ts src/__tests__/components/WindInput.test.tsx` : échec attendu.
- [ ] **Step 3 : implémenter.**
  - Déplacer `Wind`.
  - Dans `WindInput`, remplacer le `useEffect` par le motif « ajuster l'état quand une prop change » : garder la valeur précédente dans un état, et si `value !== prev`, remettre les brouillons pendant le rendu (https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes). Ajouter un commentaire qui explique ce choix (support d'apprentissage).
  - `AerodromeWeatherCard` passe `value={inputs.wind ?? undefined}` et reconvertit en `null` à l'écriture.
- [ ] **Step 4 :** relancer : vert. Puis lancer les quatre commandes du gate.
- [ ] **Step 5 :** commit `refactor(wind): shared Wind type, WindInput without effect`.

### Task 2 : Types des branches renommés, segments complets, garde

**Files :**
- Create : `src/lib/branch.ts`, `src/__tests__/lib/branch.test.ts`
- Modify : `src/types/dossier.ts`, `src/lib/dossier.ts`, `src/lib/aviation/windTriangle.ts`, `fuelCalc.ts`, `dossierTotals.ts`, `aerodromeRoles.ts` (types seulement), et tous les consommateurs que le compilateur signale :
  - `components/ui/SegmentCard.tsx`, `SegmentsSection.tsx` ;
  - `features/branches/BranchesPanel.tsx` ;
  - `features/fuel/FuelPanel.tsx` ;
  - `features/perf/PerfPanel.tsx` ;
  - `features/dossier/DossierHeader.tsx`, `DossierPrintSheet.tsx`.
- Test : `src/__tests__/lib/dossier.test.ts`, `src/__tests__/features/dossier/dossierFile.test.ts`, `src/__tests__/aviation/windTriangle.test.ts`, `fuelCalc.test.ts`, `dossierTotals.test.ts`, `src/__tests__/fuel/FuelPanel.test.tsx`, `src/__tests__/dossier/DossierPrintSheet.test.tsx`, `src/__tests__/features/dossier/DossierHeader.test.tsx`, plus les tests existants à adapter aux nouveaux noms

**Interfaces :**
- Produces (`@/types/dossier`) :
  - `FlightAerodrome { id; icao: string; role }` ;
  - `FlightSegment { id; role; name; distanceNm?: number; headingMagDeg?: number; wind?: Wind }` ;
  - `type CompleteSegment = FlightSegment & { distanceNm: number; headingMagDeg: number }` ;
  - `type CompleteBranch = Omit<FlightBranch, 'segments'> & { segments: CompleteSegment[] }`.
- Produces (`@/lib/branch`) :
  - `createBranch(label: string): FlightBranch`, avec un segment `ENROUTE` nommé « Vol », sans distance, cap ni vent ;
  - `createSegment(role: FlightSegmentRole, name: string): FlightSegment` ;
  - `isFlightBranch(value: unknown): value is FlightBranch` ;
  - `isSegmentComplete(s: FlightSegment): s is CompleteSegment` ;
  - `completeBranch(b: FlightBranch): CompleteBranch | undefined`, qui renvoie `undefined` si un segment est incomplet ;
  - `enrouteDistanceNm(b: FlightBranch): number | undefined`, la somme des segments `ENROUTE`, ou `undefined` si l'un n'a pas de distance.
- Produces (`lib/aviation`) :
  - `computeSegmentWind(headingMagDeg, tas, wind)` : seul le paramètre est renommé ;
  - `computeSegmentTiming(segment: CompleteSegment, tas)` ;
  - `computeBranchFuel(branch: CompleteBranch, fi, regime)` ;
  - `DossierTotals.totalDistanceNm?: number`, absent si une distance manque ; les temps sont absents si une branche est incomplète.

- [ ] **Step 1 : tests.**
  - `isFlightBranch` accepte `createBranch('Aller')` et une branche complète avec aérodromes, déroutement et vent. Elle refuse :
    - un segment avec `headingMag` à la place de `headingMagDeg` et une distance en chaîne ;
    - `wind: null` ;
    - un aérodrome avec `identifier` à la place d'`icao`, ou un rôle inconnu ;
    - aucun segment `ENROUTE` ;
    - deux segments `ALTERNATE`.
  - `isDossier` refuse un `makeDossier` dont une branche est à l'ancienne forme.
  - `parseDossierFile` refuse ce même dossier avec « Fichier de dossier invalide ».
  - `completeBranch` et `enrouteDistanceNm` : `undefined` si un segment n'a pas de distance (ou pas de cap, pour `completeBranch`) ; sinon la somme, `ALTERNATE` exclu.
  - `computeDossierTotals` sur le dossier de `makeDossier()` (segment vide) : `totalDistanceNm` et les temps absents, `branchCount` 1.
  - Écrans :
    - `DossierHeader` affiche « — » pour la distance d'un dossier neuf ;
    - `FuelPanel` affiche « Distance ou cap manquant sur un segment : carburant non calculé. » et garde la liste des segments éditable ;
    - `DossierPrintSheet` affiche « — » pour la distance et le carburant de la branche.
- [ ] **Step 2 :** lancer les tests ciblés : échec attendu.
- [ ] **Step 3 : implémenter.**
  - Renommer les champs.
  - `DossierFactory.create` utilise `createBranch('Aller')`.
  - `isDossier` utilise `isFlightBranch`, qui s'appuie sur `isWind` et accepte un nombre absent ou fini.
  - Les consommateurs appellent `completeBranch`, `enrouteDistanceNm` ou `isSegmentComplete` avant tout calcul. Les saisies de `SegmentCard` gardent `Number(...)` jusqu'à la tâche 3.
  - Les fixtures de test des fichiers `aviation/` prennent les nouveaux noms.
- [ ] **Step 4 :** lancer le gate complet.
- [ ] **Step 5 :** commit `refactor(branches): renamed branch fields, unknown values absent, deep dossier guard`.

### Task 3 : Segments dans `features/dossier/segments/`, saisie vide = absente

**Files :**
- Move : `src/components/ui/SegmentCard.tsx` et `SegmentsSection.tsx` → `src/features/dossier/segments/`. Leurs tests vont de `src/__tests__/components/` à `src/__tests__/features/dossier/segments/`.
- Modify : `src/lib/branch.ts`, les importeurs (`features/branches/BranchesPanel.tsx`, `features/fuel/FuelPanel.tsx`)
- Test : `src/__tests__/lib/branch.test.ts`

**Interfaces :**
- Produces (`@/lib/branch`), des fonctions pures qui renvoient une nouvelle branche :
  - `addEnrouteSegment(b)` : ajoute avant le segment `ALTERNATE` s'il existe, sinon à la fin, avec un nom vide ;
  - `removeSegment(b, segmentId)` : sans effet sur `ALTERNATE` ou sur le dernier `ENROUTE` ;
  - `moveSegment(b, segmentId, dir: -1 | 1)` : parmi les `ENROUTE` seulement ;
  - `replaceSegment(b, segment)`.

- [ ] **Step 1 : tests.**
  - Les quatre fonctions de `lib/branch`, avec les cas limites ci-dessus.
  - `SegmentCard` : vider « Dist (nm) » appelle `onChange` avec un segment **sans** `distanceNm`, et la carte affiche « Durée: — ». Saisir `12,5` donne `12.5`. Même chose pour le cap.
- [ ] **Step 2 :** lancer les tests : échec attendu.
- [ ] **Step 3 : implémenter.**
  - `SegmentsSection` délègue à `lib/branch`.
  - `SegmentCard` parse avec `parseNumber` (`@/utils/parse`) : vide ou invalide → champ retiré de l'objet, pas `undefined` laissé en place.
  - Le résumé replié affiche « — nm » quand la distance manque.
- [ ] **Step 4 :** lancer le gate complet.
- [ ] **Step 5 :** commit `refactor(segments): segment editing in features/dossier/segments, empty input stays absent`.

### Task 4 : Panneau des branches dans `features/dossier/branches/`

**Files :**
- Move et découpage de `src/features/branches/BranchesPanel.tsx` vers `src/features/dossier/branches/` :
  - `BranchesPanel.tsx` : onglets des vols, ajout et suppression ;
  - `BranchView.tsx` : une branche ;
  - `AddAerodromeModal.tsx` ;
  - `BranchMap.tsx` : modale Leaflet, icônes, couleur de route.
- Le test `src/__tests__/branches/BranchesPanel.test.tsx` va dans `src/__tests__/features/dossier/branches/`. Les dossiers vides `features/branches` et `__tests__/branches` sont supprimés.
- Modify : `src/lib/branch.ts`, `src/features/dossier/DossierScreen.tsx` (import)
- Test : `src/__tests__/lib/branch.test.ts`, `src/__tests__/features/dossier/branches/AddAerodromeModal.test.tsx`

**Interfaces :**
- Produces (`@/lib/branch`) :
  - `addAerodrome(b, icao, role)` : normalise avec `normalizeIcao` et applique `syncAlternateSegment` ;
  - `removeAerodrome(b, aerodromeId)` ;
  - `cycleAerodromeRole(b, aerodromeId)` ;
  - `syncAlternateSegment(b)`, déplacé tel quel depuis le panneau, avec `createSegment('ALTERNATE', 'Déroutement')`.
- `BranchesPanel` garde ses props : `{ branches, aircraft, onUpdate }`.

- [ ] **Step 1 : tests.**
  - `lib/branch` :
    - ajouter un aérodrome `ALTERNATE` crée un segment `ALTERNATE` ;
    - en ajouter un deuxième n'en crée pas d'autre ;
    - retirer le dernier aérodrome `ALTERNATE` retire le segment ;
    - passer par le cycle de rôles vers `ALTERNATE`, puis au-delà, fait apparaître puis disparaître le segment ;
    - `addAerodrome(b, ' lfpn ', 'DEP')` stocke `LFPN`.
  - `AddAerodromeModal` : en mode « Identifiant libre », taper `lfxx` puis « Ajouter » appelle `onAdd` avec `LFXX`.
- [ ] **Step 2 :** lancer les tests : échec attendu.
- [ ] **Step 3 : implémenter.**
  - Découper sans changer le rendu.
  - `BranchView` passe par `lib/branch`.
  - Le bouton carte affiche `enrouteDistanceNm`, ou « — nm » si elle manque.
  - `addBranch` utilise `createBranch(\`Vol ${n}\`)`.
- [ ] **Step 4 :** lancer le gate complet. Puis vérifier dans le navigateur (voir la mémoire `reference_running_app_smoke_test`) :
  - créer un dossier, ajouter DEP, ARR et ALT ;
  - saisir distance, cap et vent ;
  - vider la distance → « — » ;
  - l'onglet Carbu affiche le message, puis le calcul une fois la distance remise ;
  - recharger la page → tout est conservé ;
  - aucune erreur console.
- [ ] **Step 5 :** commit `refactor(branches): branches tab in features/dossier/branches, editing as pure functions`.

### Task 5 : Documentation

**Files :** `docs/conventions.md` (introduction et exemples d'arborescence), `CLAUDE.md` (section « Refonte en cours »)

- [ ] **Step 1 : mettre à jour la documentation.**
  - L'onglet Vols est migré, sous `features/dossier/branches/` et `segments/`.
  - Les onglets restants vont sous `features/dossier/<onglet>/`.
  - Ajouter la règle « segment complet = distance et cap » comme exemple de la section « Valeur inconnue = absente ».
  - Retirer `headingMag` des exemples d'anciens noms.
- [ ] **Step 2 :** lancer le gate complet, puis commit `docs: conventions and CLAUDE.md after the branches tab migration`.
- [ ] **Step 3 :** publication, **après confirmation de l'utilisateur** : push de `refactor/branches`, puis PR vers `master`.
