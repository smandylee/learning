import { Timer } from '@beenotung/tslib/timer'
import { db } from './db'
import { WebUI } from './server'
import { waitForAnnotation } from './annotate-utils'
import { array, id, int, number, ParseResult } from 'cast.ts'
import { object } from 'cast.ts'
import { proxy } from './proxy'
import { count, del, filter, find, pick, seedRow } from 'better-sqlite3-proxy'
import { populateImage } from './sample-video-frame'
import { existsSync } from 'fs'
import { min } from '@beenotung/tslib/array'

let select_image = db.prepare<
  { bounding_box: number | null },
  {
    image_id: number
    image_file: string
    box_id: number
    class_name: string
    x: number
    y: number
    width: number
    height: number
    inference_keypoints: string | null
  }
>(/* sql */ `
select
  image.id as image_id
, image.path as image_file
, bounding_box.id as box_id
, bounding_box.class_name
, bounding_box.x
, bounding_box.y
, bounding_box.width
, bounding_box.height
, bounding_box.inference_keypoints
from image
inner join bounding_box on image.id = bounding_box.image_id
where (:bounding_box is null and no_keypoint is null)
  or (bounding_box.id = :bounding_box)
`)

export function hasKeypointsToBeAnnotated() {
  return select_image.all({ bounding_box: null }).length > 0
}

let select_keypoint_template = db.prepare<
  { class_id: number },
  { id: number; index: number; name: string; x: number; y: number }
>(/* sql */ `
select id, "index", keypoint_name, x, y
from keypoint_template
where class_id = :class_id
order by "index" asc
`)

export async function getKeypointsAnnotation(options: {
  timer: Timer
  query: { bounding_box?: string }
}) {
  let image = select_image.get({
    bounding_box: +options.query.bounding_box! || null,
  })
  if (!image) {
    throw new Error('no bounding box for keypoint annotation')
  }
  let { image_file, class_name, inference_keypoints, ...bounding_box } = image
  if (!existsSync(image_file)) {
    await populateImage(proxy.image[image.image_id])
  }
  let image_url = '/' + image_file
  let cls = find(proxy.class, { class_name })
  if (!cls) {
    throw new Error('class not found: ' + JSON.stringify(class_name))
  }
  let keypoint_templates = select_keypoint_template.all({ class_id: cls.id! })
  let keypoints = pick(proxy.keypoint, ['x', 'y', 'visible', 'index'], {
    bounding_box_id: bounding_box.box_id,
  })
  if (keypoints.length == 0 && inference_keypoints) {
    keypoints.push(
      ...(
        JSON.parse(inference_keypoints) as Array<{ x: number; y: number }>
      ).map(({ x, y }, index) => ({
        x,
        y,
        visible: null,
        index: index + 1,
      })),
    )
  }
  return {
    image_id: image.image_id,
    image_url,
    keypoint_templates,
    keypoints,
    class_name,
    bounding_box,
  }
}

export let postKeypointsAnnotationParser = object({
  box_id: id(),
  keypoints: array(
    object({
      index: int({ min: 1 }),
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
  let bounding_box_id = box.id!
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
  if (num_keypoints > 0) {
    let keypoint_index = Array.from(
      new Set(body.keypoints.map(keypoint => keypoint.index)),
    ).sort((a, b) => a - b)
    let min = keypoint_index[0]
    let max = keypoint_index[keypoint_index.length - 1]
    if (num_keypoints != keypoint_index.length) {
      throw new Error(
        `expect ${num_keypoints} unique keypoints, but got [${keypoint_index.join(',')}]`,
      )
    }
    if (min != 1 || max != num_keypoints) {
      throw new Error(
        `expect keypoints index from 1 to ${num_keypoints}, but got [${keypoint_index.join(',')}]`,
      )
    }
  }
  db.transaction(() => {
    box.no_keypoint = body.keypoints.length === 0
    if (body.keypoints.length == 0) {
      del(proxy.keypoint, { bounding_box_id })
      return
    }
    for (let keypoint of body.keypoints) {
      // delete duplicated keypoints
      filter(proxy.keypoint, { bounding_box_id, index: keypoint.index })
        .slice(1)
        .forEach(point => delete proxy.keypoint[point.id!])
      seedRow(
        proxy.keypoint,
        { bounding_box_id, index: keypoint.index },
        { x: keypoint.x, y: keypoint.y, visible: null },
      )
    }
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
    select_image: { all: () => select_image.all({ bounding_box: null }) },
  })
}
