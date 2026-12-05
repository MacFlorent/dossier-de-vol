import { normAngle } from './coordinates'
import type { CompleteSegment } from '@/types/dossier'
import type { Wind } from '@/types/wind'

export interface WindCorrectionResult {
  wca: number   // wind correction angle (°), positif = droite
  gs: number    // vitesse sol (kt)
  th: number    // cap vrai corrigé (°V)
}

/**
 * Calcule le cap à tenir et la vitesse sol depuis un triangle des vitesses.
 * @param tc   Cap vrai de la route (°V)
 * @param tas  Vitesse air vraie (kt)
 * @param wind Vent vrai (direction d'où il vient en °V, vitesse en kt)
 */
export function solveWindTriangle(
  tc: number,
  tas: number,
  wind: Wind,
): WindCorrectionResult {
  const wd = ((wind.directionDeg - tc + 180) % 360) - 180  // vent relatif à la route
  const wdRad = (wd * Math.PI) / 180

  const sinWca = (wind.speedKt * Math.sin(wdRad)) / tas
  const wca = Math.asin(Math.max(-1, Math.min(1, sinWca))) * (180 / Math.PI)

  const gs = tas * Math.cos(wca * (Math.PI / 180)) - wind.speedKt * Math.cos(wdRad)

  return {
    wca: Math.round(wca * 10) / 10,
    gs: Math.max(1, Math.round(gs)),
    th: normAngle(tc + wca),
  }
}

export interface SegmentWindResult {
  gs: number   // vitesse sol (kt) — peut être négative
  wca: number  // angle de correction vent (°), positif = à droite
}

/**
 * Calcule GS et WCA pour un segment depuis le cap magnétique et le vent magnétique.
 * Tous les angles en °M. GS non bornée (une GS négative signale une erreur de saisie).
 */
export function computeSegmentWind(
  headingMagDeg: number,
  tas: number,
  wind: Wind,
): SegmentWindResult {
  if (wind.speedKt === 0) return { gs: tas, wca: 0 }
  const angleRad = ((wind.directionDeg - headingMagDeg) * Math.PI) / 180
  const headwindComponent = wind.speedKt * Math.cos(angleRad)
  const gs = tas - headwindComponent
  const sinWca = (wind.speedKt * Math.sin(angleRad)) / tas
  const wca = Math.asin(Math.max(-1, Math.min(1, sinWca))) * (180 / Math.PI)
  return {
    gs: Math.round(gs * 10) / 10,
    wca: Math.round(wca * 10) / 10,
  }
}

export interface SegmentTimingResult {
  gs: number    // vitesse sol (kt)
  wca: number   // angle de correction vent (°)
  timeMin: number  // durée du segment (min), Infinity si gs = 0
}

/**
 * Calcule GS, WCA et durée pour un segment depuis son cap/distance et le vent saisi.
 * Ne dépend d'aucune donnée carburant — utilisable sans FuelInputs/AircraftRegime.
 */
export function computeSegmentTiming(segment: CompleteSegment, tas: number): SegmentTimingResult {
  let gs = tas
  let wca = 0
  if (segment.wind) {
    const r = computeSegmentWind(segment.headingMagDeg, tas, segment.wind)
    gs = r.gs
    wca = r.wca
  }
  const timeMin = gs !== 0 ? (segment.distanceNm / gs) * 60 : Infinity
  return { gs, wca, timeMin }
}
