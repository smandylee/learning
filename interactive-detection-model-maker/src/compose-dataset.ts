import { Timer } from '@beenotung/tslib/timer'
import { copyFileSync, existsSync, mkdirSync } from 'fs'
import { basename, extname, join } from 'path'
import { db } from './db'
import { saveTextFile } from './fs'
import { BoundingBox, proxy } from './proxy'
import { env } from './env'
import { filter, find, notNull, pick } from 'better-sqlite3-proxy'
import sharp from 'sharp'
import { writeFile } from 'fs/promises'
import { populateImage } from './sample-video-frame'

let dataset_dir = 'dataset'

function initDir(group: 'train' | 'val' | 'test') {
  mkdirSync(join(dataset_dir, group, 'images'), { recursive: true })
  mkdirSync(join(dataset_dir, group, 'labels'), { recursive: true })
}

// compose dataset in yolov8 format
export async function composeDataset(options: { timer: Timer }) {
  let { timer } = options

  let object_class = getObjectClass()
  let task = env.YOLO_TASK

  timer.next('compose dataset')

  initDir('test')
  initDir('val')
  initDir('train')

  let class_names = getClassNames()
  if (class_names.length == 0) {
    throw new Error('no class names setup')
  }

  // data.yaml
  function genDataYaml() {
    let data_yaml = `
train: ../train/images
val: ../val/images
test: ../test/images

nc: ${class_names.length} # Number of classes
names: ${toString(class_names)} # Class names

${task == 'pose' ? getKeypointDataYaml().trim() : ''}
`
    saveTextFile(join(dataset_dir, 'data.yaml'), data_yaml)
  }

  function getKeypointDataYaml() {
    let keypoints = checkedGetObjectClass().keypoints
    if (keypoints.length == 0) {
      throw new Error('no keypoints setup')
    }

    // kpt_shape: [number of keypoints, number of dims (2 for x,y or 3 for x,y,visible)]
    let num_keypoints = keypoints.length
    let num_dims = env.ANNOTATE_VISIBILITY ? 3 : 2

    /**
     * flip_idx: array of index starting from 0
     * if the keypoint should not be flipped, set it to the same index
     *
     * Example:
     *   0: nose      (no flip, keep it as 0)
     *   1: left eye  (flip into 2)
     *   2: right eye (flip into 1)
     *   flip_idx: [0, 2, 1]
     */
    let flip_idx = keypoints.map(
      row =>
        /** if the flip_index is not set, assume it is not flipped */
        (row.flip_index ?? row.index) +
        /** the index in database is starting from 1, we shift it for yolo v8 dataset format */
        -1,
    )

    return `
# Keypoints: ${toString(keypoints.map(keypoint => keypoint.name))}
kpt_shape: [${num_keypoints}, ${num_dims}]
flip_idx: ${toString(flip_idx)}
`
  }

  genDataYaml()

  // select annotated data
  let boxes = filter(proxy.bounding_box, { no_keypoint: notNull })

  // filter high-res samples
  if (env.SAMPLE_MIN_IMAGE_WIDTH) {
    boxes = boxes.filter(
      box => box.image!.video!.width! >= env.SAMPLE_MIN_IMAGE_WIDTH,
    )
  }

  // filter poor performing samples
  if (env.SAMPLE_CONFIDENCE_THRESHOLD < 1.0 || env.SAMPLE_IOU_THRESHOLD < 1.0) {
    boxes = boxes.filter(box => {
      let sample = find(proxy.sample_prediction, {
        model_name: env.SAMPLE_MODEL_NAME,
        image_id: box.image_id,
      })
      return (
        sample?.confidence! < env.SAMPLE_CONFIDENCE_THRESHOLD ||
        sample?.iou! < env.SAMPLE_IOU_THRESHOLD
      )
    })
  }

  let n = boxes.length
  timer.setEstimateProgress(n)

  let overflow_count = 0

  for (let bounding_box of boxes) {
    let image = bounding_box.image!
    let video = image.video!
    let person = video.person!
    let group = person.group_type!

    let image_path = image.path

    let image_filename = basename(image_path)
    let label_filename = image_filename.replace(extname(image_filename), '.txt')

    let dataset_image_file = join(dataset_dir, group, 'images', image_filename)
    let dataset_label_file = join(dataset_dir, group, 'labels', label_filename)

    if (!existsSync(dataset_image_file)) {
      let result = await setupImage(bounding_box)
      if (result == 'skip') {
        timer.tick()
        continue
      }
    }

    async function setupImage(bounding_box: BoundingBox) {
      if (!existsSync(image_path)) {
        await populateImage(image)
      }

      if (!env.AUTO_BOUND) {
        copyFileSync(image_path, dataset_image_file)
        return
      }

      let imageSharp = sharp(image_path)
      let rect = await imageSharp.metadata()
      if (!rect.width || !rect.height) {
        throw new Error('image size not found')
      }
      let width = rect.width * bounding_box.width
      let height = rect.height * bounding_box.height

      let x = rect.width * bounding_box.x
      let y = rect.height * bounding_box.y

      let left = x - width / 2
      let top = y - height / 2

      /* round for image cropping */
      left = Math.floor(left)
      top = Math.floor(top)
      width = Math.floor(width)
      height = Math.floor(height)

      // TODO adjust keypoint position after clipping crop box
      if (left + width >= rect.width) {
        // width = rect.width - left
        overflow_count++
        console.log()
        console.log(`[${overflow_count}] overflowing width`)
        return 'skip' as const
      }
      if (top + height >= rect.height) {
        // height = rect.height - top
        overflow_count++
        console.log()
        console.log(`[${overflow_count}] overflowing height`)
        return 'skip' as const
      }

      await imageSharp
        .extract({ left, top, width, height })
        .toFile(dataset_image_file)
        .catch(err => {
          console.error('Failed to extract image:', {
            file: dataset_image_file,
            extract: { left, top, width, height },
            meta: { width: rect.width, height: rect.height },
            bounding_box: {
              x: bounding_box.x,
              y: bounding_box.y,
              width: bounding_box.width,
              height: bounding_box.height,
            },
          })
          throw err
        })
    }

    if (!existsSync(dataset_label_file)) {
      let keypoints = pick(proxy.keypoint, ['x', 'y', 'index'], {
        bounding_box_id: bounding_box.id!,
      })
      keypoints.sort((a, b) => a.index - b.index)
      if (
        !bounding_box.no_keypoint &&
        object_class &&
        keypoints.length != object_class.keypoints.length
      ) {
        console.debug('')
        console.debug('keypoints length mismatch:', {
          class_name: object_class.class.name,
          image_path,
          keypoints: keypoints.length,
          no_keypoint: bounding_box.no_keypoint,
        })
        throw new Error(
          `keypoints length mismatch, expected ${object_class.keypoints.length}, got ${keypoints.length}`,
        )
      }

      /**
       * reference: https://docs.ultralytics.com/datasets/pose/
       *
       * Format with Dim = 2
       * <class-index> <center-x> <center-y> <width> <height> <px1> <py1> <px2> <py2> ... <pxn> <pyn>
       *
       * Format with Dim = 3
       * <class-index> <center-x> <center-y> <width> <height> <px1> <py1> <p1-visibility> <px2> <py2> <p2-visibility> <pxn> <pyn> <p2-visibility>
       *
       * class-index starts from 0.
       *
       * the coordinates are normalized to be 0..1
       */

      if (env.ANNOTATE_VISIBILITY) {
        throw new Error('not implemented annotate visibility')
      }

      // TODO: support multiple objects in each image

      // object detection or keypoint pose format
      let label_content = renderLabel(bounding_box)

      function adjustKeypointRelativeToBoundingBox(bounding_box: BoundingBox) {
        if (env.AUTO_BOUND) {
          // relative to the bounding box, as the image is cropped
          // the stored position is already relative to the bounding box
          return keypoints
        } else {
          // relative to the entire image, as the image is not cropped
          // convert from relative-to-box to relative-to-image coordinates
          return keypoints.map(point => ({
            x:
              bounding_box.x -
              bounding_box.width / 2 +
              point.x * bounding_box.width,
            y:
              bounding_box.y -
              bounding_box.height / 2 +
              point.y * bounding_box.height,
            index: point.index,
          }))
        }
      }

      function renderLabel(bounding_box: BoundingBox): string {
        if (env.AUTO_BOUND) {
          keypoints = adjustKeypointRelativeToBoundingBox(bounding_box)
        }
        if (task == 'pose' && keypoints.length == 0) {
          return ''
        }
        if (task == 'pose' && env.AUTO_BOUND) {
          let class_idx = 0

          let min_x = Math.min(...keypoints.map(point => point.x))
          let max_x = Math.max(...keypoints.map(point => point.x))

          let min_y = Math.min(...keypoints.map(point => point.y))
          let max_y = Math.max(...keypoints.map(point => point.y))

          let center_x = (min_x + max_x) / 2
          let center_y = (min_y + max_y) / 2

          let width = Math.min(
            1,
            env.INFER_BOUNDING_BOX_WIDTH_RATE + (max_x - min_x),
          )
          let height = Math.min(
            1,
            env.INFER_BOUNDING_BOX_HEIGHT_RATE + (max_y - min_y),
          )

          return `${class_idx} ${center_x} ${center_y} ${width} ${height} ${keypoints
            .map(point => `${point.x} ${point.y}`)
            .join(' ')}`
        }
        if (task == 'pose') {
          let class_idx = 0

          let box_x = bounding_box.x
          let box_y = bounding_box.y
          let box_w = bounding_box.width
          let box_h = bounding_box.height

          return `${class_idx} ${box_x} ${box_y} ${box_w} ${box_h} ${keypoints
            .map(point => `${point.x} ${point.y}`)
            .join(' ')}`
        }
        if (task == 'detect' && env.AUTO_BOUND) {
          return keypoints
            .map(keypoint => {
              let class_idx = keypoint.index
              let center_x = keypoint.x
              let center_y = keypoint.y
              let width = env.INFER_BOUNDING_BOX_WIDTH_RATE
              let height = env.INFER_BOUNDING_BOX_HEIGHT_RATE
              return `${class_idx} ${center_x} ${center_y} ${width} ${height}`
            })
            .join('\n')
        }
        if (task == 'detect') {
          let class_idx = class_names.indexOf(bounding_box.class_name)
          let { x, y, width, height } = bounding_box
          return `${class_idx} ${x} ${y} ${width} ${height}`
        }
        throw new Error(`unsupported task: "${task}"`)
      }

      await writeFile(dataset_label_file, label_content)
    }

    timer.tick()
  }
  return n
}

export type ObjectClass = {
  class: {
    id: number
    index: number
    name: string
  }
  keypoints: {
    id: number
    index: number
    flip_index: number
    name: string | null
  }[]
}

export function getObjectClass(): ObjectClass | null {
  for (let cls of proxy.class) {
    let keypoints = filter(proxy.keypoint_template, { class_id: cls.id! })
    if (keypoints.length != 0) {
      return {
        class: {
          id: cls.id!,
          index: cls.index,
          name: cls.class_name,
        },
        keypoints: keypoints
          .map(point => ({
            id: point.id!,
            index: point.index,
            flip_index: point.flip_index ?? point.index,
            name: point.keypoint_name,
          }))
          .sort((a, b) => a.index - b.index),
      }
    }
  }
  return null
}

export function checkedGetObjectClass(): ObjectClass {
  let object_class = getObjectClass()
  if (!object_class) {
    throw new Error('No class with keypoints found')
  }
  return object_class
}

let select_box_class_names = db
  .prepare<void[], string>(
    /* sql */ `
select class_name
from class
order by "index" asc
`,
  )
  .pluck()

function getClassNames(): string[] {
  let task = env.YOLO_TASK
  if (task == 'detect' && env.AUTO_BOUND) {
    let object_class = checkedGetObjectClass()
    return object_class.keypoints.map(point => {
      let name = point.name
      if (!name) {
        throw new Error(
          `keypoint.name is not set (box class: ${object_class.class.name}, keypoint index: ${point.index})`,
        )
      }
      return name
    })
  }
  if (task == 'detect' && !env.AUTO_BOUND) {
    return select_box_class_names.all()
  }
  if (task == 'pose') {
    let object_class = checkedGetObjectClass()
    return [object_class.class.name]
  }
  throw new Error(`unsupported task: "${task}"`)
}

function toString(data: unknown): string {
  if (Array.isArray(data)) {
    return '[' + data.map(toString).join(', ') + ']'
  }
  return JSON.stringify(data)
}
