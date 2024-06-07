import express, { ErrorRequestHandler } from 'express'
import { print } from 'listening-on'
import { upload } from './upload'
import { HttpError } from './error'
import { env } from './env'
import { proxy } from './proxy'

let app = express()

app.use(express.static('public'))
app.use(express.json())
app.use(express.urlencoded({ extended: false }))

app.post('/file', async (req, res, next) => {
  try {
    let { files, fields } = await upload(req)
    let file = files.file?.[0]
    if (!file) throw new HttpError(400, 'missing video file')
    let sampler = fields.sampler?.[0]
    if (!sampler) throw new HttpError(400, 'missing sampler')
    // TODO proxy.file.push({ filename: file.newFilename, sampler })
    res.json({})
  } catch (error) {
    next(error)
  }
})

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

let port = env.PORT
app.listen(port, () => {
  print(port)
})
