import { Timer } from '@beenotung/tslib/timer'

// compose dataset in yolov8 format
export async function composeDataset(options: { timer: Timer }) {
  let { timer } = options

  timer.next('compose dataset')
}
