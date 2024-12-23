import { array, string, values } from 'cast.ts'
import { config } from 'dotenv'
import populateEnv from 'populate-env'

config()

export let env = {
  SEED_FILE: '',
  RATIO_TRAIN: 0.7,
  RATIO_VAL: 0.2,
  RATIO_TEST: 0.1,
  CLASS_NAMES: '',
  PORT: 3000,
}

populateEnv(env, { mode: 'halt' })

let classNamesParser = array(
  string({ nonEmpty: true, trim: true, minLength: 2, match: /^.+\(\d+\)$/ }),
)

export let classes = classNamesParser
  .parse(env.CLASS_NAMES.split(','))
  .map(str => {
    let match = str.match(/^(.+)\((\d+)\)$/)
    if (!match) {
      throw new Error('invalid class name: ' + JSON.stringify(str))
    }
    let name = match[1]
    let num_keypoints = +match[2]
    if (num_keypoints < 0) {
      throw new Error('invalid number of keypoints: ' + JSON.stringify(str))
    }
    return { name, num_keypoints }
  })

export let class_names = classes.map(c => c.name)

export let class_name_parser = values(class_names)
