import { d2 } from 'cast.ts'

// e.g. "14:52:28" -> "2:52:28 pm"
export function format_time_to_am_pm(time: string): string {
  let parts = time.split(':')
  let H = +parts[0]
  let M = +parts[1]
  let S = +parts[2]

  let am_pm: string
  if (H == 0) {
    H = 12
    am_pm = 'am'
  } else if (H == 12) {
    H = 12
    am_pm = 'pm'
  } else if (H > 12) {
    H -= 12
    am_pm = 'pm'
  } else {
    am_pm = 'am'
  }

  return `${H}:${d2(M)}:${d2(S)} ${am_pm}`
}

export function formatActionNameForFilename(action_name: string) {
  return action_name
    .replaceAll('(', ' ')
    .replaceAll('（', ' ')
    .replaceAll(')', ' ')
    .replaceAll('）', ' ')
    .replaceAll('/', ' ')
    .replaceAll(';', ' ')
    .replaceAll('；', ' ')
    .trim()
    .replaceAll(' ', '-')
    .replaceAll('--', '-')
    .replaceAll('--', '-')
    .toLowerCase()
}
