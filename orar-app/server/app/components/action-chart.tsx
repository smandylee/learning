import { average, max, min } from '@beenotung/tslib/array.js'
import { d2 } from 'cast.ts'
import { TimezoneDate } from 'timezone-date.ts'
import { proxy } from '../../../db/proxy.js'
import { o } from '../jsx/jsx.js'
import { Chart } from './chart.js'
import { mapArray } from './fragment.js'
import { Locale } from './locale.js'
import { filter, notNull } from 'better-sqlite3-proxy'
import Style from './style.js'

let style = Style(/* css */ `
.score--table {
  width: 100%;
  border-collapse: collapse;
}
.score--table th, .score--table td {
  padding: 0.25rem;
  border: 1px solid #ccc;
  text-align: center;
}
`)

// TODO calc standard-score
export function ActionChart(attrs: {
  service_user_id: number
  action_id: number
  width?: number
  height?: number
}) {
  let { service_user_id, action_id } = attrs

  let labels: string[] = []
  let scores: number[][] = []
  let rows = filter(proxy.action_perform, {
    score: notNull,
    service_user_id,
    action_id,
  })
    .map(row => ({
      score: row.score!,
      submit_time: row.submit_time,
    }))
    .sort((a, b) => a.submit_time - b.submit_time)
  for (let row of rows) {
    let date = new TimezoneDate(row.submit_time)
    date.timezone = +8
    // let y = date.getFullYear()
    let m = d2(date.getMonth() + 1)
    let d = d2(date.getDate())
    let label = `${m}-${d}`
    if (label === labels[labels.length - 1]) {
      // same day
      scores[scores.length - 1].push(row.score)
    } else {
      // new day
      labels.push(label)
      scores.push([row.score])
    }
  }
  if (labels.length === 1) {
    labels = []
    scores = []
    for (let row of rows) {
      let date = new TimezoneDate(row.submit_time)
      date.timezone = +8
      // let y = date.getFullYear()
      let m = d2(date.getMonth() + 1)
      let d = d2(date.getDate())
      let label = `${m}-${d}`
      labels.push(label)
      scores.push([row.score])
    }
  }
  let day_count = labels.length
  let perform_count = scores.map(scores => scores.length)
  let max_scores = scores.map(scores => max(scores)!)
  let min_scores = scores.map(scores => min(scores)!)
  let avg_scores = scores.map(scores => average(scores)!)
  return (
    <>
      {style}
      <p class="training-chart--desc">
        <Locale
          en={`Total ${day_count} days of training`}
          zh_hk={`總共 ${day_count} 天訓練`}
          zh_cn={`总共 ${day_count} 天训练`}
        />
      </p>
      <Chart
        canvas_id={`action_${action_id}_chart`}
        width={attrs.width}
        height={attrs.height}
        type="bar"
        data_labels={labels}
        datasets={[
          { label: 'max', data: max_scores },
          { label: 'min', data: min_scores, hidden: true },
          { label: 'avg', data: avg_scores, hidden: true },
          { label: 'count', data: perform_count, hidden: true },
        ]}
      />
      <details>
        <summary>
          <Locale en="Details" zh_hk="詳情" zh_cn="详情" />
        </summary>
        <table class="score--table">
          <thead>
            <tr>
              <th>
                <Locale en="Date" zh_hk="日期" zh_cn="日期" />
              </th>
              <th>#</th>
              <th>
                <Locale en="Max" zh_hk="最高" zh_cn="最高" />
              </th>
              <th>
                <Locale en="Min" zh_hk="最低" zh_cn="最低" />
              </th>
              <th>
                <Locale en="Avg" zh_hk="平均" zh_cn="平均" />
              </th>
            </tr>
          </thead>
          <tbody>
            {mapArray(labels, (label, index) => {
              return (
                <tr>
                  <td>{label}</td>
                  <td>{perform_count[index]}</td>
                  <td>{max_scores[index].toFixed(3)}</td>
                  <td>{min_scores[index].toFixed(3)}</td>
                  <td>{avg_scores[index].toFixed(3)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </details>
    </>
  )
}
