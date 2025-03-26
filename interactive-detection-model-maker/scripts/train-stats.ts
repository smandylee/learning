import { read_csv_file_sync } from '@beenotung/tslib'

// e.g. 'jaw-box-model-v1.9-80'
let model_name = process.argv[2]
if (!model_name) {
  console.error('Error: missing model name in argument')
  process.exit(1)
}

let file = `res/models/${model_name}/results.csv`

let rows = Array.from(read_csv_file_sync(file))

let first = rows[0]
let last = rows[rows.length - 1]

let seconds = +last.time
let minutes = (seconds / 60).toFixed(1)
let hours = (seconds / 3600).toFixed(1)
console.log(
  `  - ${last.epoch} epochs completed in ${hours} hours (${minutes} minutes)`,
)
console.log(`  - epoch: ${first.epoch}, box_loss: ${first['train/box_loss']}`)
console.log(`  - epoch: ${last.epoch}, box_loss: ${last['train/box_loss']}`)
