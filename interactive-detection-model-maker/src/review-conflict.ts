import { Timer } from '@beenotung/tslib/timer'
import { db } from './db'
import { existsSync } from 'fs'
import { populateImage } from './sample-video-frame'
import { proxy } from './proxy'

let select_conflict = db.prepare<
  { num_keypoints: number },
  {
    image_id: number
    image_file: string
    bounding_boxes: string
  }
>(/* sql */ `
select
  image.id as image_id
, image.path as image_file
, count(*) as box_count
, json_group_array(json_object(
  'id', bounding_box.id
, 'class_name', bounding_box.class_name
, 'x', bounding_box.x
, 'y', bounding_box.y
, 'width', bounding_box.width
, 'height', bounding_box.height
, 'keypoints', (select json_group_array(json_object(
	  'index', keypoint."index"
	, 'x', keypoint.x
	, 'y', keypoint.y
	, 'visible', keypoint.visible
  )) from keypoint where bounding_box_id = bounding_box.id)
)) as bounding_boxes
from bounding_box
inner join image on image.id = bounding_box.image_id
 left join image_annotation on image_annotation.image_id = image.id
group by image.id
having count(bounding_box.id) > 1
    or (select count(*) from keypoint where bounding_box_id = bounding_box.id) > :num_keypoints
`)

export async function getConflict(options: { timer: Timer }) {
  let { timer } = options

  timer.next('load conflicting bounding boxes')

  let num_keypoints = proxy.keypoint_template.length

  let rows = select_conflict.all({ num_keypoints })
  timer.setEstimateProgress(rows.length)
  for (let row of rows) {
    if (!existsSync(row.image_file)) {
      await populateImage(proxy.image[row.image_id])
    }
    timer.tick()
  }

  return {
    images: rows.map(row => {
      return {
        image_id: row.image_id,
        image_url: '/' + row.image_file,
        bounding_boxes: JSON.parse(row.bounding_boxes || '[]'),
      }
    }),
  }
}
