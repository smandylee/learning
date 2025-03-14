import { Locale } from '../components/locale.js'
import { Context } from '../context.js'

// FIXME: need to refactor for weekly target
/** @deprecated use formatDailyProgress instead */
export function progressText(args: any, context: Context) {
  // placeholder to be replaced
  // return 'placeholder'
  return (
    '[to-be-updated]: ' +
    formatDailyProgress(
      {
        daily_perform_count: 2,
        times_per_day: 3,
      },
      context,
    ).text
  )
}

export function formatDailyProgress(
  args: {
    daily_perform_count: number
    times_per_day: number
  },
  context: Context,
) {
  let { daily_perform_count, times_per_day } = args
  let daily_completed = daily_perform_count >= times_per_day
  let daily_remaining = Math.max(0, times_per_day - daily_perform_count)
  let status = daily_completed
    ? Locale(
        {
          en: 'Completed Daily Training',
          zh_hk: '已完成今日訓練',
          zh_cn: '已完成今日训练',
        },
        context,
      )
    : Locale(
        {
          en: 'Incomplete Daily Training',
          zh_hk: '未完成今日訓練',
          zh_cn: '未完成今日训练',
        },
        context,
      )
  let unit = Locale(
    {
      en: 'times',
      zh_hk: '次',
      zh_cn: '次',
    },
    context,
  )
  let text = status + ` (${daily_perform_count}/${times_per_day} ${unit})`
  return { text, daily_completed, daily_remaining }
}

let completed_text = '🟢'
let incomplete_text = '🟠'
let not_performed_text = '⚫️'

export function formatWeeklyProgress(
  args: {
    times_performed: number[]
    times_per_day: number
    days_per_week: number
  },
  context: Context,
) {
  let { times_per_day, days_per_week } = args
  let times_performed = args.times_performed.filter(times => times > 0)
  let weekly_perform_count = times_performed.length
  while (times_performed.length < days_per_week) {
    times_performed.push(0)
  }

  let weekly_completed = weekly_perform_count >= days_per_week
  let weekly_remaining = Math.max(0, days_per_week - weekly_perform_count)

  let status = weekly_completed
    ? Locale(
        {
          en: 'Completed Weekly Training',
          zh_hk: '已完成本週訓練',
          zh_cn: '已完成本周训练',
        },
        context,
      )
    : Locale(
        {
          en: 'Incomplete Weekly Training',
          zh_hk: '未完成本週訓練',
          zh_cn: '未完成本周训练',
        },
        context,
      )
  let text =
    status +
    ' ' +
    times_performed
      .map(times =>
        times == 0
          ? not_performed_text
          : times >= times_per_day
            ? completed_text
            : incomplete_text,
      )
      .join('')

  return { text, weekly_completed, weekly_perform_count, weekly_remaining }
}

/** not used right now, this version may be too much text */
export function combinedProgressText(
  args: {
    weekly_perform_count: number
    daily_perform_count: number
    times_per_day: number
    days_per_week: number
  },
  context: Context,
): string {
  let {
    weekly_perform_count,
    daily_perform_count,
    times_per_day,
    days_per_week,
  } = args

  if (weekly_perform_count >= days_per_week) {
    return Locale(
      {
        en: `Completed Weekly Training (${weekly_perform_count}/${days_per_week} days)`,
        zh_hk: `已完成本週訓練 (${weekly_perform_count}/${days_per_week}天)`,
        zh_cn: `已完成本周训练 (${weekly_perform_count}/${days_per_week}天)`,
      },
      context,
    )
  }

  let remaining_days = days_per_week - weekly_perform_count

  if (daily_perform_count >= times_per_day) {
    return Locale(
      {
        en: `Completed Daily Training (${daily_perform_count}/${times_per_day} times), Remaining ${remaining_days} days training`,
        zh_hk: `已完成今日訓練 (${daily_perform_count}/${times_per_day}次)，還有${remaining_days}天訓練`,
        zh_cn: `已完成今日训练 (${daily_perform_count}/${times_per_day}次)，还剩${remaining_days}天训练`,
      },
      context,
    )
  }

  return Locale(
    {
      en: `Incomplete Daily Training (${daily_perform_count}/${times_per_day} times), Remaining ${remaining_days} days training`,
      zh_hk: `未完成今日訓練 (${daily_perform_count}/${times_per_day}次)，還有${remaining_days}天訓練`,
      zh_cn: `未完成今日训练 (${daily_perform_count}/${times_per_day}次)，还剩${remaining_days}天训练`,
    },
    context,
  )
}
