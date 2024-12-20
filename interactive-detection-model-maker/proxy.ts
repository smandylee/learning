import { proxySchema } from 'better-sqlite3-proxy'
import { db } from './db'

export type Person = {
  id?: null | number
  name: string
  group: null | ('train' | 'val' | 'test')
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
  filename: string
  duration: null | number
}

export type Image = {
  id?: null | number
  video_id: number
  video?: Video
  timestamp: number
  filename: string
}

export type BoundingBox = {
  id?: null | number
  image_id: number
  image?: Image
  x: number
  y: number
  width: number
  height: number
}

export type Keypoint = {
  id?: null | number
  bounding_box_id: number
  bounding_box?: BoundingBox
  index: number
}

export type DBProxy = {
  person: Person[]
  action: Action[]
  video: Video[]
  image: Image[]
  bounding_box: BoundingBox[]
  keypoint: Keypoint[]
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
    bounding_box: [
      /* foreign references */
      ['image', { field: 'image_id', table: 'image' }],
    ],
    keypoint: [
      /* foreign references */
      ['bounding_box', { field: 'bounding_box_id', table: 'bounding_box' }],
    ],
  },
})
