export interface PerfTableValidation {
  errors: string[]
  warnings: string[]
}

export function validatePerformanceTable(table: unknown): PerfTableValidation {
  const errors: string[] = []
  const warnings: string[] = []

  if (typeof table !== 'object' || table === null) {
    errors.push('Table invalide — objet JSON attendu')
    return { errors, warnings }
  }

  const t = table as Record<string, unknown>

  const axes = ['weightsKg', 'pressureAltitudesFt', 'oatsC'] as const
  for (const ax of axes) {
    const val = t[ax]
    if (!Array.isArray(val) || val.length === 0) {
      errors.push(`Axe ${ax} manquant ou vide`)
    } else {
      for (let i = 1; i < val.length; i++) {
        if ((val[i] as number) <= (val[i - 1] as number)) {
          errors.push(`Axe ${ax} doit être trié croissant`)
          break
        }
      }
    }
  }

  if (errors.length > 0) return { errors, warnings }

  const weights = t.weightsKg as number[]
  const pas = t.pressureAltitudesFt as number[]
  const oats = t.oatsC as number[]

  if (!Array.isArray(t.valuesM)) {
    errors.push('valuesM manquant')
    return { errors, warnings }
  }

  const values = t.valuesM as number[][][]
  if (values.length !== weights.length) {
    errors.push(
      `valuesM : dimension poids incohérente (attendu ${weights.length}, reçu ${values.length})`
    )
  } else {
    for (let wi = 0; wi < weights.length; wi++) {
      if (!Array.isArray(values[wi]) || values[wi].length !== pas.length) {
        errors.push(`valuesM[${wi}] : dimension PA incohérente`)
      } else {
        for (let pi = 0; pi < pas.length; pi++) {
          if (!Array.isArray(values[wi][pi]) || values[wi][pi].length !== oats.length) {
            errors.push(`valuesM[${wi}][${pi}] : dimension OAT incohérente`)
          } else {
            for (let oi = 0; oi < oats.length; oi++) {
              if (values[wi][pi][oi] <= 0) {
                errors.push(`Distance invalide à [${wi}][${pi}][${oi}] : doit être > 0`)
              }
            }
          }
        }
      }
    }
  }

  if (Array.isArray(t.grassValuesM)) {
    const gv = t.grassValuesM as number[][][]
    let dimensionsOk = gv.length === weights.length
    if (dimensionsOk) {
      for (let wi = 0; wi < weights.length && dimensionsOk; wi++) {
        if (!Array.isArray(gv[wi]) || gv[wi].length !== pas.length) {
          dimensionsOk = false
        } else {
          for (let pi = 0; pi < pas.length && dimensionsOk; pi++) {
            if (!Array.isArray(gv[wi][pi]) || gv[wi][pi].length !== oats.length) {
              dimensionsOk = false
            } else {
              for (let oi = 0; oi < oats.length; oi++) {
                if (gv[wi][pi][oi] <= 0) {
                  errors.push(`Distance invalide à grassValuesM[${wi}][${pi}][${oi}] : doit être > 0`)
                }
              }
            }
          }
        }
      }
    }
    if (!dimensionsOk) errors.push('grassValuesM : dimensions différentes de valuesM')
  }

  if (t.weightCorrection === 'quadratic') {
    if (t.referenceWeightKg === undefined || t.referenceWeightKg === null) {
      errors.push('referenceWeightKg requis avec weightCorrection: quadratic')
    }
    if (weights.length > 1) {
      errors.push('quadratic attend un seul poids — utiliser interpolate pour plusieurs poids')
    }
  }

  // Warnings
  if (Array.isArray(t.grassValuesM) && t.grassFactor !== undefined) {
    warnings.push('grassFactor ignoré — grassValuesM est prioritaire')
  }

  if (Array.isArray(t.windCorrections)) {
    if (t.headwindFactor !== undefined) {
      warnings.push('headwindFactor ignoré — windCorrections est prioritaire')
    }
    if (t.tailwindFactor !== undefined) {
      warnings.push('tailwindFactor ignoré — windCorrections est prioritaire')
    }
    const wc = t.windCorrections as Array<{ speedKt: number; factor: number }>
    for (const pt of wc) {
      if (pt.factor > 1.0) {
        warnings.push(
          `windCorrections : facteur > 1.0 à speedKt=${pt.speedKt} — suspect pour vent de face`
        )
      }
    }
  }

  if (t.referenceWeightKg !== undefined && t.weightCorrection !== 'quadratic') {
    warnings.push("referenceWeightKg ignoré — weightCorrection n'est pas quadratic")
  }
  if (t.weightCorrectionDivisorKg !== undefined && t.weightCorrection !== 'quadratic') {
    warnings.push("weightCorrectionDivisorKg ignoré — weightCorrection n'est pas quadratic")
  }

  return { errors, warnings }
}
