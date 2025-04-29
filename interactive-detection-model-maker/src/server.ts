import { Timer } from '@beenotung/tslib/timer'
import express, { Request, Router } from 'express'
import { env } from './env'
import { Server } from 'http'
import { print } from 'listening-on'
import {
  getImageAnnotation,
  postImageAnnotation,
  postImageAnnotationParser,
} from './annotate-image'
import { Parser } from 'cast.ts'
import { getBoundingBoxAnnotation } from './annotate-bounding-box'
import { postBoundingBoxAnnotationParser } from './annotate-bounding-box'
import { getKeypointsAnnotation } from './annotate-keypoints'
import { postKeypointsAnnotationParser } from './annotate-keypoints'
import { postKeypointsAnnotation } from './annotate-keypoints'
import { postBoundingBoxAnnotation } from './annotate-bounding-box'
import { getClasses, postClassesParser, postClasses } from './model-classes'
import { getAnnotationsForReview } from './review-annotation'
import { join, resolve } from 'path'
import {
  getPredictionsForReview,
  postPrediction,
  postPredictionParser,
} from './review-prediction'
import { getConflict } from './review-conflict'
import { getModelUrl } from './model'

export type Page =
  | 'index'
  | 'annotate-image'
  | 'annotate-bounding-box'
  | 'annotate-keypoints'

export type WebUI = {
  app: Router
  changePage(page: Page): void
  stop(): Promise<void>
}

export async function startServer(options: { timer: Timer }): Promise<WebUI> {
  let { timer } = options

  timer.next('start WebUI server')

  let app = express()

  app.use((req, res, next) => {
    if (env.SECRET == 'skip') {
      next()
      return
    }
    let cookie = req.headers['cookie']
    let secret = cookie?.match(/SECRET=([\w-]+)/)?.[1]
    if (secret != env.SECRET) {
      let file = resolve(join('public', 'access.html'))
      res.sendFile(file)
    } else {
      next()
    }
  })

  app.use(express.static('public'))
  app.use('/images', express.static('images'))
  app.use('/videos', express.static('videos'))
  app.use(express.json())

  let page: Page = 'index'
  app.get('/', (req, res) => {
    res.redirect('/' + page + '.html')
  })
  function changePage(name: Page) {
    page = name
  }

  function defGet(url: string, loader: (req: Request) => any) {
    app.get(url, async (req, res) => {
      try {
        let json = await loader(req)
        res.json(json)
      } catch (error) {
        res.status((error as any)?.status || 500)
        res.json({ error: String(error).replace(/^Error: /, '') })
      }
    })
  }

  function defPost<T>(
    url: string,
    parser: Parser<T>,
    handler: (body: T) => any,
  ) {
    app.post(url, async (req, res) => {
      try {
        let body = parser.parse(req.body)
        let json = (await handler(body)) || {}
        res.json(json)
      } catch (error) {
        console.error(error)
        res.json({ error: String(error).replace(/^Error: /, '') })
      }
    })
  }

  defGet('/model-classes', () => getClasses({ timer }))
  defPost('/model-classes', postClassesParser, body =>
    postClasses({ timer, body }),
  )

  defGet('/annotate-image', () => getImageAnnotation({ timer }))
  defPost('/annotate-image', postImageAnnotationParser, body =>
    postImageAnnotation({ timer, body }),
  )

  defGet('/annotate-bounding-box', req =>
    getBoundingBoxAnnotation({ timer, query: req.query }),
  )
  defPost('/annotate-bounding-box', postBoundingBoxAnnotationParser, body =>
    postBoundingBoxAnnotation({ timer, body }),
  )

  defGet('/annotate-keypoints', req =>
    getKeypointsAnnotation({ timer, query: req.query }),
  )
  defPost('/annotate-keypoints', postKeypointsAnnotationParser, body =>
    postKeypointsAnnotation({ timer, body }),
  )

  defGet('/annotations/review', () => getAnnotationsForReview({ timer }))

  defGet('/predictions/review', req =>
    getPredictionsForReview({ timer, query: req.query }),
  )
  defPost('/predictions/result', postPredictionParser, body =>
    postPrediction({ timer, body }),
  )

  defGet('/conflict/review', () => getConflict({ timer }))

  defGet('/model-url', () => getModelUrl())

  let server = await new Promise<Server>((resolve, reject) => {
    let server = app
      .listen(env.PORT, () => {
        console.log()
        print(env.PORT)
        resolve(server)
      })
      .on('error', reject)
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

  return {
    app,
    changePage,
    stop,
  }
}
