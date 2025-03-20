import { proxySchema } from 'better-sqlite3-proxy'
import { db } from './db'

export type Person = {
  id?: null | number
  name: string
  group_type: null | ('train' | 'val' | 'test')
}

export type Action = {
  id?: null | number
  name: string
}

export type Video = {
  id?: null | number
  person_id: number
  person?: Person
  action_id: number
  action?: Action
  url: null | string
  original_path: null | string
  path: string
  size: null | number
  seconds: null | number
  width: null | number
  height: null | number
}

export type Image = {
  id?: null | number
  video_id: number
  video?: Video
  seconds: number
  path: string
  no_bounding_box: null | boolean
}

export type SamplePrediction = {
  id?: null | number
  model_name: string
  image_id: number
  image?: Image
  confidence: number
  iou: null | number
}

export type ImageAnnotation = {
  id?: null | number
  image_id: number
  image?: Image
  class_name: string
}

export type BoundingBox = {
  id?: null | number
  image_id: number
  image?: Image
  class_name: string
  x: number
  y: number
  width: number
  height: number
  no_keypoint: null | boolean
  inference_keypoints: null | string // json
}

export type Keypoint = {
  id?: null | number
  bounding_box_id: number
  bounding_box?: BoundingBox
  index: number
  x: number
  y: number
  visible: null | boolean
}

export type Class = {
  id?: null | number
  index: number
  class_name: string
}

export type KeypointTemplate = {
  id?: null | number
  class_id: number
  class?: Class
  index: number
  flip_index: null | number
  x: number
  y: number
  keypoint_name: null | string
}

export type DBProxy = {
  person: Person[]
  action: Action[]
  video: Video[]
  image: Image[]
  sample_prediction: SamplePrediction[]
  image_annotation: ImageAnnotation[]
  bounding_box: BoundingBox[]
  keypoint: Keypoint[]
  class: Class[]
  keypoint_template: KeypointTemplate[]
}

export let proxy = proxySchema<DBProxy>({
  db,
  tableFields: {
    person: [],
    action: [],
    video: [
      /* foreign references */
      ['person', { field: 'person_id', table: 'person' }],
      ['action', { field: 'action_id', table: 'action' }],
    ],
    image: [
      /* foreign references */
      ['video', { field: 'video_id', table: 'video' }],
    ],
    sample_prediction: [
      /* foreign references */
      ['image', { field: 'image_id', table: 'image' }],
    ],
    image_annotation: [
      /* foreign references */
      ['image', { field: 'image_id', table: 'image' }],
    ],
    bounding_box: [
      /* foreign references */
      ['image', { field: 'image_id', table: 'image' }],
    ],
    keypoint: [
      /* foreign references */
      ['bounding_box', { field: 'bounding_box_id', table: 'bounding_box' }],
    ],
    class: [],
    keypoint_template: [
      /* foreign references */
      ['class', { field: 'class_id', table: 'class' }],
    ],
  },
})
