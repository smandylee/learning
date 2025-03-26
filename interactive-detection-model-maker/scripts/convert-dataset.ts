import { readdirSync, readFileSync, writeFileSync } from 'fs'
import { env } from '../src/env'
import { join } from 'path'

/**
 * convert keypoint dataset to bounding box dataset
 */
function scanLabelFile(file: string) {
  let text = readFileSync(file, 'utf-8').trim()
  let parts = text.split(' ')
  if (parts.length !== 1 + 4 + 2) {
    return
  }

  let [class_idx, box_x, box_y, box_w, box_h, point_x, point_y] = parts
  if (!(+box_x == 0.5 && +box_y == 0.5 && +box_w == 1.0 && +box_h == 1.0)) {
    return
  }

  let center_x = point_x
  let center_y = point_y
  let width = env.INFER_BOUNDING_BOX_WIDTH_RATE
  let height = env.INFER_BOUNDING_BOX_HEIGHT_RATE

  let line = `${class_idx} ${center_x} ${center_y} ${width} ${height}`

  writeFileSync(file, line)

  console.log('updated label file:', file)
}

function scanDatasetDir(dir: string) {
  scanLabelDir(join(dir, 'test', 'labels'))
  scanLabelDir(join(dir, 'train', 'labels'))
  scanLabelDir(join(dir, 'val', 'labels'))
}

function scanLabelDir(dir: string) {
  for (let filename of readdirSync(dir)) {
    scanLabelFile(join(dir, filename))
  }
}

scanDatasetDir('res/tongue-boundingbox-low-res/dataset')
