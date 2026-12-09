# Idées

Travail envisagé, pas encore engagé. Une idée reprise quitte cette liste dans le commit qui ouvre
sa spec (`.tracker/<type>-<slug>/spec.md`) ; une idée abandonnée reste, avec sa raison. Voir
*Tracking work* dans `CONTRIBUTING.md`.

## Produit

- **Usage depuis plusieurs postes** : stockage partagé privé (type Google Drive) ou vrai site
  avec serveur ?
- **Imports SkyDemon** : les ré-explorer.
- **Vérifier les calculs** contre les feuilles Excel sur des cas réels (`docs/references/`).
- **Vocabulaire** : homogénéiser les termes (vols, segments, branches, tronçons…).
- **Tout passer en anglais, à terme**, sauf le contenu de `docs/` qui reste en français : le code
  (identifiants), les commentaires, et l'app elle-même (interface).

## Vols

- Réordonner les onglets de vols.
- Dupliquer un vol, avec une option pour l'inverser (allers-retours).
- Ordonner les aérodromes de la page Vols : DEP, ARR, ALT, puis les survols.

## Flotte

- Revoir les noms : l'immatriculation est la clé (unique), le type et le nom d'affichage sont des
  attributs.
- **Stations M&C identifiées par un id** au lieu de leur nom (décidé le 2026-12-06 de le reporter
  après la refonte, maintenant terminée) : corrige la perte du chargement au renommage d'une
  station, les noms en double et la clé `__proto__`.

## Carbu

- Retirer le gros texte d'autonomie et la pastille « ok » (remplacer par une couleur sur
  l'autonomie, par exemple).
- Vérifier les calculs : facteur pilote ; ne pas l'appliquer à l'intégration ni au roulage, y
  compris pour le déroutement.

## M&C

- Ne pas montrer le point « tel que saisi » s'il est confondu avec un point existant (plein ou
  vide carburant).
- Voir le CG et la masse max à l'atterrissage.
- Au rechargement, un chargement conserve un carburant supérieur à une capacité de réservoir
  réduite entre-temps (`retainWbLoading`).

## Perf

- Clarifier ce qui est éditable : un aérodrome du référentiel fait foi ; une option « custom »
  pour les cas limites ?
- Rappeler la masse utilisée (charges sèches M&C), et donner les perfs avec les pleins et avec
  l'emport prévu en M&C s'il est différent.
- Petits défauts relevés en revue : un clic sur le libellé de marge ne donne plus le focus au
  champ ; l'erreur de chargement des aérodromes s'affiche deux fois (onglet et bandeau global) ;
  un rechargement en échec masque les résultats.

## Aérodromes

- Retirer la longueur de piste en pieds.
- Diffuser une correction de `resources/aerodromes.json` demande une nouvelle migration qui
  épargne les terrains modifiés par l'utilisateur (voir `docs/aerodromes.md`).

## Impression

- Revoir la fiche imprimée.

## Code

- **Déplacer `src/utils/` dans `src/lib/utils/`** (prévu juste après la réorganisation de la
  documentation) : 5 petits fichiers ne justifient pas un dossier de premier niveau. `src/` ne
  garderait que le React (`app/`, `components/`, `features/`) et le TypeScript pur (`lib/`,
  `types/`) ; générique et métier se distinguent dans `lib/` par sous-dossier. À faire : les 22
  imports, l'arbre de tests miroir, et la section 1 de `docs/conventions.md` (arborescence et
  « `lib/` ou `utils/` ? »).
- **`WindInput`** remet ses deux brouillons dès que `value` change, sans savoir lequel est en
  cours de saisie. Sans effet avec les appelants actuels (`SegmentCard`,
  `AerodromeWeatherCard`), mais un appelant qui fournirait un `Wind` instable perdrait une saisie
  en cours. Piste : ne resynchroniser que le champ dont la valeur diverge de la prop, ou retenir le
  dernier `Wind` émis pour reconnaître l'écho de son propre `onChange`.
- Petits points `WindInput` / `WindDialModal` : la longueur de la flèche utilise la vitesse non
  arrondie ; « Vent réel » fait doublon avec le libellé du `WindInput` dans
  `AerodromeWeatherCard` ; pas de test de bout en bout champ → cadran → champ.
- `SegmentCard` : classe `grid-cols-2` neutralisée par un style inline à 3 colonnes.
- Code de migration IndexedDB : une partie pourra disparaître quand plus aucune base ancienne ne
  circulera.
