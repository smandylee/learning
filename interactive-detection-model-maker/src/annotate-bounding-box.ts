import { Timer } from '@beenotung/tslib/timer'
import { db } from './db'
import { waitForAnnotation } from './annotate-utils'
import type { WebUI } from './server'
import { nullable, ParseResult } from 'cast.ts'
import { array, number, string } from 'cast.ts'
import { object } from 'cast.ts'
import { count, del, filter, find, seedRow } from 'better-sqlite3-proxy'
import { proxy } from './proxy'
import { getClassNames } from './model-classes'
import { env } from './env'
import { populateImage } from './sample-video-frame'
import { existsSync } from 'fs'
import { saveImageAnnotation } from './store'

let select_image = db.prepare<
  void[],
  { id: number; image_file: string }
>(/* sql */ `
select
  image.id
, image.path as image_file
from image
where image.no_bounding_box is null
`)

export function hasBoundingBoxToBeAnnotated() {
  return select_image.all().length > 0
}

export async function getBoundingBoxAnnotation(options: {
  timer: Timer
  query: { image?: string }
}) {
  let class_names = getClassNames()
  let image_id = +options.query.image! || null
  let image = image_id
    ? proxy.image[image_id]
    : find(proxy.image, { no_bounding_box: null })
  if (!image) {
    throw new Error('no image for annotation')
  }
  let image_file = image.path
  if (!existsSync(image_file)) {
    await populateImage(image)
  }
  let image_url = '/' + image_file
  let image_classes = filter(proxy.image_annotation, {
    image_id: image.id!,
  }).map(row => row.class_name)
  return {
    class_names,
    image_url,
    image_classes,
    auto_bound: env.AUTO_BOUND,
  }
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
      inference_keypoints: nullable(
        array(
          object({
            x: number(),
            y: number(),
          }),
        ),
      ),
    }),
  ),
})

export function postBoundingBoxAnnotation(options: {
  timer: Timer
  body: ParseResult<typeof postBoundingBoxAnnotationParser>
}): { bounding_box_id: number | null } {
  let { timer, body } = options
  let image = find(proxy.image, { path: body.image_path })
  if (!image) {
    throw new Error('image not found')
  }
  let image_id = image.id!
  // TODO support multi bounding boxes in a single image
  if (body.bounding_boxes.length > 1) {
    throw new Error('multi bounding boxes not supported')
  }
  // also auto annotate the class to image
  return db.transaction(() => {
    // has bounding box
    for (let box of body.bounding_boxes) {
      // only set image.no_bounding_box if it is null
      if (image.no_bounding_box != false) {
        image.no_bounding_box = false
      }
      saveImageAnnotation({ image_id, class_name: box.class_name })
      // merge duplicated bounding boxes
      let keypoints = filter(proxy.bounding_box, { image_id })
        .slice(1)
        .flatMap(box => {
          let points = filter(proxy.keypoint, { bounding_box_id: box.id! }).map(
            keypoint => {
              let point = {
                index: keypoint.index,
                x: keypoint.x,
                y: keypoint.y,
                visible: keypoint.visible,
              }
              delete proxy.keypoint[keypoint.id!]
              return point
            },
          )
          delete proxy.bounding_box[box.id!]
          return points
        })
      let bounding_box_id = seedRow(
        proxy.bounding_box,
        { image_id },
        {
          class_name: box.class_name,
          x: box.x,
          y: box.y,
          width: box.width,
          height: box.height,
          no_keypoint: null,
          inference_keypoints: box.inference_keypoints?.length
            ? JSON.stringify(box.inference_keypoints)
            : null,
        },
      )
      for (let keypoint of keypoints) {
        proxy.keypoint.push({
          bounding_box_id,
          index: keypoint.index,
          x: keypoint.x,
          y: keypoint.y,
          visible: keypoint.visible,
        })
      }
      return { bounding_box_id }
    }

    // no bounding box
    let class_name = 'not_present'
    if (!count(proxy.class, { class_name })) {
      throw new Error('class "not_present" not found')
    }
    saveImageAnnotation({ image_id, class_name })
    if (image.no_bounding_box != true) {
      image.no_bounding_box = true
    }

    return { bounding_box_id: null }
  })()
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
