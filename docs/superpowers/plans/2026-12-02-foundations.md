# Fondations de la refonte — plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** Mettre en place, sans changer le comportement de l'app, les fondations de la nouvelle structure : dépendances à jour, documentation des conventions, CI/CD GitHub, alias `@/`, tokens de thème Tailwind, gestion d'erreurs centralisée, React Router et infrastructure IndexedDB.

**Architecture :** Approche « fondations d'abord » (C) du design. Chaque tâche cohabite avec l'ancien code (localStorage, écrans dans `src/screens/`) et laisse lint, typecheck, tests et build au vert. Les migrations de fonctionnalités (Aircraft, aérodromes, dossier) font l'objet de plans séparés.

**Tech Stack :** React 19, Vite 8, TypeScript, Tailwind 4, Vitest, Testing Library, TanStack Query 5, React Router 7, idb + fake-indexeddb, GitHub Actions, GitHub Pages.

**Spec :** `docs/superpowers/specs/2026-12-01-project-structure-design.md`

## Global Constraints

- Aucun changement de comportement visible : mêmes écrans, mêmes calculs, même rendu visuel (couleurs identiques au token près).
- `src/lib/aviation/` n'est pas modifié dans ce plan.
- Après chaque tâche : `npm run lint`, `npx tsc -b`, `npx vitest run`, `npm run build` passent.
- Tests dans l'arbre miroir `src/__tests__/` (un fichier `src/x/y.ts` → `src/__tests__/x/y.test.ts`).
- Textes de l'interface en français.
- Pas de compatibilité avec les données existantes requise.
- Dépôt `MacFlorent/dossier-de-vol`, branche principale `master`. Toute action sortante (push, création de PR, réglages GitHub) se fait **après confirmation de l'utilisateur**.
- Avant chaque commit : `git branch --show-current` doit afficher la branche attendue (sous-agents : préfixer chaque commande par `cd /d/Projects/React/dossier-de-vol &&`).
- Commits terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Lien direct ou rechargement sur un dossier** (`#/dossier/<id>/fuel` ouvert à froid) : le dossier se charge et l'onglet Carburant est actif. → test dans la tâche 9.
2. **Bouton précédent du navigateur** après accueil → dossier → changement d'onglet : revient à l'onglet précédent, puis à l'accueil. → test dans la tâche 9.
3. **Dossier supprimé ou id inconnu dans l'URL** : message « Dossier introuvable » avec lien vers l'accueil, pas de plantage. → test dans la tâche 9.
4. **Erreur dans un gestionnaire asynchrone** (clic qui rejette une promesse, hors rendu) : bandeau d'erreur, l'app reste utilisable. → test dans la tâche 8.
5. **App servie sous `/dossier-de-vol/`** sur GitHub Pages : les assets, le manifeste PWA et le service worker sont résolus sous ce chemin. → vérification dans la tâche 5.

---

### Task 1 : Étape 0 — repartir d'un état vert

**Files :**
- Commit sur la branche courante : `docs/evolution/notes_generales.md`, `docs/evolution/evolution_aircraft.md`, `docs/references/ts_strcuture_example.md`
- Commit sur `wip/aircraft-model-draft` : tout le reste des modifications non commitées (`src/`, `tsconfig.app.json`, `vite.config.ts`)

- [ ] **Step 1 : Vérifier le point de départ**

Run : `git branch --show-current && git status --short`
Expected : branche `feat/aircraft-changes` ; modifications listées dans `docs/`, `src/`, `tsconfig.app.json`, `vite.config.ts`.

- [ ] **Step 2 : Commiter les documents sur la branche courante**

```bash
git add docs/evolution/notes_generales.md docs/evolution/evolution_aircraft.md docs/references/ts_strcuture_example.md
git commit -m "docs: backlog notes, aircraft evolution notes, structure reference"
```

- [ ] **Step 3 : Mettre le brouillon de code de côté**

```bash
git switch -c wip/aircraft-model-draft
git add -A src tsconfig.app.json vite.config.ts
git commit -m "wip: abandoned aircraft model draft (reference only, does not build)"
git status --short   # Expected: vide
```

- [ ] **Step 4 : Revenir et renommer la branche de travail**

```bash
git switch feat/aircraft-changes
git branch -m refactor/foundations
```

- [ ] **Step 5 : Vérifier l'état vert**

Run : `npx tsc -b && npx vitest run`
Expected : aucune erreur TS ; `Tests 489 passed`.

---

### Task 2 : Version de Node + mises à jour dans les plages + audit

**Files :**
- Create : `.nvmrc`
- Modify : `package.json`, `package-lock.json`

- [ ] **Step 1 : Fixer Node**

`.nvmrc` contient `26`. Dans `package.json`, ajouter `"engines": { "node": ">=26" }` et renommer `"name"` en `"dossier-de-vol"` (vestige `pilot-toolkit`).

- [ ] **Step 2 : Mises à jour dans les plages + audit**

Run : `npm update && npm audit fix`
Puis : `npm audit --audit-level=high`
Expected : il ne reste au plus que la chaîne `vite-plugin-pwa → workbox-build → glob/minimatch` (modérée, corrigée en tâche 3).

- [ ] **Step 3 : Vérifier**

Run : `npm run lint && npx tsc -b && npx vitest run && npm run build`
Expected : tout passe, 489 tests.

- [ ] **Step 4 : Commit**

```bash
git add .nvmrc package.json package-lock.json
git commit -m "chore: pin Node 26, update deps within ranges, npm audit fix"
```

---

### Task 3 : Montées de versions majeures

**Files :** `package.json`, `package-lock.json`, plus les fichiers que chaque guide de migration impose (`vite.config.ts`, `src/__tests__/setup.ts`, configs TS).

Pour **chaque** ligne ci-dessous, dans cet ordre : installer, lire les notes de version ou le guide de migration du paquet, adapter, puis lancer `npm run lint && npx tsc -b && npx vitest run && npm run build`. Tout doit passer, avec 489 tests. Ensuite un commit `chore(deps): <paquet> <version>`. Si une montée ne passe pas après adaptation raisonnable, l'annuler (`git checkout package.json package-lock.json` + fichiers touchés), noter la raison dans le message de fin de tâche et passer à la suivante.

- [ ] **Step 1 :** `npm i -D vitest@5 @vitest/coverage-v8@5 @vitest/ui@5` (guide : vitest.dev/guide/migration)
- [ ] **Step 2 :** `npm i -D jsdom@31`
- [ ] **Step 3 :** `npm i -D @testing-library/jest-dom@8` (vérifier le chemin d'import dans `src/__tests__/setup.ts`)
- [ ] **Step 4 :** `npm i -D vite-plugin-pwa@2`. Vérifier ensuite : `npm audit --audit-level=moderate` → `found 0 vulnerabilities`.
- [ ] **Step 5 :** `npm i -D @types/node@26`
- [ ] **Step 6 : TypeScript 7, sous condition**

Run : `npm view typescript-eslint@latest peerDependencies` et `npm view vite@latest peerDependencies`
Si la plage `typescript` de `typescript-eslint` accepte 7.x, alors `npm i -D typescript@7`, puis vérifier et commiter comme ci-dessus. Sinon, rester en 6 et noter « TypeScript 7 non pris en charge par typescript-eslint au 2026-12 » ; la tâche 4 le reporte dans `docs/conventions.md`.

- [ ] **Step 7 : Vérification finale**

Run : `npm outdated` → seules les majeures volontairement écartées restent listées. `npm audit --audit-level=high` → 0.

---

### Task 4 : Documentation — conventions, CLAUDE.md, README

**Files :**
- Create : `docs/conventions.md`, `CLAUDE.md`
- Modify : `README.md` (remplacement complet)

Tout en français. Chaque convention donne la règle **et son pourquoi** (anti-objectif du design : « des conventions que l'auteur ne comprend pas »).

- [ ] **Step 1 : `docs/conventions.md`**, rédigé pour être copiable dans `heure-de-vol` (aucune référence propre au métier hors exemples). Sections, reprises du design (sections indiquées) :
  1. Arborescence et règle de placement (« Arborescence », « Règle de placement », définition `lib/` vs `utils/`).
  2. Types : interface + factory, pas de classes pour les données (et pourquoi : JSON + état React par référence), classes réservées aux objets techniques, unité dans le nom, **valeur inconnue = absente, jamais zéro**, résultats de calcul colocalisés, état d'écran hors de `types/`, imports directs sans barrel.
  3. Données : repositories asynchrones dans `lib/database/`, hooks TanStack Query dans `features/<x>/queries.ts`, jamais d'accès direct à la base depuis un composant.
  4. Navigation : React Router, `HashRouter`, l'URL porte l'état de navigation.
  5. Erreurs : centralisées par défaut (trois sources → un gestionnaire), gestion spécifique seulement pour la validation et quelques opérations précises ; motif `{ errors, warnings }`.
  6. Style : tokens `@theme`, jamais `[var(--…)]`, table des tokens (tâche 7).
  7. Tests : arbre miroir, priorités (calculs > base > écrans), `e2e/` réservé.
  8. CI/CD et dépendances : ce que vérifie la CI, déploiement, Dependabot, Node fixé, statut TypeScript 7 (tâche 3).
  9. Git : une branche par étape, messages de commit conventionnels (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`), tag `// FGA` pour les personnalisations de code tiers.

Les sections 4 à 6 décrivent la cible. Les tâches 7 à 9 les complètent ou les corrigent si l'implémentation diffère.

- [ ] **Step 2 : `CLAUDE.md`** : présentation de l'app (préparation de vol VFR : navlog, carburant, masse & centrage, performances, PWA), double objectif outil + apprentissage de React, commandes (`dev`, `build`, `lint`, `test`, `build:aerodromes`), arborescence courte, renvoi vers `docs/conventions.md` et vers le design, rappel que la refonte est en cours (anciens écrans dans `src/screens/` et `lib/storage.ts` jusqu'à leur migration).

- [ ] **Step 3 : `README.md`** : ce que fait l'app, adresse de déploiement `https://macflorent.github.io/dossier-de-vol/`, prérequis (Node 26, `nvm use`), installation, commandes, lien vers `docs/conventions.md`.

- [ ] **Step 4 : Vérifier** que chaque convention du design apparaît dans `docs/conventions.md` (relecture section par section).

- [ ] **Step 5 : Commit**

```bash
git add docs/conventions.md CLAUDE.md README.md
git commit -m "docs: project conventions, CLAUDE.md and README"
```

---

### Task 5 : CI, Dependabot et déploiement GitHub Pages

**Files :**
- Create : `.github/workflows/ci.yml`, `.github/workflows/deploy.yml`, `.github/dependabot.yml`
- Modify : `vite.config.ts`, `package.json` (script `typecheck`)

**Interfaces :**
- Produces : job CI nommé `ci` (utilisé par la protection de branche en tâche 11) ; script npm `typecheck` = `tsc -b`.

- [ ] **Step 1 : Script `typecheck`** dans `package.json` : `"typecheck": "tsc -b"`.

- [ ] **Step 2 : `.github/workflows/ci.yml`**

```yaml
name: CI
on:
  push:
    branches: ['**']
  pull_request:
jobs:
  ci:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version-file: .nvmrc, cache: npm }
      - run: npm ci
      - run: npm run lint
      - run: npm run typecheck
      - run: npx vitest run
      - run: npm run build
      - run: npm audit --audit-level=high
```

Utiliser les dernières versions majeures des actions disponibles au moment de l'implémentation.

- [ ] **Step 3 : Base de déploiement dans `vite.config.ts`**

Passer à `defineConfig(({ command }) => ({ … }))` avec `base: command === 'build' ? '/dossier-de-vol/' : '/'`. Le serveur de dev et les tests restent sur `/`. Dans le manifeste PWA, ajouter `scope` et `start_url` à `'/dossier-de-vol/'`.

- [ ] **Step 4 : Vérifier le build sous le sous-chemin**

Run : `npm run build && grep -o '/dossier-de-vol/assets/[^"]*' dist/index.html | head -3 && grep -o '"start_url":"[^"]*"' dist/manifest.webmanifest`
Expected : des chemins `/dossier-de-vol/assets/…` et `"start_url":"/dossier-de-vol/"`.
Puis : `npx vite preview --base /dossier-de-vol/` ; ouvrir `http://localhost:4173/dossier-de-vol/` : l'accueil s'affiche, aucune erreur 404 dans la console.

- [ ] **Step 5 : `.github/workflows/deploy.yml`**

Déclenché par `push` sur `master` et `workflow_dispatch`. Permissions `contents: read`, `pages: write`, `id-token: write`. `concurrency: { group: pages, cancel-in-progress: true }`. Job `build` (checkout, setup-node via `.nvmrc`, `npm ci`, `npm run build`, `actions/upload-pages-artifact` sur `dist`), puis job `deploy` (`needs: build`, environment `github-pages`, `actions/deploy-pages`).

- [ ] **Step 6 : `.github/dependabot.yml`**

Écosystème `npm` (répertoire `/`, hebdomadaire) avec un groupe `minor-and-patch` (`update-types: [minor, patch]`) ; les majeures restent en PR séparées. Écosystème `github-actions` (répertoire `/`, hebdomadaire).

- [ ] **Step 7 : Valider la syntaxe** : `npx --yes yaml-lint .github/workflows/*.yml .github/dependabot.yml` → aucune erreur.

- [ ] **Step 8 : Commit**

```bash
git add .github package.json vite.config.ts
git commit -m "ci: add CI, GitHub Pages deploy and Dependabot"
```

---

### Task 6 : Alias `@/`

**Files :** Modify `vite.config.ts`, `tsconfig.app.json` ; Test : `src/__tests__/alias.test.ts`

- [ ] **Step 1 : Test qui échoue**

```ts
import { describe, it, expect } from 'vitest'
import { DEFAULT_FUEL_INPUTS } from '@/lib/aviation/fuelCalc'

describe('alias @/', () => {
  it('résout @/ vers src/', () => {
    expect(DEFAULT_FUEL_INPUTS).toBeDefined()
  })
})
```

Run : `npx vitest run src/__tests__/alias.test.ts` → FAIL (import non résolu).

- [ ] **Step 2 : Configurer** `resolve.alias` `{ '@': path.resolve(__dirname, 'src') }` dans `vite.config.ts` (Vitest l'hérite) et `"paths": { "@/*": ["./src/*"] }` dans `tsconfig.app.json`.

- [ ] **Step 3 : Vérifier** : le test passe, puis `npx tsc -b && npm run build`. Les imports relatifs existants ne sont **pas** réécrits : ils migreront avec chaque fonctionnalité.

- [ ] **Step 4 : Commit** `chore: add @/ path alias`

---

### Task 7 : Tokens de thème Tailwind

**Files :**
- Modify : `src/index.css`, `src/__tests__/index-css-tokens.test.ts`, tous les `.tsx` utilisant `[var(--…)]` ou `var(--…)`
- Delete : `src/App.css`
- Create (hors dépôt) : script de remplacement dans le dossier scratchpad

**Interfaces :**
- Produces : tokens de couleur Tailwind selon la table ci-dessous ; classes `bg-<token>`, `text-<token>`, `border-<token>`, `ring-<token>`, `divide-<token>`, avec opacité `/<n>`.

Table de correspondance (valeurs oklch **inchangées**, copiées de `src/index.css`) :

| Ancienne variable | Token `@theme` | Exemple de classe |
|---|---|---|
| `--bg-page` | `--color-page` | `bg-page` |
| `--bg-app` | `--color-app` | `bg-app` |
| `--bg-chrome` | `--color-chrome` | `bg-chrome` |
| `--bg-card` | `--color-card` | `bg-card` |
| `--bg-inset` | `--color-inset` | `bg-inset` |
| `--border` | `--color-line` | `border-line` |
| `--border-strong` | `--color-line-strong` | `border-line-strong` |
| `--text-1` | `--color-ink` | `text-ink` |
| `--text-2` | `--color-ink-2` | `text-ink-2` |
| `--text-muted` | `--color-muted` | `text-muted` |
| `--text-dim` | `--color-dim` | `text-dim` |
| `--amber`, `--amber-btn`, `--amber-dark`, `--route`, `--blue`, `--green`, `--red` | `--color-amber`, `--color-amber-btn`, `--color-amber-dark`, `--color-route`, `--color-blue`, `--color-green`, `--color-red` | `text-amber`, `bg-red/10` |

Polices : `--font-sans: 'IBM Plex Sans', system-ui, sans-serif` et `--font-mono: 'IBM Plex Mono', monospace` dans `@theme`.

- [ ] **Step 1 : Réécrire le test des tokens (échoue)**

Dans `src/__tests__/index-css-tokens.test.ts`, remplacer les assertions `--bg-app: …` par les tokens, en gardant les mêmes valeurs. Exemple : `expect(css).toContain('--color-app: oklch(0.93 0.012 75)')`, idem pour les 18 tokens. Garder le test de la police 700. Ajouter :

```ts
it('n’utilise plus de variables CSS arbitraires dans les composants', () => {
  const offenders = globSync('src/**/*.tsx').filter(f => /\[var\(--|var\(--(?!color-|font-)/.test(readFileSync(f, 'utf8')))
  expect(offenders).toEqual([])
})
```

(`globSync` de `node:fs`.) Run → FAIL.

- [ ] **Step 2 : `src/index.css`** : remplacer le bloc `:root` par un bloc `@theme` avec les tokens de la table. `body` utilise `var(--color-app)`, `var(--color-ink)` et `var(--font-sans)`. Supprimer les classes utilitaires écrites à la main, désormais générées par Tailwind (`.font-mono`, `.text-amber`, `.text-blue`, `.text-green`, `.text-red`, `.text-muted`, `.text-dim`, `.bg-card`, `.bg-inset`). Remplacer `.border-base` / `.border-strong` par `border border-line` / `border border-line-strong` dans les 7 composants qui les utilisent. Garder les blocs `@media print` et `@media screen`.

- [ ] **Step 3 : Remplacement mécanique** avec un script Node écrit dans le scratchpad, appliqué à `src/**/*.tsx` :
  - `<préfixe>-[var(--X)]` (avec `/n` optionnel) → `<préfixe>-<token(X)>` ;
  - `var(--X)` restant (attributs `style`, SVG `fill`/`stroke`) → `var(--color-<token(X)>)`.

Afficher le décompte des remplacements, puis `git diff --stat`.

- [ ] **Step 4 : Supprimer `src/App.css`** (importé nulle part : `grep -rn "App.css" src` → vide).

- [ ] **Step 5 : Vérifier**

Run : `npx vitest run && npx tsc -b && npm run lint && npm run build` → tout passe.
Contrôle visuel : `npm run dev`, puis comparer l'accueil, la flotte, l'éditeur d'avion et les 4 onglets d'un dossier avec `master` (captures avant/après). Aucune différence de couleur attendue.

- [ ] **Step 6 : Commit** `refactor(style): Tailwind @theme tokens instead of arbitrary CSS variables`

---

### Task 8 : Gestion d'erreurs centralisée

**Files :**
- Create : `src/utils/logger.ts`, `src/app/errors/errorReporter.ts`, `src/app/errors/ErrorBoundary.tsx`, `src/app/errors/ErrorBanner.tsx`, `src/app/queryClient.ts`
- Modify : `src/main.tsx`
- Test : `src/__tests__/app/errors/errorReporter.test.ts`, `src/__tests__/app/errors/ErrorBoundary.test.tsx`, `src/__tests__/app/errors/ErrorBanner.test.tsx`, `src/__tests__/app/queryClient.test.tsx`

**Interfaces :**
- Produces :
  - `logger.{debug,info,warn,error}(message: string, context?: unknown): void` : préfixe `[ DdV ]` ; `debug` et `info` seulement si `import.meta.env.DEV`.
  - `type ErrorSource = 'render' | 'query' | 'mutation' | 'window'`
  - `interface ReportedError { error: Error; source: ErrorSource; at: Date }`
  - `reportError(error: unknown, source: ErrorSource): void` : convertit une valeur non-`Error` en `Error(String(value))`, appelle `logger.error`, notifie les abonnés.
  - `subscribeToErrors(listener: (e: ReportedError) => void): () => void`
  - `installGlobalErrorHandlers(target?: Window): () => void` : écoute `error` et `unhandledrejection` et renvoie la fonction de désinstallation.
  - `class ErrorBoundary extends Component<{ children: ReactNode }>` : écran de repli.
  - `ErrorBanner()` : bandeau des erreurs hors rendu.
  - `createQueryClient(): QueryClient`

- [ ] **Step 1 : Tests qui échouent**

`errorReporter.test.ts` :
- `reportError('boom', 'query')` notifie un abonné avec `error.message === 'boom'`, `error instanceof Error` et `source === 'query'`.
- après désabonnement, l'abonné n'est plus appelé.
- `logger.error` est appelé (`vi.spyOn`).
- `installGlobalErrorHandlers(window)` : `window.dispatchEvent(new ErrorEvent('error', { error: new Error('x') }))` → abonné appelé avec `source: 'window'`. Un `Event('unhandledrejection')` avec `reason = new Error('async')` (via `Object.assign`) → abonné appelé avec le message `async`. La fonction de désinstallation retire les écouteurs.

`ErrorBoundary.test.tsx` : un enfant qui lève une exception au rendu → texte « Une erreur est survenue », message affiché, boutons « Recharger » et « Retour à l'accueil » ; `reportError` reçoit `'render'`.

`ErrorBanner.test.tsx` : après `reportError(new Error('Échec'), 'mutation')`, un `role="alert"` contient « Échec ». Un clic sur « Fermer » le retire. Une erreur `'render'` n'affiche pas de bandeau (l'écran de repli s'en charge).

`queryClient.test.tsx` : un `useQuery` dont la `queryFn` rejette `new Error('lecture')` → l'abonné reçoit `source: 'query'`. Un `useMutation` qui rejette → `source: 'mutation'`. `defaultOptions.queries` : `staleTime` 300000, `retry` 1 (prévoir `retry: false` dans le test via `setQueryDefaults` pour qu'il reste rapide).

Run : `npx vitest run src/__tests__/app` → FAIL.

- [ ] **Step 2 : Implémenter** les modules de l'Interfaces block. `queryClient` : `new QueryClient({ queryCache: new QueryCache({ onError: e => reportError(e, 'query') }), mutationCache: new MutationCache({ onError: e => reportError(e, 'mutation') }), defaultOptions: { queries: { staleTime: 5 * 60 * 1000, retry: 1 } } })`. « Retour à l'accueil » fait `window.location.hash = '#/'` puis remet l'état d'erreur à zéro.

- [ ] **Step 3 : Brancher `src/main.tsx`** : `installGlobalErrorHandlers()` avant le rendu ; arbre `<StrictMode><ErrorBoundary><QueryClientProvider client={createQueryClient()}><ErrorBanner /><App /></QueryClientProvider></ErrorBoundary></StrictMode>`.

- [ ] **Step 4 : Vérifier** : `npx vitest run && npx tsc -b && npm run lint`, tout passe.

- [ ] **Step 5 : Mettre à jour `docs/conventions.md`** (section Erreurs) avec les noms réels des modules.

- [ ] **Step 6 : Commit** `feat: centralized error handling (boundary, query/mutation, window handlers)`

---

### Task 9 : React Router

**Files :**
- Create : `src/app/routes.tsx`, `src/app/AppLayout.tsx`, `src/app/DossierRoute.tsx`
- Modify : `src/App.tsx` (devient `<RouterProvider router={createHashRouter(routes)} />`), `src/lib/dossierTransforms.ts`, `src/screens/HomeScreen.tsx`, `src/screens/AircraftEditorScreen.tsx` (props), `src/features/fleet/AircraftScreen.tsx` (navigation ; après la tâche 1, l'écran est revenu à cet emplacement, et son renommage en `features/aircraft` se fera avec la migration Aircraft)
- Test : `src/__tests__/app/routes.test.tsx`, `src/__tests__/lib/dossierTransforms.test.ts`, `src/__tests__/App.test.tsx` (adapté)

**Interfaces :**
- Consumes : `ErrorBoundary`, `ErrorBanner` (tâche 8) ; `getDossier`, `saveDossier`, `getAircraft`, `duplicateAircraft` de `src/lib/storage.ts` (inchangés).
- Produces :
  - `routes: RouteObject[]` exporté par `src/app/routes.tsx`.
  - `createNewDossier(aircraft: Aircraft, now: Date): FlightDossier` dans `src/lib/dossierTransforms.ts`, extrait à l'identique de l'actuel `onNewDossier` de `App.tsx`.
  - `screenFromPath(pathname: string): Screen` dans `src/app/AppLayout.tsx` (le type `Screen` reste en place jusqu'à la migration d'`AppChrome`).

Table des routes :

| Chemin | Élément |
|---|---|
| `/` | `HomeScreen` |
| `/aircraft` | `AircraftScreen` |
| `/aircraft/new` | `AircraftEditorScreen` (création) ; `?duplicate=<id>` → pré-rempli avec `duplicateAircraft(getAircraft(id))` |
| `/aircraft/:id` | `AircraftEditorScreen` (édition) |
| `/aerodromes` | `AerodromeScreen` |
| `/dossier/:id` | redirige vers `/dossier/:id/branches` |
| `/dossier/:id/:tab` | `DossierRoute` ; `tab` ∈ `branches`, `fuel`, `wb`, `perf`, sinon redirige vers `branches` |
| `*` | redirige vers `/` |

Pas de route d'impression : l'impression reste celle du dossier (CSS `print-only`).

Les quatre premières routes, ainsi que `/aerodromes`, sont des enfants de `AppLayout` (`AppChrome` sans dossier + `<main>` + `<Outlet />`). `DossierRoute` rend son propre `AppChrome` avec les props du dossier, puis `DossierScreen` dans un `<main>` avec `pb-16 md:pb-0`. Les callbacks `AppChrome` naviguent : `onGoHome` → `/`, `onOpenAircraftDb` → `/aircraft`, `onOpenAerodromeDb` → `/aerodromes`, `onSetTab(t)` → `/dossier/:id/t`. `AircraftEditorScreen` : `onSave` et `onCancel` → `/aircraft`.

`DossierRoute` : `useState(() => getDossier(id))`, re-synchronisé quand `id` change. `onUpdate(d)` fait `setDossier(d)` + `saveDossier(d)` (remplace le `useEffect` de sauvegarde de `App.tsx`). Si le dossier est introuvable : « Dossier introuvable » + lien « Retour à l'accueil ». Les actions renommer, changer la date, changer d'avion et télécharger reprennent la logique actuelle d'`App.tsx`.

`HomeScreen` : la création fait `createNewDossier(aircraft, new Date())`, `saveDossier`, puis navigue vers `/dossier/<id>/branches`. L'ouverture (liste ou fichier) fait `saveDossier`, puis navigue.

- [ ] **Step 1 : Installer** `npm i react-router@7`.

- [ ] **Step 2 : Test de `createNewDossier` (échoue)**, dans `dossierTransforms.test.ts` : avec un avion de test et `now = new Date('2026-12-02T10:00:00Z')`, le résultat a `date === '2026-12-02'`, une branche `label: 'Aller'` avec un segment `ENROUTE`, `fuelInputs[branchId]` égal à `DEFAULT_FUEL_INPUTS`, `loading` avec une clé par station à 0, `perfRegulatory === 1.0`, `aircraft.snapshotAt === now.toISOString()`.

- [ ] **Step 3 : Tests de routes (échouent)** dans `routes.test.tsx`, avec `createMemoryRouter(routes, { initialEntries })` + `RouterProvider`, dans un `QueryClientProvider` :
  - `/` affiche l'accueil ; `/aircraft` affiche « Flotte » ; `/inconnu` redirige vers l'accueil.
  - Un dossier enregistré avec `saveDossier`, ouvert sur `/dossier/<id>/fuel`, affiche l'onglet Carburant actif. *(Review Focus 1)*
  - `/dossier/<id>` et `/dossier/<id>/bogus` affichent l'onglet Branches.
  - `/dossier/nexistepas/branches` affiche « Dossier introuvable » et un lien vers l'accueil. *(Review Focus 3)*
  - Partir de `['/', '/dossier/<id>/branches']`, cliquer l'onglet Carburant, puis `router.navigate(-1)` → onglet Branches ; `router.navigate(-1)` → accueil. *(Review Focus 2)*
  - Modifier le nom du dossier dans l'en-tête → `getDossier(id).name` reflète la modification.
  - `/aircraft/new?duplicate=<id>` : l'éditeur est pré-rempli avec l'avion dupliqué.

Run → FAIL.

- [ ] **Step 4 : Implémenter** `createNewDossier`, `AppLayout`, `DossierRoute`, `routes`. Réduire `App.tsx` au `RouterProvider`. Supprimer l'automate (`AppState`, `AppAction`, `reducer`). Remplacer les callbacks de navigation des écrans par `useNavigate` là où ils remontaient vers `App` ; les props qui ne servent plus disparaissent.

- [ ] **Step 5 : Adapter `src/__tests__/App.test.tsx`** : `beforeEach(() => { window.location.hash = '' })`. Les 7 scénarios existants (sauvegarde automatique, navigation flotte, retour à la flotte après annulation ou enregistrement) doivent passer sans changer leurs assertions métier.

- [ ] **Step 6 : Vérifier** : `npx vitest run && npx tsc -b && npm run lint && npm run build`, tout passe. Contrôle manuel avec `npm run dev` : créer un dossier, changer d'onglet, revenir avec le bouton précédent, recharger la page sur `#/dossier/<id>/wb`.

- [ ] **Step 7 : Mettre à jour `docs/conventions.md`** (section Navigation) avec la table des routes réelle.

- [ ] **Step 8 : Commit** `feat: React Router (HashRouter) replaces the App screen state machine`

---

### Task 10 : Infrastructure IndexedDB

**Files :**
- Create : `src/lib/database/constants.ts`, `src/lib/database/schema.ts`, `src/lib/database/migrations.ts`, `src/lib/database/database.ts`, `src/lib/database/index.ts`
- Modify : `src/__tests__/setup.ts` (`import 'fake-indexeddb/auto'`)
- Test : `src/__tests__/lib/database/database.test.ts`

**Interfaces :**
- Produces :
  - `DB_NAME = 'DdvDatabase'`
  - `interface DdvSchema extends DBSchema` : vide pour l'instant, avec un commentaire « les stores arrivent avec chaque fonctionnalité » et une désactivation ESLint ciblée de `no-empty-object-type`.
  - `type Migration = (db: IDBPDatabase<DdvSchema>, tx: IDBPTransaction<DdvSchema, StoreNames<DdvSchema>[], 'versionchange'>) => void`
  - `MIGRATIONS: Migration[]` : l'index `i` fait passer de la version `i` à `i + 1`. Contient une seule migration v1, vide (« schéma initial »).
  - `class DdvDatabase { constructor(options?: { name?: string; migrations?: Migration[] }); get db(): Promise<IDBPDatabase<DdvSchema>>; close(): Promise<void> }` : ouverture paresseuse au premier accès à `db`. Version = `migrations.length`. `upgrade` exécute `migrations[v]` pour `v` de `oldVersion` à `newVersion - 1` et journalise via `logger.info`. `blocking` ferme la connexion (autre onglet en cours de mise à jour).
  - `ddvDatabase = new DdvDatabase()` exporté par `index.ts` ; les repositories métier s'y attacheront.

- [ ] **Step 1 : Installer** `npm i idb@8` et `npm i -D fake-indexeddb`.

- [ ] **Step 2 : Tests qui échouent** (`database.test.ts`, nom de base unique par test) :
  - une nouvelle base avec `MIGRATIONS` s'ouvre en version 1 ;
  - avec deux migrations de test (la 1 crée le store `a`, la 2 crée le store `b`), une base neuve a `a` et `b` en version 2 ;
  - une base ouverte avec `[m1]`, fermée puis rouverte avec `[m1, m2]`, n'exécute que `m2` (espions `vi.fn`) ;
  - aucune ouverture tant que `db` n'est pas lu (`indexedDB.open` espionné, non appelé après le constructeur).

Run → FAIL.

- [ ] **Step 3 : Implémenter** les fichiers de l'Interfaces block avec `openDB` de `idb`.

- [ ] **Step 4 : Vérifier** : `npx vitest run && npx tsc -b && npm run lint && npm run build`, tout passe.

- [ ] **Step 5 : Mettre à jour `docs/conventions.md`** (section Données) : le motif migrations/versions et où ajouter un store.

- [ ] **Step 6 : Commit** `feat: IndexedDB infrastructure (versioned migrations, lazy open)`

---

### Task 11 : Publication — PR, protection de `master`, Pages

Chaque step de cette tâche agit sur GitHub : **demander confirmation à l'utilisateur avant chacun.**

- [ ] **Step 1 :** `git push -u origin refactor/foundations`, puis vérifier que le workflow CI passe (`gh run watch`).
- [ ] **Step 2 :** `gh pr create --base master --title "Fondations de la refonte" --body …` (corps : résumé des tâches, lien vers le design et ce plan, terminé par `🤖 Generated with [Claude Code](https://claude.com/claude-code)`).
- [ ] **Step 3 :** activer Pages en mode GitHub Actions : `gh api -X POST repos/MacFlorent/dossier-de-vol/pages -f build_type=workflow`.
- [ ] **Step 4 :** protéger `master` : check requis `ci`, `enforce_admins: false` (l'auteur garde la main), pas de revue obligatoire. Commande : `gh api -X PUT repos/MacFlorent/dossier-de-vol/branches/master/protection` avec le JSON correspondant.
- [ ] **Step 5 :** activer les alertes de sécurité Dependabot : `gh api -X PUT repos/MacFlorent/dossier-de-vol/vulnerability-alerts` et `gh api -X PUT repos/MacFlorent/dossier-de-vol/automated-security-fixes`.
- [ ] **Step 6 :** l'utilisateur merge la PR. Vérifier ensuite que le workflow de déploiement passe et que `https://macflorent.github.io/dossier-de-vol/` affiche l'accueil, que la navigation `#/aircraft` fonctionne et que le manifeste PWA se charge.
