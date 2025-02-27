import { Timer } from '@beenotung/tslib'
import { object, array, id, number, string, ParseResult } from 'cast.ts'
import { db } from './db'
import { proxy } from './proxy'
import { del, filter } from 'better-sqlite3-proxy'

export function getClassNames() {
  let class_names = proxy.class.map(cls => cls.class_name)
  if (class_names.length === 0) {
    return ['not_present', 'present']
  }
  return class_names
}

export function getClasses(options: { timer: Timer }) {
  let classes = proxy.class
    .map(cls => ({
      id: cls.id,
      index: cls.index,
      class_name: cls.class_name,
      keypoints: filter(proxy.keypoint_template, { class_id: cls.id! }).map(
        point => ({
          id: point.id,
          index: point.index,
          flip_index: point.flip_index,
          name: point.keypoint_name,
          x: point.x,
          y: point.y,
        }),
      ),
    }))
    .sort((a, b) => a.index - b.index)

  if (classes.length === 0) {
    classes.push({
      id: 0,
      index: 0,
      class_name: 'not_present',
      keypoints: [],
    })
    classes.push({
      id: 0,
      index: 1,
      class_name: 'present',
      keypoints: [],
    })
  }

  return classes
}

export let postClassesParser = object({
  classes: array(
    object({
      id: number(),
      index: number(),
      class_name: string({ nonEmpty: true }),
      keypoints: array(
        object({
          id: number(),
          index: number(),
          flip_index: number(),
          name: string(),
          x: number(),
          y: number(),
        }),
      ),
    }),
  ),
})

export function postClasses(options: {
  timer: Timer
  body: ParseResult<typeof postClassesParser>
}) {
  let { timer, body } = options
  let new_classes = body.classes
  db.transaction(() => {
    // delete old classes
    for (let row of proxy.class) {
      let cls = new_classes.find(cls => cls.id === row.id)
      if (!cls) {
        del(proxy.keypoint_template, { class_id: row.id! })
        delete proxy.class[row.id!]
      }
    }

    // add or update classes
    for (let cls of new_classes) {
      let row = proxy.class[+cls.id]
      let class_id: number

      if (!row) {
        class_id = proxy.class.push({
          index: cls.index,
          class_name: cls.class_name,
        })
      } else {
        class_id = row.id!
        if (row.index !== cls.index) {
          row.index = cls.index
        }
        if (row.class_name !== cls.class_name) {
          row.class_name = cls.class_name
        }
      }

      // delete old keypoints
      let old_keypoints = filter(proxy.keypoint_template, { class_id })
      for (let row of old_keypoints) {
        let point = cls.keypoints.find(point => point.id === row.id)
        if (!point) {
          delete proxy.keypoint_template[row.id!]
        }
      }

      // add or update keypoints
      for (let point of cls.keypoints) {
        let row = proxy.keypoint_template[point.id]
        if (!row) {
          proxy.keypoint_template.push({
            class_id,
            index: point.index,
            flip_index: point.flip_index,
            x: point.x,
            y: point.y,
            keypoint_name: point.name,
          })
        } else {
          if (row.x !== point.x) {
            row.x = point.x
          }
          if (row.y !== point.y) {
            row.y = point.y
          }
          if (row.index !== point.index) {
            row.index = point.index
          }
          if (row.flip_index !== point.flip_index) {
            row.flip_index = point.flip_index
          }
          if (row.keypoint_name !== point.name) {
            row.keypoint_name = point.name
          }
        }
      }
    }
  })()
}
