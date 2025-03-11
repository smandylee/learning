import { toSafeMode, newDB, DBInstance } from 'better-sqlite3-schema'
import { basename, join } from 'path'

function resolveFile(file: string) {
  return basename(process.cwd()) == 'dist' ? join('..', file) : file
}

let database_file = 'db.sqlite3'
// database_file = 'res/low-res.sqlite3'
// database_file = 'res/high-res.sqlite3'
export const dbFile = resolveFile(database_file)

export const db: DBInstance = newDB({
  path: dbFile,
  migrate: false,
})

toSafeMode(db)
