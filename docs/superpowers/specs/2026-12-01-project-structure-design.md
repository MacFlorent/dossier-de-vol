# Refonte de la structure du projet — design

## Intention

Le projet est fonctionnel mais a grandi sans plan : les structures de données sont désordonnées (types mélangés dans un seul `src/types/index.ts`, unités implicites, doublons, liens faibles entre objets), le stockage est appelé directement depuis les écrans, la navigation est un automate maison, et il n'y a ni CI ni déploiement. Une première tentative de refonte (modèle `Aircraft` réécrit d'un coup) a cassé tout le build (~200 erreurs TS) et a été abandonnée en cours de route.

Le projet est autant un outil utile (préparation de vol : navlog, carburant, masse & centrage, performances) qu'un **support d'apprentissage de React**. L'objectif est une structure conforme aux pratiques habituelles de l'écosystème React/Vite, que l'auteur comprend et peut maintenir, et dont les conventions pourront être reprises dans le projet frère `heure-de-vol`.

## Objectifs

- Une structure de dossiers lisible avec une règle de placement simple.
- Des types de données propres, par domaine, avec factories et unités explicites.
- Une couche d'accès aux données asynchrone (IndexedDB) derrière TanStack Query, prête à être remplacée plus tard par une base hébergée.
- Une navigation par URL (React Router).
- Une gestion d'erreurs centralisée.
- Un style basé sur des tokens de thème Tailwind.
- Des tests et une CI GitHub qui bloquent les régressions ; un déploiement automatique.
- Un document de conventions et un `CLAUDE.md` qui expliquent tout cela.

## Non-objectifs

- Aucune nouvelle fonctionnalité métier. Le backlog de `docs/evolution/notes_generales.md` vient après.
- Pas de base hébergée (Supabase ou autre) pour l'instant, pas de mode hors ligne/synchronisation.
- Pas de look commun avec `heure-de-vol` : chaque app garde son identité visuelle.
- Pas de refonte du système de formulaires (revu plus tard, avec l'éditeur d'avion).

## Anti-objectifs (ce qui ferait échouer la refonte même si elle « marche »)

- Un build cassé pendant des jours : chaque étape doit laisser lint, typecheck, tests et build au vert.
- Des calculs aéronautiques modifiés par effet de bord. `src/lib/aviation/` est porté tel quel ; seuls les noms de champs changent, et ses tests doivent continuer à passer.
- Une donnée manquante affichée comme un blanc ou un zéro silencieux dans un calcul.
- Des conventions que l'auteur ne comprend pas : chaque convention est expliquée dans `docs/conventions.md`, avec son pourquoi.

## Contraintes

- **Aucune compatibilité avec les données existantes.** localStorage, exports JSON de flotte/dossier : tout peut être cassé. Pas de code de migration.
- Même stack (React 19, Vite, TypeScript, Tailwind 4, Vitest, vite-plugin-pwa, Leaflet, TanStack Query, ce dernier déjà installé et fourni dans `main.tsx` mais jamais utilisé), **mise à jour aux dernières versions** en début de refonte (voir étape 1.1). Au 2026-12-02, `npm audit` signale 28 vulnérabilités (1 critique, 8 hautes, presque toutes dans l'outillage de build/test). Des versions majeures sont disponibles : TypeScript 7, Vitest 5, jsdom 31, jest-dom 8, vite-plugin-pwa 2.
- Dépôt GitHub public `MacFlorent/dossier-de-vol`, branche principale `master`.
- État de départ : la branche `feat/aircraft-changes` pointe sur le même commit que `master` (vert : 489 tests) et porte la refonte abandonnée en modifications non commitées.

## Approches envisagées

- **A. Remodeler sur place, couche par couche** (CI, chemins, tests, thème, routeur, stockage, puis modèle Aircraft en dernier). Toujours fonctionnel, mais mélange ancien/nouveau longtemps et traite le vrai problème en dernier.
- **B. Squelette neuf puis portage fonctionnalité par fonctionnalité.** Structure propre d'emblée, mais app inutilisable jusqu'à la fin du portage — exactement le schéma « tout ou rien » qui a fait caler la première tentative.
- **C. Fondations d'abord, puis migration d'une fonctionnalité à la fois (hybride).** **Retenue.** Les fondations cohabitent avec l'ancien code ; chaque fonctionnalité passe ensuite entièrement dans la nouvelle structure en une étape. Le modèle Aircraft est traité tôt (première fonctionnalité) et le build ne reste jamais cassé. Coût accepté : quand Aircraft change, les onglets du dossier qui lisent ses champs subissent des renommages mécaniques avant leur propre migration.

## Structure cible

### Arborescence

```
src/
├── app/                  # Assemblage : routes, providers, gestion d'erreurs globale, layout (AppChrome)
├── components/ui/        # Composants génériques réutilisés par plusieurs features (Button, Card, Modal, …)
├── features/
│   ├── aircraft/         # Liste, éditeur, import de flotte, queries.ts
│   ├── aerodromes/
│   ├── home/
│   └── dossier/          # Coquille du dossier + un sous-dossier par onglet
│       ├── branches/
│       ├── fuel/
│       ├── wb/
│       ├── perf/
│       └── print/
├── lib/
│   ├── aviation/         # Moteurs de calcul purs (inchangés hormis renommages de champs)
│   └── database/         # IndexedDB : schéma, ouverture, un repository par entité
├── types/                # Types métier partagés, un fichier par domaine
├── utils/                # Petites fonctions génériques (format, nombres, dates, logger)
├── constants/
└── __tests__/            # Arbre de tests miroir de src/ (voir « Tests »)
```

`screens/` disparaît : ses écrans rejoignent leur feature (`AircraftEditorScreen` → `features/aircraft/AircraftEditor.tsx`, etc.).

### Règle de placement

> Utilisé par une seule feature → vit dans le dossier de cette feature.
> Utilisé par deux ou plus → remonte dans un dossier partagé (`types/`, `components/ui/`, `lib/`, `utils/`).

`lib/` = infrastructure de l'app et moteurs métier (base de données, calculs aéronautiques). `utils/` = petits helpers génériques sans connaissance du métier. *(Choix de conception, à corriger si besoin.)*

### Types et « classes »

- Un fichier par domaine dans `src/types/` : `aircraft.ts` (avec ses sous-types wb, performance, régime, `WbPoint`), `dossier.ts` (dossier, branches, segments, saisies carburant et perfs), `aerodrome.ts`, `wind.ts` si partagé. Pas de barrel `types/index.ts` pour les nouveaux fichiers : on importe le fichier précis (`@/types/aircraft`). *(Choix de conception : évite les imports circulaires et rend la provenance visible.)*
- Chaque type stocké est une **interface + une factory** objet (`XxxFactory.empty()`, `XxxFactory.fromObject(partial)`), comme dans la refonte entamée et dans `heure-de-vol`. Pas de classes pour les données : elles passent en JSON (stockage) et dans l'état React, qui détecte les changements par référence.
- Le comportement vit dans des fonctions pures séparées (`lib/aviation/wbCalc.ts` : `computeWB(aircraft, loading)`).
- Les classes sont réservées aux objets techniques avec état ou cycle de vie : repositories de la base, `ErrorBoundary`.
- **Une valeur inconnue est absente, jamais zéro** (décision de l'auteur). Tout nombre saisi par l'utilisateur qui peut ne pas encore être connu est optionnel (`undefined`). Les factories n'inventent pas de zéros : `empty()` et `fromObject()` laissent ces champs absents. Les calculs qui en dépendent renvoient un résultat « données manquantes » explicite que l'écran affiche. Les tableaux restent des tableaux vides. Les champs où 0 est une vraie valeur par défaut métier (ex. facteur pilote 0 %, roulage 10 min) gardent leur défaut, documenté dans la factory.
- **Toute grandeur numérique porte son unité dans son nom** (`armMm`, `weightKg`, `tasKt`, `fuelBurnLH`, `distanceM`, `lengthM`, `elevationFt`). Plus de tuples (`[kg, mm]` → `WbPoint`).
- Les **résultats de calcul** (`WBResult`, `PerfConditions`, …) sont déclarés dans le fichier qui les calcule, pas dans `types/`.
- L'**état d'écran** (`Screen`, `DossierTab`) quitte `types/` : il est remplacé par les routes ou vit dans la feature concernée.
- Les liens entre objets passent par des ids explicites. Un même fait n'est stocké qu'une fois (ex. `TerrainPerfInputs` a aujourd'hui `windKt` et `wind`).
  - *Portée (choix de conception)* : cette refonte supprime les doublons **à l'intérieur d'un même objet** et renomme les champs. Les aérodromes restent identifiés par leur code OACI (clé naturelle, déjà unique). Les valeurs d'aérodrome surchargées par dossier (`toda`, `lda`, `elevation`, `selectedRunway`) et le snapshot d'avion sont conservés tels quels : les repenser change le comportement et relève du backlog (« Perfs : clarifier ce qui est éditable »).

### Modèle Aircraft cible

Repris des fichiers de la refonte entamée (`src/types/aircraft*.ts`, `wb-point.ts`), corrigé :

```ts
interface Aircraft {
  id: string               // UUID interne, obligatoire, jamais affiché
  registration: string     // unique dans la flotte (vérifié à l'enregistrement et à l'import)
  type: string             // ex. "DR400-120"
  regimes: AircraftRegime[]          // premier = régime par défaut du navlog
  wb?: AircraftWb                    // emptyWeightPoint, envelopePoints: WbPoint[], stations
  performance?: AircraftPerformance  // { takeoff?: PerformanceTable; landing?: PerformanceTable }
}
```

Correction par rapport au brouillon : le brouillon avait fusionné les tables décollage et atterrissage en une seule. `PerformanceTable` reprend le contenu de l'actuel `AircraftPerformance` du brouillon (axes et valeurs suffixés par l'unité) ; `AircraftPerformance` contient les deux tables.

Décisions de l'auteur :
- **Identité** : UUID interne + immatriculation unique. Corriger une immatriculation est une simple modification. Les adresses utilisent l'id (`/aircraft/:id`). L'import de flotte détecte les doublons par immatriculation.
- **Pas de nom libre** : le champ `name` disparaît. Partout (listes, sélecteurs, en-têtes, impression, modèles), l'avion est désigné par un libellé calculé `immatriculation · type` (ex. `F-BPCT · DR400-120`), fourni par une seule fonction utilitaire. Une duplication produit une immatriculation vide à saisir, au lieu du suffixe « (copie) ».
- **`sdReference` supprimé** (champ « Référence SkyDemon ») du modèle, de l'éditeur, de l'export et des modèles. Il sera repensé avec l'import SkyDemon du backlog.

`wb` et `performance` sont optionnels : un avion peut exister avant d'avoir ses données. Tout calcul qui en a besoin renvoie un résultat explicite « données manquantes » que l'écran affiche (voir « Erreurs », validation).

Les modèles d'avion de `resources/*.json` (DR221, DR42, DR48) sont réécrits au nouveau format. Le snapshot d'avion dans le dossier est conservé (comportement actuel).

### Données : IndexedDB + TanStack Query

- `lib/database/` sur le modèle de `heure-de-vol` : `schema.ts`, `database.ts` (ouverture via `idb`, version, création des stores), un repository par entité (`aircraft`, `dossiers`, `aerodromes`), un singleton exporté. API **asynchrone** (`list`, `get`, `save`, `delete`, …).
- Les écrans n'appellent jamais la base directement : ils passent par des hooks TanStack Query dans `features/<x>/queries.ts` (`useAircraftList()`, `useSaveAircraft()`, …), qui invalident le cache après mutation.
- La base d'aérodromes est amorcée depuis `resources/aerodromes.json` au premier lancement (comportement actuel de `initAerodromeDb`).
- Export/import JSON de flotte et de dossier conservés (format nouveau, `version: 2`).
- Le passage futur à une base hébergée ne doit toucher que `lib/database/`.

### Navigation : React Router

- `HashRouter` (compatible GitHub Pages sans astuce de 404). Adresses indicatives : `/`, `/aircraft`, `/aircraft/new`, `/aircraft/:id`, `/aerodromes`, `/dossier/:id/:tab` (`tab` ∈ branches, fuel, wb, perf), `/dossier/:id/print`.
- Le dossier ouvert et son onglet viennent de l'URL ; le dossier est chargé par son id via TanStack Query. L'automate `useReducer` de `App.tsx` disparaît.
- La sauvegarde implicite du dossier (actuellement un `useEffect` dans `App.tsx`) devient une mutation déclenchée par l'écran du dossier.

### Erreurs

- **Centralisées par défaut** : les erreurs remontent et sont attrapées en un seul endroit — un gestionnaire unique alimenté par trois sources : l'`ErrorBoundary` racine (erreurs de rendu), les `onError` globaux du `QueryCache`/`MutationCache` de TanStack Query, et les écouteurs `window` `error`/`unhandledrejection`. Toutes passent par un `logger` (repris de `heure-de-vol`) et affichent le même écran ou bandeau d'erreur.
- **Gestion spécifique, seulement quand c'est pertinent** : validation des données avant calcul (motif existant de `perfTableValidation.ts` : on renvoie `{ errors, warnings }`, l'écran les affiche) et traitement contrôlé de quelques opérations précises (ex. import d'un fichier JSON invalide). Pas de try/catch systématique.

### Style

- Chaque app garde son look. Les couleurs, typo et rayons actuels de `src/index.css` deviennent des tokens Tailwind déclarés dans `@theme`, utilisés comme classes (`text-text-1`, `bg-card`, `border-amber`) à la place des 476 `text-[var(--…)]`.
- `src/App.css` (vestige du gabarit Vite, importé nulle part) est supprimé.
- Le test `index-css-tokens.test.ts` est adapté aux nouveaux tokens.

### Tests

- Arborescence de tests **séparée qui reflète exactement `src/`** (choix de l'auteur). Un fichier déplacé = un test déplacé. Le dossier actuel `src/__tests__/` est conservé comme racine de cet arbre miroir.
- Priorités : calculs aéronautiques (exhaustifs), couche base de données (contre `fake-indexeddb`), écrans (parcours clés seulement).
- Les tests de bout en bout (Playwright), s'ils viennent un jour, iront dans un dossier `e2e/` à la racine.

### CI/CD

- `.github/workflows/ci.yml` : à chaque push et pull request — install, lint, typecheck, tests, build.
- Protection de `master` : merge impossible si la CI échoue.
- `.github/workflows/deploy.yml` : à chaque merge sur `master`, build et publication sur GitHub Pages (`macflorent.github.io/dossier-de-vol`). Vite `base: '/dossier-de-vol/'`, et `scope`/`start_url` du manifeste PWA alignés. Pas de préversions.
- `.github/dependabot.yml` pour les dépendances npm et les actions GitHub, avec alertes de sécurité activées. Les mises à jour mineures sont groupées en une PR hebdomadaire ; chaque version majeure arrive dans sa propre PR. La CI valide chaque PR avant merge.
- `npm audit --audit-level=high` dans la CI (voir étape 1.3).

### Documentation

- `docs/conventions.md` : toutes les conventions ci-dessus avec leur pourquoi, rédigé pour être copiable dans `heure-de-vol`.
- `CLAUDE.md` : présentation du projet, commandes, arborescence, renvoi vers `docs/conventions.md`.
- `README.md` : remplace le gabarit Vite (présentation de l'app, lancement, déploiement).

## Ordre de migration

Chaque étape est une branche et une PR séparées, et laisse lint, typecheck, tests et build au vert.

**Étape 0 — Repartir d'un état vert.** Les documents non commités sont conservés sur la ligne principale : ce document, `docs/evolution/notes_generales.md`, `docs/evolution/evolution_aircraft.md`, `docs/references/ts_strcuture_example.md`. Seules les modifications de **code** de la refonte abandonnée (`src/`, `tsconfig.app.json`, `vite.config.ts`) partent dans une branche `wip/aircraft-model-draft`, gardée comme référence ; la branche de travail revient au niveau de `master` pour le code. *(Choix de conception.)*

**Étape 1 — Fondations** (cohabitent avec l'ancien code) :
1. **Mise à jour des dépendances**, avant tout le reste, pour que la refonte parte d'une base à jour :
   - fixer la version de Node du projet (`.nvmrc` + `engines` dans `package.json`), utilisée aussi par la CI ;
   - mises à jour dans les plages existantes + `npm audit fix` : corrige 27 des 28 vulnérabilités ;
   - puis **une version majeure par commit**, tests au vert à chaque fois : Vitest 5 (avec `@vitest/coverage-v8` et `@vitest/ui`), jsdom 31, jest-dom 8, vite-plugin-pwa 2 (corrige la dernière vulnérabilité), @types/node aligné sur la version de Node fixée ;
   - TypeScript 7 seulement si `typescript-eslint` et Vite le prennent en charge à ce moment-là ; sinon rester en 6 et le noter dans `docs/conventions.md`.
   - Objectif : `npm audit` sans vulnérabilité haute ou critique.
2. Documentation : `docs/conventions.md`, `CLAUDE.md`, `README.md`.
3. CI + Dependabot + protection de `master`. La CI lance aussi `npm audit --audit-level=high` : une nouvelle vulnérabilité haute ou critique fait échouer le build.
4. Déploiement GitHub Pages.
5. Alias `@/` (Vite, TypeScript, Vitest).
6. Tokens de thème Tailwind et remplacement mécanique des `[var(--…)]` ; suppression de `App.css`.
7. Gestion d'erreurs centralisée + `logger`.
8. React Router : routes pointant vers les écrans existants ; suppression de l'automate de `App.tsx`.
9. Infrastructure `lib/database/` (ouverture, schéma, test avec `fake-indexeddb`), sans repository métier. Ajoute `idb`, React Router et `fake-indexeddb` à leurs dernières versions.

**Étape 2 — Fonctionnalités, une à la fois.** Chacune passe en entier dans la nouvelle structure : types du domaine, repository, hooks `queries.ts`, composants déplacés, tests déplacés en miroir.
1. **Aircraft** : nouveau modèle, repository, liste/éditeur/import, modèles `resources/*.json` réécrits ; renommages mécaniques dans `lib/aviation/` et dans les onglets du dossier qui lisent l'avion.
2. **Aérodromes.**
3. **Accueil + coquille du dossier** (repository des dossiers, création, ouverture, sauvegarde implicite, en-tête).
4. **Onglets du dossier**, un par un : branches, carburant, masse & centrage, performances, impression.

**Étape 3 — Nettoyage final** : suppression de `lib/storage.ts`, `lib/icao/aerodromeDb.ts`, de l'ancien `types/index.ts` et de tout code mort ; relecture de `docs/conventions.md` contre le code réel.

## Questions de comportement à traiter plus tard (hors périmètre)

- Snapshot d'avion dans le dossier : un dossier existant doit-il garder les anciennes valeurs après une nouvelle pesée ? (Comportement actuel conservé : snapshot.)
- Vérification des calculs contre les fichiers Excel sur cas réels ; facteur pilote appliqué au roulage/intégration/déroutement.
- Tout le backlog de `docs/evolution/notes_generales.md`.

## Laissé au constructeur

- Découpage exact des PR à l'intérieur de chaque étape et noms de branches.
- Noms précis des tokens de thème.
- Signature exacte des repositories et des hooks de requête.
- Remplacement éventuel de `lib/nanoid.ts` par `crypto.randomUUID()`.
- Emplacement de `useMediaQuery` et `lib/format/` selon la règle de placement.
