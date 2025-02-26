import { addByActionName, SeedData } from './common'
import { save_json } from './common'

let seedData: SeedData = {
  videos: [],
}

addByActionName(seedData, 'Dry Swallow (with marker)')

let file = './res/throat.json'
save_json(seedData, file)
