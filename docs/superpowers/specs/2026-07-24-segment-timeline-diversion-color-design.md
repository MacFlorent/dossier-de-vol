# Design : Couleur de route et point de déroutement dans la timeline segments

**Date :** 2026-07-24
**Statut :** approuvé

## Contexte

La timeline de segments (points + traits verticaux) affichée dans `SegmentsSection.tsx`, utilisée telle quelle sur les pages Vols (`BranchesPanel.tsx`) et Carbu (`FuelPanel.tsx`), utilise aujourd'hui la couleur ambre (`var(--amber)`) pour les points et une couleur neutre (`var(--border)`) pour les traits. Cette couleur ambre est aussi la couleur "alt" utilisée par ailleurs pour distinguer le déroutement (badge "ALT", bordure de carte).

Le segment de déroutement (`role: 'ALTERNATE'`) n'a aujourd'hui aucun traitement de timeline : il est affiché comme une simple `SegmentCard`, sans point ni trait, à la suite de la liste sur Vols et dans son propre bloc "Déroutement planifié" sur Carbu. Son nom est un champ texte librement éditable, initialisé à `"Déroutement"`.

Sur la carte Leaflet de la page Vols ("Voir la carte"), le trait de route DEP→ARR et le marqueur de déroutement partagent aujourd'hui la même couleur codée en dur (`#c1652f`), sans lien avec les couleurs de la timeline.

## Périmètre

1. Recolorer la timeline (points + traits des segments ENROUTE) avec une nouvelle couleur "route" rose-violet, inspirée de la couleur de route active des cartes GPS aéronautiques ("ligne magenta"), sur Vols et Carbu.
2. Ajouter un point de timeline (sans trait) au segment de déroutement, en couleur "alt" (ambre existant), sur Vols et Carbu.
3. Sur Vols, relier ce point de déroutement au dernier point de segment par un trait (couleur route), pour signaler visuellement l'embranchement. Sur Carbu, le point de déroutement reste isolé (bloc séparé, pas de trait).
4. Rendre le nom du segment de déroutement non éditable, remplacé par un libellé calculé `"Déroutement planifié {OACI} {nom aérodrome}"` (ou `"Déroutement planifié {OACI}"` si le nom de l'aérodrome est inconnu — aérodrome en mode libre/custom).
5. Recolorer le trait de route de la carte Leaflet (page Vols) avec la même couleur "route", pour cohérence avec la timeline.

## Ce qui ne change pas

- Le marqueur de déroutement sur la carte Leaflet reste `#c1652f` : cette valeur est déjà une approximation hexadécimale de `var(--amber)`, donc déjà cohérente avec la couleur "alt". Il n'y a pas de nouvelle constante à introduire pour lui.
- Les marqueurs DEP / ARR / OVERFLY (bleu / vert / gris) sur la carte Leaflet sont inchangés.
- Aucun trait n'est ajouté vers le marqueur de déroutement sur la carte Leaflet : le point exact où le déroutement quitte la route n'est pas connu, donc aucun segment géographique n'est tracé.
- Le champ `FlightSegment.name` reste présent dans le modèle de données (type inchangé, toujours requis) et continue d'être initialisé à `"Déroutement"` par `syncAlternateSegment` — il n'est simplement plus lu ni écrit pour l'affichage du segment ALTERNATE.
- Aucun changement de calcul (GS, WCA, durée, carburant).
- La structure en blocs de Carbu (Bloc 2 "Segments" / Bloc 4 "Déroutement planifié" séparés) est inchangée.

## Architecture

### Nouvelle couleur `--route`

Dans `src/index.css`, ajout d'une variable au même niveau que `--amber`/`--blue`/`--green`/`--red` :

```css
--route: oklch(0.667 0.295 322.15); /* ≈ #D946EF, rose-violet vif */
```

Utilisée pour les points et traits de segments ENROUTE dans la timeline (remplace `var(--amber)` sur les points et `var(--border)` sur les traits).

### `TimelineDot` (nouveau, partagé)

Composant de présentation extrait du markup actuellement inline dans `SegmentsSection.tsx` (span point + span trait conditionnel) :

```tsx
interface TimelineDotProps {
  color: string       // ex. 'var(--route)' ou 'var(--amber)'
  connected: boolean  // affiche le trait vertical sous le point
}
```

Reprend exactement le markup existant (`w-2 h-2 rounded-full`, colonne `flex flex-col items-center pt-2`, trait `w-px flex-1`), seule la couleur devient un paramètre.

### `SegmentsSection.tsx`

- Chaque ligne ENROUTE utilise `<TimelineDot color="var(--route)" connected={...} />` au lieu du markup inline actuel.
- Nouvelle prop optionnelle :

```tsx
interface SegmentsSectionProps {
  branch: FlightBranch
  tas: number
  onChange: (branch: FlightBranch) => void
  connectToAlternate?: boolean  // défaut false
}
```

Quand `connectToAlternate` est vrai, la dernière ligne ENROUTE force `connected={true}` sur son `TimelineDot` (même si c'est la dernière de la liste), pour que le trait se prolonge visuellement jusqu'au point de déroutement rendu juste en dessous par la page appelante.

### `SegmentCard.tsx`

Nouvelle prop optionnelle :

```tsx
interface SegmentCardProps {
  // ... props existantes inchangées
  alternateLabel?: string
}
```

Quand `segment.role === 'ALTERNATE'` et `alternateLabel` est fourni, ce libellé est affiché en texte statique (plus d'`<input>`) :
- **En-tête repliée** : `{alternateLabel} · {distanceNm} nm · {gs} kt · {durée}` (au lieu de `segment.name`).
- **En-tête dépliée** : `{alternateLabel}` en texte statique à la place du champ `<input>` actuel.

### Libellé de déroutement

Nouvelle fonction pure, ajoutée dans `src/lib/aviation/aerodromeRoles.ts` (à côté de `ROLE_COLORS`/`ROLE_LABELS`) :

```ts
export function formatAlternateLabel(icao: string, aerodromeName?: string): string {
  return aerodromeName
    ? `Déroutement planifié ${icao} ${aerodromeName}`
    : `Déroutement planifié ${icao}`
}
```

### `BranchesPanel.tsx` (page Vols)

```tsx
const alternateAero = branch.aerodromes.find(a => a.role === 'ALTERNATE')
const alternateLabel = alternateAero
  ? formatAlternateLabel(alternateAero.identifier, getAerodrome(alternateAero.identifier)?.name)
  : undefined

<SegmentsSection branch={branch} tas={speedKt} onChange={onChange} connectToAlternate={!!alternateSegment} />
{alternateSegment && (
  <div className="flex gap-2.5">
    <div className="flex flex-col items-center pt-2" aria-hidden="true">
      <TimelineDot color="var(--amber)" connected={false} />
    </div>
    <div className="flex-1 mb-2">
      <SegmentCard segment={alternateSegment} tas={speedKt} isLastEnroute={false}
        onChange={updateSegment} canMoveUp={false} canMoveDown={false}
        alternateLabel={alternateLabel} />
    </div>
  </div>
)}
```

Route Leaflet (`ROLE_ICONS`/polyline) : nouvelle constante `const ROUTE_COLOR_HEX = '#D946EF'` (valeur hex équivalente à `--route`, nécessaire car le tracé Leaflet et les icônes SVG en data-URI n'ont pas accès aux variables CSS de la page). Le `<Polyline color={ROUTE_COLOR_HEX} .../>` remplace `color="#c1652f"`. `ROLE_ICONS.ALTERNATE` n'est pas modifié.

### `FuelPanel.tsx` (page Carbu)

Même calcul de `alternateLabel` que sur Vols (ajout de l'import `getAerodrome`). Bloc 2 : `<SegmentsSection ... />` sans `connectToAlternate` (défaut `false`). Bloc 4 : le `SegmentCard` du déroutement est enveloppé dans la même structure `TimelineDot color="var(--amber)" connected={false}` que sur Vols, et reçoit `alternateLabel`.

## Tests

- `SegmentsSection.test.tsx` : couleur du point/trait (via `data-testid="segment-timeline-dot"` ou équivalent), comportement de `connectToAlternate` (trait présent/absent sur la dernière ligne).
- `SegmentCard.test.tsx` : quand `alternateLabel` est fourni sur un segment ALTERNATE, absence de l'`<input>` nom, présence du texte statique attendu, y compris en-tête repliée.
- Nouveau test unitaire pour `formatAlternateLabel` (cas avec nom, cas sans nom).
- `BranchesPanel.test.tsx` / `FuelPanel.test.tsx` : présence du point ambre pour le déroutement, libellé formaté affiché correctement (aérodrome connu vs mode libre), trait de connexion visible sur Vols et absent sur Carbu.

## Ce qui n'est pas couvert

- Pas de changement des marqueurs DEP/ARR/OVERFLY sur la carte Leaflet.
- Pas de trait géographique ajouté vers le marqueur de déroutement sur la carte.
- Pas de persistance ou migration du champ `FlightSegment.name` pour les segments ALTERNATE existants — il reste stocké tel quel, simplement ignoré à l'affichage.
- Pas de changement de la structure en blocs de Carbu, ni des calculs carburant.
