import { filter, find } from 'better-sqlite3-proxy'
import { proxy } from '../../../db/proxy.js'

let default_train_times = 0

export function getTrainingTimes(args: {
  patient_id: number
  action_id: number
}) {
  let train_times =
    find(proxy.training_plan, args)?.train_times || default_train_times
  return train_times
}

export function saveTrainingTimes(args: {
  patient_id: number
  action_id: number
  train_times: number
}) {
  let row = find(proxy.training_plan, {
    patient_id: args.patient_id,
    action_id: args.action_id,
  })
  if (row) {
    row.train_times = args.train_times
  } else {
    proxy.training_plan.push({
      patient_id: args.patient_id,
      action_id: args.action_id,
      train_times: args.train_times,
    })
  }
}
