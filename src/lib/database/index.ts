import { AerodromeRepository } from './aerodromeRepository'
import { AircraftRepository } from './aircraftRepository'
import { DdvDatabase } from './database'
import { DossierRepository } from './dossierRepository'

export { AerodromeRepository, AircraftRepository, DdvDatabase, DossierRepository }
export const ddvDatabase = new DdvDatabase()
export const aircraftRepository = new AircraftRepository(ddvDatabase)
export const aerodromeRepository = new AerodromeRepository(ddvDatabase)
export const dossierRepository = new DossierRepository(ddvDatabase)
