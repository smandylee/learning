import * as tf from '@tensorflow/tfjs'

tf.setBackend('webgl')

let canvas = document.querySelector('canvas')!
let context = canvas.getContext('2d')!
let img = document.querySelector('img')!

let fontSize = 12
context.font = `${fontSize}px Arial`
context.fillStyle = 'cyan'

canvas.width = 640
canvas.height = 640

// downloaded from 'https://pose-responsive-theme.myshopify.com/cdn/shop/collections/pose-ecommerce-responsive-men-women-fashion-shop-shopify-theme-collection-image-1-themetidy_1024x1024.jpg'
img.src = 'pose.jpg'
img.onload = () => {
  context.drawImage(img, 0, 0, 640, 640)
}

log({ tf })

async function main() {
  let url = '/saved_models/yolo11n-pose_web_model/model.json'
  // let url = '/saved_models/best_web_model/model.json'
  console.time('load model')
  let model = await tf.loadGraphModel(url)
  console.timeEnd('load model')
  log({ model })

  let output = tf.tidy(() => {
    console.time('load image')
    let input = tf.browser.fromPixels(canvas).expandDims(0).div(255.0)
    console.timeEnd('load image')
    log({ input })

    console.time('predict')
    let output = model.predict(input) as tf.Tensor
    console.timeEnd('predict')
    log({ output })

    return output
  })

  console.time('sync output array')
  // array of 1,56,8400
  let predictions = output.arraySync() as number[][][]
  console.timeEnd('sync output array')
  log({ predictions })

  for (let prediction of predictions) {
    // base model of yolo11n-pose
    let num_classes = 1
    let num_keypoints = 17

    // testing head / eye model
    // let num_classes = 2
    // let num_keypoints = 2

    let length = 4 + num_classes + num_keypoints * 3
    if (prediction.length !== length) {
      throw new Error(
        `Invalid prediction length, expect ${length}, got ${prediction.length}`,
      )
    }
    let maxScoreIndex = -1
    let maxScore = -Number.MAX_VALUE
    for (let i = 0; i < prediction[0].length; i++) {
      let score = prediction[4][i]
      if (score < 0.5) {
        continue
      }
      if (score > maxScore) {
        maxScore = score
        maxScoreIndex = i
      }
    }

    if (maxScoreIndex === -1) {
      // No valid prediction found
      continue
    }

    let box_center_x = prediction[0][maxScoreIndex]
    let box_center_y = prediction[1][maxScoreIndex]
    let box_width = prediction[2][maxScoreIndex]
    let box_height = prediction[3][maxScoreIndex]
    let box_score = prediction[4][maxScoreIndex]

    rect({
      center_x: box_center_x,
      center_y: box_center_y,
      width: box_width,
      height: box_height,
      score: box_score,
      color: 'red',
      line_width: 5,
    })

    for (let offset = 5; offset < length; offset += 3) {
      let keypoint_x = prediction[offset + 0][maxScoreIndex]
      let keypoint_y = prediction[offset + 1][maxScoreIndex]
      let keypoint_score = prediction[offset + 2][maxScoreIndex]
      rect({
        center_x: keypoint_x,
        center_y: keypoint_y,
        width: 5,
        height: 5,
        score: keypoint_score,
        color: 'cyan',
        line_width: 3,
      })
    }
  }
}

main().catch(e => console.error(e))

function log(object: object) {
  console.log(object)
  Object.assign(window, object)
}

function rect(args: {
  center_x: number
  center_y: number
  width: number
  height: number
  score: number
  color: string
  line_width: number
}) {
  let { center_x, center_y, width, height, score, color, line_width } = args

  let left = center_x - width / 2
  let top = center_y - height / 2

  context.strokeStyle = color
  context.lineWidth = line_width
  context.strokeRect(left, top, width, height)

  let spacing = line_width + fontSize / 2
  let text = score.toFixed(2)
  if (top >= spacing) {
    context.fillText(text, left, top - spacing)
  } else {
    context.fillText(text, left + spacing, top + spacing)
  }
}
