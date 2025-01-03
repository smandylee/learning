import { extract_lines } from '@beenotung/tslib/string'
import { addByActionName, SeedData } from './common'
import { save_json } from './common'

let seedData: SeedData = {
  videos: [],
}

let word_list = extract_lines(
  `
Pitch glide (low-to-high；1/3 trials)
Pitch glide (low-to-high；2/3 trials)
Pitch glide (low-to-high；3/3 trials)
Pitch glide (high-to-low；1/3 trials)
Pitch glide (high-to-low；2/3 trials)
Pitch glide (high-to-low；3/3 trials)
`,
)
for (let word of word_list) {
  addByActionName(seedData, word)
}

let file = './res/pitch-glide.json'
save_json(seedData, file)
