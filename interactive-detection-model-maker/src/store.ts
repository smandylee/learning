import { del, filter, seedRow } from 'better-sqlite3-proxy'
import { db } from './db'
import { proxy } from './proxy'

let delete_image_annotation = db.prepare<{
  image_id: number
  class_name: string
}>(/* sql */ `
delete from image_annotation
where image_id = :image_id
  and class_name != :class_name
`)

// TODO support multi labels in a single image
export function saveImageAnnotation(args: {
  image_id: number
  class_name: string
}) {
  let { image_id, class_name } = args

  db.transaction(() => {
    delete_image_annotation.run({ image_id, class_name })
    seedRow(proxy.image_annotation, { image_id, class_name })

    for (let box of filter(proxy.bounding_box, { image_id })) {
      if (box.class_name == class_name) continue
      deleteBoundingBox({ bounding_box_id: box.id! })
    }
  })()
}

export function deleteBoundingBox(args: { bounding_box_id: number }) {
  let { bounding_box_id } = args
  db.transaction(() => {
    del(proxy.keypoint, { bounding_box_id })
    delete proxy.bounding_box[bounding_box_id]
  })()
}
