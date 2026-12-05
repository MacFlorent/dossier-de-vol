import { AerodromeRepository } from './aerodromeRepository'
import { AircraftRepository } from './aircraftRepository'
import { DdvDatabase } from './database'

export { AerodromeRepository, AircraftRepository, DdvDatabase }
export const ddvDatabase = new DdvDatabase()
export const aircraftRepository = new AircraftRepository(ddvDatabase)
export const aerodromeRepository = new AerodromeRepository(ddvDatabase)
