import * as tf from '@tensorflow/tfjs'
import { detectBox } from 'yolo-helpers/dist/browser'

tf.setBackend('webgl')

let fpsNode = document.getElementById('fps')!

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

let video = document.createElement('video')
document.body.appendChild(video)

log({ tf })

async function main() {
  let url = '/saved_models/yolo11n-pose_web_model/model.json'
  // let url = '/saved_models/best_web_model/model.json'
  url = '/saved_models/tongue_models/tongue_detector/v1.7/model.json'
  console.time('load model')
  let model = await tf.loadGraphModel(url)
  console.timeEnd('load model')
  log({ model })

  let stream = await navigator.mediaDevices.getUserMedia({
    video: true,
  })
  video.srcObject = stream
  video.play()

  for (;;) {
    if (video.videoWidth) {
      break
    }
    await new Promise(resolve => requestAnimationFrame(resolve))
  }
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight

  let fps_average = 0
  for (;;) {
    // console.time('predict')
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    let start = Date.now()
    let results = await detectBox({
      tf,
      model,
      pixels: canvas,
      num_classes: 1,
    })
    let end = Date.now()
    let time = end - start
    let fps = 1000 / time
    fps_average = (fps_average || fps) * 0.9 + fps * 0.1
    fpsNode.textContent = fps_average.toFixed(2)
    // log({ results })
    // console.timeEnd('predict')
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
