import { mkdirSync, writeFileSync } from 'fs'
import { addByActionName, SeedData } from './common'
import { dirname } from 'path'

let seedData: SeedData = {
  videos: [],
}

// export videos
addByActionName(seedData, 'Tongue Up')
addByActionName(seedData, 'Tongue Down')
addByActionName(seedData, 'Tongue Left')
addByActionName(seedData, 'Tongue Right')
addByActionName(seedData, 'Tongue sideways  movement')
addByActionName(seedData, 'Tongue Up n down')
addByActionName(seedData, 'Tongue rotary movement')

let file = './res/tongue.json'
mkdirSync(dirname(file), { recursive: true })
writeFileSync(file, JSON.stringify(seedData, null, 2))
