import { toSafeMode, newDB, DBInstance } from 'better-sqlite3-schema'
import { readdirSync } from 'fs'
import { basename, join } from 'path'

function resolveDir() {
  let dir = basename(process.cwd()) == 'dist' ? '..' : '.'
  let filenames = readdirSync(dir)
  if (filenames.includes('sEMG-store')) {
    dir = join(dir, 'sEMG-store')
  }
  return dir
}

function resolveFile(file: string) {
  let dir = resolveDir()
  return join(dir, file)
}

export const dbFile = resolveFile('db.sqlite3')

export const db: DBInstance = newDB({
  path: dbFile,
  migrate: false,
})

toSafeMode(db)
