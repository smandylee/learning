import { Timer } from '@beenotung/tslib/timer'
import { db } from './db'
import 'yolo-helpers/dist/browser'
import { env } from './env'
import { existsSync } from 'fs'
import { populateImage } from './sample-video-frame'
import { proxy } from './proxy'
import { id, number, object, ParseResult, string } from 'cast.ts'
import { find } from 'better-sqlite3-proxy'

type Sample = {
  box_id: number | null
  image_id: number
  image_file: string
  confidence: number | null
  class_name: string
  x: number
  y: number
  width: number
  height: number
  keypoints?: any
}

let select_annotated_sample = db.prepare<
  { model_name: string },
  Sample
>(/* sql */ `
select
  bounding_box.id as box_id
, image.id as image_id
, image.path as image_file
, sample_confidence.confidence
, bounding_box.class_name
, bounding_box.x
, bounding_box.y
, bounding_box.width
, bounding_box.height
, json_group_array(json_object(
  'x', keypoint.x,
  'y', keypoint.y,
  'index', keypoint."index"
)) as keypoints
from bounding_box
inner join image on image.id = bounding_box.image_id
inner join video on video.id = image.video_id
inner join person on person.id = video.person_id
left join keypoint on keypoint.bounding_box_id = bounding_box.id
left join sample_confidence on sample_confidence.image_id = image.id and sample_confidence.model_name = :model_name
where person.group_type = 'val'
group by bounding_box.id
`)

let select_unannotated_sample = db.prepare<
  { model_name: string },
  Sample
>(/* sql */ `
select
  bounding_box.id as box_id
, image.id as image_id
, image.path as image_file
, sample_confidence.confidence
, bounding_box.class_name
, bounding_box.x
, bounding_box.y
, bounding_box.width
, bounding_box.height
from image
left join sample_confidence on sample_confidence.image_id = image.id and sample_confidence.model_name = :model_name
left join bounding_box on bounding_box.image_id = image.id
inner join video on video.id = image.video_id
inner join person on person.id = video.person_id
where bounding_box.no_keypoint is null
`)

export async function getPredictionsForReview(options: {
  timer: Timer
  query: { type?: 'annotated' | 'unannotated'; model_name: string }
}) {
  let { timer, query } = options

  timer.next('load predictions for review')
  let samples =
    query.type == 'unannotated'
      ? select_unannotated_sample.all({ model_name: query.model_name })
      : select_annotated_sample.all({ model_name: query.model_name })

  timer.setEstimateProgress(samples.length)
  for (let sample of samples) {
    if (!existsSync(sample.image_file)) {
      await populateImage(proxy.image[sample.image_id])
    }
    if (sample.keypoints) {
      sample.keypoints = JSON.parse(sample.keypoints)
    }
    timer.tick()
  }

  return {
    samples,
    infer_box_width: env.INFER_BOUNDING_BOX_WIDTH_RATE,
    infer_box_height: env.INFER_BOUNDING_BOX_HEIGHT_RATE,
    auto_bound: env.AUTO_BOUND,
  }
}

export let postPredictionParser = object({
  model_name: string(),
  image_id: id(),
  confidence: number(),
})
export async function postPrediction(options: {
  timer: Timer
  body: ParseResult<typeof postPredictionParser>
}) {
  let { timer, body } = options

  let image = proxy.image[body.image_id]
  if (!image) {
    throw new Error(`image not found: ${body.image_id}`)
  }
  let sample = find(proxy.sample_confidence, {
    model_name: body.model_name,
    image_id: body.image_id,
  })
  if (!sample) {
    proxy.sample_confidence.push({
      model_name: body.model_name,
      image_id: body.image_id,
      confidence: body.confidence,
    })
  } else if (sample.confidence != body.confidence) {
    sample.confidence = body.confidence
  }
}
