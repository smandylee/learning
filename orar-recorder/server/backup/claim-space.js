#! /usr/bin/env node
// delete backup that are more close to other versions

let fs = require('fs')
let { csv_to_table_text } = require('@beenotung/tslib/csv')

let files = fs
  .readdirSync('.')
  .filter(
    filename => filename.length == 'backup-20250218-052520.sqlite3'.length,
  )
  .filter(filename => filename.startsWith('backup-'))
  .filter(filename => filename.endsWith('.sqlite3'))
  .map(filename => {
    let parts = filename.split('-')
    let y = parts[1].slice(0, 4)
    let m = parts[1].slice(4, 6)
    let d = parts[1].slice(6, 8)
    let H = parts[2].slice(0, 2)
    let M = parts[2].slice(2, 4)
    let S = parts[2].slice(4, 6)
    let timestamp = `${y}-${m}-${d} ${H}:${M}:${S}`
    let time = new Date(timestamp).getTime()
    return { filename, time, timestamp }
  })

function calc(i) {
  let prev = calc_prev(i)
  let next = calc_next(i)
  if (!prev) return next
  if (!next) return prev
  return Math.min(prev, next)
}

function calc_prev(i) {
  return files[i].time - files[i - 1]?.time
}

function calc_next(i) {
  return files[i + 1]?.time - files[i].time
}

files.forEach((file, i) => {
  file.index = i
  file.score = calc(i) / 1000
  let stat = fs.statSync(file.filename)
  let size = stat.size / 1024 / 1024
  file.size = size.toFixed(1) + 'MB'
})

let sorted = files.slice().sort((a, b) => a.score - b.score)

// let file = sorted[0]
// console.log({ files, file, sorted })

let rows = [['min_distance', 'filename', 'size']]

sorted.forEach(file => {
  rows.push([file.score.toString(), file.filename, file.size])
})

console.log(csv_to_table_text(rows, { markdown: true }))

sorted.forEach((file, i) => {
  console.log(
    `# rm ${file.filename} # i: ${i}, score: ${file.score}, size: ${file.size}`,
  )
})
