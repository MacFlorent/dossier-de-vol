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
npm run build:aerodromes  # régénère resources/aerodromes.json depuis OurAirports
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
resources/          # modèles d'avion (*.json), base d'aérodromes
```

## Conventions

Toutes les règles (placement, types interface + factory, unités dans les noms, valeur inconnue = absente, données via TanStack Query, erreurs, tokens de style, tests, Git) sont dans **[docs/conventions.md](docs/conventions.md)**. Les suivre ; en cas de doute, ce document fait foi.

Design de la refonte : [docs/superpowers/specs/2026-12-01-project-structure-design.md](docs/superpowers/specs/2026-12-01-project-structure-design.md).

## Refonte en cours

La structure est en cours de migration, une fonctionnalité à la fois. **Aircraft** (`src/features/aircraft/`, repository IndexedDB, hooks TanStack Query, types dans `src/types/aircraft.ts`) **et Aérodromes** (`src/features/aerodromes/`, `src/types/aerodrome.ts`, store amorcé par la migration v3) **sont migrés** ; Aircraft sert de référence. L'ancien code cohabite avec le nouveau jusqu'à sa migration :

- anciens écrans dans `src/screens/` (accueil, dossier) ;
- accès au stockage des dossiers via `src/lib/storage.ts` (localStorage) : il ne gère plus que les dossiers ; un dossier dont le snapshot d'avion n'est pas au nouveau format est ignoré ;
- ancien fichier de types `src/types/index.ts` : il ne contient plus que les types du dossier (`src/lib/icao/` n'existe plus).

Ne pas étendre ces anciens chemins pour du code neuf ; suivre la structure cible. Chaque étape laisse lint, typecheck, tests et build au vert. `src/lib/aviation/` est porté tel quel (seuls des noms de champs changent) : ne pas modifier les calculs par effet de bord.

Les commentaires `// eslint-disable-next-line … -- TODO(refactor)` (règles React Compiler des hooks) sont temporaires et à retirer lors de la migration de la fonctionnalité concernée.

## Versions et exceptions connues (au 2026-12-02)

- Node 26 ; Vitest 5, jsdom 31, `@testing-library/jest-dom` 8 (importé via `@testing-library/jest-dom/vitest`), vite-plugin-pwa 2, `@types/node` 26.
- **TypeScript reste en 6.0.x** : TypeScript 7 non pris en charge par typescript-eslint au 2026-12 (plage de dépendance `<6.1.0`). À revoir quand typescript-eslint l'acceptera.
- **`npm audit`** : aucune vulnérabilité haute ou critique. 4 vulnérabilités modérées acceptées, dans la chaîne vite-plugin-pwa → workbox-build → glob/minimatch : elles ne servent qu'au build, pas dans l'app livrée. À reprendre quand workbox publiera une mise à jour.

## Notes de développement (poste Windows)

- **Vitest doit être lancé depuis un chemin avec lettre de lecteur en majuscule** (`D:\Projects\...`). Depuis `d:\...` (minuscule), la configuration est chargée deux fois et les tests échouent avec une erreur « reading 'config' ».
- Pas de push ni de commit direct sur `master` : une branche par étape.
- Marquer les personnalisations de code tiers avec `// FGA`.
