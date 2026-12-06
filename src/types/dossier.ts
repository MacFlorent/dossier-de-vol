import type { Aircraft } from '@/types/aircraft'
import type { Wind } from '@/types/wind'
import { aircraftLabel } from '@/lib/aircraft'
import { createBranch } from '@/lib/branch'
import { createFuelInputs } from '@/lib/fuel'
import { createWbLoading } from '@/lib/wb'

/** Copy of the aircraft frozen into a dossier when it is created or the aircraft changed. */
export type AircraftSnapshot = Aircraft & { snapshotAt: string }

// ── Branches de vol ───────────────────────────────────────────────────────────

/** Single source of truth for the aerodrome roles; the order is the one of the role cycle. */
export const AERODROME_ROLES = ['DEP', 'ARR', 'ALTERNATE', 'OVERFLY'] as const

export interface FlightAerodrome {
  id: string
  icao: string
  role: (typeof AERODROME_ROLES)[number]
}

export type FlightSegmentRole = 'ENROUTE' | 'ALTERNATE'

export interface FlightSegment {
  id: string
  role: FlightSegmentRole
  name: string
  distanceNm?: number           // absent tant que non saisie
  headingMagDeg?: number        // cap magnétique ; absent tant que non saisi
  wind?: Wind                   // direction °M ; absent = sans vent
}

/** A segment whose distance and heading are known: the only kind the calculations accept. */
export type CompleteSegment = FlightSegment & { distanceNm: number; headingMagDeg: number }

export interface FlightBranch {
  id: string
  label: string                  // obligatoire, non vide
  aerodromes: FlightAerodrome[]
  segments: FlightSegment[]      // min 1 ENROUTE
  notes: string
}

/** A branch whose segments are all complete. */
export type CompleteBranch = Omit<FlightBranch, 'segments'> & { segments: CompleteSegment[] }

// ── Carburant ─────────────────────────────────────────────────────────────────

export interface FuelExtra {
  id: string
  label: string
  durationMin: number
}

export interface FuelInputs {
  pilotFactorPct: number         // pilot adjustment %, default 0
  taxiMin: number               // taxi + takeoff, default 10
  landingMin: number            // integration + landing, default 15
  alternateLandingMin: number   // alternate integration + landing, default 15
  extras: FuelExtra[]           // named extra phases (unchanged)
  reserveMode: 'day' | 'night'  // regulatory reserve: 30 or 45 min
}

// ── Masse & centrage ──────────────────────────────────────────────────────────

/** Loads by station name; a station absent is empty (0). Fuel is in litres, converted to kg by `computeWB`. */
export interface WbLoading {
  dryKg: Record<string, number>   // dry station name → kg
  fuelL: Record<string, number>   // fuel station name → L
}

// ── Performances ─────────────────────────────────────────────────────────────

export interface TerrainPerfInputs {
  surface: 'hard' | 'grass'
  wind?: Wind               // vent réel (direction magnétique + vitesse) ; absent = calme
  manualHeadwindKt?: number // vent de face saisi (positif = face), seulement sans piste connue
  selectedRunway?: string   // ident de la piste choisie (auto ou manuelle)
  todaM?: number            // TODA disponible, surcharge de l'aérodrome
  ldaM?: number             // LDA disponible, surcharge de l'aérodrome
  elevationFt?: number      // élévation du terrain saisie ; absente = celle de l'aérodrome
  qnhHpa?: number           // absent = atmosphère standard (1013 hPa)
  oatC?: number             // absente = atmosphère standard (15 °C)
}

// ── Dossier de vol ────────────────────────────────────────────────────────────

export interface FlightDossier {
  id: string
  name: string
  date: string
  departureTime: string

  aircraft: AircraftSnapshot

  branches: FlightBranch[]
  fuelInputs: Record<string, FuelInputs>  // key = branch id

  loading: WbLoading
  perfRegulatoryFactor: number   // marge réglementaire (×), au moins 1
  perfInputs: Record<string, TerrainPerfInputs>
  perfExtraAerodromes: string[]   // ICAO ajoutés manuellement sur Performances (hors DEP/ARR/DVRT)

  notes: string

  createdAt: string
  updatedAt: string
}

export const DossierFactory = {
  /** A fresh dossier for the aircraft: one "Aller" branch with one "Vol" segment, empty loading. */
  create(aircraft: Aircraft, now: Date): FlightDossier {
    const branch = createBranch('Aller')
    const today = now.toISOString().slice(0, 10)
    return {
      id: crypto.randomUUID(),
      name: `${aircraftLabel(aircraft)} ${today}`,
      date: today,
      departureTime: '',
      aircraft: { ...aircraft, snapshotAt: now.toISOString() },
      branches: [branch],
      fuelInputs: { [branch.id]: createFuelInputs() },
      loading: createWbLoading(),
      perfRegulatoryFactor: 1.0,
      perfInputs: {},
      perfExtraAerodromes: [],
      notes: '',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    }
  },
}
