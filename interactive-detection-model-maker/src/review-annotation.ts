import { Timer } from '@beenotung/tslib/timer'
import { number, object, ParseResult } from 'cast.ts'
import { proxy } from './proxy'
import { filter, notNull, pick } from 'better-sqlite3-proxy'
import { env } from './env'

export function getAnnotationsForReview(options: { timer: Timer }) {
  let samples = filter(proxy.bounding_box, { no_keypoint: notNull }).map(
    bounding_box => {
      let [box] = pick(
        proxy.bounding_box,
        ['id', 'x', 'y', 'width', 'height', 'class_name'],
        { id: bounding_box.id },
      )
      let keypoints = pick(proxy.keypoint, ['x', 'y', 'index'], {
        bounding_box_id: bounding_box.id!,
      }).sort((a, b) => a.index - b.index)
      return {
        image: bounding_box.image!.path,
        bounding_box: box,
        keypoints,
      }
    },
  )
  // show close keypoints together, sort by x-y coordinate using Diagonal Sweep
  samples.sort((a, b) => {
    let ax = a.keypoints[0]?.x ?? Number.MAX_SAFE_INTEGER
    let ay = a.keypoints[0]?.y ?? Number.MAX_SAFE_INTEGER
    let bx = b.keypoints[0]?.x ?? Number.MAX_SAFE_INTEGER
    let by = b.keypoints[0]?.y ?? Number.MAX_SAFE_INTEGER
    let a_index = ax + ay
    let b_index = bx + by
    if (a_index != b_index) return a_index - b_index
    return ax - bx
  })
  return {
    samples,
    infer_box_width: env.INFER_BOUNDING_BOX_WIDTH_RATE,
    infer_box_height: env.INFER_BOUNDING_BOX_HEIGHT_RATE,
  }
}

export let postAnnotationReviewParser = object({
  image_id: number(),
  bounding_box: object({
    x: number(),
    y: number(),
    width: number(),
    height: number(),
  }),
})

export function postAnnotationReview(options: {
  timer: Timer
  body: ParseResult<typeof postAnnotationReviewParser>
}) {
  return {}
}
