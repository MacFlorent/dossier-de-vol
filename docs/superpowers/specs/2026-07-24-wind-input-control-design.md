# Design : Contrôle de saisie du vent réutilisable

**Date :** 2026-07-24
**Statut :** approuvé

## Contexte

Le vent (direction + force) est aujourd'hui saisi à deux endroits distincts, chacun avec sa propre paire de champs numériques bruts et sa propre forme de données :

- `SegmentCard.tsx` — "Vent °M" / "Force kt", pour le vent d'un segment de vol (`FlightSegment.wind: { directionDeg: number; speedKt: number } | null`).
- `AerodromeWeatherCard.tsx` — "Vent dir. (°M)" / "Vent vitesse (kt)", pour le vent réel saisi en performances décollage/atterrissage (`TerrainPerfInputs.windDirDeg?: number` / `.windSpeedKt?: number`).

Il n'existe aucun contrôle réutilisable ni type de données partagé pour le vent, et la saisie de deux nombres bruts sans repère visuel oblige à réfléchir à la conversion mentale direction/force à chaque fois. L'objectif est un contrôle unique, réutilisé aux deux endroits, avec un mode de saisie visuel (flèche à glisser sur une rose des vents) en plus de la saisie numérique directe.

## Périmètre

1. Introduire un type `Wind` partagé, utilisé par `FlightSegment` et `TerrainPerfInputs`.
2. Créer un contrôle compact `WindInput` (direction + force sur une ligne, éditables au clavier) qui remplace les paires de champs actuelles aux deux endroits.
3. Créer un modal `WindDialModal`, ouvert depuis une icône dédiée du contrôle compact, avec une flèche que l'on glisse sur une rose des vents pour régler direction et force en un seul geste.
4. Aucun changement aux calculs existants (`windTriangle.ts`, `headwindKt`) — ils consomment déjà `directionDeg`/`speedKt` en primitives séparées.

## 1. Modèle de données

Dans `src/types/index.ts` :

```ts
export interface Wind {
  directionDeg: number  // °M, direction d'où vient le vent
  speedKt: number
}
```

- `FlightSegment.wind: Wind | null` — même forme qu'aujourd'hui, juste retypée avec l'alias partagé.
- `TerrainPerfInputs` : les deux champs optionnels indépendants `windDirDeg?: number` / `windSpeedKt?: number` sont remplacés par `wind: Wind | null`. Ces deux valeurs sont déjà toujours lues ensemble (`bestRunway`, `headwindKt`, l'auto-sélection de piste dans `AerodromeWeatherCard`), donc les regrouper ne change aucune logique de calcul, seulement la forme de la donnée.
- `windKt` (composante face/arrière déjà résolue par rapport à une piste) reste un champ séparé — c'est une valeur dérivée, pas une saisie brute, elle n'entre pas dans `Wind`.

Cette migration de type impacte potentiellement d'autres lecteurs de `windDirDeg`/`windSpeedKt` (export/impression, tests) qui seront recensés exhaustivement lors de la rédaction du plan d'implémentation.

## 2. `WindInput` — contrôle compact

Nouveau fichier `src/components/ui/WindInput.tsx`, dans le même dossier que `Input.tsx`/`Select.tsx`.

```ts
interface WindInputProps {
  label?: string          // défaut "Vent"
  value: Wind | null
  onChange: (wind: Wind | null) => void
}
```

Rendu : un cadre bordé (mêmes tokens que `Input` — `bg-[var(--bg-card)]`, `border-[var(--border-strong)]`, label en `uppercase tracking-wide` au-dessus), contenant sur une ligne :

- un champ numérique pour `directionDeg` (placeholder `—`),
- un séparateur `/`,
- un champ numérique pour `speedKt` (placeholder `0`), suivi de l'unité `kt`,
- une icône dédiée (nouvelle icône dans `icons.tsx`, style cohérent avec `MapPinIcon`/`PrintIcon` : `viewBox 0 0 24 24`, `stroke="currentColor"`) qui ouvre `WindDialModal`.

Le composant garde un état brouillon local pour les deux champs texte (comme le fait déjà l'édition inline de la date dans `AppChrome.tsx`). Tant que les deux valeurs ne sont pas des nombres valides, rien n'est propagé au parent — dès que direction et force sont toutes les deux connues (que ce soit par frappe clavier ou par le modal), `onChange` est appelé avec un `Wind` complet. Si les deux champs sont vidés, `onChange(null)`.

## 3. `WindDialModal` — cadran de saisie visuelle

Nouveau fichier `src/components/ui/WindDialModal.tsx`, construit sur le `Modal` générique existant (`src/components/ui/Modal.tsx`) pour le chrome (fond, croix de fermeture, fermeture sur Escape/clic extérieur).

```ts
interface WindDialModalProps {
  open: boolean
  onClose: () => void
  value: Wind | null
  onChange: (wind: Wind) => void
}
```

Contenu du modal :

- Un texte en lecture seule au-dessus du cadran affichant la valeur courante en direct pendant le geste (ex. `270° / 18 kt`), pour confirmer la valeur exacte sans avoir à la déduire visuellement de la position de la flèche.
- Un SVG "rose des vents" : cercle avec graduations N/E/S/W et repères intermédiaires tous les 30°, rayon correspondant à l'échelle maximale de **30 kt**.
- Une flèche dont la **pointe reste fixe au centre** du cadran ; c'est la **base** (l'extrémité opposée) que l'utilisateur glisse. L'angle de la base par rapport au centre donne directement `directionDeg` (convention aéronautique : direction d'où vient le vent — pas de conversion +180 nécessaire), la distance au centre donne `speedKt`. Visuellement, la flèche va bien "dans le sens du vent" puisque sa pointe converge vers le centre.
- Le drag est libre (pas de magnétisme par paliers) ; direction et force sont arrondies à l'entier le plus proche uniquement pour l'affichage/la valeur commise. La distance est plafonnée au rayon du cadran, donc `speedKt` est plafonné à 30.
- Tant que `speedKt` arrondi vaut 0 (valeur initiale nulle, ou avant que l'utilisateur ait commencé à tirer), la flèche n'est pas dessinée — seule la rose des vents est visible.
- Mise à jour **en direct** : chaque `pointermove` pendant le drag appelle `onChange` immédiatement (pas de distinction brouillon/validation, pas de bouton "Valider" séparé) ; fermer le modal (croix, Escape, clic extérieur) ne fait qu'arrêter l'édition, la dernière valeur affichée est déjà appliquée.
- Capture de pointeur (`setPointerCapture`) sur le SVG pour que le drag reste actif même si le curseur sort du cadran ; la distance reste cependant plafonnée au rayon donc la flèche ne "sort" jamais visuellement du cadran.

### Fonctions pures associées

Nouveau fichier `src/lib/aviation/windDial.ts`, à côté de `windTriangle.ts` :

```ts
export function pointToWind(dx: number, dy: number, radiusPx: number, maxSpeedKt: number): Wind
export function windToPoint(wind: Wind, radiusPx: number, maxSpeedKt: number): { x: number; y: number }
```

`pointToWind` convertit un déplacement pointeur (relatif au centre du SVG) en `Wind` : angle → `directionDeg` (0° = nord en haut, sens horaire), distance plafonnée à `radiusPx` → `speedKt` (règle de trois avec `maxSpeedKt`, arrondi à l'entier). `windToPoint` fait l'inverse, utilisé pour positionner la base de la flèche à l'ouverture du modal si `value` n'est pas `null`. Ces deux fonctions ne touchent pas au DOM et sont testables unitairement comme le sont déjà celles de `windTriangle.ts`.

## 4. Intégration

- **`src/components/ui/SegmentCard.tsx`** (lignes ~71-77) : les deux `Input` "Vent °M"/"Force kt" sont remplacés par un seul `<WindInput value={segment.wind} onChange={wind => onChange({ ...segment, wind })} />`.
- **`src/features/perf/AerodromeWeatherCard.tsx`** (lignes ~61-67) : les deux `Input` "Vent dir."/"Vent vitesse" sont remplacés par `<WindInput value={inputs.wind} onChange={...} />`. La fonction `updateWind` (auto-sélection de piste au meilleur vent de face + calcul `windKt`, lignes 23-39 actuelles) se simplifie : elle ne reçoit plus des changements partiels d'un des deux champs, mais toujours un `Wind` complet ou `null` d'un coup — le test `'windDirDeg' in changes` / `'windSpeedKt' in changes` disparaît, remplacé par un simple `if (wind && !inputs.selectedRunway && runways.length > 0)`.
- Le champ de secours manuel `windKt` (affiché uniquement si `runways.length === 0`, ligne 68-72 actuelle) reste un `Input` classique séparé, inchangé — ce n'est pas une saisie de vent brut mais déjà une composante face/arrière calculée à la main.

## 5. Tests

- `src/__tests__/aviation/windDial.test.ts` (nouveau) : `pointToWind`/`windToPoint` — mapping angle→direction, distance→force, plafonnement à 30 kt, arrondi, cas limite `dx=dy=0` (force nulle).
- `src/__tests__/ui/WindInput.test.tsx` (nouveau) : saisie clavier des deux segments commit un `Wind` complet ; effacer les deux champs commit `null` ; ouverture du modal via l'icône dédiée.
- `src/__tests__/ui/WindDialModal.test.tsx` (nouveau) : simulation d'événements pointer (`pointerdown`/`pointermove`) sur le SVG pour vérifier l'appel `onChange` en direct avec les bonnes valeurs ; flèche absente quand force = 0 ; fermeture ne déclenche pas d'appel supplémentaire.
- Tests existants touchés par le renommage de type dans `TerrainPerfInputs` (`AerodromeWeatherCard.test.tsx` et éventuels autres) : mis à jour pour utiliser `wind: { directionDeg, speedKt } | null` au lieu de `windDirDeg`/`windSpeedKt` séparés — liste exhaustive à établir lors du plan d'implémentation.

## Ce qui n'est pas couvert

- Pas de changement aux calculs (`windTriangle.ts`, `headwindKt`, `computeSegmentWind`) — ils consomment déjà direction/force en primitives séparées, indépendamment de la forme de stockage.
- Pas de magnétisme par paliers sur le drag (direction/force libres, arrondies à l'affichage seulement).
- Pas de champs numériques éditables dans le modal — la saisie clavier précise reste uniquement dans le contrôle compact `WindInput`, le modal est purement gestuel (+ affichage lecture seule de la valeur live).
- Pas d'unité alternative (km/h, m/s) — la force reste exclusivement en kt, comme partout ailleurs dans l'application.
