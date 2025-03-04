import { config } from 'dotenv'
import populateEnv from 'populate-env'

config()

export let env = {
  SEED_FILE: '',

  RATIO_TRAIN: 0.7,
  RATIO_VAL: 0.2,
  RATIO_TEST: 0.1,
  PORT: 3000,
  AUTO_BOUND_THROAT: 0,
  AUTO_BOUND_MOUTH: 0,
  ANNOTATE_VISIBILITY: 0,

  TRAIN_EPOCHS: 1,
  IMAGE_SIZE: 128,
}

populateEnv(env, { mode: 'halt' })
