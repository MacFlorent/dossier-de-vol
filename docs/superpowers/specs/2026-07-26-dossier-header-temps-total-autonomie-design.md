# Design : "Temps total" et "Autonomie requise" dans le bloc d'en-tête

**Date :** 2026-07-26
**Statut :** approuvé

## Contexte

Le bloc d'en-tête du dossier (`AppChrome.tsx`, ligne 2 — ajouté le 2026-07-19) affiche aujourd'hui trois badges : *Branches*, *Distance*, *Temps brut*. Ce dernier vient de `computeDossierTotals`, qui ne fait la somme que du temps de vol brut des segments `ENROUTE` (sans roulage, intégration, phases supplémentaires ni majoration facteur pilote) — volontairement indépendant de `fuelInputs`, pour rester disponible même sur des branches pas encore paramétrées côté Carbu.

Ce chiffre est trompeur : il sous-estime systématiquement le temps de vol réel, et le dossier n'affiche nulle part une vision consolidée de l'autonomie nécessaire pour l'ensemble du dossier (l'onglet Carbu n'expose "Autonomie requise" que branche par branche, via `computeBranchFuel`).

## Périmètre

1. Remplacer le badge *Temps brut* par *Temps total*, dont la valeur devient la somme du temps de vol réel (`totalFlightTimeMin`) de chaque branche — même définition que "Temps de vol réel" dans l'onglet Carbu (temps brut + roulage + atterrissage + phases supplémentaires, majoré du facteur pilote).
2. Ajouter un quatrième badge *Autonomie requise*, somme du `requiredEnduranceMin` de chaque branche (temps de vol réel + déroutement + réserve réglementaire).
3. La carte "autonomie" affichée à côté de l'avion (ligne identité, `AppChrome.tsx:173`) n'est pas concernée : c'est l'autonomie *maximale* de l'appareil (pleins réservoirs / consommation), une notion différente de l'autonomie *requise* pour ce dossier.

## Calcul agrégé (`computeDossierTotals`)

`computeBranchFuel` (`fuelCalc.ts`) fait déjà tout ce calcul par branche, à partir des `fuelInputs` de cette branche. `computeDossierTotals` est réécrite pour déléguer à `computeBranchFuel` au lieu de ré-implémenter une boucle sur les segments :

```ts
export interface DossierTotals {
  branchCount: number
  totalDistanceNm: number
  totalFlightTimeMin: number
  totalRequiredEnduranceMin: number
}

export function computeDossierTotals(dossier: FlightDossier): DossierTotals {
  const regime = dossier.aircraft.characteristics.regimes[0]
  let totalDistanceNm = 0
  let totalFlightTimeMin = 0
  let totalRequiredEnduranceMin = 0

  for (const branch of dossier.branches) {
    const fi = dossier.fuelInputs[branch.id] ?? DEFAULT_FUEL_INPUTS
    const result = computeBranchFuel(branch, fi, regime)
    totalDistanceNm += result.totalDistanceNm
    totalFlightTimeMin += result.totalFlightTimeMin
    totalRequiredEnduranceMin += result.requiredEnduranceMin
  }

  return { branchCount: dossier.branches.length, totalDistanceNm, totalFlightTimeMin, totalRequiredEnduranceMin }
}
```

- Une branche dont `fuelInputs[branch.id]` n'est pas encore renseigné utilise `DEFAULT_FUEL_INPUTS` (déjà exporté par `fuelCalc.ts`, même repli que `FuelPanel.tsx:35`) — le badge reste toujours calculable, avec des valeurs par défaut raisonnables (roulage 10 min, atterrissage 15 min, réserve jour) plutôt que d'exiger une saisie préalable.
- Le champ `totalRawTimeMin` disparaît de `DossierTotals` : plus aucun consommateur n'en a besoin une fois le badge *Temps brut* remplacé.
- `totalDistanceNm` reste identique en valeur (même somme des segments `ENROUTE`), mais vient désormais de `result.totalDistanceNm` (déjà calculé par `computeBranchFuel`) plutôt que d'une boucle dédiée — une seule fonction fait référence pour tous les totaux par branche, cohérente avec l'onglet Carbu.
- Les segments `ALTERNATE` restent exclus de `totalDistanceNm` (comme avant), mais leur temps et leur essence sont bien inclus dans `totalRequiredEnduranceMin`, via `result.requiredEnduranceMin` qui les compte déjà.

## Bloc d'en-tête (`AppChrome.tsx:185-189`)

```tsx
<StatBadge label="Branches" value={String(totals.branchCount)} />
<StatBadge label="Distance" value={`${totals.totalDistanceNm.toFixed(0)} nm`} />
<StatBadge label="Temps total" value={formatDuration(totals.totalFlightTimeMin)} />
<StatBadge label="Autonomie requise" value={formatDuration(totals.totalRequiredEnduranceMin)} />
```

Rangée déjà en `flex-wrap`, pas de changement de mise en page nécessaire pour accueillir le quatrième badge.

## Tests

- `dossierTotals.test.ts` : les cas existants portant sur `totalRawTimeMin` sont réécrits pour `totalFlightTimeMin`, en tenant compte de `DEFAULT_FUEL_INPUTS` (roulage 10 min + atterrissage 15 min, facteur pilote 0 %, pas de phase supplémentaire). Nouveaux cas :
  - `totalRequiredEnduranceMin` sur dossier multi-branches (somme incluant la réserve jour de 30 min par branche).
  - une branche avec `fuelInputs` personnalisés (facteur pilote, phase supplémentaire, réserve nuit) fait varier `totalFlightTimeMin` et `totalRequiredEnduranceMin` en conséquence.
  - dossier sans branche → tous les totaux à zéro.
- `AppChrome.test.tsx` : les badges *Temps total* et *Autonomie requise* affichent les valeurs de `computeDossierTotals` (formatées via `formatDuration`).
- Vérification finale : suite complète, `tsc --noEmit`.

## Ce qui n'est pas couvert

- La carte "Autonomie requise" par branche dans l'onglet Carbu (`FuelPanel.tsx:84-122`) n'est pas modifiée — elle reste le détail par branche, complémentaire du résumé dossier-entier du bloc d'en-tête.
- Pas de changement de la notion d'"autonomie" (max, appareil) affichée à côté du sélecteur d'avion (`AppChrome.tsx:173`) — nom différent, calcul différent, aucune confusion à lever au niveau du code.
- Pas de warning visuel si l'autonomie requise dépasse l'autonomie maximale de l'appareil au niveau du bloc d'en-tête — cette alerte existe déjà par branche dans l'onglet Carbu (badge OK/ATTENTION/INSUFFISANT), non dupliquée ici.
