import { Action, ActionPerform } from '../../../db/proxy.js'
import { env } from '../../env.js'
import { Locale } from '../components/locale.js'
import { DynamicContext } from '../context.js'
import { DetectionType } from '../pages/detection.js'

let dev = env.NODE_ENV == 'development'

export function getActionDurationSeconds(args: {
  type: DetectionType
  action: Action
}) {
  let { action, type } = args
  // TODO confirm the duration
  let duration_seconds = type === 'diagnose' ? 10 : 5
  if (dev) {
    duration_seconds = 60 * 5
  }
  return duration_seconds
}

export function formatActionName(action: Action, context: DynamicContext) {
  return Locale(
    {
      en: action.name_en!,
      zh_hk: action.name_zh_hk!,
      zh_cn: action.name_zh_cn!,
    },
    context,
  )
}

export function formatActionDesc(args: {
  action: Action
  duration_seconds: number
  context: DynamicContext
}) {
  let { action, duration_seconds, context } = args
  let desc = Locale(
    {
      en: action.desc_en!,
      zh_hk: action.desc_zh_hk!,
      zh_cn: action.desc_zh_cn!,
    },
    context,
  )
  let duration = duration_seconds.toFixed(0)
  return desc.replace('[n]', duration.toString())
}

export function calcActionPerformStandardScore(actionPerform: ActionPerform) {
  return calcStandardScore({
    score: actionPerform.score!,
    action: actionPerform.action!,
  })
}

export function calcStandardScore(input: {
  score: number
  action: Pick<Action, 'score_mean' | 'score_deviation'>
}) {
  let { score, action } = input
  let mean = action.score_mean!
  let deviation = action.score_deviation!
  let standardScore = (score - mean) / deviation
  return standardScore.toFixed(3)
}

export function reverseStandardScore(input: {
  standardScore: number
  action: Pick<Action, 'score_mean' | 'score_deviation'>
}) {
  let { standardScore, action } = input
  let mean = action.score_mean!
  let deviation = action.score_deviation!
  let score = mean + deviation * standardScore
  return score
}

export function isTongueAction(action: Action) {
  return action.name_en?.toLowerCase().includes('tongue')
}

export let standardScoreThreshold = -2.0

export function getActionScoreRange(action: Action) {
  let mean = action.score_mean!
  let deviation = action.score_deviation!
  let min = mean + deviation * standardScoreThreshold
  let max = mean + deviation * +0.0
  return {
    min: +min.toFixed(3),
    max: +max.toFixed(3),
  }
}
