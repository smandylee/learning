import { addByActionName, save_json, SeedData } from './common'

let seedData: SeedData = {
  videos: [],
}

// export videos
addByActionName(seedData, 'Face at rest')

let file = './res/face-at-rest.json'
save_json(seedData, file)
