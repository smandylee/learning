import { mkdirSync, writeFileSync } from 'fs'
import { addByActionNames, SeedData } from './common'
import { dirname } from 'path'

let seedData: SeedData = {
  videos: [],
}

// export videos
addByActionNames(seedData, [
  'Tongue Up',
  'Tongue Down',
  'Tongue Left',
  'Tongue Right',
  'Tongue sideways  movement',
  'Tongue Up n down',
  'Tongue rotary movement',
])

let file = './res/tongue.json'
mkdirSync(dirname(file), { recursive: true })
writeFileSync(file, JSON.stringify(seedData, null, 2))
