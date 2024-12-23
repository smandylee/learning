import { Timer } from '@beenotung/tslib'
import { object, array, id, number, string } from 'cast.ts'
import { db } from './db'
import { proxy } from './proxy'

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
      num_keypoints: cls.num_keypoints,
    }))
    .sort((a, b) => a.index - b.index)

  if (classes.length === 0) {
    classes.push({
      id: 1,
      index: 1,
      class_name: 'not_present',
      num_keypoints: 0,
    })
    classes.push({
      id: 2,
      index: 2,
      class_name: 'present',
      num_keypoints: 3,
    })
  }

  return classes
}

export let postClassesParser = object({
  classes: array(
    object({
      id: id(),
      index: number(),
      class_name: string({ nonEmpty: true }),
      num_keypoints: number(),
    }),
  ),
})

export function postClasses(options: {
  timer: Timer
  body: {
    classes: {
      id: number
      index: number
      class_name: string
      num_keypoints: number
    }[]
  }
}) {
  let { timer, body } = options
  let new_classes = body.classes
  db.transaction(() => {
    // delete old classes
    for (let row of proxy.class) {
      let cls = new_classes.find(cls => cls.id === row.id)
      if (!cls) {
        delete proxy.class[row.id!]
      }
    }

    // add or update classes
    for (let cls of new_classes) {
      let row = proxy.class[cls.id]
      if (!row) {
        proxy.class.push({
          id: cls.id,
          index: cls.index,
          class_name: cls.class_name,
          num_keypoints: cls.num_keypoints,
        })
        continue
      }
      if (row.index !== cls.index) {
        row.index = cls.index
      }
      if (row.class_name !== cls.class_name) {
        row.class_name = cls.class_name
      }
      if (row.num_keypoints !== cls.num_keypoints) {
        row.num_keypoints = cls.num_keypoints
      }
    }
  })()
}
