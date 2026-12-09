# Contributing

Dossier de vol is a React single-page app, installable as a PWA, that keeps all its data in the
browser (IndexedDB). There is no server: GitHub Pages serves the built files. This file holds the
rules for changing it.

## What you need

**Node.js 26.** The version is pinned in `.nvmrc`, which CI reads, and in `engines` in
`package.json`. With nvm on Unix, `nvm use` is enough. nvm-windows ignores `.nvmrc`, so use
`nvm use 26`. Then install and start:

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
| `src/lib/aviation/` | the calculations the whole app relies on (ISA, wind, W&B, performance, totals). A change there is deliberate and fully tested |
| `src/lib/database/` | IndexedDB access and its versioned migrations (`migrations.ts`) |
| `src/lib/*.ts` | domain rules: creating and checking aircraft, dossiers, branches, fuel, W&B, perf inputs |
| `src/lib/utils/` | small generic helpers that know nothing of the domain (format, parse, guards, download, logger) |
| `src/types/` | shared domain types, one file per domain |
| `src/__tests__/` | the tests, in a tree that mirrors `src/` |
| `resources/` | aircraft templates (`*.json`) and the aerodrome reference `aerodromes.json`, maintained by hand (see `docs/aerodromes.md`) |
| `public/` | icons, copied as is into the build |
| `docs/` | lasting reference documents, in French (see *Documentation*) |
| `.tracker/` | ideas, and work under way or done (see *Tracking work*) |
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

### Vitest on Windows

**The current directory must spell the drive letter in upper case.** Some terminals, such as the
Bash tool of Claude Code or a shell opened from some editors, start in `d:\...` rather than
`D:\...`. Windows treats both as the same folder, but Node compares paths as text:
Vitest then loads some of its modules twice, under both spellings, and most test files fail with
`Cannot read properties of undefined (reading 'config')`. This is not a real test failure.
Change to the upper-case path first (`cd /D/...` in Git Bash, `Set-Location D:\...` in
PowerShell), then run the tests.

## How a change is made

A *piece of work* is one change with a single purpose: a feature, a fix, a refactoring. It is
carried by a branch and lands in one pull request, or in several if it is too big for one.

1. **Check what is already known**: search `.tracker/`, its archive and `IDEAS.md` included.
2. **Open the work**, if it needs a spec (see *Tracking work*): commit
   `.tracker/<type>-<slug>/spec.md` straight to `master` with `Status: in-progress`. The idea it
   takes up, if any, leaves `IDEAS.md` in the same commit.
3. **Branch** from an up-to-date `master`, named as *Git flow* says.
4. **Test first** (see *Test first*).
5. **Run the checks** (see *Before a pull request*).
6. **Open a pull request to `master`.** Its description says what changed, why, and how it was
   verified. Changes to the spec go in the pull request, down to `Status: done`, set by the last
   pull request of the work.
7. **Merge** once CI passes.
8. **Archive** the work's folder once its last pull request has merged, or once it is dropped.

## Test first

Write the failing test, then make it pass. Tests live in `src/__tests__/`, at the same relative path
as the file they test. What to test, and how hard, is in section 7 of
[docs/conventions.md](docs/conventions.md). Calculations get exhaustive tests.

## Before a pull request

A change leaves everything green. CI runs these checks, but run them first:

```bash
npm run lint
npm run typecheck
npx vitest run
npm run build
```

## Points to watch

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
A spec is kept true while the work is under way and is not edited after its last pull request merges.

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

- `master` is the only long-lived branch and the target of every pull request.
- **Never commit directly to `master`**: changes reach it through a pull request, merged once CI
  passes. The only exception is a change confined to `.tracker/`: opening a piece of work, a
  status change, an idea, archiving.
- **One branch name per piece of work**, `<type>/<slug>`: `<type>` is one of `feat`, `fix`,
  `docs`, `chore`, `refactor`, `test`; `<slug>` is lowercase kebab case. A piece of work with a
  spec uses the name of its `.tracker/` folder.
- **A pull request can be reviewed, tested and reverted on its own.** A piece of work too big for
  one is split into several, merged one after the other: after each merge, branch again from an
  up-to-date `master` under the same name.
- **Conventional commit messages**: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`,
  optionally with a scope (`chore(deps): vitest 5`).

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
| `docs/` | lasting, detailed references: code conventions, the aerodrome database, the guide to performance tables, source material | French |
| `.tracker/` | ideas and specs of work | French or English |

Each fact is written in one place, and the other files link to it. `docs/` describes how things
are, not how they came to be: the history of a piece of work belongs in its `.tracker/` spec, then
in its archive.
