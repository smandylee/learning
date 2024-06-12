import express, { ErrorRequestHandler } from 'express';
import { print } from 'listening-on';
import { upload } from './upload';
import { HttpError } from './error';
import { env } from './env';
import { proxy } from './proxy';
import path from 'path';
import { db, dbFile } from './db';

let app = express();
const publicPath = path.join(__dirname, '..', 'public');

app.use(express.static('public'));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.get('/', (req, res) => {
  res.sendFile(path.join(publicPath, 'videoSelection.html'));
});

app.post('/file', async (req, res, next) => {
  try {
    let { files, fields } = await upload(req);
    let file = files.file?.[0];
    if (!file) throw new HttpError(400, 'missing video file');
    let sampler = fields.sampler?.[0];
    if (!sampler) throw new HttpError(400, 'missing sampler');
    // TODO proxy.file.push({ filename: file.newFilename, sampler })
    res.json({});
    console.log('filename: ', file.newFilename);
    console.log('sampler: ', sampler);
  } catch (error) {
    next(error);
  }
});

app.use('/file', express.static('uploads'));

let select_video = db.prepare(/* sql */ `
select id, name, desc, video_file, cover_image
from action
order by "order" asc
`);

app.get('/action_name', (req, res) => {
  let id = req.query.id;
  let quryString = ` select name from action where id = ${id}`;
  let get_actionName = db.prepare(quryString);

  console.log(get_actionName);

  let actionName = get_actionName.get();

  res.json({ actionName });
});

app.get('/actions', (req, res) => {
  let actions = select_video.all();

  // let actions = proxy.action.map(action => ({
  //   id: action.id,
  //   name: action.name
  // }))

  res.json({ actions });
});

app.use((req, res, next) => next(new HttpError(404, `route not found, method: ${req.method}, url: ${req.url}`)));

let errorHandler: ErrorRequestHandler = (err: HttpError, req, res, next) => {
  if (!err.statusCode) console.error(err);
  res.status(err.statusCode || 500);
  let error = String(err).replace(/^(\w*)Error: /, '');
  if (req.headers.accept?.includes('application/json')) {
    res.json({ error });
  } else {
    res.end(error);
  }
};
app.use(errorHandler);

let port = env.PORT;
app.listen(port, () => {
  print(port);
});
