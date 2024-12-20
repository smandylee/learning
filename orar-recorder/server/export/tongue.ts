import { writeFileSync } from 'fs'
import { SeedData } from './types'

let seedData: SeedData = {
  persons: [],
  actions: [],
  videos: [],
}

// TODO export persons

// TODO export actions

// TODO export videos

let file = './res/tongue.json'

writeFileSync(file, JSON.stringify(seedData, null, 2))
