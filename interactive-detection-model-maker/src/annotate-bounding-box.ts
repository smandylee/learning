import { Timer } from '@beenotung/tslib/timer'
import { db } from './db'
import { waitForAnnotation } from './annotate-utils'
import type { WebUI } from './server'

let select_image = db.prepare<void[], { path: string }>(/* sql */ `
select
  image.path
from image
where image.id not in (
  select image_id from bounding_box
)
`)

export function hasBoundingBoxToBeAnnotated() {
  return select_image.all().length > 0
}

export async function annotateBoundingBox(options: {
  timer: Timer
  server: WebUI
}) {
  let { timer, server } = options

  await waitForAnnotation({
    timer,
    server,
    page: 'annotate-bounding-box',
    select_image,
  })
}
