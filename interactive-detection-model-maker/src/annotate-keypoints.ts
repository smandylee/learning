import { Timer } from '@beenotung/tslib/timer'

export async function annotateKeypoints(options: { timer: Timer }) {
  let { timer } = options

  timer.next('annotate keypoints')
}
