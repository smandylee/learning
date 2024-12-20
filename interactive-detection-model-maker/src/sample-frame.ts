import { Timer } from '@beenotung/tslib/timer'

// sample frames from video (by mid point of timestamp)
export async function sampleFrame(options: { timer: Timer }) {
  let { timer } = options

  timer.next('count images by group')
}
