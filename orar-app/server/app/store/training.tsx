import { filter, find, seedRow } from 'better-sqlite3-proxy'
import { Action, proxy } from '../../../db/proxy.js'
import { getDiagnosisScore } from './action-perform.js'
import { calcStandardScore, reverseStandardScore } from '../format/action.js'

let default_days_per_week = 0
let default_times_per_day = 0
let target_score_rate = 0.7

export type ActiveTrainingPlan = {
  days_per_week: number
  times_per_day: number
  target_score: number
}

// TODO suggest setting based on assessment result
export function getTrainingPlan(args: {
  patient_id: number
  action_id: number
}): ActiveTrainingPlan | null {
  let train_plan = find(proxy.training_plan, args)
  let days_per_week = train_plan?.days_per_week || default_days_per_week
  let times_per_day = train_plan?.times_per_day || default_times_per_day
  let target_score = train_plan?.target_score || null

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

function suggestTargetScore(args: {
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

export function calcTrainingTargetScoreRange(args: {
  score: number
  action: Pick<Action, 'score_mean' | 'score_deviation'>
}) {
  let lower_bound = scaleByStandardScore({
    score: args.score,
    action: args.action,
    scale: 0.7,
  })
  let upper_bound = scaleByStandardScore({
    score: args.score,
    action: args.action,
    scale: 1.0,
  })
  if (lower_bound < upper_bound) {
    return { lower_bound, upper_bound }
  } else {
    return { lower_bound: upper_bound, upper_bound: lower_bound }
  }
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
  patient_id: number
  action_id: number
  days_per_week: number
  times_per_day: number
  target_score: number | null
}) {
  if (args.target_score == null) {
    let diagnose_score = getDiagnosisScore({
      patient_id: args.patient_id,
      action_id: args.action_id,
    })
    if (diagnose_score != null) {
      args.target_score = suggestTargetScore({
        diagnose_score,
        action: proxy.action[args.action_id],
      })
    }
  }
  seedRow(
    proxy.training_plan,
    {
      patient_id: args.patient_id,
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
  patient_id: number
  diagnose_score: number
}): ActiveTrainingPlan {
  let action = proxy.action[input.action_id]

  // TODO set training count based on the SD score and maybe also how other existing plan are like
  let days_per_week = 5
  let times_per_day = 3

  let target_score = suggestTargetScore({
    diagnose_score: input.diagnose_score,
    action,
  })

  let train_plan = {
    action_id: input.action_id,
    patient_id: input.patient_id,
    days_per_week,
    times_per_day,
    target_score,
  }
  saveTrainingPlan(train_plan)
  return train_plan
}
