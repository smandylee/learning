import { sleep } from '@beenotung/tslib/async/wait'
import { Timer } from '@beenotung/tslib/timer'
import type { WebUI, Page } from './server'

export async function waitForAnnotation(options: {
  timer: Timer
  server: WebUI
  page: Page
  select_image: { all(): unknown[] }
}) {
  let { timer, select_image, server, page } = options

  timer.next(page)
  server.changePage(page)

  let n = select_image.all().length
  timer.setEstimateProgress(n)
  let done = 0
  for (;;) {
    let remain = select_image.all().length
    let new_done = n - remain - done
    if (new_done > 0) {
      timer.tick(new_done)
      done += new_done
    }
    if (remain == 0) {
      break
    }
    // TODO wait for user to annotate
    await sleep(1000)
  }

  timer.next('wait for annotation')
}
