import express, { ErrorRequestHandler, Request, Response } from 'express'
import { print } from 'listening-on'
import { upload } from './upload'
import { HttpError } from './error'
import { env } from './env'
import { proxy } from './proxy'
import path from 'path'
import { db, dbFile } from './db'
import { object, string } from 'cast.ts'

let app = express()
const publicPath = path.join(__dirname, '..', 'public')

app.use(express.static('public'))
app.use(express.json())
app.use(express.urlencoded({ extended: false }))

app.get('/', (req, res) => {
  res.sendFile(path.join(publicPath, 'videoSelection.html'))
})

app.post('/file', async (req, res, next) => {
  try {
    let { files, fields } = await upload(req)
    let file = files.file?.[0]
    if (!file) throw new Error('missing video file')
    let sampler = fields.sampler?.[0]
    if (!sampler) throw new Error('missing sampler')
    let action_id_string = fields.action_id?.[0]
    let action_id
    if (typeof action_id_string === 'string') {
      action_id = parseFloat(action_id_string)
      console.log('type of action_id_string: ', typeof action_id_string)
    } else {
      throw new Error('missing action id')
    }

    console.log('type of action_id: ', typeof action_id)
    if (!action_id) throw new HttpError(400, 'missing action id')
    proxy.sample.push({ filename: file.newFilename, sampler, action_id })
    res.json({})
    console.log('fields: ', fields)
    console.log('filename: ', file.newFilename)
    console.log('sampler: ', sampler)
  } catch (error) {
    next(error)
  }
})

app.use('/file', express.static('uploads'))

let select_video = db.prepare(/* sql */ `
select id, name, desc, video_file, cover_image
from action
order by "order" asc
`)

app.get('/action_name', (req, res) => {
  let id = req.query.id
  // FIXME avoid sql injection
  let quryString = ` select name from action where id = ${id}`
  let get_actionName = db.prepare(quryString)

  // console.log(get_actionName);

  let actionName = get_actionName.get()

  res.json({ actionName })
})

let select_done_action_id = db
  .prepare<{ sampler: string }, number>(
    /* sql */ `
select
  distinct action_id
from sample
where sampler = :sampler
`,
  )
  .pluck()

app.get('/action_status', (req, res) => {
  let input = object({
    query: object({ sampler: string() }),
  }).parse(req)

  let done_action_ids = select_done_action_id.all({
    sampler: input.query.sampler,
  })

  res.json({ done_action_ids })
})

app.get('/actions', (req, res) => {
  let actions = select_video.all()

  // let actions = proxy.action.map(action => ({
  //   id: action.id,
  //   name: action.name
  // }))

  res.json({ actions })
})

app.post('/error', (req, res) => {
  const { error, name, message, stack, device_id } = req.body
  console.log('req.body', req.body)
  let device_id_int = parseInt(device_id)

  let record_id = proxy.error.push({
    error,
    name,
    message,
    stack,
    device_id: device_id_int,
  })
  res.json({ record_id })
})

app.post('/device', (req, res) => {
  const { user_agent } = req.body
  console.log('user_agent: ', user_agent)
  let device_id = proxy.device.push({ user_agent })
  res.json({ device_id })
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
