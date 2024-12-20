import { config } from 'dotenv'
import populateEnv from 'populate-env'

config()

export let env = {
  SEED_FILE: '',
}

populateEnv(env, { mode: 'halt' })
