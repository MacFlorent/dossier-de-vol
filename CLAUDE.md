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

## Arborescence (cible)

```
src/
├── app/            # routes, providers, erreurs globales, layout
├── components/ui/  # composants génériques partagés
├── features/<x>/   # une fonctionnalité : composants, queries.ts, logique propre
├── lib/            # aviation/ (calculs purs), database/ (IndexedDB)
├── types/          # types métier partagés, un fichier par domaine
├── utils/          # helpers génériques (format, logger)
├── constants/
└── __tests__/      # tests, arbre miroir de src/
resources/          # modèles d'avion (*.json), base d'aérodromes (référence corrigée à la main)
```

## Conventions

Toutes les règles (placement, types interface + factory, unités dans les noms, valeur inconnue = absente, données via TanStack Query, erreurs, tokens de style, tests, Git) sont dans **[docs/conventions.md](docs/conventions.md)**. Les suivre ; en cas de doute, ce document fait foi.

Design de la refonte : [docs/superpowers/specs/2026-12-01-project-structure-design.md](docs/superpowers/specs/2026-12-01-project-structure-design.md).

## Refonte en cours

La structure est en cours de migration, une fonctionnalité à la fois. **Aircraft** (`src/features/aircraft/`, repository IndexedDB, hooks TanStack Query, types dans `src/types/aircraft.ts`), **Aérodromes** (`src/features/aerodromes/`, `src/types/aerodrome.ts`, store amorcé par la migration v3), **l'accueil** (`src/features/home/`), **la coquille du dossier** (`src/features/dossier/` : route, en-tête, enregistrement à chaque modification, import/export versionné ; store `dossiers` de la migration v4, `src/types/dossier.ts`), **l'onglet Vols** (`src/features/dossier/branches/` et `segments/`, partagé avec l'onglet Carbu ; édition en fonctions pures dans `src/lib/branch.ts`, `Wind` dans `src/types/wind.ts` ; un segment n'est calculable qu'avec distance et cap), **l'onglet Carbu** (`src/features/dossier/fuel/` ; saisies carburant `FuelInputs` créées, contrôlées (nombres finis ≥ 0) et synchronisées avec les branches dans `src/lib/fuel.ts`, champs numériques obligatoires via `NumberInput`), **l'onglet M&C** (`src/features/dossier/wb/` ; chargement `WbLoading { dryKg; fuelL }` créé, contrôlé et conservé d'un même avion à l'autre dans `src/lib/wb.ts`, une station absente du chargement est vide ; `WbResult` déclaré dans `src/lib/aviation/wbCalc.ts`), **l'onglet Perf** (`src/features/dossier/perf/` ; saisies `TerrainPerfInputs` créées et contrôlées strictement dans `src/lib/perf.ts`, vent de face calculé depuis le vent réel et la piste, jamais stocké ; `PerfConditions` dans `src/lib/aviation/perfCalc.ts`) **et l'impression** (`src/features/dossier/print/` : `DossierPrintSheet.tsx` assemble `PrintBranchesSheet.tsx` et `PrintWbFuelSheet.tsx`, le carburant de chaque branche est calculé une fois par `printBranchFuel.ts` ; une branche sans saisies carburant imprime les valeurs par défaut de `branchFuelInputs` dans `src/lib/fuel.ts`) **sont migrés** ; Aircraft sert de référence. `src/lib/storage.ts`, `src/lib/dossierTransforms.ts` et `src/screens/` n'existent plus ; `src/types/index.ts` n'existe plus.

Étape 2 terminée ; reste l'étape 3 (nettoyage final), à ne pas faire en passant :
- `src/lib/format.ts` (`formatDuration`, partagé par plusieurs features) va dans `utils/` ;
- `src/lib/format/axisTicks.ts` (utilisé seulement par `features/dossier/wb/EnvelopeChart.tsx`) va dans `features/dossier/wb/`, avec son test ;
- `src/lib/useMediaQuery.ts` (utilisé seulement par `features/dossier/DossierHeader.tsx`) va dans `features/dossier/`, avec son test ;
- `features/dossier/DossierRoute.tsx` importe `@/app/AppChrome` et `@/app/AppLayout` : réexaminer l'exception documentée (conventions §1) : la garder, ou déplacer la composition vers `app/` et retirer l'exception ;
- l'arbre de tests ne reflète pas `src/` : `__tests__/aviation/` devrait être `__tests__/lib/aviation/`, `__tests__/components/` devrait être `__tests__/components/ui/`, `headwind.test.ts` teste `coordinates.ts` par un import relatif `../../../src`, et d'autres tests gardent des imports relatifs ; `DossierPrintSheet.test.tsx` déclare son propre `makeDossier` au lieu de la fixture partagée ;
- code mort : `TabPanel` (`components/ui/Tabs.tsx`), `CloseIcon` (`components/ui/icons.tsx`, utilisé seulement par son test) et `src/assets/react.svg`, `vite.svg`, `hero.png` ;
- les classes `print-sheet` et `no-print-break` n'ont aucune règle CSS : ajouter les règles d'impression (`break-before: page`, `break-inside: avoid`) ou retirer les classes ;
- facultatif : `src/App.tsx` va dans `app/` ;
- relire `docs/conventions.md` contre le code.

Chaque onglet, en migrant, a renommé ses champs et renforcé `isDossier` (`src/lib/dossier.ts`) pour ses sous-objets, **sans convertir les dossiers enregistrés** : un dossier à l'ancienne forme est ignoré par le repository. `isDossier` vérifie désormais la forme complète du dossier (branches, saisies carburant, chargement, saisies de performance).

Ne pas étendre les anciens chemins pour du code neuf ; suivre la structure cible. Chaque étape laisse lint, typecheck, tests et build au vert. `src/lib/aviation/` est porté tel quel (seuls des noms de champs changent) : ne pas modifier les calculs par effet de bord.

Plus aucun commentaire `// eslint-disable-next-line … -- TODO(refactor)` ne subsiste : ne pas en ajouter (corriger le code selon les règles React Compiler).

## Versions et exceptions connues (au 2026-12-02)

- Node 26 ; Vitest 5, jsdom 31, `@testing-library/jest-dom` 8 (importé via `@testing-library/jest-dom/vitest`), vite-plugin-pwa 2, `@types/node` 26.
- **TypeScript reste en 6.0.x** : TypeScript 7 non pris en charge par typescript-eslint au 2026-12 (plage de dépendance `<6.1.0`). À revoir quand typescript-eslint l'acceptera.
- **`npm audit`** : aucune vulnérabilité haute ou critique. 4 vulnérabilités modérées acceptées, dans la chaîne vite-plugin-pwa → workbox-build → glob/minimatch : elles ne servent qu'au build, pas dans l'app livrée. À reprendre quand workbox publiera une mise à jour.

## Notes de développement (poste Windows)

- **Vitest doit être lancé depuis un chemin avec lettre de lecteur en majuscule** (`D:\Projects\...`). Depuis `d:\...` (minuscule), la configuration est chargée deux fois et les tests échouent avec une erreur « reading 'config' ».
- Pas de push ni de commit direct sur `master` : une branche par étape.
- Marquer les personnalisations de code tiers avec `// FGA`.
