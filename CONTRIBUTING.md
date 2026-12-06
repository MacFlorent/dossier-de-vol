# Contributing

Dossier de vol is a React single-page app, installable as a PWA, that keeps all its data in the
browser (IndexedDB). There is no server: GitHub Pages serves the built files. This file holds the
rules for changing it; `CLAUDE.md` only points here.

The project is also a way for its author to learn React. Explain the reasoning behind React and
TypeScript choices when that helps.

## What you need

- **Node.js 26.** The version is pinned in `.nvmrc`, which CI reads, and in `engines` in
  `package.json`. With nvm on Unix, `nvm use` is enough. nvm-windows ignores `.nvmrc`, so use
  `nvm use 26`.

Then:

```bash
npm install
npm run dev
```

## Layout

| Path | What it is |
|---|---|
| `src/app/` | assembly: routes, providers, global error handling, layout |
| `src/components/ui/` | generic shared components that know nothing of the domain (`Button`, `Modal`, `NumberInput`…) |
| `src/features/<x>/` | one feature: its components, `queries.ts` (TanStack Query hooks) and its own logic |
| `src/features/aircraft/` | the fleet: the reference feature, the one to copy |
| `src/features/aerodromes/` | the aerodrome database |
| `src/features/home/` | the home screen: dossier list, new dossier, import |
| `src/features/dossier/` | an open dossier: route, header, saving on every change, versioned import/export, and one folder per tab: `branches/` and `segments/` (Vols, also used by Carbu), `fuel/` (Carbu), `wb/` (M&C), `perf/` (Perf), `print/` (print sheet) |
| `src/lib/aviation/` | pure calculations (ISA, wind, W&B, performance, totals) |
| `src/lib/database/` | IndexedDB access and its versioned migrations (`migrations.ts`) |
| `src/lib/*.ts` | domain rules: creating and checking aircraft, dossiers, branches, fuel, W&B, perf inputs |
| `src/types/` | shared domain types, one file per domain |
| `src/utils/` | small generic helpers (format, parse, guards, logger) |
| `src/__tests__/` | the tests, in a tree that mirrors `src/` |
| `resources/` | aircraft templates (`*.json`) and the aerodrome reference `aerodromes.json`, maintained by hand (see `docs/aerodromes.md`) |
| `public/` | icons, copied as is into the build |
| `docs/` | lasting reference documents, in French (see *Documentation*) |
| `.tracker/` | ideas and planned work (see *Tracking work*) |
| `.drafts/` | local working space, git-ignored |
| `dist/` | the output of `npm run build`, git-ignored. `npm run preview` serves it; the deploy workflow builds its own copy. Safe to delete |

**Where a file goes, and every code convention** (types as interface + factory, units in names,
an unknown value is absent and never 0, data through TanStack Query, errors, style tokens, tests)
are in [docs/conventions.md](docs/conventions.md). Follow it. When in doubt, it is the reference.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Vite development server |
| `npm run build` | type check (`tsc -b`), then production build into `dist/` |
| `npm run preview` | serves the production build locally |
| `npm run lint` | ESLint |
| `npm run typecheck` | type check only (`tsc -b`) |
| `npm test` | Vitest in watch mode; `npx vitest run` for a single pass |
| `npm run coverage` | tests with coverage |

### On Windows

**Run Vitest from a path whose drive letter is upper case** (`D:\Projects\...`). From `d:\...`,
Vite loads the configuration twice and the tests fail with an error about reading `'config'`.

## Before a pull request

A change leaves everything green. CI runs these checks, but run them first:

```bash
npm run lint
npm run typecheck
npx vitest run
npm run build
```

## Test first

Write the failing test, then make it pass. Tests live in `src/__tests__/`, at the same relative path
as the file they test. What to test, and how hard, is in section 7 of
[docs/conventions.md](docs/conventions.md). Calculations get exhaustive tests.

## Rules that are easy to break

- **`src/lib/aviation/` holds pure functions.** Do not give them side effects.
- **Follow the React Compiler rules** instead of silencing them. An ESLint rule may be disabled
  only on one line, with its reason (section 8 of `docs/conventions.md`).
- **Stored data changes need a migration.** A change to an IndexedDB store goes through a new
  version in `src/lib/database/migrations.ts`. A change to the shape of a dossier tightens
  `isDossier` (`src/lib/dossier.ts`). Saved dossiers in an older shape are not converted: the
  repository ignores them.
- **Mark vendored code.** A file copied from another project and then changed has each change
  marked with a `// dossier-de-vol` comment, so a search finds what to carry over when the
  original is updated.

## Tracking work

`.tracker/` records ideas and the work being done. It is not a backlog: what might be done some day
is an entry in `.tracker/IDEAS.md`.

```
.tracker/
  IDEAS.md                           prospective work
  <type>-<slug>/                     one piece of work, named like its branch <type>/<slug>
    spec.md                          the only required file
  archive/
    YYYY-MM-DD-<type>-<slug>/        merged or dropped
```

**A spec is worth writing** when something needs deciding before coding, or when the work spans
several pull requests. Otherwise a branch and a pull request are enough. A suggested shape: the
problem, what to build, the decisions with the alternatives turned down, what is out of scope.
A spec is kept true while the work is under way and is not edited after its pull request merges.

What is strict is what a search relies on:

- **The location**: a folder directly under `.tracker/`, with `spec.md` at its root.
- **The `Status:` line**, the first line after the title:

  | Status | Meaning |
  |---|---|
  | `open` | written, not started |
  | `in-progress` | taken on; carried by the branch `<type>/<slug>` |
  | `blocked` | waiting; the line says on what |
  | `paused` | deliberately set aside; the line says what would restart it |
  | `done` | complete; set in the pull request itself |
  | `dropped` | decided against; the line or the spec says why |

  Work under way is found by search: `grep -l "Status: in-progress" .tracker/*/spec.md`.
- **The archive**: a folder moves unchanged to `archive/YYYY-MM-DD-<type>-<slug>/`, dated the day its
  last pull request merged or the work was dropped.
- **`IDEAS.md`** is a free list. An idea that is taken up leaves the list in the commit that opens
  its spec. A dropped idea stays, with its reason.

Implementation plans, brainstorming notes and other scratch work go in `.drafts/` (git-ignored).
Only what is worth keeping becomes a spec in `.tracker/`.

## Git flow

- **Never commit directly to `master`**: it is protected, and a merge needs CI to pass. The only
  exception is a change confined to `.tracker/`.
- **One branch per step**, named `<type>/<slug>`, and one pull request per branch.
- **Conventional commit messages**: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`,
  optionally with a scope (`chore(deps): vitest 5`).

Each step in its own pull request can be reviewed, tested and reverted without touching the others.

## CI and deployment

- **CI** (`.github/workflows/ci.yml`) runs on every pull request and every push to `master`: `npm
  ci`, lint, type check, tests, build, and `npm audit --audit-level=high`. Other branches are
  checked by their pull request, not on push, so CI does not run twice.
- **Deployment** (`.github/workflows/deploy.yml`): every merge to `master`, or a manual run, builds
  the app and publishes it to GitHub Pages. Vite's `base` (build only; the dev server and the tests
  stay on `/`) and the PWA manifest's `scope` and `start_url` match the repository's sub-path
  (`/dossier-de-vol/`). There are no preview deployments.
- **Dependabot** (`.github/dependabot.yml`) checks npm packages and GitHub Actions weekly, with
  security alerts. Minor and patch updates are grouped into one pull request. Each major version
  gets its own pull request, because a major can break the API and handling it alone shows what to
  fix.

## Dependencies

Versions and known exceptions, as of 2026-12-02:

- Node 26; Vitest 5, jsdom 31, `@testing-library/jest-dom` 8 (imported as
  `@testing-library/jest-dom/vitest`), vite-plugin-pwa 2, `@types/node` 26. `@types/node`
  follows Node's major version.
- **TypeScript stays at 6.0.x**: typescript-eslint does not support TypeScript 7 yet (its
  dependency range is `<6.1.0`). Revisit when typescript-eslint accepts it.
- **`npm audit`**: no high or critical vulnerability. Four moderate ones are accepted, in the chain
  vite-plugin-pwa → workbox-build → glob/minimatch. They affect only the build, not the shipped
  app. Revisit when workbox publishes an update.

## Documentation

| File | For whom | Language |
|---|---|---|
| `README.md` | users: what the app does and how to use it | English |
| `CONTRIBUTING.md` | developers: everything about changing the app | English |
| `CLAUDE.md` | Claude Code: points to the other files and repeats nothing | English |
| `docs/` | lasting, detailed references: code conventions, the aerodrome database, the guide to performance tables, source material | French |
| `.tracker/` | ideas and specs of work | French or English |

Each fact is written in one place, and the other files link to it. `docs/` describes how things
are, not how they came to be: the history of a piece of work belongs in its `.tracker/` spec, then
in its archive.
