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

## Régénérer le seed depuis OurAirports

```sh
npm run build:aerodromes
```

Le script `scripts/build-aerodromes.mjs` télécharge trois CSV depuis [OurAirports](https://ourairports.com/data/) et écrase `resources/aerodromes.json` :

| CSV | Contenu |
|---|---|
| `airports.csv` | Coordonnées, altitude, type, code OACI |
| `runways.csv` | Pistes : ident, longueur, surface |
| `airport-frequencies.csv` | Fréquences radio (TWR, AFIS, ATIS…) |

**Périmètre :** France uniquement (`iso_country = FR`), types `large_airport`, `medium_airport`, `small_airport` — héliports et terrains fermés exclus. Résultat : ~1 190 terrains.

## Choix de conception

**Caps magnétiques dérivés des numéros de piste**
Le numéro de piste est par définition le cap magnétique arrondi à 10° (piste 27 → 270°M). C'est la valeur publiée sur les VAC, plus fiable que le cap vrai fourni par OurAirports. Les idents non-numériques (hélistations…) sont ignorés.

**Terrains sans code OACI**
Les petits terrains sans indicatif OACI reçoivent un identifiant OurAirports de la forme `FR-XXXX`. Ces codes ne sont pas reconnus par les API météo externes (METAR/TAF) — c'est attendu. Ils restent utilisables pour la planification interne (coords, pistes, performances).

**Surface des pistes**
Classifiée `hard` ou `grass` par correspondance de mots-clés sur la valeur OurAirports (ASPH, CONC, TARMAC…). Quand le champ est vide (cas fréquent pour les grands aéroports), la piste est classée `grass` par défaut — à corriger manuellement si nécessaire.

**Amorçage par la migration**
Le seed n'est lu qu'à la création du store (migration v3). Régénérer `resources/aerodromes.json` ne change pas les navigateurs qui ont déjà la base : une mise à jour du seed demande une nouvelle migration.
