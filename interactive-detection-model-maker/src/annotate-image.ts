import { Timer } from '@beenotung/tslib/timer'

export async function annotateImage(options: { timer: Timer }) {
  let { timer } = options

  timer.next('classify image')
}
