import { Timer } from '@beenotung/tslib/timer'
import express from 'express'
import { env } from './env'

export function startServer(options: { timer: Timer }) {
  let { timer } = options

  timer.next('start WebUI server')

  let app = express()

  app.use(express.static('public'))

  let page = '/'

  let server = app.listen(env.PORT, () => {
    console.log('Server is running on port 3000')
  })

  function stop() {
    return new Promise<void>((resolve, reject) => {
      server.close(err => {
        if (err) {
          reject(err)
        } else {
          resolve()
        }
      })
    })
  }

  return { stop }
}
