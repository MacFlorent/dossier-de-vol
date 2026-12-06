# Conventions du projet

Ce document décrit comment le code est organisé et pourquoi. Chaque règle est suivie de sa raison : une convention qu'on ne comprend pas finit par être contournée.

Il est écrit pour être repris tel quel dans un autre projet React + Vite + TypeScript (par exemple `heure-de-vol`). Les noms propres au métier (avion, dossier, aérodrome) n'apparaissent que comme exemples.

Ce document décrit la structure **réelle** du code : la refonte est terminée (2026-12-06), toutes les fonctionnalités suivent ces règles, avec les exceptions connues décrites en section 1, et chaque exemple cité existe. Les fonctionnalités sont **avion** (`features/aircraft/`, la référence), **aérodromes** (`features/aerodromes/`), **accueil** (`features/home/`) et **dossier** (`features/dossier/` : route, en-tête, enregistrement, import/export, et les onglets Vols `branches/` et `segments/`, Carbu `fuel/`, M&C `wb/`, Perf `perf/`, ainsi que la feuille d'impression `print/`). Chaque onglet a renommé ses champs et renforcé `isDossier`, sans convertir les dossiers enregistrés (un dossier à l'ancienne forme est ignoré) : la vérification de `isDossier` couvre toute la forme du dossier.

## Sommaire

1. [Arborescence et règle de placement](#1-arborescence-et-règle-de-placement)
2. [Types](#2-types)
3. [Données](#3-données)
4. [Navigation](#4-navigation)
5. [Erreurs](#5-erreurs)
6. [Style](#6-style)
7. [Tests](#7-tests)
8. [CI/CD et dépendances](#8-cicd-et-dépendances)
9. [Git](#9-git)

---

## 1. Arborescence et règle de placement

```
src/
├── app/                  # Assemblage : routes, providers, gestion d'erreurs globale, layout
├── components/ui/        # Composants génériques partagés (Button, Card, Modal, …)
├── features/             # Un dossier par fonctionnalité (ex. aircraft/, dossier/fuel/)
│   └── <x>/              #   composants, hooks, queries.ts, calculs propres à <x>
├── lib/                  # Infrastructure et moteurs métier (database/, aviation/) et règles du domaine (aircraft.ts, dossier.ts, …)
├── types/                # Types métier partagés, un fichier par domaine
├── utils/                # Petites fonctions génériques (format, parse, guards, downloadJson, logger)
└── __tests__/            # Arbre de tests miroir de src/ (voir section 7)
```

**Règle de placement :**

> Utilisé par une seule feature → vit dans le dossier de cette feature.
> Utilisé par deux ou plus → remonte dans le dossier commun le plus proche : un dossier partagé (`types/`, `components/ui/`, `lib/`, `utils/`), ou le dossier parent quand tous les utilisateurs sont dans la même feature.

Comment la règle s'applique :

- **Un module partagé par plusieurs onglets du dossier vit dans leur plus proche dossier commun, `features/dossier/`.** Exemples : `segments/`, utilisé par `branches/` et `fuel/` ; `ChangeAircraftModal.tsx`, utilisé par `DossierHeader` et `fuel/FuelPanel`.
- **`components/ui/` garde les composants présentationnels génériques, même avec un seul utilisateur.** Exemples : `Tabs`, `NumberInput`, `FlightTabStrip`. Ce qui compte est qu'ils ne connaissent pas le métier.
- **`lib/aviation/` est le moteur de calcul et reste entier, quel que soit le nombre d'utilisateurs** (par exemple `isa.ts`, `perfCalc.ts`, `dossierTotals.ts`) : on ne disperse pas les calculs dans les features.

**Exception connue : `features/dossier/DossierRoute.tsx` importe `AppChrome` (`app/AppChrome.tsx`) et `AppFrame` (`app/AppLayout.tsx`) depuis `app/`.** Une feature n'importe normalement pas `app/` (l'assemblage dépend des features, pas l'inverse). Ici la route du dossier n'utilise pas le layout partagé : elle rend sa propre barre compacte et l'en-tête du dossier collés en haut de page, ce qui impose de composer elle-même la barre de l'app et le cadre.

**Autres imports entre features connus** (en plus de `queries.ts`, section 3) :

- `features/dossier/perf/AerodromeQuickEditModal.tsx` importe `AerodromeEditForm` de `features/aerodromes/` : l'onglet Perf édite un aérodrome avec le formulaire de la base d'aérodromes, qui reste chez son propriétaire plutôt que d'être dupliqué.
- `features/home/HomeScreen.tsx` importe `dossierFile` de `features/dossier/` : l'accueil importe un dossier, et le format du fichier (lecture, version, nom) appartient au dossier.

*Pourquoi :* on n'a pas à deviner où ranger un fichier, et on sait en le voyant qui l'utilise. Un fichier dans `features/dossier/fuel/` ne sert qu'au carburant ; le supprimer ne casse rien ailleurs. C'est l'organisation « par fonctionnalité » courante dans les projets React, plutôt que « par type technique » (tous les composants ensemble, tous les hooks ensemble), qui disperse une même fonctionnalité dans dix dossiers.

**`lib/` ou `utils/` ?**

- `lib/` : l'infrastructure de l'app et les moteurs métier — accès à la base, calculs (ex. `lib/aviation/`). Du code qui connaît le domaine ou qui a un état.
- `utils/` : petits helpers génériques sans connaissance du métier (formatage comme `formatDuration` dans `utils/format.ts`, lecture de nombres, gardes, `logger`). Ils pourraient être copiés dans n'importe quel projet.

*Pourquoi :* séparer « ce qui fait tourner l'app » de « boîte à outils » évite un fourre-tout unique. Ce découpage est un choix de conception du projet, pas un standard React ; il peut être ajusté.

**Imports avec l'alias `@/`** : `@/` désigne `src/`.

```ts
import { AircraftFactory } from '@/types/aircraft'
// plutôt que
import { AircraftFactory } from '../../../types/aircraft'
```

*Pourquoi :* un chemin absolu ne change pas quand on déplace le fichier qui importe, et il dit d'où vient le code. L'alias est déclaré à la fois dans Vite, TypeScript et Vitest (trois outils, trois résolutions de modules).

---

## 2. Types

### Interface + factory, pas de classe pour les données

Chaque type de donnée stockée **à la racine** (celui qu'un repository enregistre sous un `id`) est une `interface` accompagnée d'un objet *factory* :

```ts
// src/types/aircraft.ts
export interface Aircraft {
  id: string
  registration: string
  type: string
  regimes: AircraftRegime[]
  wb?: AircraftWb
  performance?: AircraftPerformance
}

export const AircraftFactory = {
  empty(): Aircraft {
    return { id: crypto.randomUUID(), registration: '', type: '', regimes: [] }
  },

  /** Picks known fields only; optional groups stay absent when not provided. */
  fromObject(partial: Partial<Aircraft>): Aircraft {
    const aircraft: Aircraft = {
      id: partial.id ?? crypto.randomUUID(),
      registration: partial.registration ?? '',
      type: partial.type ?? '',
      regimes: partial.regimes ?? [],
    }
    if (partial.wb !== undefined) aircraft.wb = partial.wb
    if (partial.performance !== undefined) aircraft.performance = partial.performance
    return aircraft
  },
}
```

Le comportement vit dans des fonctions pures séparées : `computeWB(wb, loading)` dans `lib/aviation/wbCalc.ts`, pas une méthode `aircraft.computeWB()`.

*Pourquoi, pour qui vient du C# ou du C++ :*

- **JSON.** Les données vont en base et dans des fichiers d'export sous forme JSON. Un objet littéral fait l'aller-retour sans perte ; une instance de classe revient de `JSON.parse` comme un objet nu, sans ses méthodes ni son prototype. Il faudrait réhydrater partout.
- **État React par référence.** React détecte un changement d'état en comparant les références (`Object.is`), pas le contenu. On ne modifie donc jamais un objet en place, on en crée un nouveau : `setAircraft({ ...aircraft, registration: 'F-ABCD' })`. Les classes à méthodes mutantes (`aircraft.setRegistration()`) vont à l'encontre de ce modèle et produisent des écrans qui ne se mettent pas à jour.
- **`interface` décrit, ne construit pas.** En TypeScript une interface n'existe qu'à la compilation (typage structurel) ; la factory joue le rôle du constructeur et centralise les valeurs par défaut.

**Pas de factory pour les sous-types.** `WbPoint`, `AircraftRegime`, `PerformanceTable`… n'ont que l'interface. *Pourquoi :* sans nombres inventés (règle « inconnu = absent », ci-dessous), un sous-type n'a pas de valeur « vide » raisonnable : une factory ne pourrait que fabriquer un zéro.

**Données non fiables : une garde structurelle, pas la factory.** Un fichier importé, un modèle JSON ou l'ancien snapshot d'un dossier peuvent avoir n'importe quelle forme. `fromObject` ne vérifie rien (elle recopie les champs connus). La garde `isAircraft(value: unknown): value is Aircraft` (`lib/aircraft.ts`) contrôle la forme de toute la structure (la forme seulement : cohérence des axes, dimensions des tables, taille de l'enveloppe, groupes obligatoires sont vérifiés par `validatePerformanceTable` et les règles de l'éditeur, que l'import applique aussi) ; une donnée qui échoue est refusée avec un message ou ignorée, jamais traitée. *Pourquoi :* TypeScript ne vérifie que le code qu'on écrit, pas ce qui arrive au runtime. Un `JSON.parse(...) as Aircraft` ment au compilateur ; la garde est le seul endroit où le type est réellement prouvé, et tout le reste du code peut alors lui faire confiance.

### Les classes, seulement pour les objets techniques

Les classes restent légitimes pour des objets avec état ou cycle de vie qui ne passent ni en JSON ni dans l'état React : repositories de la base, `ErrorBoundary` (React impose encore une classe pour ce dernier).

### Unité dans le nom

Toute grandeur numérique porte son unité dans son nom : `armMm`, `weightKg`, `tasKt`, `fuelBurnLH`, `distanceM`, `elevationFt`. Pas de tuples anonymes : `[kg, mm]` devient `{ weightKg, armMm }` (un type nommé, ex. `WbPoint`).

*Pourquoi :* TypeScript ne distingue pas des kilos de litres — ce sont tous des `number`. Le nom est la seule protection contre une addition de mètres et de pieds. Un tuple oblige à se souvenir de l'ordre des éléments.

### Valeur inconnue = absente, jamais zéro

Tout nombre saisi par l'utilisateur qui peut ne pas encore être connu est **optionnel** (`weightKg?: number`, donc `undefined` tant qu'il n'est pas saisi).

**Sous-objets « complets ou absents ».** L'absence s'applique au niveau d'un *groupe* : `Aircraft.wb`, `performance.takeoff` et `performance.landing` sont optionnels, mais quand le groupe existe, tous ses nombres sont présents. Un régime a toujours `tasKt` et `fuelBurnLH` ; une station carburant a toujours `capacityL`. C'est l'éditeur qui refuse d'enregistrer un groupe à moitié rempli, avec un message. *Pourquoi :* les moteurs de calcul reçoivent des données complètes (TypeScript le garantit : pas de `if (x === undefined)` à chaque champ), et la vérification « données manquantes » se fait une seule fois, à l'entrée de l'écran (`MissingAircraftData`), au lieu d'être dispersée dans les calculs.

- **Exemple : segment complet = distance et cap.** `FlightSegment.distanceNm` et `headingMagDeg` sont optionnels (inconnus tant qu'ils ne sont pas saisis, jamais 0). Un segment n'est calculable que s'il a les deux : `isSegmentComplete` (`lib/branch.ts`) le vérifie, et les moteurs de calcul reçoivent des `CompleteSegment` / `CompleteBranch`. Les écrans affichent « — » (ou l'avis carburant) pour un segment incomplet au lieu de calculer.
- **Valeur obligatoire avec défaut métier : jamais vidée.** À l'inverse, un nombre qui a un défaut métier (ex. les saisies carburant `FuelInputs`, type dans `types/dossier.ts`, créées par `createFuelInputs()` dans `lib/fuel.ts`) n'est jamais « inconnu » : on utilise `NumberInput` (`components/ui/`). Un champ vide, invalide ou sous le minimum reste un brouillon affiché avec l'erreur « Nombre ≥ 0 attendu », n'est pas enregistré, et en quittant le champ le texte revient à la valeur enregistrée. Pour une valeur qui peut être inconnue, `OptionalNumberInput` (même dossier, utilisé par `SegmentCard`) enregistre `undefined` quand le champ est vidé ; une saisie invalide ou hors bornes (`min`/`max`) n'est pas enregistrée, l'erreur s'affiche et la sortie du champ restaure la valeur.
- **Absent = 0 par nature, distinct de absent = inconnu.** Dans le chargement `WbLoading` (type dans `types/dossier.ts`, création et contrôle dans `lib/wb.ts`), une station absente de `dryKg` ou `fuelL` est une station vide (0) : ce n'est pas une valeur inconnue, et `createWbLoading()` part d'un chargement vide. Seules les valeurs présentes sont contrôlées (`isWbLoading` : nombres finis ≥ 0), et `retainWbLoading` ne conserve, pour le même avion rechargé, que les charges des stations encore présentes avec le même type.
- **Absent = défaut standard.** Dans les saisies de performance (`TerrainPerfInputs`, type dans `types/dossier.ts`, création et contrôle dans `lib/perf.ts`), un QNH ou une température absent vaut l'atmosphère standard (1013 hPa, 15 °C) : c'est une valeur par défaut documentée (`perfConditions.ts`), pas un zéro inventé. À l'inverse, une élévation inconnue n'a pas de défaut : pas de calcul, message « Élévation inconnue : saisir l'élévation du terrain. ».
- Les factories n'inventent pas de zéro : `empty()` et `fromObject()` laissent ces champs absents.
- Une valeur ou un groupe absent est détecté **à la frontière de l'écran**, qui affiche explicitement « Données manquantes » ; les moteurs de calcul ne sont appelés qu'avec des données complètes.
- Les tableaux restent des tableaux vides (`[]`), pas `undefined`.
- Exception : un champ où 0 est une vraie valeur par défaut métier (ex. un facteur de correction à 0 %) garde ce défaut, documenté par un commentaire dans la factory.

```tsx
// features/dossier/print/PrintWbFuelSheet.tsx (simplifié)
{!wb || !wbDep ? (
  <MissingAircraftData aircraftId={aircraft.id} what="masse et centrage" />
) : (
  /* wb est complet : on peut calculer */
)}
```

*Pourquoi :* un zéro silencieux produit un calcul faux mais plausible (une masse à vide de 0 kg donne un centrage « dans l'enveloppe »). Une absence se voit : TypeScript oblige à la traiter (`strict`), et l'écran peut dire ce qui manque.

### Union discriminée pour les variantes

Quand un objet existe en plusieurs variantes qui n'ont pas les mêmes champs, on l'écrit comme une union discriminée par un champ littéral (`kind`), pas comme un type unique avec des champs optionnels :

```ts
export type AircraftWbStation =
  | { name: string; armMm: number; kind: 'dry' }
  | { name: string; armMm: number; kind: 'fuel'; capacityL: number }

if (station.kind === 'fuel') {
  station.capacityL // number : TypeScript sait que le champ existe ici
}
```

*Pourquoi :* avec `capacityL?: number` partout, rien n'empêche une station carburant sans capacité, et chaque lecteur doit se demander si l'absence est normale. Avec l'union, la variante `fuel` *garantit* `capacityL`, et TypeScript n'autorise l'accès qu'après le test sur `kind` (équivalent d'un `std::variant` / d'un type somme).

### Un seul libellé calculé

Ce qui s'affiche pour désigner un objet est calculé par **une seule fonction**, jamais stocké ni recomposé à la main dans les écrans : `aircraftLabel(aircraft)` (`lib/aircraft.ts`) renvoie `F-BPCT · DR400-120`. Il n'existe pas de champ `name`. *Pourquoi :* un libellé stocké se désynchronise de l'immatriculation et du type qu'il résume ; un libellé calculé est toujours juste, et le format se change en un seul endroit.

### Où déclarer quoi

- **Types métier partagés** : `src/types/`, un fichier par domaine (`aircraft.ts`, `dossier.ts`, …).
- **Résultats de calcul** (ex. `WbResult`, dans `lib/aviation/wbCalc.ts`) : dans le fichier qui les calcule, pas dans `types/`. Ils sont la sortie d'une fonction ; les garder à côté d'elle évite d'aller chercher ailleurs ce que renvoie la fonction.
- **État d'écran** (onglet actif, écran courant, état d'un formulaire) : hors de `types/`. Il est porté par l'URL (section 4) ou vit dans la feature concernée.
- **Liens entre objets** : par id explicite. Un même fait n'est stocké qu'une fois dans un objet (pas `windKt` et `wind` côte à côte). Exemple : le vent de face des performances n'est jamais stocké, `headwindForPerfKt` (`lib/perf.ts`) le calcule depuis le vent réel et la piste choisie (ou depuis `manualHeadwindKt` quand aucune piste n'est connue).

### Imports directs, pas de barrel

On importe le fichier précis : `import { Aircraft } from '@/types/aircraft'`. Pas de fichier `index.ts` qui réexporte tout (« barrel »). La règle vaut sans exception pour les types et les features.

*Pourquoi :* un barrel crée facilement des imports circulaires (A importe l'index, qui importe B, qui importe l'index…), masque la provenance réelle d'un type et peut alourdir le chargement. Un import direct dit exactement d'où vient le code.

**Seule exception : le point d'entrée d'un module d'infrastructure qui détient un singleton.** `lib/database/index.ts` crée l'instance unique `ddvDatabase` et les repositories singletons (`aircraftRepository`), et réexporte leurs classes (`DdvDatabase`, `AircraftRepository`, `AerodromeRepository`, `DossierRepository`). Le reste de l'app importe la base depuis `@/lib/database`, jamais depuis `database.ts` ou un repository directement.

*Pourquoi cette exception :* un singleton doit être créé en un seul endroit. Si chaque appelant importait la classe et l'instanciait, ou si le singleton vivait à côté de la classe, les tests ne pourraient plus créer une `DdvDatabase` isolée (nom de base unique) sans ouvrir aussi la base réelle. Ce fichier est un point d'entrée explicite, court et sans `export *`, pas un barrel qui réexporte tout un dossier.

---

## 3. Données

Trois couches, dans cet ordre :

```
composant  →  hook TanStack Query (features/<x>/queries.ts)  →  repository (lib/database/)  →  IndexedDB
```

- **Repositories** dans `lib/database/` : un par entité, API **asynchrone** (`list`, `get`, `save`, `delete`, …), exportés comme singleton. Le schéma et l'ouverture de la base (via `idb`) sont dans `schema.ts` et `database.ts`.
- **Versions et migrations** : le schéma évolue par migrations dans `lib/database/migrations.ts`. `MIGRATIONS[i]` fait passer la base de la version `i` à `i + 1` ; la version de la base est `MIGRATIONS.length`. À l'ouverture, `DdvDatabase` n'exécute que les migrations manquantes. On n'ouvre la base qu'au premier accès à `ddvDatabase.db` (ouverture paresseuse). Ne jamais modifier une migration déjà publiée : on en ajoute une.
- **Ajouter un store** : (1) déclarer le store dans `DdvSchema` (`schema.ts`) ; (2) ajouter une migration à la fin de `MIGRATIONS` qui le crée (`db.createObjectStore(...)`) ; (3) écrire le repository dans `lib/database/` à partir de `ddvDatabase.db` ; (4) créer son singleton dans `lib/database/index.ts` (ex. `aircraftRepository`, store ajouté par la migration v2), le point d'entrée du module (exception à la règle « pas de barrel », section 2) ; (5) tester avec une base de nom unique (`fake-indexeddb` est chargé dans `setup.ts`).
- **Amorcer un store par sa migration.** Quand un store doit démarrer avec des données livrées (la base d'aérodromes, `resources/aerodromes.json`), la migration qui le crée y écrit aussi ces données, dans la même transaction de mise à niveau (`tx.objectStore(...).put(...)`). *Pourquoi :* une migration ne s'exécute qu'une fois par navigateur, donc l'amorçage a lieu exactement une fois et de façon atomique (tout ou rien), et un utilisateur qui supprime des entrées ne les voit pas revenir au lancement suivant. Pas de `await` dans la migration : la transaction de mise à niveau se termine d'elle-même.
- **Hooks de requête** dans `features/<x>/queries.ts` : `useAircraftList()`, `useSaveAircraft()`, … Ils appellent le repository et invalident le cache après une mutation. Les clés de cache sont déclarées une fois (`aircraftKeys`).
- **`queries.ts` est l'API de données de sa feature** : une autre feature peut l'importer (`NewDossierModal` (`features/home/`) et `ChangeAircraftModal` (`features/dossier/`) utilisent `useAircraftList` pour proposer la flotte). Une feature ne passe jamais par le repository ni par la base de l'autre feature : seulement par ses hooks. *Pourquoi :* le cache TanStack Query est partagé ; passer par les mêmes hooks et les mêmes clés garantit qu'une modification faite dans l'éditeur d'avion met à jour la liste affichée dans le dossier. Un second chemin d'accès aux données aurait son propre cache, qui se périmerait.
- **Recherche par clé : `useXxxMap()` par `select`.** Quand les écrans cherchent plusieurs entités par clé à chaque rendu et que tout le jeu de données tient en mémoire (`useAerodromeMap()`, environ 1 200 aérodromes), on ne fait pas une requête par entité : le hook réutilise la requête de la liste (même clé de cache) et `select` la dérive en `Map` avec un sélecteur **de module** (`const toAerodromeMap = (list) => new Map(...)`, puis `select: toAerodromeMap`) : TanStack Query mémoïse `select` par identité de fonction, une flèche en ligne reconstruirait la `Map` à chaque rendu. `data` reste `undefined` pendant le chargement. Une fonction pure `findXxx(map, key)` (`findAerodrome(map, icao)`) fait la recherche en normalisant la clé saisie (`lf xx` trouve `LFXX`). *Pourquoi :* un seul cache, une seule requête, et `select` ne recalcule la `Map` que si la liste change.
- **Document édité en continu : état local + enregistrement à chaque modification.** Quand un écran modifie un document à chaque frappe (le dossier ouvert), la route le charge **une fois** avec `useXxx(id)` puis monte un éditeur `key={id}` qui le garde dans un `useState`. Chaque modification met à jour l'état local puis appelle `useSaveXxx().mutate(d)`. La mutation écrit le dossier dans le cache de détail (`setQueryData`) dès le début de l'écriture (`onMutate`), pas à la fin, pour qu'une route remontée pendant l'enregistrement reparte de la valeur la plus récente ; elle n'invalide jamais le détail, seulement la liste (`exact: true`). L'import, dont le dossier peut recevoir un nouvel id, écrit le détail au succès (`features/dossier/queries.ts`). *Pourquoi :* si la mutation invalidait le détail, la relecture qui s'ensuit pourrait écraser une frappe faite entre-temps. IndexedDB exécute les écritures d'un même store dans l'ordre : la dernière gagne, donc la base finit sur le dernier état saisi. Le `key={id}` repart d'un état neuf quand on ouvre un autre document ; un changement d'onglet (autre segment d'URL) garde le même éditeur. Une erreur d'écriture remonte au bandeau global (section 5).
- **Import d'un fichier : jamais d'écrasement.** `useImportDossier` donne un nouvel id au document importé si un document de même id est déjà enregistré. Les fichiers sont versionnés (`{ version: 2, dossier }`, `dossierFile.ts`) ; un fichier sans la bonne version est refusé avec un message.
- **Un repository ignore ce qui échoue à sa garde.** `dossierRepository` écarte de `list` et renvoie `undefined` pour `get` un dossier enregistré qui échoue à `isDossier`. Quand un onglet renforce la garde en migrant, les dossiers à l'ancienne forme disparaissent donc d'eux-mêmes, sans code de migration.
- **Un composant n'accède jamais directement à la base.**
- **Une entité absente donne `null`, pas `undefined`** : TanStack Query interdit `undefined` comme donnée de requête. Le hook convertit (`?? null`) et l'écran affiche « introuvable ».

```ts
// features/aircraft/queries.ts
export const aircraftKeys = {
  all: ['aircraft'] as const,
  detail: (id: string) => ['aircraft', id] as const,
}

export function useAircraftList() {
  return useQuery({ queryKey: aircraftKeys.all, queryFn: () => aircraftRepository.list() })
}

/** `data` is `null` for an unknown id: TanStack Query forbids `undefined` as query data. */
export function useAircraft(id: string) {
  return useQuery({
    queryKey: aircraftKeys.detail(id),
    queryFn: async () => (await aircraftRepository.get(id)) ?? null,
  })
}

export function useSaveAircraft() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (aircraft: Aircraft) => aircraftRepository.save(aircraft),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aircraftKeys.all }),
  })
}
```

*Pourquoi :*

- **API asynchrone dès maintenant**, même si IndexedDB est locale : le jour où les données passent sur une base hébergée, seul `lib/database/` change. Les composants n'en savent rien.
- **TanStack Query** gère pour nous ce qu'on réécrirait sinon dans chaque écran avec `useEffect` + `useState` : état de chargement, erreurs, cache partagé entre écrans, rechargement après modification. C'est l'équivalent d'une couche de cache devant un DAO.
- **Pas d'accès direct depuis un composant** : un composant affiche et réagit ; il ne sait pas où sont les données. Cela rend aussi les composants testables sans base.

---

## 4. Navigation

- **React Router 7**, avec `createHashRouter` (`src/app/App.tsx`) : les adresses ont la forme `…/#/aircraft/123`.
- **L'URL porte l'état de navigation** : l'écran affiché, l'objet ouvert (par son id) et l'onglet actif viennent de l'URL. Un écran navigue avec `useNavigate()` ; il ne remonte pas de callback de navigation à un parent.
- La table des routes est dans `src/app/routes.tsx` :

| Chemin | Écran |
|---|---|
| `/` | `HomeScreen` (accueil, liste des dossiers ; `features/home/`) |
| `/aircraft` | `AircraftList` (flotte, `features/aircraft/`) |
| `/aircraft/new` | `AircraftEditor` en création (via `NewAircraftRoute`) ; `?duplicate=<id>` le pré-remplit avec une copie de l'avion `<id>` |
| `/aircraft/:id` | `AircraftEditor` en édition (via `EditAircraftRoute`) |
| `/aerodromes` | `AerodromeList` (base d'aérodromes, `features/aerodromes/`) |
| `/dossier/:id` | redirige vers `/dossier/:id/branches` |
| `/dossier/:id/:tab` | `DossierRoute` (`features/dossier/`) ; `tab` ∈ `branches`, `fuel`, `wb`, `perf`, sinon redirige vers `branches` ; dossier absent → « Dossier introuvable » |
| `*` | redirige vers `/` |

- Toutes ces routes sont enfants d'une route racine sans chemin, qui ne sert qu'à faire remonter les erreurs de rendu à l'`ErrorBoundary` de l'app (section 5).
- Les cinq premières routes sont des enfants de `AppLayout` (barre `AppChrome` + `<main>` + `<Outlet />`). `AppChrome` (`app/AppChrome.tsx`) ne contient que la barre du haut : logo, « Avions », « Aérodromes », « ← Accueil ». `DossierRoute` n'utilise pas `AppLayout` : elle rend `AppFrame`, un `AppChrome` compact et `DossierHeader` (nom, date, avion, synthèse, Imprimer/JSON, onglets), collés en haut. Elle charge le dossier une fois par `useDossier(id)` puis le confie à un éditeur local (section 3).
- Au démarrage, `src/main.tsx` supprime les anciennes clés localStorage de l'app (dossiers et aérodromes) : les données sont désormais toutes dans IndexedDB.
- Pas de route d'impression : l'impression reste celle du dossier (CSS `print-only`).
- En test, un écran qui utilise les hooks du routeur se rend dans un routeur mémoire (`renderWithRouter` de `src/__tests__/renderWithRouter.tsx`, ou `createMemoryRouter(routes)` pour tester les routes elles-mêmes).

*Pourquoi :*

- Le bouton « précédent » du navigateur, le rechargement de la page et les liens directs marchent sans code supplémentaire. Un état de navigation gardé en mémoire (un `useReducer` « écran courant ») se perd au rechargement.
- `HashRouter` plutôt que `BrowserRouter` : sur un hébergement statique comme GitHub Pages, le serveur ne connaît que `index.html`. Avec un `#`, la partie après le dièse ne part jamais au serveur, donc pas besoin d'astuce de page 404 pour rediriger.

---

## 5. Erreurs

*Mis en place : `src/utils/logger.ts`, `src/app/errors/` (`errorReporter.ts`, `ErrorBoundary.tsx`, `ErrorBanner.tsx`), `src/app/queryClient.ts` (`createQueryClient`), branchés dans `src/main.tsx`.*

**Centralisées par défaut.** Les erreurs remontent et sont traitées en un seul endroit : un gestionnaire unique alimenté par trois sources.

1. L'`ErrorBoundary` racine : erreurs levées pendant le rendu d'un composant, y compris dans une route. Le routeur de données de React Router entoure chaque route de sa propre frontière d'erreur et afficherait sa page d'erreur par défaut (en anglais, sans passer par `reportError`). Toutes les routes sont donc enfants d'une **route racine sans chemin** (`src/app/routes.tsx`) dont l'`ErrorBoundary` est `RethrowRouteError` (`src/app/routeElements.tsx`) : il relance l'erreur reçue (`throw useRouteError()`), qui remonte ainsi jusqu'à l'`ErrorBoundary` de l'app (`src/main.tsx`). Le bouton « Retour à l'accueil » remet le hash à `#/` et réinitialise la frontière : `App` est remonté et crée un routeur neuf sur `#/`.
2. Les `onError` globaux du `QueryCache` et du `MutationCache` de TanStack Query : erreurs de lecture ou d'écriture des données.
3. Les écouteurs `window` `error` et `unhandledrejection` : tout le reste (callbacks, promesses oubliées).

Toutes passent par `reportError(error, source)` (`app/errors/errorReporter.ts`), qui appelle le `logger` (`utils/logger.ts`, préfixe `[ DdV ]`) puis notifie les abonnés (`subscribeToErrors`). L'`ErrorBoundary` affiche l'écran de repli ; l'`ErrorBanner` affiche un bandeau pour les erreurs `query`, `mutation` et `window`. `installGlobalErrorHandlers()` branche les écouteurs `window`.

*Pourquoi :* en React, une exception non rattrapée pendant le rendu démonte toute l'application (écran blanc). Les trois sources couvrent les trois chemins par lesquels une erreur peut arriver. Un seul point de traitement donne un comportement cohérent et évite des `try/catch` dispersés qui avalent les erreurs en silence.

**Gestion spécifique, seulement quand elle apporte quelque chose :**

- **Validation des données avant calcul** : la fonction de validation renvoie `{ errors, warnings }`, l'écran les affiche. Une donnée invalide saisie par l'utilisateur n'est pas une exception, c'est un résultat attendu.

  ```ts
  interface ValidationResult {
    errors: string[]   // bloquant : le calcul n'est pas fait
    warnings: string[] // affiché, le calcul est fait quand même
  }
  ```

- **Quelques opérations précises** où l'on sait quoi faire de l'échec : par exemple l'import d'un fichier JSON invalide (message à l'utilisateur, rien n'est écrasé).

Pas de `try/catch` systématique : un `catch` qui ne sait pas quoi faire de l'erreur doit la laisser remonter.

---

## 6. Style

- Tailwind CSS 4. Les couleurs, la typographie et les rayons sont des **tokens déclarés dans `@theme`** (dans `src/index.css`), utilisés comme classes Tailwind.
- **Jamais de valeur arbitraire `[var(--…)]`** dans les classes.
- Chaque app garde son propre look : les tokens sont propres au projet, seule la méthode est commune.

```css
/* src/index.css */
@theme {
  --color-card: oklch(0.99 0.005 75);
  --color-ink: oklch(0.2 0.02 260);
  --color-line-strong: oklch(0.75 0.02 75);
}
```

```tsx
<div className="bg-card text-ink border-line-strong">…</div>   {/* oui */}
<div className="bg-[var(--bg-card)]">…</div>        {/* non */}
```

*Pourquoi :* un token déclaré dans `@theme` devient une vraie classe Tailwind (`bg-card`, `text-card`, `border-card`…) : autocomplétion dans l'éditeur, faute de frappe visible, un seul endroit pour changer une couleur. `[var(--…)]` contourne tout cela : Tailwind accepte n'importe quelle chaîne, sans vérification.

Tokens du projet (valeurs dans `src/index.css`). Chaque token donne les classes `bg-`, `text-`, `border-`, `ring-`, `divide-`, avec opacité possible (`bg-amber/10`) :

| Token `@theme` | Exemple de classe |
|---|---|
| `--color-page` | `bg-page` |
| `--color-app` | `bg-app` |
| `--color-chrome` | `bg-chrome` |
| `--color-card` | `bg-card` |
| `--color-inset` | `bg-inset` |
| `--color-line` | `border-line` |
| `--color-line-strong` | `border-line-strong` |
| `--color-ink` | `text-ink` |
| `--color-ink-2` | `text-ink-2` |
| `--color-muted` | `text-muted` |
| `--color-dim` | `text-dim` |
| `--color-amber`, `--color-amber-btn`, `--color-amber-dark`, `--color-route`, `--color-blue`, `--color-green`, `--color-red` | `text-amber`, `bg-red/10` |

Polices : `--font-sans` (IBM Plex Sans) et `--font-mono` (IBM Plex Mono), utilisées via `font-sans` / `font-mono`. Hors classes (attribut `style`, SVG `fill`/`stroke`), on référence le token : `var(--color-line-strong)`.

---

## 7. Tests

**Arbre miroir séparé.** Les tests vivent sous `src/__tests__/`, dans une arborescence qui reflète exactement `src/` :

```
src/lib/aviation/wbCalc.ts
src/__tests__/lib/aviation/wbCalc.test.ts
```

Un fichier déplacé = son test déplacé au même chemin relatif. Les tests importent le code par l'alias `@/` (section 1), jamais par un chemin relatif remontant vers `src/`.

**Cas particuliers :**

- **Deux tests restent à la racine de `__tests__/`**, car ils ne testent pas un fichier de `src/` : `alias.test.ts` teste l'alias `@/` de la configuration, `index-css-tokens.test.ts` teste `src/index.css`. Les aides de test (`setup.ts`, `renderWithRouter.tsx`, `fixtures/`) y vivent aussi.
- **Un test d'intégration qui couvre plusieurs fichiers d'un même dossier** vit dans le miroir de ce dossier. Exemple : `__tests__/app/routeErrors.test.tsx` teste la gestion d'erreurs de `app/` (routes, `ErrorBoundary`, bandeau).
- **Les fichiers hors de `src/`** : `resources/` est à la racine, hors de `src/`, et l'alias `@/` ne le couvre pas. On l'importe donc par un chemin relatif, depuis le code comme depuis les tests. Exemples : `src/lib/database/migrations.ts` (`../../../resources/aerodromes.json`) et `src/features/aircraft/templates.ts` (`import.meta.glob('../../../resources/*.json')`) ; côté tests, `__tests__/lib/database/migrations.test.ts`.

*Pourquoi ce choix :* beaucoup de projets React placent le test à côté du fichier (`wbCalc.test.ts` près de `wbCalc.ts`). C'est pratique pour trouver le test, mais cela double le nombre de fichiers dans chaque dossier de code. L'arbre miroir garde `src/` lisible et regroupe les tests ; le prix est de devoir déplacer le test à la main quand on déplace le fichier testé. C'est un choix de l'auteur.

**Priorités :**

1. **Calculs** (`lib/` métier) : exhaustifs. Ce sont des fonctions pures, faciles à tester, et une erreur y est la plus grave.
2. **Couche base de données** : contre `fake-indexeddb` (IndexedDB simulée en mémoire, pas de navigateur).
3. **Écrans** : seulement les parcours clés, avec Testing Library (on teste ce que voit l'utilisateur, pas l'implémentation).

**Outils :** Vitest (même configuration que Vite), environnement jsdom, matchers `@testing-library/jest-dom` (`toBeInTheDocument()`, …) chargés dans `src/__tests__/setup.ts`.

**Tests de bout en bout** (Playwright), s'ils viennent un jour : dossier `e2e/` à la racine du dépôt, hors de `src/`.

---

## 8. CI/CD et dépendances

### Ce que vérifie la CI

À chaque pull request et à chaque push sur la branche principale (`.github/workflows/ci.yml`, job `ci`) : installation (`npm ci`), lint, vérification des types (`npm run typecheck`), tests, build, et `npm audit --audit-level=high`. La branche principale est protégée : impossible de merger si la CI échoue. Les autres branches ne sont pas vérifiées au push : leur pull request le fait (déclencher aussi sur leurs push lancerait la CI deux fois).

*Pourquoi :* chaque étape doit laisser le projet au vert. La CI le vérifie sur une machine propre, sans dépendre de ce qui traîne sur le poste du développeur. L'audit en CI empêche d'introduire une dépendance avec une vulnérabilité haute ou critique.

### Déploiement

À chaque merge sur la branche principale (ou lancement manuel), `.github/workflows/deploy.yml` construit l'app et la publie sur GitHub Pages. Le `base` de Vite (build uniquement ; le serveur de dev et les tests restent sur `/`) et le `scope`/`start_url` du manifeste PWA sont alignés sur le sous-chemin du dépôt (ex. `/dossier-de-vol/`). Pas de préversions.

### Dependabot

`.github/dependabot.yml` surveille chaque semaine les dépendances npm et les actions GitHub, avec alertes de sécurité. Les mises à jour mineures et correctifs sont groupés en une PR ; chaque version majeure arrive dans sa propre PR, validée par la CI avant merge.

*Pourquoi :* une majeure peut casser l'API ; la traiter seule permet de savoir quoi corriger. Les mineures, rarement cassantes, n'ont pas besoin d'une PR chacune.

### Version de Node fixée

La version de Node est fixée dans `.nvmrc` (lu par `nvm use` et par la CI) et dans `engines` de `package.json`. `@types/node` suit la même version majeure.

*Pourquoi :* tout le monde (poste local, CI) compile et teste avec le même Node.

### Désactivations de règles ESLint

Une désactivation est **ciblée, sur une seule ligne, avec sa raison** :

```ts
// eslint-disable-next-line react-hooks/set-state-in-effect -- the router is an external resource owned by this effect
```

Pour resynchroniser un brouillon depuis une valeur contrôlée, on ajuste l'état pendant le rendu (comme `NumberInput` et `WindInput`), jamais dans un effet.

Jamais de `/* eslint-disable */` sur un fichier entier.

*Pourquoi :* une règle désactivée sans raison ne sera jamais réactivée ; la raison dit à quelle condition on peut la retirer.

---

## 9. Git

- **Une branche par étape**, une PR par branche. On ne commite pas directement sur la branche principale.
- **Messages de commit conventionnels** : `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, éventuellement avec une portée (`chore(deps): vitest 5`).
- **Code tiers personnalisé** : toute modification d'un fichier copié d'un projet externe (vendored) est marquée du commentaire `// FGA`.

*Pourquoi :* une étape = une PR permet de relire, tester et annuler une étape sans toucher aux autres. Les préfixes rendent l'historique lisible d'un coup d'œil (`git log --oneline`). Le tag `// FGA` permet de retrouver par une simple recherche ce qu'il faut reporter quand on met à jour le code tiers.
