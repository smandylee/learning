import { Timer } from '@beenotung/tslib/timer'
import { db } from './db'
import { WebUI } from './server'
import { waitForAnnotation } from './annotate-utils'

let select_image = db.prepare<void[], { path: string }>(/* sql */ `
select
  image.path
from image
where image.id not in (
  select image_id from keypoint
  inner join bounding_box on keypoint.bounding_box_id = bounding_box.id
)
`)

export function hasKeypointsToBeAnnotated() {
  return select_image.all().length > 0
}

export async function annotateKeypoints(options: {
  timer: Timer
  server: WebUI
}) {
  let { timer, server } = options

  await waitForAnnotation({
    timer,
    server,
    page: 'annotate-keypoints',
    select_image,
  })
}
