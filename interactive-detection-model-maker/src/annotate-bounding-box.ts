import { Timer } from '@beenotung/tslib/timer'

export async function annotateBoundingBox(options: { timer: Timer }) {
  let { timer } = options

  timer.next('annotate bounding box')
}
