import { Context, getContextLanguage } from '../context.js'
import { Node } from '../jsx/types.js'

export type LocaleVariants<T = Node> = {
  en: T
  zh_hk: T
  zh_cn: T
}

export function isPreferZh(context: Context) {
  let lang = getContextLanguage(context)
  return lang?.match(/zh|HK|CN/i) && !lang?.match(/en/i)
}

export function isPreferZhHK(context: Context) {
  let lang = getContextLanguage(context)
  return lang?.match(/zh|HK/i) && !lang?.match(/en|CN/i)
}

export function isPreferZhCN(context: Context) {
  let lang = getContextLanguage(context)
  return lang?.match(/zh|CN/i) && !lang?.match(/en|HK/i)
}

export function Locale<T extends Node>(
  attrs: LocaleVariants<T>,
  context: Context,
): T {
  if (isPreferZhHK(context)) return attrs.zh_hk
  if (isPreferZhCN(context)) return attrs.zh_cn
  return attrs.en
}
