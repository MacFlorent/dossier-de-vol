import { AircraftRepository } from './aircraftRepository'
import { DdvDatabase } from './database'

export { AircraftRepository, DdvDatabase }
export const ddvDatabase = new DdvDatabase()
export const aircraftRepository = new AircraftRepository(ddvDatabase)
