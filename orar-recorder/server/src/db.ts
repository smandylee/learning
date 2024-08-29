import { toSafeMode, newDB, DBInstance } from 'better-sqlite3-schema'
import { d2 } from 'cast.ts'
import { TimezoneDate } from 'timezone-date.ts'

export const dbFile = 'db.sqlite3'

export const db: DBInstance = newDB({
  path: dbFile,
  migrate: false,
})

toSafeMode(db)

export async function backupDB() {
  let date = new TimezoneDate()
  date.timezone = +8
  let y = date.getFullYear()
  let m = d2(date.getMonth() + 1)
  let d = d2(date.getDate())
  let H = d2(date.getHours())
  let M = d2(date.getMinutes())
  let S = d2(date.getSeconds())
  let file = `backup-${y}${m}${d}-${H}${M}${S}.sqlite3`
  await db.connection().backup(file)
}
