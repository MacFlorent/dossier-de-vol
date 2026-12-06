# dossier-de-vol

Application web (PWA) de préparation de vol VFR : navlog (branches et segments), carburant, masse & centrage, performances décollage/atterrissage, impression du dossier. Données stockées localement dans le navigateur.

Double objectif : un outil réellement utilisé, et un **support d'apprentissage de React** pour l'auteur (développeur expérimenté C++/C#/SQL, nouveau sur React). Expliquer le pourquoi des choix React/TypeScript quand c'est utile.

Stack : React 19, Vite, TypeScript 6, Tailwind CSS 4, TanStack Query, Leaflet, Vitest, vite-plugin-pwa. Node 26 (`.nvmrc`).

## Commandes

```bash
npm run dev               # serveur de développement Vite
npm run build             # tsc -b (typecheck) puis build Vite
npm run lint              # ESLint
npm run typecheck         # tsc -b
npm test                  # Vitest en mode watch ; `npx vitest run` pour une passe unique
```

## Arborescence

```
src/
├── app/            # routes, providers, erreurs globales, layout
├── components/ui/  # composants génériques partagés
├── features/<x>/   # une fonctionnalité : composants, queries.ts, logique propre
├── lib/            # aviation/ (calculs purs), database/ (IndexedDB), règles du domaine (aircraft.ts, branch.ts, dossier.ts, fuel.ts, wb.ts, perf.ts, wind.ts, aerodrome.ts)
├── types/          # types métier partagés, un fichier par domaine
├── utils/          # helpers génériques (format, parse, guards, logger)
└── __tests__/      # tests, arbre miroir de src/
resources/          # modèles d'avion (*.json), base d'aérodromes (référence corrigée à la main)
```

## Conventions

Toutes les règles (placement, types interface + factory, unités dans les noms, valeur inconnue = absente, données via TanStack Query, erreurs, tokens de style, tests, Git) sont dans **[docs/conventions.md](docs/conventions.md)**. Les suivre ; en cas de doute, ce document fait foi.

Design de la refonte : [docs/superpowers/specs/2026-12-01-project-structure-design.md](docs/superpowers/specs/2026-12-01-project-structure-design.md).

## Refonte terminée (2026-12-06)

La structure cible est celle du code ; chaque fonctionnalité suit les conventions. Où vit chaque fonctionnalité :

- **Aircraft** : `src/features/aircraft/` (la référence : repository IndexedDB, hooks TanStack Query, types dans `src/types/aircraft.ts`) ;
- **Aérodromes** : `src/features/aerodromes/`, `src/types/aerodrome.ts`, store amorcé par la migration v3 ;
- **Accueil** : `src/features/home/` ;
- **Dossier** : `src/features/dossier/` (route, en-tête, enregistrement à chaque modification, import/export versionné ; store `dossiers` de la migration v4, `src/types/dossier.ts`), avec un sous-dossier par onglet :
  - Vols : `branches/` et `segments/` (partagés avec Carbu), édition en fonctions pures dans `src/lib/branch.ts`, `Wind` dans `src/types/wind.ts` ; un segment n'est calculable qu'avec distance et cap ;
  - Carbu : `fuel/`, saisies `FuelInputs` (type dans `src/types/dossier.ts`, création/contrôle dans `src/lib/fuel.ts`) ;
  - M&C : `wb/`, chargement `WbLoading { dryKg; fuelL }` (type dans `src/types/dossier.ts`, création/contrôle dans `src/lib/wb.ts` ; une station absente du chargement est vide), `WbResult` dans `src/lib/aviation/wbCalc.ts` ;
  - Perf : `perf/`, saisies `TerrainPerfInputs` (type dans `src/types/dossier.ts`, création/contrôle dans `src/lib/perf.ts` ; le vent de face est calculé, jamais stocké) ;
  - impression : `print/`.

Les dossiers enregistrés à l'ancienne forme ne sont pas convertis : le repository les ignore. `isDossier` (`src/lib/dossier.ts`) vérifie la forme complète du dossier (branches, saisies carburant, chargement, saisies de performance).

`src/lib/aviation/` porte les calculs purs : ne pas les modifier par effet de bord. Pour le code neuf, suivre la structure et les règles de placement de `docs/conventions.md`. Chaque étape laisse lint, typecheck, tests et build au vert.

Plus aucun commentaire `// eslint-disable-next-line … -- TODO(refactor)` ne subsiste : ne pas en ajouter (corriger le code selon les règles React Compiler). Les désactivations ciblées restantes portent leur raison.

## Versions et exceptions connues (au 2026-12-02)

- Node 26 ; Vitest 5, jsdom 31, `@testing-library/jest-dom` 8 (importé via `@testing-library/jest-dom/vitest`), vite-plugin-pwa 2, `@types/node` 26.
- **TypeScript reste en 6.0.x** : TypeScript 7 non pris en charge par typescript-eslint au 2026-12 (plage de dépendance `<6.1.0`). À revoir quand typescript-eslint l'acceptera.
- **`npm audit`** : aucune vulnérabilité haute ou critique. 4 vulnérabilités modérées acceptées, dans la chaîne vite-plugin-pwa → workbox-build → glob/minimatch : elles ne servent qu'au build, pas dans l'app livrée. À reprendre quand workbox publiera une mise à jour.

## Notes de développement (poste Windows)

- **Vitest doit être lancé depuis un chemin avec lettre de lecteur en majuscule** (`D:\Projects\...`). Depuis `d:\...` (minuscule), la configuration est chargée deux fois et les tests échouent avec une erreur « reading 'config' ».
- Pas de push ni de commit direct sur `master` : une branche par étape.
- Marquer les personnalisations de code tiers avec `// FGA`.
