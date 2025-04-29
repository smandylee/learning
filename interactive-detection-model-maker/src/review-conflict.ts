import { Timer } from '@beenotung/tslib/timer'
import { db } from './db'
import { existsSync } from 'fs'
import { populateImage } from './sample-video-frame'
import { proxy } from './proxy'
import { pick } from 'better-sqlite3-proxy'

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

  // check for flipped keypoints
  let keypoint_template = pick(proxy.keypoint_template, [
    'x',
    'y',
    'index',
    'flip_index',
  ])
  if (
    keypoint_template.length > 1 &&
    keypoint_template.some(point => point.flip_index)
  ) {
    for (let box of proxy.bounding_box) {
      let keypoints = pick(proxy.keypoint, ['index', 'x', 'y', 'visible'], {
        bounding_box_id: box.id!,
      })
      let normal_distance = 0
      let reverse_distance = 0
      for (let keypoint of keypoints) {
        let normal_template = keypoint_template.find(
          template => template.index == keypoint.index,
        )
        let reverse_template = keypoint_template.find(
          template => template.flip_index == keypoint.index,
        )
        if (normal_template && reverse_template) {
          normal_distance += calc_distance(keypoint, normal_template)
          reverse_distance += calc_distance(keypoint, reverse_template)
        }
      }
      if (normal_distance > reverse_distance) {
        rows.push({
          image_id: box.image_id,
          image_file: box.image!.path,
          bounding_boxes: JSON.stringify([
            {
              id: box.id,
              class_name: box.class_name,
              x: box.x,
              y: box.y,
              width: box.width,
              height: box.height,
              keypoints,
            },
          ]),
        })
      }
    }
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

function calc_distance(
  a: { x: number; y: number },
  b: { x: number; y: number },
) {
  let dx = a.x - b.x
  let dy = a.y - b.y
  return Math.sqrt(dx * dx + dy * dy)
}
