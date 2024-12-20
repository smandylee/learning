import { filter, count } from 'better-sqlite3-proxy'
import { proxy } from './proxy'
import { Timer } from '@beenotung/tslib/timer'

// assign person to (train/val/test) group maintaining the given ratio
export async function splitPerson(options: {
  timer: Timer
  ratio: {
    train: number
    val: number
    test: number
  }
}) {
  let { timer, ratio } = options

  let ratio_total = ratio.train + ratio.val + ratio.test
  let train_ratio = ratio.train / ratio_total
  let val_ratio = ratio.val / ratio_total
  let test_ratio = ratio.test / ratio_total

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

    if (test_gap > train_gap && test_gap > val_gap) {
      person.group_type = 'test'
      test_count++
    } else if (val_gap > train_gap && val_gap > test_gap) {
      person.group_type = 'val'
      val_count++
    } else {
      person.group_type = 'train'
      train_count++
    }

    total_count++
    timer.tick()
  }
}
