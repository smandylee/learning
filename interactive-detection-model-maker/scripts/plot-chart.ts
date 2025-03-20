import { createCanvas } from 'canvas'
import { db } from '../src/db'
import { writeFileSync } from 'fs'

// e.g. 'jaw-box-model'
let model_family = process.argv[2]
let group_type: GroupType = (process.argv[3] as GroupType) || 'all'

if (!model_family) {
  console.error('Error: missing model_family in argument')
  process.exit(1)
}

let select_data = db.prepare<
  {
    model_name: string
    group_type: 'all' | 'train' | 'val' | 'test'
  },
  { confidence: number; iou: number }
>(/* sql */ `
select confidence, iou
from image
inner join sample_prediction
   on image_id = image.id
  and model_name = :model_name
inner join video on video.id = video_id
inner join person on person.id = person_id
where iou is not null
  and (:group_type = 'all' or group_type = :group_type)
`)

export type GroupType = 'all' | 'train' | 'val' | 'test'

export function plot_chart(options: {
  model_family: string
  model_name: string
  group_type: GroupType
}) {
  let { model_family, model_name, group_type } = options

  let data = select_data.all({
    model_name,
    group_type,
  })

  let confidence = data.map(row => row.confidence)
  let iou = data.map(row => row.iou)

  plot(confidence, 'confidence')
  plot(iou, 'iou')

  function plot(data: number[], name: string) {
    let bucket_count = Math.sqrt(data.length)
    let step = 1 / bucket_count
    let counts: number[] = []
    for (let i = 0; i < bucket_count; i++) {
      let min = i * step
      let max = min + step
      let count = data.filter(value => min <= value && value < max).length
      counts.push(count)
    }
    let max = Math.max(...counts)

    let canvas_width = 600
    let canvas_height = 300
    let canvas = createCanvas(canvas_width, canvas_height)
    let context = canvas.getContext('2d')

    context.fillStyle = 'white'
    context.fillRect(0, 0, canvas_width, canvas_height)

    context.font = '12px Arial'

    function writeText(text: string, x: number, y: number) {
      let rect = context.measureText(text)
      let height = rect.emHeightAscent
      // let width = rect.actualBoundingBoxRight
      // let left = x - width / 2
      // let bottom = y + height / 2
      // context.fillText(text, left, bottom)
      let dx = x + height / 2
      let dy = y
      let deg = -Math.PI / 2
      context.translate(dx, dy)
      context.rotate(deg)
      context.textAlign = 'center'
      context.fillText(text, 0, 0)
      context.rotate(-deg)
      context.translate(-dx, -dy)
    }

    let margin_top = 30
    let margin_left = 30
    let margin_right = 30
    let margin_bottom = 30

    let chart_width = canvas_width - margin_left - margin_right
    let chart_height = canvas_height - margin_top - margin_bottom

    let text_margin = 4

    let line_interval = 1 / 5
    let number_height = context.measureText('0123456789').emHeightAscent
    for (let i = 0; i < 1; i += line_interval) {
      let y = margin_top + i * chart_height
      context.fillStyle = '#cccccc'
      context.fillRect(margin_left, y, chart_width, 1)
      let text = ((1 - i) * max).toFixed(0)
      let bottom = y + number_height / 2
      context.textAlign = 'right'
      context.fillStyle = 'black'
      context.fillText(text, margin_left - text_margin, bottom)
    }
    context.fillText(
      '0',
      margin_left - text_margin,
      margin_top + chart_height + number_height / 2,
    )

    let bar_width = chart_width / counts.length
    let bar_margin = data.length > 1000 ? 1 : 2
    for (let i = 0; i < counts.length; i++) {
      let bar_height = (counts[i] / max) * chart_height
      let left = i * bar_width + margin_left
      let top = chart_height - bar_height + margin_top
      context.fillStyle = '#4285F4'
      context.fillRect(
        left + bar_margin,
        top,
        bar_width - bar_margin * 2,
        bar_height,
      )
      context.fillStyle = 'black'
      context.fillRect(left, canvas_height - margin_bottom, bar_width, 1)
      writeText((i * step).toFixed(2), left, canvas_height - margin_bottom / 2)
    }
    writeText(
      '1.00',
      counts.length * bar_width + margin_left,
      canvas_height - margin_bottom / 2,
    )

    context.font = '18px Arial'
    context.textAlign = 'center'
    let text = `Histogram of ${model_name} ${name}`
    let rect = context.measureText(text)
    let text_height = rect.emHeightAscent
    context.fillText(
      text,
      canvas_width / 2,
      (margin_top - text_margin + text_height) / 2,
    )

    let buffer = canvas.toBuffer()
    let file = `res/models/${model_family}-${model_name}/${name}.png`
    writeFileSync(file, buffer)
  }
}

let select_model_name = db
  .prepare<void[], string>(
    /* sql */ `
select distinct model_name
from sample_prediction
`,
  )
  .pluck()

select_model_name.all().forEach(model_name => {
  plot_chart({
    model_family,
    model_name,
    group_type,
  })
})

// plot_chart({
//   model_family,
//   model_name: 'v1.8-100',
//   group_type,
// })
