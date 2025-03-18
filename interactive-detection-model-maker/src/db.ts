import { toSafeMode, newDB, DBInstance } from 'better-sqlite3-schema'
import { basename, join } from 'path'

function resolveFile(file: string) {
  return basename(process.cwd()) == 'dist' ? join('..', file) : file
}

export let database_file = 'db.sqlite3'
export let database_json_file = 'res/database.json'

// database_file = 'live.sqlite3'
// database_file = 'res/high-res-batch-2.db'
// database_file = 'res/mixed-res-2.sqlite3'
// database_file = 'res/mixed-res-mar-12.sqlite3'
// database_file = 'res/mixed-res-server.sqlite3'
// database_json_file = 'res/mixed-res-database.json'

export const dbFile = resolveFile(database_file)

export const db: DBInstance = newDB({
  path: dbFile,
  migrate: false,
})

toSafeMode(db)
