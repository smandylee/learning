import express, { ErrorRequestHandler } from 'express'
import { print } from 'listening-on'
import { env } from './env'
import { HttpError } from './http.error'
import cors from 'cors'
import uploads from './uploads'
import { actionModule } from './modules/action'
import { deviceModule } from './modules/device'
import { samplerModule } from './modules/sampler'
import { authModule } from './modules/auth'
import { diskModule } from './modules/disk'
import { wordModule } from './modules/word'
import { sEMGModule } from './modules/sEMG'
import { wordReadingModule } from './modules/word-reading'
import { ddkModule } from './modules/ddk'

let app = express()

app.use(cors())
app.use(express.static('public'))
app.use('/file', express.static('uploads'))
app.use(
  '/npm/@mediapipe/tasks-vision',
  express.static('node_modules/@mediapipe/tasks-vision'),
)
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: false }))

app.use((req, res, next) => {
  console.log(req.method, req.url)
  next()
})

app.use(uploads.apiPrefix, uploads.router)
app.use(actionModule.apiPrefix, actionModule.router)
app.use(deviceModule.apiPrefix, deviceModule.router)
app.use(samplerModule.apiPrefix, samplerModule.router)
app.use(authModule.apiPrefix, authModule.router)
app.use(diskModule.apiPrefix, diskModule.router)
app.use(wordModule.apiPrefix, wordModule.router)
app.use(sEMGModule.apiPrefix, sEMGModule.router)
app.use(wordReadingModule.apiPrefix, wordReadingModule.router)
app.use(ddkModule.apiPrefix, ddkModule.router)

app.use((req, res, next) =>
  next(
    new HttpError(
      404,
      `route not found, method: ${req.method}, url: ${req.url}`,
    ),
  ),
)

let errorHandler: ErrorRequestHandler = (err: HttpError, req, res, next) => {
  if (!err.statusCode) console.error(err)
  res.status(err.statusCode || 500)
  let error = String(err).replace(/^(\w*)Error: /, '')
  if (req.headers.accept?.includes('application/json')) {
    res.json({ error })
  } else {
    res.end(error)
  }
}
app.use(errorHandler)

app.listen(env.PORT, () => {
  print(env.PORT)
})
