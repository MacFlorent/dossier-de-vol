# dossier-de-vol

Application web (PWA) de préparation de vol VFR : navlog (branches et segments), carburant, masse & centrage, performances décollage/atterrissage, impression du dossier. Données stockées localement dans le navigateur.

Double objectif : un outil réellement utilisé, et un **support d'apprentissage de React** pour l'auteur (développeur expérimenté C++/C#/SQL, nouveau sur React). Expliquer le pourquoi des choix React/TypeScript quand c'est utile.

Stack : React 19, Vite, TypeScript 6, Tailwind CSS 4, TanStack Query, Leaflet, Vitest, vite-plugin-pwa. Node 26 (`.nvmrc`).

## Commandes

```bash
npm run dev               # serveur de développement Vite
npm run build             # tsc -b (typecheck) puis build Vite
npm run lint              # ESLint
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

La structure est en cours de migration, une fonctionnalité à la fois. L'ancien code cohabite avec le nouveau jusqu'à sa migration :

- anciens écrans dans `src/screens/` ;
- accès au stockage via `src/lib/storage.ts` (localStorage) ;
- ancien fichier de types unique `src/types/index.ts`.

Ne pas étendre ces anciens chemins pour du code neuf ; suivre la structure cible. Chaque étape laisse lint, typecheck, tests et build au vert. `src/lib/aviation/` est porté tel quel (seuls des noms de champs changent) : ne pas modifier les calculs par effet de bord.

Les commentaires `// eslint-disable-next-line … -- TODO(refactor)` (règles React Compiler des hooks) sont temporaires et à retirer lors de la migration de la fonctionnalité concernée.

## Notes de développement (poste Windows)

- **Vitest doit être lancé depuis un chemin avec lettre de lecteur en majuscule** (`D:\Projects\...`). Depuis `d:\...` (minuscule), la configuration est chargée deux fois et les tests échouent avec une erreur « reading 'config' ».
- Pas de push ni de commit direct sur `master` : une branche par étape.
- Marquer les personnalisations de code tiers avec `// FGA`.
