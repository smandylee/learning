import { config } from 'dotenv'
import populateEnv from 'populate-env'

config()

export let env = {
  // video source
  SEED_FILE: '',

  // dataset parameters
  RATIO_TRAIN: 0.7,
  RATIO_VAL: 0.2,
  RATIO_TEST: 0.1,
  SAMPLE_GROWTH_RATE: 0.2,

  // server parameters
  PORT: 3000,

  // annotation parameters
  AUTO_BOUND_THROAT: 0,
  AUTO_BOUND_MOUTH: 0,
  ANNOTATE_VISIBILITY: 0,

  // yolo parameters
  TRAIN_EPOCHS: 1,
  IMAGE_SIZE: 128,
}

populateEnv(env, { mode: 'halt' })
