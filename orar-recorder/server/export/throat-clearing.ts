import { addByActionName, SeedData } from './common'
import { save_json } from './common'

let seedData: SeedData = {
  videos: [],
}

addByActionName(seedData, 'Throat clearing')

let file = './res/throat-clearing.json'
save_json(seedData, file)
