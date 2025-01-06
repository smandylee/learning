import { db } from '../src/db'
import { proxy } from '../src/proxy'

function main() {
  // Check total images
  console.log('Total images:', proxy.image.length)

  // Check image annotations
  let unclassified = db
    .prepare(
      `
    select count(*) from image
    where id not in (select image_id from image_annotation)
  `,
    )
    .pluck()
    .get()
  console.log('Images without classification:', unclassified)

  // Check bounding boxes
  let noBoxes = db
    .prepare(
      `
    select count(*) from image
    where no_bounding_box is null
  `,
    )
    .pluck()
    .get()
  console.log('Images without bounding boxes:', noBoxes)

  // Check keypoints
  let noKeypoints = db
    .prepare(
      `
    select count(*) from bounding_box
    where no_keypoint is null
  `,
    )
    .pluck()
    .get()
  console.log('Bounding boxes without keypoints:', noKeypoints)
}

main()
