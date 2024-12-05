import { filter, find } from 'better-sqlite3-proxy'
import { proxy } from '../../../db/proxy.js'

let default_train_times = 3

export function getTrainingTimes(args: {
  patient_id: number
  action_id: number
}) {
  let train_times =
    find(proxy.training_plan, args)?.train_times || default_train_times
  return train_times
}
