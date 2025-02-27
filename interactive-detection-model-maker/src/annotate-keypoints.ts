import { Timer } from '@beenotung/tslib/timer'
import { db } from './db'
import { WebUI } from './server'
import { waitForAnnotation } from './annotate-utils'
import { array, id, number, ParseResult } from 'cast.ts'
import { object } from 'cast.ts'
import { proxy } from './proxy'
import { count, filter, find } from 'better-sqlite3-proxy'

let select_image = db.prepare<
  void[],
  {
    path: string
    box_id: number
    class_name: string
    x: number
    y: number
    width: number
    height: number
  }
>(/* sql */ `
select
  image.path
, bounding_box.id as box_id
, bounding_box.class_name
, bounding_box.x
, bounding_box.y
, bounding_box.width
, bounding_box.height
from image
inner join bounding_box on image.id = bounding_box.image_id
where no_keypoint is null
`)

export function hasKeypointsToBeAnnotated() {
  return select_image.all().length > 0
}

let select_keypoint = db.prepare<
  { class_id: number },
  { id: number; index: number; name: string; x: number; y: number }
>(/* sql */ `
select id, "index", keypoint_name, x, y
from keypoint_template
where class_id = :class_id
order by "index" asc
`)

export function getKeypointsAnnotation(options: { timer: Timer }) {
  let image = select_image.get()
  if (!image) {
    throw new Error('no image for annotation')
  }
  let { path, class_name, ...bounding_box } = image
  let image_url = '/' + path
  let cls = find(proxy.class, { class_name })
  if (!cls) {
    throw new Error('class not found: ' + JSON.stringify(class_name))
  }
  let keypoints = select_keypoint.all({ class_id: cls.id! })
  return { image_url, keypoints, class_name, bounding_box }
}

export let postKeypointsAnnotationParser = object({
  box_id: id(),
  keypoints: array(
    object({
      index: number(),
      x: number(),
      y: number(),
    }),
  ),
})

export function postKeypointsAnnotation(options: {
  timer: Timer
  body: ParseResult<typeof postKeypointsAnnotationParser>
}) {
  let { timer, body } = options
  let box = proxy.bounding_box[body.box_id]
  if (!box) {
    throw new Error('bounding box not found')
  }
  let cls = find(proxy.class, { class_name: box.class_name })
  if (!cls) {
    throw new Error('class not found: ' + JSON.stringify(box.class_name))
  }
  let num_keypoints = count(proxy.keypoint_template, { class_id: cls.id! })
  if (body.keypoints.length != num_keypoints) {
    throw new Error(
      `expect ${num_keypoints} keypoints, but got ${body.keypoints.length} keypoints`,
    )
  }
  db.transaction(() => {
    for (let i = 0; i < body.keypoints.length; i++) {
      let keypoint = body.keypoints[i]
      proxy.keypoint.push({
        bounding_box_id: box.id!,
        index: i,
        x: keypoint.x,
        y: keypoint.y,
        visible: null,
      })
    }
    box.no_keypoint = body.keypoints.length === 0
  })()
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
