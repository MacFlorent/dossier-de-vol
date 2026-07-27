# Refonte de l'écran d'accueil

## Contexte

L'écran d'accueil actuel (`HomeScreen.tsx`) mélange trois responsabilités : gestion de la flotte (liste inline avec Modifier/Dupliquer/Supprimer/Nouveau dossier par avion, export/import de flotte), accès à la base aérodromes (un simple lien), et ouverture d'un dossier (zone drag-and-drop en bas de page). Ce document part du principe que [[2026-07-27-dossier-persistence-design]] est en place (`listDossiers`, `saveDossier`, `deleteDossier`, autosave via `App.tsx`) et que la gestion de la flotte est déplacée vers un nouvel écran référentiel avion ([[2026-07-27-aircraft-referentiel-screen-design]]), sur le modèle de l'écran aérodromes existant.

## Objectif

Recentrer l'accueil sur les dossiers : les créer, les reprendre, les charger depuis un fichier. La gestion des référentiels (avions, aérodromes) devient une simple porte d'entrée, accessible en permanence, pas une section parmi d'autres.

## Disposition

**Barre supérieure (`AppChrome.tsx`)** — deux liens `Avions` / `Aérodromes` ajoutés dans la barre sticky existante, à côté du titre de l'app. Cette barre est déjà persistante (`sticky top-0`) et visible sur tous les écrans, pas seulement l'accueil : les référentiels deviennent donc accessibles depuis n'importe où, pas seulement depuis l'accueil. Le lien aérodrome existant sur l'accueil (`onOpenAerodromeDb`) est retiré de `HomeScreen` et son déclenchement déplacé dans `AppChrome`.

**Corps de l'écran d'accueil**, dans l'ordre :
1. Rangée d'actions : boutons `+ Nouveau dossier` et `↑ Charger un json`.
2. Section **Dossiers** : liste complète issue de `listDossiers()`, triée par `updatedAt` décroissant, avec un champ de recherche par nom (même pattern que `AerodromeScreen`, filtrage client-side) — pas de plafond ni pagination, cohérent avec le fait que la liste des avions et des aérodromes n'en ont pas non plus.

La section flotte inline (cartes avion + actions) est supprimée de `HomeScreen`.

## Ligne d'un dossier

Affichage : nom + date (ex. « Tour Bretagne — 12/07/2026 »). Si deux dossiers partagent exactement le même nom et la même date, un court fragment d'id est affiché en complément discret (petit badge ou tooltip) uniquement dans ce cas de collision — jamais par défaut.

Actions par ligne :
- Ouvrir (clic sur la ligne)
- `DeleteIconButton` (utilise `deleteDossier(id)` du Bloc 1, message de confirmation, même pattern que la suppression d'avion/aérodrome)
- Dupliquer
- Exporter (raccourci vers `downloadDossier` sans avoir à ouvrir le dossier)

## Dupliquer un dossier

Nouvelle fonction `duplicateDossier(dossier: FlightDossier): FlightDossier` dans `storage.ts`, sur le modèle de `duplicateAircraft` :

```ts
export function duplicateDossier(dossier: FlightDossier): FlightDossier {
  const now = new Date().toISOString()
  return { ...dossier, id: crypto.randomUUID(), name: `${dossier.name} (copie)`, createdAt: now, updatedAt: now }
}
```

Le dossier dupliqué est ouvert immédiatement (comme une création classique), l'autosave du Bloc 1 le persiste au premier changement d'état.

## Modal « Nouveau dossier »

Nouveau composant `NewDossierModal`, visuellement inspiré de `ChangeAircraftModal` (liste des avions de la flotte : nom, immatriculation, vitesse/autonomie), mais **sans étape de confirmation** : cliquer sur un avion crée et ouvre immédiatement le nouveau dossier (logique déjà présente dans `onNewDossier` de `App.tsx`, simplement déclenchée depuis un bouton global plutôt que depuis chaque carte avion). Contrairement à `ChangeAircraftModal`, il n'y a rien à perdre — pas de confirmation nécessaire.

Si la flotte est vide, la modale affiche un état vide invitant à configurer un avion, avec un lien vers l'écran référentiel avion — reprend le message « Aucun avion configuré » actuel de l'accueil.

## Chargement d'un json

Le bouton `↑ Charger un json` ouvre un sélecteur de fichier standard (réutilise `loadDossierFromFile`). La zone drag-and-drop pleine page est retirée (remplacée par le bouton, pas conservée en parallèle), conformément à la demande du document source.

## Gestion d'erreurs

Inchangée : bannière d'erreur inline déjà présente sur `HomeScreen` (JSON invalide, format non reconnu), re-câblée sur le nouveau bouton.

## Tests

- Mise à jour de `HomeScreen.test.tsx` pour la nouvelle disposition (actions, section Dossiers, recherche, suppression/duplication/export par ligne, retrait de la section flotte).
- Nouveaux tests pour `NewDossierModal` (clic avion → dossier créé et ouvert ; état flotte vide).
- Nouveaux tests pour `duplicateDossier` dans `storage.test.ts`.
- Mise à jour d'un test `AppChrome` existant pour les nouveaux liens référentiels dans la barre supérieure.

## Hors périmètre

- Persistance sous-jacente des dossiers (autosave, `listDossiers`, `deleteDossier`) → [[2026-07-27-dossier-persistence-design]].
- Écran référentiel avion lui-même (liste, recherche, édition inline) → [[2026-07-27-aircraft-referentiel-screen-design]].
