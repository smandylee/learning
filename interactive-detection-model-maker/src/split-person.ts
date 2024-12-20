import { filter, count } from 'better-sqlite3-proxy'
import { proxy } from './proxy'
import { Timer } from '@beenotung/tslib/timer'
import { env } from './env'

// assign person to (train/val/test) group maintaining the given ratio
export async function splitPerson(options: { timer: Timer }) {
  let { timer } = options

  let ratio_total = env.RATIO_TRAIN + env.RATIO_VAL + env.RATIO_TEST
  let train_ratio = env.RATIO_TRAIN / ratio_total
  let val_ratio = env.RATIO_VAL / ratio_total
  let test_ratio = env.RATIO_TEST / ratio_total

  timer.next('count persons by group_type')

  let train_count = count(proxy.person, { group_type: 'train' })
  let val_count = count(proxy.person, { group_type: 'val' })
  let test_count = count(proxy.person, { group_type: 'test' })
  let total_count = train_count + val_count + test_count

  let persons = filter(proxy.person, { group_type: null })
  timer.next('assign persons to groups')
  timer.setEstimateProgress(persons.length)
  for (let person of persons) {
    let train_gap = train_ratio - train_count / total_count
    let val_gap = val_ratio - val_count / total_count
    let test_gap = test_ratio - test_count / total_count

    if (train_count == 0 || (train_gap >= val_gap && train_gap >= test_gap)) {
      person.group_type = 'train'
      train_count++
    } else if (
      val_count == 0 ||
      (val_gap >= train_gap && val_gap >= test_gap)
    ) {
      person.group_type = 'val'
      val_count++
    } else {
      person.group_type = 'test'
      test_count++
    }

    total_count++
    timer.tick()
  }
}
