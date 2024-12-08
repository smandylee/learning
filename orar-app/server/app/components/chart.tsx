import { o } from '../jsx/jsx.js'
import { Script } from './script.js'

export let ChartScript = <script src="/npm/chart.js/dist/chart.umd.js"></script>

export function Chart(attrs: {
  canvas_id: string
  skip_canvas?: boolean
  dataset_labels: string
  data_labels: string[]
  data: number[]
  type?: 'line' | 'bar'
}) {
  let script = Script(/* javascript */ `
    (function(){
      const canvas_id = ${JSON.stringify(attrs.canvas_id)}
      const ctx = document.getElementById(canvas_id)
      if (!ctx) {
        console.error('Chart: no element found with id: ', canvas_id)
        console.error('Failed to find chart element:', { canvas_id })
        return
      }
      const dataset_labels = ${JSON.stringify(attrs.dataset_labels)}
      const data_labels = ${JSON.stringify(attrs.data_labels)}
      const data = ${JSON.stringify(attrs.data)}
      const chart = new Chart(ctx, {
        type: '${attrs.type || 'line'}',
        data: {
          labels: data_labels,
          datasets: [{
            label: dataset_labels,
            data,
            borderWidth: 1
          }]
        },
        options: {
          scales: {
            y: {
              beginAtZero: true
            }
          }
        }
      })
    })();
  `)
  return (
    <>
      {attrs.skip_canvas ? null : <canvas id={attrs.canvas_id} />}
      {script}
    </>
  )
}
