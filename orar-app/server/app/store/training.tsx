import { filter, find, seedRow } from 'better-sqlite3-proxy'
import { Action, proxy } from '../../../db/proxy.js'
import { getDiagnosisScore } from './action-perform.js'
import { calcStandardScore, reverseStandardScore } from '../format/action.js'

let default_days_per_week = 0
let default_times_per_day = 0
let target_score_rate = 0.7

let general_public_training_plan = {
  days_per_week: 4,
  times_per_day: 10,
  target_score: 0,
}

export let default_target_score_SD = +0.0

export let easy_target_score_SD = -1.5
export let medium_target_score_SD = +0.0
export let hard_target_score_SD = +1.5

let patient_training_plan = {
  days_per_week: 4,
  times_per_day: 20,
}

export type ActiveTrainingPlan = {
  days_per_week: number
  times_per_day: number
  target_score: number
}

// TODO suggest setting based on assessment result
export function getTrainingPlan(args: {
  service_user_id: number
  action_id: number
}): ActiveTrainingPlan | null {
  let train_plan = find(proxy.training_plan, args)
  let days_per_week = train_plan?.days_per_week || default_days_per_week
  let times_per_day = train_plan?.times_per_day || default_times_per_day
  let target_score = train_plan?.target_score || null

  let is_general_public =
    proxy.service_user[args.service_user_id]?.clinician_id == null
  if (is_general_public) {
    return general_public_training_plan
  }

  if (target_score == null) {
    let diagnose_score = getDiagnosisScore(args)
    if (diagnose_score != null) {
      target_score = suggestTargetScore({
        diagnose_score,
        action: proxy.action[args.action_id],
      })
    }
  }

  if (!days_per_week || !times_per_day || target_score == null) return null
  return { days_per_week, times_per_day, target_score }
}

export function suggestTargetScore(args: {
  diagnose_score: number
  action: Pick<Action, 'score_mean' | 'score_deviation'>
}) {
  let target_score = scaleByStandardScore({
    score: args.diagnose_score,
    action: args.action,
    scale: target_score_rate,
  })
  return target_score
}

export function scaleByStandardScore(args: {
  score: number
  action: Pick<Action, 'score_mean' | 'score_deviation'>
  scale: number
}) {
  let standard_score = +calcStandardScore(args)
  let scaled_score = reverseStandardScore({
    standardScore: standard_score * args.scale,
    action: args.action,
  })
  return scaled_score
}

export function saveTrainingPlan(args: {
  service_user_id: number
  action_id: number
  days_per_week: number
  times_per_day: number
  target_score: number
}) {
  seedRow(
    proxy.training_plan,
    {
      service_user_id: args.service_user_id,
      action_id: args.action_id,
    },
    {
      days_per_week: args.days_per_week,
      times_per_day: args.times_per_day,
      target_score: args.target_score,
    },
  )
}

export function autoSetTrainingPlan(input: {
  action_id: number
  service_user_id: number
  diagnose_score: number
}): ActiveTrainingPlan {
  let action = proxy.action[input.action_id]

  // TODO set training count based on the SD score and maybe also how other existing plan are like
  let days_per_week = patient_training_plan.days_per_week
  let times_per_day = patient_training_plan.times_per_day

  let target_score = suggestTargetScore({
    diagnose_score: input.diagnose_score,
    action,
  })

  let train_plan = {
    action_id: input.action_id,
    service_user_id: input.service_user_id,
    days_per_week,
    times_per_day,
    target_score,
  }
  saveTrainingPlan(train_plan)
  return train_plan
}
