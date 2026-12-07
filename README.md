# Dossier de vol

A VFR flight-preparation tool for private pilots. It gathers in one *dossier* the essential data a
pilot needs to compute before departure, from estimated flight time to fuel requirements or
performance calculations.

**Use it online:** <https://macflorent.github.io/dossier-de-vol/>

The app works offline once loaded, and can be installed as an application (PWA) from the browser's
menu. Its interface is in French.

## What it does

- **Flights** (*Vols*): the input for the other tabs. A dossier holds one or more flights
  (*branches*), each from a departure to an arrival, with an alternate and optional overflown
  aerodromes. Each flight is split into segments with their distance, heading and wind, which give
  the flight time. The aerodromes feed the *Perf* tab, the times feed the *Carbu* tab. A map shows
  the route.
- **Fuel** (*Carbu*): fuel needed per flight, extra phases, the planned diversion, the regulatory
  reserve, and the endurance left.
- **Weight and balance** (*M&C*): the load at each station and the fuel on board, plotted against
  the aircraft's envelope with no fuel, with the planned fuel and with full tanks.
- **Performance** (*Perf*): takeoff and landing distances for each aerodrome of the dossier, from
  its runways, the weather (temperature, QNH, wind) and the aircraft's performance tables, with the
  regulatory margin of your choice.
- **Printing**: the whole dossier on a printable sheet.
- **Fleet and aerodromes**: your aircraft, and a database of French aerodromes that you can correct
  and extend.

## Your data stays in your browser

There is no account and no server: aircraft, aerodromes and dossiers are stored in your browser
(IndexedDB). Clearing the site's data, or switching browser or device, starts empty. Export what you
want to keep, or to move it elsewhere:

- a dossier: **JSON** in the dossier header, or **↓** in the home list; reopen it with **↑ Charger
  un json** on the home screen;
- the fleet: **↓ Exporter** / **↑ Importer** on the *Flotte* screen;
- the aerodromes: **↓ Exporter** / **↑ Importer** on the *Base aérodromes* screen. An import updates
  aerodromes with the same ICAO code and adds the new ones.

## Getting started

1. **Set up an aircraft.** On *Flotte*, click **+ Nouvel avion**. Start from a template (*Modèle de
   départ*) if your type is there, then check everything against your aircraft's flight manual and
   weighing report: empty mass and arm, loading stations, fuel tanks, cruise settings, envelope and
   performance tables.
2. **Create a dossier.** On the home screen, click **+ Nouveau dossier** and choose the aircraft. A
   dossier can be renamed and dated from its header, and duplicated from the home list.
3. **Describe the flights** on *Vols*: aerodromes, then segments with distance, heading and wind.
4. **Check fuel, weight and balance, and performance** on the *Carbu*, *M&C* and *Perf* tabs. On
   *Perf*, choose the active runway and enter the weather of each aerodrome.
5. **Print** with **Imprimer** in the dossier header.

Every change is saved as you type.

## Performance tables

An aircraft's takeoff and landing tables are entered as JSON in its editor. How to transcribe the
tables of a flight manual, with examples for the DR221, DR400 and Cessna 172, is explained (in
French) in [docs/perf-tables/introduction.md](docs/perf-tables/introduction.md).

## Aerodrome database

The aerodrome database starts from a reference list of French aerodromes, corrected by hand. Check
any aerodrome you use against its official chart (VAC), and correct it on *Base aérodromes*: your
changes are kept. Details, in French: [docs/aerodromes.md](docs/aerodromes.md).

## Disclaimer

This is a planning aid, not a certified tool. The pilot in command remains responsible for checking
every figure against the aircraft's documents and the official publications.

## Contributing

Development setup, project layout and rules are in [CONTRIBUTING.md](CONTRIBUTING.md).
