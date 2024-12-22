import { config } from 'dotenv'
import populateEnv from 'populate-env'

config()

export let env = {
  PORT: 3000,
  SEED_FILE: '',
  RATIO_TRAIN: 0.7,
  RATIO_VAL: 0.2,
  RATIO_TEST: 0.1,
}

populateEnv(env, { mode: 'halt' })
