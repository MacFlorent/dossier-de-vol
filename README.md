# Dossier de vol

Application web de préparation de vol VFR, installable comme application (PWA) :

- **navlog** : branches et segments, cap, vent, temps ;
- **carburant** : bilan et autonomie ;
- **masse & centrage** : chargement et enveloppe de l'avion ;
- **performances** : distances de décollage et d'atterrissage ;
- **impression** du dossier ;
- gestion d'une flotte d'avions et d'une base d'aérodromes.

Les données restent dans le navigateur (aucun serveur).

**Application en ligne :** <https://macflorent.github.io/dossier-de-vol/>

## Prérequis

- Node.js 26 (version fixée dans `.nvmrc`) :

  ```bash
  nvm use 26   # nvm-windows ne lit pas .nvmrc ; avec nvm sous Unix, `nvm use` suffit
  ```

## Installation

```bash
npm install
npm run dev
```

## Commandes

| Commande | Rôle |
| --- | --- |
| `npm run dev` | serveur de développement |
| `npm run build` | vérification des types puis build de production (`dist/`) |
| `npm run preview` | sert le build de production en local |
| `npm run lint` | ESLint |
| `npm run typecheck` | vérification des types (`tsc -b`) |
| `npm test` | tests Vitest (mode watch) |
| `npm run coverage` | tests avec couverture |
| `npm run build:aerodromes` | régénère `resources/aerodromes.json` depuis OurAirports |

## Contribuer

Les conventions du projet (organisation du code, types, données, tests, Git) sont décrites dans [docs/conventions.md](docs/conventions.md).
