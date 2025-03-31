import { filter, find, seedRow } from 'better-sqlite3-proxy'
import { proxy } from '../../../db/proxy.js'

let default_days_per_week = 0
let default_times_per_day = 0

// TODO suggest setting based on assessment result
export function getTrainingPlan(args: {
  patient_id: number
  action_id: number
}) {
  let train_plan = find(proxy.training_plan, args)
  let days_per_week = train_plan?.days_per_week || default_days_per_week
  let times_per_day = train_plan?.times_per_day || default_times_per_day
  if (!days_per_week || !times_per_day) return null
  return { days_per_week, times_per_day }
}

export function saveTrainingPlan(args: {
  patient_id: number
  action_id: number
  days_per_week: number
  times_per_day: number
}) {
  seedRow(
    proxy.training_plan,
    {
      patient_id: args.patient_id,
      action_id: args.action_id,
    },
    {
      days_per_week: args.days_per_week,
      times_per_day: args.times_per_day,
    },
  )
}
