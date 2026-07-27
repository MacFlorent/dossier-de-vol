# Écran référentiel avion

## Contexte

Aujourd'hui, la gestion de la flotte est une section de `HomeScreen.tsx` : liste de cartes avec actions (Nouveau dossier, Modifier, Dupliquer, Supprimer), export/import de flotte. `AerodromeScreen.tsx` gère la base aérodromes en tant qu'écran dédié : titre, recherche, liste de cartes, export/import — un pattern jugé réussi par le document source, à reprendre pour les avions. Ce document part du principe que [[2026-07-27-home-screen-redesign-design]] retire la section flotte de `HomeScreen` et que l'accès aux référentiels se fait désormais depuis la barre supérieure de `AppChrome`.

## Objectif

Donner à la flotte son propre écran, sur le modèle de l'écran aérodromes, sans reprendre l'édition complète d'un avion (trop riche pour une carte : tables de performance en JSON, points d'enveloppe, plusieurs régimes) qui reste une page dédiée.

## Écran (`AircraftScreen.tsx`)

Nouvelle valeur `'aircraft-db'` ajoutée au type `Screen` (`src/types/index.ts`), aux côtés de `'aerodrome-db'`.

Structure, calquée sur `AerodromeScreen` :
- Titre « Flotte » (ou équivalent)
- Champ de recherche filtrant par nom ou immatriculation
- Barre d'outils : `↓ Exporter` / `↑ Importer` (réutilise `downloadFleet` et la logique d'import fleet existante, déplacées depuis `HomeScreen`), `+ Nouvel avion`
- Liste de cartes

## Carte avion

Même contenu de synthèse qu'aujourd'hui (nom, immatriculation, vitesse/consommation/capacité du régime principal). Actions :
- `Modifier` → navigue vers `AircraftEditorScreen` (page dédiée existante, **inchangée** — trop de contenu pour une édition inline en carte contrairement au formulaire aérodrome)
- `Dupliquer` (réutilise `duplicateAircraft`)
- `DeleteIconButton` (réutilise `deleteAircraft`)

Le raccourci « Nouveau dossier » par carte est supprimé : la création de dossier a désormais un point d'entrée unique (la modale du Bloc 2, accessible depuis l'accueil).

## Navigation (`App.tsx`)

- Nouvelle action `OPEN_AIRCRAFT_DB` → `{ ...state, screen: 'aircraft-db' }`, sur le modèle de `OPEN_AERODROME_DB`. Déclenchée depuis le lien `Avions` de `AppChrome`, accessible depuis n'importe quel écran (pas seulement l'accueil).
- `AircraftEditorScreen.onSave` / `onCancel` naviguent désormais vers `'aircraft-db'` au lieu de `'home'` : modifier ou créer un avion ramène vers l'écran flotte d'où l'on vient, pas jusqu'à l'accueil. Cohérent avec `AerodromeScreen`, qui ne quitte jamais son propre écran pour éditer.

## Interaction avec un dossier ouvert

Les liens référentiels étant désormais accessibles depuis n'importe quel écran ([[2026-07-27-home-screen-redesign-design]]), naviguer vers `Avions` ou `Aérodromes` pendant qu'un dossier est ouvert ne le perd pas : l'autosave du [[2026-07-27-dossier-persistence-design]] l'a déjà persisté à chaque changement, il reste donc accessible depuis la liste des dossiers de l'accueil. Aucune navigation de type « retour au dossier » n'est ajoutée — c'est une limite de périmètre volontaire pour cette itération, pas un oubli.

## État vide

Le message actuel « Aucun avion configuré » et l'indication des templates disponibles (`TEMPLATES.map(t => t.label)`) migrent de `HomeScreen` vers l'état vide de `AircraftScreen`, contenu inchangé.

## Tests

- Nouveau `AircraftScreen.test.tsx` (filtre de recherche, actions de carte, état vide), sur le modèle de `AerodromeScreen.test.tsx`.
- `HomeScreen.test.tsx` : retrait des assertions liées à la flotte (couvertes par [[2026-07-27-home-screen-redesign-design]]).
- Tests du reducer `App.tsx` : nouvelle action `OPEN_AIRCRAFT_DB`, changement d'écran de retour pour `AircraftEditorScreen`.

## Hors périmètre

- Refonte de `AircraftEditorScreen` lui-même (reste une page dédiée, inchangée dans cette itération).
- Persistance des dossiers et refonte de l'accueil → documents séparés.
