# dossier-de-vol — Claude Code instructions

> A VFR flight-preparation PWA (flights, fuel, weight and balance, performance, printing) in React
> 19, Vite, TypeScript and TanStack Query, with its data in the browser's IndexedDB.

**`CONTRIBUTING.md` is the guide, and its rules are mandatory.** Read it before starting a change,
and again after a context compaction: this file is the only one that stays loaded. Code
conventions are in `docs/conventions.md`.

The project is also how the author learns React (experienced in C++, C#, SQL; new to React).
Explain the reasoning behind React and TypeScript choices when it helps.

## Never

- **Commit directly to `master`**, except a change confined to `.tracker/`. Branch as
  `<type>/<slug>`.
- **Merge a pull request** unless asked to.
- **Change `src/lib/aviation/` in passing**: its calculations are what the app relies on. Change
  them only as the purpose of a task, with tests.
- **Silence a React Compiler or ESLint rule** to get past it: fix the code. A disable is one line,
  with its reason.
- **Run Vitest while the current directory starts with `d:\`** (lower case, the Bash tool's
  default): `cd` to `D:\...` first. See `CONTRIBUTING.md`, *Vitest on Windows*.

## Workflow

- Specs, plans and brainstorming notes go to `.drafts/` (git-ignored), **not** to
  `docs/superpowers/`, whatever a skill's default says. What is worth keeping becomes a spec in
  `.tracker/<type>-<slug>/spec.md`; ideas go to `.tracker/IDEAS.md`.
- Leave lint, typecheck, tests and build green in every pull request.
- Keep this file in English, and short: it points to the other docs and repeats nothing from
  them.

## Before you do these, read

| About to… | Read |
|---|---|
| add or move a file, a type, a hook or a component | `docs/conventions.md` |
| write or move a test | `docs/conventions.md` (section 7); `CONTRIBUTING.md`, *Test first* |
| change stored data (a store, the shape of a dossier) | `CONTRIBUTING.md`, *Points to watch* |
| change the aerodrome reference `resources/aerodromes.json` | `docs/aerodromes.md` |
| change how performance tables are read | `docs/perf-tables/reference.md` |
| start a change, open a pull request, or open, update or archive a piece of work | `CONTRIBUTING.md`, *How a change is made* |
| upgrade a dependency | `CONTRIBUTING.md`, *Dependencies* |
| edit README, CONTRIBUTING or `docs/` | `CONTRIBUTING.md`, *Documentation* |
