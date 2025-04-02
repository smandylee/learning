import { Action, ActionPerform } from '../../../db/proxy.js'
import { Locale } from '../components/locale.js'
import { DynamicContext } from '../context.js'
import { DetectionType } from '../pages/detection.js'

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

export function formatActionDesc(
  type: DetectionType,
  action: Action,
  context: DynamicContext,
) {
  let desc = Locale(
    {
      en: action.desc_en!,
      zh_hk: action.desc_zh_hk!,
      zh_cn: action.desc_zh_cn!,
    },
    context,
  )
  let duration = type === 'diagnose' ? 10 : 5
  return desc.replace('[n]', duration.toString())
}

export function calcActionPerformStandardScore(actionPerform: ActionPerform) {
  let score = actionPerform.score!
  let action = actionPerform.action!
  let mean = action.score_mean!
  let deviation = action.score_deviation!
  let standardScore = (score - mean) / deviation
  return standardScore.toFixed(3)
}

export function isTongueAction(action: Action) {
  return action.name_en?.toLowerCase().includes('tongue')
}

export function getActionScoreRange(action: Action) {
  let mean = action.score_mean!
  let deviation = action.score_deviation!
  let min = mean + deviation * -2.0
  let max = mean + deviation * +0.0
  return {
    min: +min.toFixed(3),
    max: +max.toFixed(3),
  }
}
