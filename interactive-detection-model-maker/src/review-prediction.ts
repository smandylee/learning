import { Timer } from '@beenotung/tslib/timer'
import { db } from './db'
import 'yolo-helpers/dist/browser'
import { env } from './env'

let select_annotated_sample = db.prepare<
  void[],
  {
    id: number
    image: string
    class_name: string
    x: number
    y: number
    width: number
    height: number
    keypoints: any
  }
>(/* sql */ `
select
  bounding_box.id
, image.path as image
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
where person.group_type = 'val'
group by bounding_box.id
`)

let select_unannotated_sample = db.prepare<
  void[],
  {
    id: number
    image: string
    class_name: string
    x: number
    y: number
    width: number
    height: number
    keypoints: any
  }
>(/* sql */ `
select
  bounding_box.id
, image.path as image
, bounding_box.class_name
, bounding_box.x
, bounding_box.y
, bounding_box.width
, bounding_box.height
from image
left join bounding_box on bounding_box.image_id = image.id
inner join video on video.id = image.video_id
inner join person on person.id = video.person_id
where bounding_box.no_keypoint is null
`)

export async function getPredictionsForReview(options: {
  timer: Timer
  query: { type?: 'annotated' | 'unannotated' }
}) {
  let { timer, query } = options

  timer.next('load predictions for review')
  let samples =
    query.type == 'unannotated'
      ? select_unannotated_sample.all()
      : select_annotated_sample.all()
  for (let sample of samples) {
    if (sample.keypoints) {
      sample.keypoints = JSON.parse(sample.keypoints)
    }
  }

  return {
    samples,
    infer_box_width: env.INFER_BOUNDING_BOX_WIDTH_RATE,
    infer_box_height: env.INFER_BOUNDING_BOX_HEIGHT_RATE,
  }
}
