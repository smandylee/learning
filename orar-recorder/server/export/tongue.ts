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

let file = './res/tongue.json'
mkdirSync(dirname(file), { recursive: true })
writeFileSync(file, JSON.stringify(seedData, null, 2))
