import { Locale } from '../components/locale.js'
import { Context } from '../context.js'

export function progressText(
  args: { perform_count: number; train_times: number },
  context: Context,
): string {
  let { perform_count, train_times } = args
  let status =
    perform_count >= train_times
      ? Locale({ en: 'Completed', zh_hk: '已完成', zh_cn: '已完成' }, context)
      : Locale({ en: 'Incomplete', zh_hk: '未完成', zh_cn: '未完成' }, context)
  return status + ` ${perform_count} / ${train_times}`
}
