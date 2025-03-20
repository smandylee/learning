import { filter } from 'better-sqlite3-proxy'
import { proxy } from '../src/proxy'
import { database_json_file } from '../src/db'
import { saveJSONFile } from '../src/fs'

let persons = proxy.person.map(person => {
  return {
    name: person.name,
    group_type: person.group_type,
  }
})

let actions = proxy.action.map(action => {
  return {
    name: action.name,
  }
})

let classes = proxy.class.map(class_ => {
  return {
    index: class_.index,
    name: class_.class_name,
    keypoint_templates: filter(proxy.keypoint_template, {
      class_id: class_.id!,
    }).map(keypoint_template => {
      return {
        index: keypoint_template.index,
        flip_index: keypoint_template.flip_index,
        x: keypoint_template.x,
        y: keypoint_template.y,
        name: keypoint_template.keypoint_name,
      }
    }),
  }
})

let videos = proxy.video.map(video => {
  return {
    person: video.person!.name,
    action: video.action!.name,
    url: video.url,
    original_path: video.original_path,
    path: video.path,
    size: video.size,
    seconds: video.seconds,
    width: video.width,
    height: video.height,
    images: filter(proxy.image, { video_id: video.id! }).map(image => {
      return {
        seconds: image.seconds,
        path: image.path,
        no_bounding_box: image.no_bounding_box,
        class_names: filter(proxy.image_annotation, {
          image_id: image.id!,
        }).map(row => row.class_name),
        bounding_boxes: filter(proxy.bounding_box, { image_id: image.id! }).map(
          bounding_box => {
            return {
              class_name: bounding_box.class_name,
              x: bounding_box.x,
              y: bounding_box.y,
              width: bounding_box.width,
              height: bounding_box.height,
              no_keypoint: bounding_box.no_keypoint,
              inference_keypoints: bounding_box.inference_keypoints,
              keypoints: filter(proxy.keypoint, {
                bounding_box_id: bounding_box.id!,
              }).map(keypoint => {
                return {
                  index: keypoint.index,
                  x: keypoint.x,
                  y: keypoint.y,
                  visible: keypoint.visible,
                }
              }),
            }
          },
        ),
      }
    }),
  }
})

let database = {
  persons,
  actions,
  classes,
  videos,
}

export type Database = typeof database

saveJSONFile(database_json_file, database, { verbose: true })
