# Suivi post-implémentation : contrôle de saisie du vent

**Date :** 2026-07-24
**Contexte :** `docs/superpowers/specs/2026-07-24-wind-input-control-design.md`, `docs/superpowers/plans/2026-07-24-wind-input-control.md`

Points relevés pendant les revues (par tâche + revue finale de branche) et volontairement non corrigés avant merge dans `master`. Rien de bloquant — le suivi ci-dessous sert à ne pas les perdre de vue.

## À reconsidérer (jugé acceptable, mais pas anodin)

### 1. `WindInput.tsx` — le `useEffect` de synchronisation écrase les deux champs sans distinction

**Fichier :** `src/components/ui/WindInput.tsx`

Le `useEffect` qui resynchronise `dirText`/`speedText` depuis la prop `value` réécrit systématiquement les **deux** champs dès que `value` change, sans savoir lequel des deux champs est en cours de saisie active.

Relevé deux fois en revue (tâche 4, puis ré-examiné en revue finale de branche) et volontairement laissé tel quel : les deux seuls appelants réels (`SegmentCard`, `AerodromeWeatherCard`) ne détiennent `wind` que comme état stable, modifié uniquement via les callbacks de ce composant ou son propre `WindDialModal` — le scénario de perte de saisie ne se produit donc pas avec l'usage actuel de l'appli. La revue finale a re-vérifié ce raisonnement contre le code d'intégration réel et l'a confirmé valable aujourd'hui.

**Pourquoi y revenir quand même :** c'est un choix de robustesse reporté, pas une correction — si un futur appelant fournit un jour un `Wind` non mémoïsé ou muté de l'extérieur, le bug redevient réel (un champ à moitié tapé peut être écrasé par un changement externe non lié).

**Piste de correction si on y revient :** ne resynchroniser que le champ dont la valeur analysée diverge réellement de la prop entrante (au lieu d'un reset inconditionnel des deux), ou suivre un ref du dernier `Wind` émis par ce composant pour distinguer un écho de son propre `onChange` d'un changement réellement externe.

## Cosmétique / mineur — laissé tel quel avec accord explicite du relecteur

- **`WindDialModal.tsx`** — la longueur de la flèche est calculée à partir du `speedKt` brut (non arrondi), alors que l'affichage texte et la visibilité de la flèche utilisent la valeur arrondie. Écart visuel au pixel près, atteignable seulement avec une valeur fractionnaire tapée à la main dans `WindInput`.
- **`AerodromeWeatherCard.tsx`** — le paragraphe "Vent réel" fait doublon avec le label par défaut "Vent" du `WindInput` juste en dessous. Pourrait être nettoyé via `<WindInput label="Vent réel" ... />` en retirant le `<p>`.
- **Pas de test de bout en bout** `WindInput` → ouverture du vrai `WindDialModal` → drag → valeur répercutée dans les champs texte. Chaque composant est testé isolément, pas la chaîne complète.
- **Duplication mineure de maths polaires** (sin/cos de placement) entre `windDial.ts` (conversion de valeur) et `WindDialModal.tsx` (positionnement SVG statique) — jugé non prioritaire à extraire, ce sont deux usages de nature différente.
- **`SegmentCard.tsx`** — la grille du formulaire garde une classe Tailwind `grid-cols-2` obsolète, neutralisée par un style inline `gridTemplateColumns` à 3 colonnes. Préexistant, pas introduit par cette fonctionnalité.
- **Tâche 1** — une ligne de normalisation d'angle dupliquée entre `headwindKt`/`crosswindKt` (préexistante), et une incohérence de formulation °M/°V entre deux docstrings (reprise telle quelle du texte du plan).
