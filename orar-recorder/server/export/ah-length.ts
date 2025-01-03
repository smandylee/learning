import { extract_lines } from '@beenotung/tslib/string'
import { addByActionName, SeedData } from './common'
import { save_json } from './common'

let seedData: SeedData = {
  videos: [],
}

let word_list = extract_lines(
  `
Vowel elongation task （MPT；1/3 trials）
Vowel elongation task （MPT；2/3 trials）
Vowel elongation task （MPT；3/3 trials）
`,
)
for (let word of word_list) {
  addByActionName(seedData, word)
}

let file = './res/ah-length.json'
save_json(seedData, file)
