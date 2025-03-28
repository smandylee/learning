import { fetch, Agent } from 'undici'
import { filter, find, notNull, pick } from 'better-sqlite3-proxy'
import { proxy } from '../src/proxy'
import { existsSync, writeFileSync } from 'fs'
import { join } from 'path'
import { renameFile } from '../src/fs'
import { env } from '../src/env'
import { array, id, object, string } from 'cast.ts'
import { execSync } from 'child_process'
import { startTimer } from '@beenotung/tslib'
import { calcFileChecksum } from '../src/fs'
import { db } from '../src/db'

async function main() {
  let action_scores = [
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
    { action_name: 'Open jaw wide', version: 'v5' },
    { action_name: 'Lip retraction', version: 'v4' },
    { action_name: 'Tongue Left', version: 't4' },
    { action_name: 'Tongue Right', version: 't4' },
    { action_name: 'Tongue Up', version: 't4' },
    { action_name: 'Tongue Down', version: 't4' },
  ].map(({ action_name, version }) => {
    let action = find(proxy.action, { name: action_name })
    if (!action) {
      throw new Error('Action not found, name: ' + action_name)
    }
    return {
      action_id: action.id!,
      action_name,
      version,
    }
  })
  for (let action_score of action_scores) {
    await upload(action_score)
  }
}

let select_action_sample = db.prepare<
  { action_id: number; version: string },
  { id: number; filename: string }
>(/* sql */ `
select action_sample.id, file.filename
from action_sample
-- skip aborted action sample without video
inner join file on file.id = action_sample.file_id
where action_id = :action_id
-- skip samples not scanned
  and action_sample.id in (
    select action_sample_id from action_sample_score where action_sample_id = action_sample.id and version = :version
    union
    select action_sample_id from action_sample_no_score where action_sample_id = action_sample.id and version = :version
  )
`)

async function upload(args: {
  action_id: number
  action_name: string
  version: string
}) {
  let { action_id, action_name, version } = args
  console.log('upload:', { action_id, action_name, version })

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

  /* select samples that are scanned */
  let action_samples = select_action_sample
    .all({ action_id: args.action_id, version: args.version })
    .filter(
      sample =>
        /* check filename to distinguish local testing sample */
        remote_samples.find(remote => remote.id == sample.id)?.filename ==
        sample.filename,
    )

  let action_sample_no_scores = pick(
    proxy.action_sample_no_score,
    [
      // 'id',
      'action_sample_id',
      'frames',
      'fps',
    ],
    { version },
  ).filter(score =>
    action_samples.find(sample => sample.id == score.action_sample_id),
  )

  let action_sample_scores = pick(
    proxy.action_sample_score,
    [
      // 'id',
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
    action_sample_no_scores,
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
