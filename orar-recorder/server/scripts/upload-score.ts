import { fetch, Agent } from 'undici'
import { filter, notNull, pick } from 'better-sqlite3-proxy'
import { proxy } from '../src/proxy'
import { existsSync, writeFileSync } from 'fs'
import { join } from 'path'
import { renameFile } from '../src/uploads'
import { env } from '../src/env'
import { array, id, object, string } from 'cast.ts'
import { execSync } from 'child_process'
import { startTimer } from '@beenotung/tslib'

async function main() {
  let recorder_action_ids = [3, 4, 5, 6, 7, 2, 12]
  for (let action_id of recorder_action_ids) {
    await upload(action_id)
  }
}

async function upload(action_id: number) {
  console.log('upload:', { action_id })

  /* only include action sample appearing in the server */
  // call getActionSamples() API
  let res = await fetch(
    `${env.REMOTE_ORIGIN}/api/actions/${action_id}/samples/id`,
    {
      headers: {
        'X-ADMIN-PASSWORD': env.ADMIN_PASSWORD,
      },
    },
  )
  let json = await res.json()
  if (!res.ok) {
    console.error(json)
    throw new Error(res.statusText || `status ${res.status}`)
  }
  let { samples: remote_samples } = object({
    samples: array(object({ id: id(), filename: string() })),
  }).parse(json)

  let action_samples = filter(proxy.action_sample, {
    action_id,
    /* skip aborted action sample without video */
    file_id: notNull,
  })
    .filter(
      sample =>
        /* check filename to distinguish local testing sample */
        remote_samples.find(remote => remote.id == sample.id)?.filename ==
        sample.file?.filename,
    )
    .map(sample => ({
      id: sample.id!,
      no_score: sample.no_score,
      frames: sample.frames,
      fps: sample.fps,
      filename: sample.file!.filename,
    }))
  /* skip samples not scanned */
  {
    let missing = action_samples.filter(row => !row.frames)
    if (missing.length > 0) {
      console.log('missing:', missing.length, 'samples')
      action_samples = action_samples.filter(row => row.frames)
    }
  }

  let action_sample_scores = pick(proxy.action_sample_score, [
    'id',
    'action_sample_id',
    'version',
    'score_min',
    'score_max',
    'score_min_file_id',
    'score_max_file_id',
    'frames',
    'fps',
    'is_final',
  ]).filter(score =>
    action_samples.find(sample => sample.id == score.action_sample_id),
  )
  let files = pick(proxy.file, ['id', 'filename', 'size'], {
    mimetype: 'image/jpeg',
    original_filename: 'snapshot.jpg',
  }).filter(file =>
    action_sample_scores.find(
      score =>
        score.score_max_file_id == file.id ||
        score.score_min_file_id == file.id,
    ),
  )
  let file_paths = files.map(file => {
    let path = join('uploads/sample', file.filename)
    if (!existsSync(path)) {
      throw new Error('snapshot file not found: ' + JSON.stringify(path))
    }
    return path
  })

  let text = JSON.stringify({
    action_samples,
    action_sample_scores,
    files,
  })
  console.log('json.length:', text.length.toLocaleString())
  writeFileSync('res/upload-score.json', text)

  // call importActionScores() API
  res = await fetch(`${env.REMOTE_ORIGIN}/api/actions/samples/score`, {
    method: 'POST',
    headers: {
      'X-ADMIN-PASSWORD': env.ADMIN_PASSWORD,
      'Content-Type': 'application/json',
    },
    body: text,
  })
  json = await res.json()
  if (!res.ok) {
    console.error(json)
    throw new Error(res.statusText || `status ${res.status}`)
  }
  let { missingFiles } = object({
    missingFiles: array(string()),
  }).parse(json)
  console.log('missingFiles:', missingFiles.length)

  if (missingFiles.length == 0) {
    return
  }

  // upload files
  // let timer = startTimer('upload missing files')
  // timer.setEstimateProgress(missingFiles.length)
  let src_list = []
  for (let filename of missingFiles) {
    let file = join('uploads/sample', filename)
    if (!existsSync(file)) {
      throw new Error('snapshot file not found: ' + JSON.stringify(file))
    }
    let src = JSON.stringify(join('uploads/sample', filename))
    let dest = JSON.stringify(`orar:~/orar-recorder/uploads/sample/${filename}`)
    src_list.push(src)
    // execSync(`rsync -SavLP ${src} ${dest}`)
    // timer.tick()
  }
  // timer.end()
  if (src_list.length > 0) {
    execSync(
      `rsync -SavLP ${src_list.join(' ')} orar:~/orar-recorder/uploads/sample/`,
    )
  }

  // upload data
  res = await fetch(`${env.REMOTE_ORIGIN}/api/actions/samples/score`, {
    method: 'POST',
    headers: {
      'X-ADMIN-PASSWORD': env.ADMIN_PASSWORD,
      'Content-Type': 'application/json',
    },
    body: text,
    dispatcher: new Agent({ connectTimeout: 1000 * 30 }),
  })
  json = await res.json()
  if (!res.ok) {
    console.error(json)
    throw new Error(res.statusText || `status ${res.status}`)
  }
  console.log('further missing?:', (json as any).missingFiles?.length)
}

main()
  .then(() => process.exit(0))
  .catch(e => {
    console.error(e)
    process.exit(1)
  })

function addVersionSuffix() {
  for (let score of proxy.action_sample_score) {
    if (!score.score_min_file!.filename.endsWith(`-${score.version}-min.jpg`)) {
      let src = score.score_min_file!.filename
      let dest = src.replace('-min.jpg', `-${score.version}-min.jpg`)
      renameFile(proxy.file[score.score_min_file_id!], 'uploads/sample', dest)
    }
    if (!score.score_max_file!.filename.endsWith(`-${score.version}-max.jpg`)) {
      let src = score.score_max_file!.filename
      let dest = src.replace('-max.jpg', `-${score.version}-max.jpg`)
      renameFile(proxy.file[score.score_max_file_id!], 'uploads/sample', dest)
    }
  }
}
// addVersionSuffix()
