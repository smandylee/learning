import { mkdirSync, writeFileSync } from 'fs'
import { addByActionNames, SeedData } from './common'
import { dirname } from 'path'

let seedData: SeedData = {
  videos: [],
}

// export videos
addByActionNames(seedData, [
  'Open jaw wide',
  'Jaw left',
  'Jaw right',
  'Jaw open n close',
  'Jaw sideway movement',
  'Jaw rotary movement',
])

let file = './res/jaw.json'
mkdirSync(dirname(file), { recursive: true })
writeFileSync(file, JSON.stringify(seedData, null, 2))
