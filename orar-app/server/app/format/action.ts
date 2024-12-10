import { Action } from '../../../db/proxy.js'
import { Locale } from '../components/locale.js'
import { DynamicContext } from '../context.js'
import { DetectionType } from '../pages/detection.js'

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
