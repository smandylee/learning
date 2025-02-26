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
import { calcFileChecksum } from '../src/fs'

async function main() {
  let action_scores: { action_id: number; version: string }[] = [
    /* round 1 */
    /*
    { action_id: 2, version: 'v1' },
    { action_id: 3, version: 'v2' },
    { action_id: 3, version: 'v3' },
    { action_id: 4, version: 'v1' },
    { action_id: 4, version: 'v2' },
    { action_id: 5, version: 'v1' },
    { action_id: 5, version: 'v2' },
    { action_id: 6, version: 'v1' },
    { action_id: 7, version: 'v1' },
    { action_id: 7, version: 'v2' },
    { action_id: 12, version: 'v1' },
    { action_id: 12, version: 'v2' },
    */
    /* round 2 */
    // /*
    { action_id: 3, version: 'v4' },
    { action_id: 4, version: 'v4' },
    { action_id: 5, version: 'v4' },
    { action_id: 6, version: 'v4' },
    // { action_id: 7, version: 'v4' },
    // { action_id: 2, version: 'v4' },
    // { action_id: 12, version: 'v4' },
    // */
    /* round 3 */
    /*
    { action_id: 4, version: 'v5' },
    { action_id: 5, version: 'v5' },
    */
  ]
  for (let action_score of action_scores) {
    await upload(action_score)
  }
}

async function upload(args: { action_id: number; version: string }) {
  let { action_id, version } = args
  console.log('upload:', { action_id, version })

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

  let action_sample_scores = pick(
    proxy.action_sample_score,
    [
      'id',
      'action_sample_id',
      'score_min',
      'score_max',
      'score_min_file_id',
      'score_max_file_id',
      'frames',
      'fps',
      'is_final',
    ],
    { version },
  ).filter(score =>
    action_samples.find(sample => sample.id == score.action_sample_id),
  )
  let files = pick(proxy.file, ['id', 'filename', 'size'], {
    mimetype: 'image/jpeg',
    original_filename: 'snapshot.jpg',
  })
    .filter(file =>
      action_sample_scores.find(
        score =>
          score.score_max_file_id == file.id ||
          score.score_min_file_id == file.id,
      ),
    )
    .map(row => {
      let file = join('uploads/sample', row.filename)
      if (!existsSync(file)) {
        throw new Error('snapshot file not found: ' + JSON.stringify(file))
      }
      let checksum = calcFileChecksum(file)
      return { ...row, checksum }
    })

  let text = JSON.stringify({
    action_id,
    version,
    action_samples,
    action_sample_scores,
    files,
  })
  console.log('json.length:', text.length.toLocaleString())
  writeFileSync('res/upload-score.json', text)

  // check for new files: call importActionScores() API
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
  let src_list = missingFiles.map(filename => {
    let file = join('uploads/sample', filename)
    if (!existsSync(file)) {
      throw new Error('snapshot file not found: ' + JSON.stringify(file))
    }
    return JSON.stringify(file)
  })
  execSync(
    `rsync -SavLP ${src_list.join(' ')} orar:~/orar-recorder/uploads/sample/`,
    { stdio: 'inherit' },
  )

  // upload data: call importActionScores() API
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
