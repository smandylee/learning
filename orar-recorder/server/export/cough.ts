import { addByActionName, SeedData } from './common'
import { save_json } from './common'

let seedData: SeedData = {
  videos: [],
}

addByActionName(seedData, 'Cough (voluntary)')

let file = './res/cough.json'
save_json(seedData, file)
