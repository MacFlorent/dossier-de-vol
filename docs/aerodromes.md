# Base aérodromes

## Fonctionnement général

La base est stockée dans IndexedDB, dans le store `aerodromes`, dont la clé est le code OACI. Le store est créé et amorcé **une seule fois** par la migration v3 (`src/lib/database/migrations.ts`), qui y écrit le contenu de `resources/aerodromes.json` dans la même transaction de mise à niveau. L'amorçage n'est jamais rejoué : un terrain supprimé ne revient pas. L'utilisateur modifie, ajoute ou supprime des terrains via l'écran **Base aérodromes** (`/aerodromes`).

L'accès passe par `aerodromeRepository` et les hooks de `src/features/aerodromes/queries.ts`. Les onglets du dossier cherchent un terrain avec `useAerodromeMap()` (une `Map` dérivée de la liste en cache) et `findAerodrome(map, icao)`, qui normalise le code saisi.

**Code OACI normalisé** : espaces retirés, majuscules (`lf xx` devient `LFXX`). La normalisation s'applique à l'enregistrement, à la recherche et à l'import.

**Valeurs inconnues = absentes** : la position (`position: { latDeg, lonDeg }`), l'altitude (`elevationFt`) et, pour chaque piste, la longueur (`lengthFt`), la TODA (`todaM`) et la LDA (`ldaM`) sont facultatives. Une valeur inconnue n'est jamais enregistrée comme 0. Le formulaire n'invente aucune valeur par défaut.

## Import / Export

- **Export** : bouton « ↓ Exporter » — génère un fichier `aerodromes-YYYY-MM-DD.json` (format `{ version: 2, aerodromes: [...] }`)
- **Import** : bouton « ↑ Importer » — fusionne par upsert sur le code OACI normalisé (les entrées existantes sont mises à jour, les nouvelles sont ajoutées), en tout ou rien. Les entrées invalides sont ignorées ; en cas de doublon dans le fichier, la dernière l'emporte.
- Un fichier `version: 1` (ancien format) ou d'une autre version est refusé avec un message. Il n'y a pas de reprise des anciennes données du `localStorage`.

## La référence : `resources/aerodromes.json`

`resources/aerodromes.json` est **la référence** de la base, maintenue à la main. Il a été initialisé le 2026-06-21 depuis [OurAirports](https://ourairports.com/data/) : France uniquement, terrains `large_airport`, `medium_airport` et `small_airport` ouverts, héliports exclus. OurAirports n'est plus utilisé ensuite : sa qualité ne suffit pas au-delà de l'initialisation, et une régénération écraserait les corrections. Le script de génération a été retiré (il reste dans l'historique Git).

Quand on identifie une erreur, on corrige directement le fichier. Les tests de `src/__tests__/lib/database/migrations.test.ts` vérifient ses règles d'intégrité : forme valide, code OACI normalisé et unique, aucune valeur inconnue à 0, un identifiant de piste unique par terrain.

**Diffuser une correction.** Le fichier n'est lu qu'à la création du store (migration v3) : les navigateurs qui ont déjà la base ne voient pas une correction. Pour la leur apporter, on ajoute une migration qui réécrit les terrains corrigés **sauf ceux que l'utilisateur a modifiés**. Toutes les entrées d'origine partagent le même `updatedAt` (`2026-06-21T11:28:06.720Z`) : un terrain dont le `updatedAt` a changé a été modifié à la main et ne doit pas être écrasé.

## Choix de conception

**Caps magnétiques dérivés des numéros de piste**
Le numéro de piste est par définition le cap magnétique arrondi à 10° (piste 27 → 270°M). C'est la valeur publiée sur les VAC, plus fiable que le cap vrai d'OurAirports. Les idents non-numériques (hélistations…) sont ignorés.

**Terrains sans code OACI**
Les petits terrains sans indicatif OACI reçoivent un identifiant OurAirports de la forme `FR-XXXX`. Ces codes ne sont pas reconnus par les API météo externes (METAR/TAF) — c'est attendu. Ils restent utilisables pour la planification interne (coords, pistes, performances).

**Surface des pistes**
`hard` ou `grass`. À l'initialisation, la valeur OurAirports a été classée par mots-clés ; ce classement ignorait les codes OACI (ASP, CON, PEM, MAC…) et le 2026-12-05, 466 pistes ont été corrigées dans le fichier (dont les « Unpaved », classées à tort en dur). Une centaine de terrains dont la surface est inconnue à la source (champ vide ou `UNK`) restent en `grass` : c'est l'hypothèse prudente pour les performances, à corriger au fil de l'eau.

**Sources pour vérifier ou corriger un terrain**
- [PIAF (STAC)](https://piaf.stac.aviation-civile.gouv.fr/airports/table) : la table officielle des aérodromes français ;
- [Liste des aérodromes et aéroports en France](https://fr.wikipedia.org/wiki/Liste_des_a%C3%A9rodromes_et_a%C3%A9roports_en_France) (Wikipédia).

**Amorçage par la migration**
Le fichier n'est lu qu'à la création du store (migration v3) ; voir « Diffuser une correction » plus haut.
