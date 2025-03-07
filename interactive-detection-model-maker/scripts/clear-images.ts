import { count, find } from 'better-sqlite3-proxy'
import { readdirSync, unlinkSync } from 'fs'
import { join } from 'path'
import { proxy } from '../src/proxy'

let i = 0
readdirSync('images').forEach(filename => {
  let file = join('images', filename)
  let exist_in_db = count(proxy.image, { path: file })
  if (!exist_in_db) {
    i++
    console.log(`[${i}] clear image: ${file}`)
    unlinkSync(file)
  }
})
