import { extract_lines } from '@beenotung/tslib/string'
import { addByActionName, SeedData } from './common'
import { save_json } from './common'

let seedData: SeedData = {
  videos: [],
}

let word_list = extract_lines(
  `
DDK (pa)
DDK (ta)
DDK (ka)
DDK (pataka)
`,
)
for (let word of word_list) {
  addByActionName(seedData, word)
}

let file = './res/sound-speed.json'
save_json(seedData, file)
