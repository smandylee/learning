import { Timer } from '@beenotung/tslib/timer'
import { db } from './db'
import { waitForAnnotation } from './annotate-utils'
import type { WebUI } from './server'
import { ParseResult } from 'cast.ts'
import { array, number, string } from 'cast.ts'
import { object } from 'cast.ts'
import { find } from 'better-sqlite3-proxy'
import { proxy } from './proxy'
import { getClassNames } from './model-classes'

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

export function getBoundingBoxAnnotation(options: { timer: Timer }) {
  let class_names = getClassNames()
  let image = select_image.get()
  if (!image) {
    throw new Error('no image for annotation')
  }
  let image_url = '/' + image.path
  return { class_names, image_url }
}

export let postBoundingBoxAnnotationParser = object({
  image_path: string(),
  bounding_boxes: array(
    object({
      class_name: string(),
      x: number(),
      y: number(),
      width: number(),
      height: number(),
    }),
    { minLength: 1 },
  ),
})

export function postBoundingBoxAnnotation(options: {
  timer: Timer
  body: ParseResult<typeof postBoundingBoxAnnotationParser>
}) {
  let { timer, body } = options
  let image = find(proxy.image, { path: body.image_path })
  if (!image) {
    throw new Error('image not found')
  }
  for (let box of body.bounding_boxes) {
    proxy.bounding_box.push({
      image_id: image.id!,
      class_name: box.class_name,
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
    })
  }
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
