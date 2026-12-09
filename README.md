# Dossier de vol

A VFR flight-preparation tool for private pilots. It gathers in one *dossier* the essential data a
pilot needs to compute before departure, from estimated flight time to fuel requirements or
performance calculations.

**Use it online:** <https://macflorent.github.io/dossier-de-vol/>

The app works offline once loaded, and can be installed as an application (PWA) from the browser's
menu. Its interface is in French.

## The dossier

A dossier prepares one or more flights with one aircraft. It is organised in tabs, and is saved as
you type. It can be renamed, dated and duplicated.

- **Flights** (*Vols*): the input for the other tabs. Each flight (*branche*) goes from a departure
  to an arrival, with an alternate and optional overflown aerodromes. It is split into segments
  with their distance, heading and wind, which give the flight time. The aerodromes feed the
  *Perf* tab, the times feed the *Carbu* tab. A map shows the flight's aerodromes, with a straight
  line from departure to arrival.
- **Fuel** (*Carbu*): fuel needed per flight, extra phases, the planned diversion, the regulatory
  reserve, and the endurance left.
- **Weight and balance** (*M&C*): the load at each station and the fuel on board, plotted against
  the aircraft's envelope with no fuel, with the planned fuel and with full tanks.
- **Performance** (*Perf*): takeoff and landing distances for each aerodrome of the dossier, from
  its runways, the weather (temperature, QNH, wind) and the aircraft's performance tables, with the
  regulatory margin of your choice.
- **Printing**: the whole dossier on a printable sheet.

## Reference data

The dossiers draw on two references, kept apart from them and reused by every dossier.

- **The fleet**: each aircraft with its empty mass and arm, loading stations, fuel tanks, cruise
  settings, centre-of-gravity envelope and performance tables. An aircraft can start from a
  template of its type. Check every value against the aircraft's flight manual and weighing report.
  The performance tables are entered as JSON: how to transcribe those of a flight manual, with
  examples for the DR221, DR400 and Cessna 172, is explained (in French) in
  [docs/perf-tables/introduction.md](docs/perf-tables/introduction.md).
- **The aerodromes**: a database that starts from a reference list of French aerodromes, corrected
  by hand. Check any aerodrome you use against its official chart (VAC) and correct it in the app:
  your changes are kept. Details, in French: [docs/aerodromes.md](docs/aerodromes.md).

## Your data stays in your browser

There is no account and no server: aircraft, aerodromes and dossiers are stored in your browser
(IndexedDB). Clearing the site's data, or switching browser or device, starts empty.

Data you want to keep can be exported as JSON and reimported later or elsewhere:
- a dossier;
- the fleet;
- the aerodromes (an import updates aerodromes with the same ICAO code and adds the new ones).

## Disclaimer

This is a planning aid, not a certified tool. The pilot in command remains responsible for checking
every figure against the aircraft's documents and the official publications.

## Contributing

Development setup, project layout and rules are in [CONTRIBUTING.md](CONTRIBUTING.md).
