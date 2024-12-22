import { array, string } from 'cast.ts'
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
  string({ nonEmpty: true, trim: true, minLength: 2 }),
)

export let class_names = classNamesParser.parse(env.CLASS_NAMES.split(','))
