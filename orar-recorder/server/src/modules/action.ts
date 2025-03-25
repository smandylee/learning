import {
  array,
  id,
  int,
  object,
  string,
  boolean,
  nullable,
  float,
  number,
} from 'cast.ts'
import { defModule } from '../api'
import { proxy } from '../proxy'
import { db } from '../db'
import { HttpError } from '../http.error'
import {
  count,
  del,
  filter,
  find,
  notNull,
  pick,
  seedRow,
  update,
} from 'better-sqlite3-proxy'
import { existsSync, mkdirSync, statSync } from 'fs'
import { extname, join } from 'path'
import { env } from '../env'
import httpStatus from 'http-status'
import { YEAR } from '@beenotung/tslib/time'
import { average, binArrayBy, max, median, min } from '@beenotung/tslib/array'
import { convertFile } from 'ffmpeg-progress'
import { renameFile } from '../uploads'
import { writeFile } from 'fs/promises'
import { download_file } from '@beenotung/tslib/download-file'
import { getFinalSamples, groupFinalSamples } from '../final-video'
import { TaskQueue } from '@beenotung/tslib/task/task-queue'
import { calcFileChecksum } from '../fs'
import { getVideoPath } from '../sample'
import { format_time_code } from '@beenotung/tslib'

export let actionModule = defModule({ name: 'action' })
let { defAPI } = actionModule

let select_video = db.prepare<
  void[],
  {
    id: number
    name: string
    desc: string
    filename: string | null
    voice_only: boolean
    order: number
    duration: number
    category: string | null
  }
>(/* sql */ `
select
  action.id
, action.name
, action.desc
, file.filename
, action.voice_only
, action.\`order\`
, action.duration
, action_category.name as category
from action
left join file on action.file_id = file.id
left join action_category on action.action_category_id = action_category.id
where action.\`order\` > 0
order by action.\`order\` asc
`)

defAPI('GET', '/actions', {
  name: 'getActions',
  inputParser: object({}),
  outputParser: object({
    actions: array(
      object({
        id: id(),
        name: string(),
        desc: string(),
        filename: nullable(string()),
        category: nullable(string()),
        duration: number(),
        voice_only: boolean(),
        order: float(),
      }),
    ),
  }),
  jwt: true,
  fn(input) {
    let actions = select_video.all()
    for (let action of actions) {
      action.voice_only = !!action.voice_only
    }
    return { actions }
  },
})

let select_max_action_order = db
  .prepare<void[], number>(
    /* sql */ `
select ifnull(max(\`order\`),0) from action
`,
  )
  .pluck()

defAPI('POST', '/actions/add', {
  name: 'addNewAction',
  jwt: true,
  role: 'admin',
  inputParser: object({}),
  outputParser: object({
    action_id: id(),
    name: string(),
    order: float(),
  }),
  fn(input) {
    let order = Math.floor(+select_max_action_order.get()!) + 1
    let index = order
    while (find(proxy.action, { name: 'action ' + index })) {
      index++
    }
    let action_id = proxy.action.push({
      action_category_id: null,
      name: 'action ' + index,
      desc: '',
      file_id: null,
      cover_image: null,
      voice_only: null,
      duration: null,
      order,
      score_average: null,
      score_standard_deviation: null,
    })
    return {
      action_id,
      name: 'action ' + index,
      order,
    }
  },
})

// TODO allow replace video file
defAPI('POST', '/actions/:action_id/update', {
  name: 'updateAction',
  inputParser: object({
    params: object({ action_id: id() }),
    body: object({
      name: string(),
      desc: string(),
      voice_only: boolean(),
      duration: number(),
      file_id: nullable(id()),
      order: float(),
    }),
  }),
  outputParser: object({}),
  jwt: true,
  role: 'admin',
  fn(input) {
    let action = proxy.action[input.params.action_id]
    if (!action) throw new HttpError(404, 'action not found')

    action.name = input.body.name
    action.desc = input.body.desc
    action.duration = input.body.duration
    action.voice_only = input.body.voice_only
    action.order = input.body.order
    if (input.body.file_id) {
      action.file_id = input.body.file_id
    }

    return {}
  },
})

defAPI('DELETE', '/actions/:action_id', {
  name: 'deleteAction',
  inputParser: object({
    params: object({ action_id: id() }),
  }),
  outputParser: object({}),
  jwt: true,
  role: 'admin',
  fn(input) {
    proxy.action[input.params.action_id].order = -1
    return {}
  },
})

let select_action_records = db.prepare<
  { sampler_code: string; device_id: number },
  { action_id: number; records: string }
>(/* sql */ `
select
  action_sample.action_id
, json_group_array(
    json_object(
      'record_id', action_sample.id,
      'filename', file.filename,
      'remark', action_sample.remark,
      'upload_time', action_sample.upload_time,
      'mark_final_time', action_sample.mark_final_time
    )
  ) as records
from action_sample
 left join file on file.id = action_sample.file_id
inner join sampler on sampler.id = action_sample.sampler_id
inner join device on device.id = action_sample.device_id
where sampler.code = :sampler_code
  and (
    -- check if the current device is uploader of this action_sample
    device.id = :device_id 
    -- check if the current device is admin
    or (select count(*) from device where device.id = :device_id and device.admin_time is not null) >= 1
  )
group by action_id
`)

defAPI('GET', '/actions/completed', {
  name: 'getCompletedActionIds',
  inputParser: object({
    query: object({
      sampler_code: string(),
    }),
  }),
  outputParser: object({
    completed_actions: array(
      object({
        action_id: id(),
        records: array(
          object({
            record_id: id(),
            filename: nullable(string()),
            remark: nullable(string()),
            upload_time: int(),
            mark_final_time: nullable(int()),
          }),
        ),
      }),
    ),
  }),
  jwt: true,
  fn(input, jwt) {
    let rows = select_action_records.all({
      sampler_code: input.query.sampler_code,
      device_id: jwt.id,
    })
    return {
      completed_actions: rows.map(row => ({
        action_id: row.action_id,
        records: JSON.parse(row.records),
      })),
    }
  },
})

defAPI('POST', '/actions/sample', {
  name: 'submitActionSample',
  inputParser: object({
    body: object({
      file_id: id(),
      sampler_code: string(),
      action_id: id(),
    }),
  }),
  jwt: true,
  fn(input, jwt) {
    let sampler = find(proxy.sampler, { code: input.body.sampler_code })
    if (!sampler) throw new HttpError(404, 'sampler not found')

    proxy.action_sample.push({
      device_id: jwt.id,
      file_id: input.body.file_id,
      sampler_id: sampler.id!,
      action_id: input.body.action_id,
      remark: null,
      upload_time: Date.now(),
      mark_final_time: null,
      z_score: null,
      wrong_video_time: null,
    })
    return {}
  },
})

defAPI('POST', '/actions/abort', {
  name: 'submitActionAbort',
  inputParser: object({
    body: object({
      sampler_code: string(),
      action_id: id(),
    }),
  }),
  outputParser: object({
    record_id: id(),
    abort_time: int(),
  }),
  jwt: true,
  fn(input, jwt) {
    let sampler = find(proxy.sampler, { code: input.body.sampler_code })
    if (!sampler) throw new HttpError(404, 'sampler not found')

    let abort_time = Date.now()

    let record_id = db.transaction(() => {
      update(
        proxy.action_sample,
        {
          sampler_id: sampler.id!,
          action_id: input.body.action_id,
          mark_final_time: notNull,
        },
        { mark_final_time: null },
      )
      del(proxy.action_sample, {
        action_id: input.body.action_id,
        sampler_id: sampler.id!,
        file_id: null,
      })
      return proxy.action_sample.push({
        device_id: jwt.id,
        file_id: null,
        sampler_id: sampler.id!,
        action_id: input.body.action_id,
        remark: null,
        upload_time: abort_time,
        mark_final_time: abort_time,
        z_score: null,
        wrong_video_time: null,
      })
    })()

    return { record_id, abort_time }
  },
})

defAPI('PATCH', '/actions/:record_id/remark', {
  name: 'updateActionSampleRemark',
  inputParser: object({
    params: object({ record_id: id() }),
    body: object({ remark: string() }),
  }),
  jwt: true,
  // role: 'admin',
  fn(input) {
    let row = proxy.action_sample[input.params.record_id]
    if (!row) throw new HttpError(404, 'record not found')
    row.remark = input.body.remark
    return {}
  },
})

defAPI('PATCH', '/actions/:record_id/final', {
  name: 'markActionSampleFinal',
  inputParser: object({ params: object({ record_id: id() }) }),
  jwt: true,
  // role: 'admin',
  fn(input) {
    let row = proxy.action_sample[input.params.record_id]
    if (!row) throw new HttpError(404, 'record not found')
    db.transaction(() => {
      del(proxy.action_sample, {
        action_id: row.action_id,
        sampler_id: row.sampler_id,
        file_id: null,
      })
      update(
        proxy.action_sample,
        {
          action_id: row.action_id,
          sampler_id: row.sampler_id,
          mark_final_time: notNull,
        },
        { mark_final_time: null },
      )
      row.mark_final_time = Date.now()
    })()
    return {}
  },
})

let select_action_sample_without_volume = db
  .prepare<{ action_id: number }, string>(
    /* sql */ `
select
  file.filename
from file
where volume is null
  and id in (
    select file_id from action_sample
    where action_id = :action_id
  )
`,
  )
  .pluck()

defAPI('GET', '/actions/audio-without-volume', {
  name: 'getAudioWithoutVolume',
  inputParser: object({
    query: object({
      action_id: id(),
    }),
  }),
  outputParser: object({
    filenames: array(string()),
  }),
  jwt: true,
  role: 'admin',
  fn(input) {
    let filenames = select_action_sample_without_volume.all({
      action_id: input.query.action_id,
    })
    return {
      filenames,
    }
  },
})

defAPI('POST', '/actions/:filename/audio-stats', {
  name: 'saveAudioStats',
  inputParser: object({
    params: object({ filename: string() }),
    body: object({
      sample_rate: int(),
      volume: float(),
    }),
  }),
  outputParser: object({}),
  jwt: true,
  role: 'admin',
  fn(input) {
    let row = find(proxy.file, { filename: input.params.filename })
    if (!row) throw new HttpError(404, 'file not found')
    row.sample_rate = input.body.sample_rate
    row.volume = input.body.volume
    return {}
  },
})

defAPI('GET', '/actions/audio-stats', {
  name: 'getAudioStats',
  inputParser: object({
    query: object({
      filename: string(),
    }),
  }),
  outputParser: object({
    sample_rate: int(),
    volume: float(),
  }),
  jwt: true,
  role: 'admin',
  fn(input) {
    let row = find(proxy.file, { filename: input.query.filename })
    if (!row) throw new HttpError(404, 'file not found')
    return {
      sample_rate: row.sample_rate!,
      volume: row.volume!,
    }
  },
})

/* don't use this for face-at-rest */
let select_action_for_analysis = db.prepare<
  { action_id: number },
  {
    action_sample_id: number
    sampler_id: number
    file_id: null | number
    mark_final_time: null | number
  }
>(/* sql */ `
select
  action_sample.id as action_sample_id
, action_sample.sampler_id
, action_sample.file_id
, action_sample.mark_final_time
from action_sample
left join file on file.id = action_sample.file_id
inner join sampler_demographic on sampler_demographic.id = action_sample.sampler_id
where action_sample.action_id = :action_id
  and sampler_demographic.inclusion_in_main_study = 'yes'
`)

let select_jaw_action_for_analysis = db.prepare<
  { action_id: number },
  { action_sample_id: number; filename: string }
>(/* sql */ `
select
  action_sample.id as action_sample_id
, file.filename
from action_sample
inner join sampler on sampler.id = action_sample.sampler_id
inner join sampler_demographic on sampler_demographic.id = sampler.id
inner join file on file.id = action_sample.file_id
where sampler_demographic.date_of_birth is not null
  and action_sample.action_id = :action_id
  and action_sample.id not in (
    select action_sample_id from action_sample_score
    where version = 'reverse'
  )
`)

let select_action_with_score = db.prepare<
  { checker: string },
  {
    id: number
    name: string
    version: string
    has_score: number
    max: number
    min: number
    action_score_accuracy_rated: number
    action_score_accuracy_unrated: number
    face_landmark_accuracy_rated: number
    face_landmark_accuracy_unrated: number
    wrong: number
  }
>(/* sql */ `
select
  action.id
, action.name
, action_sample_score.version
, count(action_sample_score.id) as has_score
, max(score_max) as max
, min(score_max) as min
, sum(case when action_score_accuracy is not null or wrong_video_time is not null then 1 else 0 end) as action_score_accuracy_rated
, sum(case when action_score_accuracy is null and wrong_video_time is null then 1 else 0 end) as action_score_accuracy_unrated
, sum(case when face_landmark_accuracy is not null then 1 else 0 end) as face_landmark_accuracy_rated
, sum(case when face_landmark_accuracy is null then 1 else 0 end) as face_landmark_accuracy_unrated
, sum(case when wrong_video_time is not null then 1 else 0 end) as wrong
from action_sample_score
left join action_sample_score_check on action_sample_score.id = action_sample_score_id and checker = :checker
inner join action_sample on action_sample.id = action_sample_id
inner join action on action.id = action_sample.action_id
inner join sampler_demographic on sampler_demographic.id = action_sample.sampler_id
where sampler_demographic.inclusion_in_main_study = 'yes'
group by action.id, action_sample_score.version
`)

let count_no_score_action_sample = db
  .prepare<{ action_id: number; version: string }, number>(
    /* sql */ `
select count(*)
from action_sample_no_score
inner join action_sample on action_sample.id = action_sample_no_score.action_sample_id
where action_sample.action_id = :action_id
  and action_sample_no_score.version = :version
`,
  )
  .pluck()

defAPI('GET', '/actions/with-score', {
  name: 'getActionsWithScore',
  inputParser: object({
    query: object({
      checker: string(),
    }),
  }),
  outputParser: object({
    actions: array(
      object({
        id: id(),
        name: string(),
        version: string(),
        has_score: int(),
        no_score: int(),
        pending: int(),
        max: number(),
        min: number(),
        action_score_checked: int(),
        action_score_unchecked: int(),
        face_landmark_checked: int(),
        face_landmark_unchecked: int(),
      }),
    ),
  }),
  jwt: true,
  role: 'admin',
  fn(input) {
    let actions = select_action_with_score
      .all({
        checker: input.query.checker,
      })
      .map(row => {
        let {
          has_score,
          wrong,
          action_score_accuracy_rated,
          action_score_accuracy_unrated,
          face_landmark_accuracy_rated,
          face_landmark_accuracy_unrated,
          ...rest
        } = row

        let samples = select_action_for_analysis.all({ action_id: row.id })
        let groups = groupFinalSamples(samples)
        samples = []
        for (let group of groups) {
          let final_sample = getFinalSamples(group)
          if (final_sample) {
            samples.push(final_sample)
          } else {
            console.log('non-final group:', { action_id: row.id, rows: group })
          }
        }

        let aborted = samples.filter(sample => !sample.file_id).length
        let total = samples.length
        let no_score =
          count_no_score_action_sample.get({
            action_id: row.id,
            version: row.version,
          }) || 0
        let pending = total - has_score - no_score - aborted
        let action_score_checked = action_score_accuracy_rated
        let action_score_unchecked = action_score_accuracy_unrated
        let face_landmark_checked = face_landmark_accuracy_rated
        let face_landmark_unchecked = face_landmark_accuracy_unrated

        return {
          ...rest,
          /* action score calculating */
          has_score,
          no_score,
          pending,
          /* score checking */
          action_score_checked,
          action_score_unchecked,
          /* face landmark position checking */
          face_landmark_checked,
          face_landmark_unchecked,
        }
      })
    return { actions }
  },
})

export let select_action_snapshots = db.prepare<
  { action_id: number; version: string; checker: string },
  {
    filename: string
    score: number
    frames: number
    fps: number
    resolution: string | null
    sampler_code: string
    action_score_accuracy: number | null
    face_landmark_accuracy: number | null
    wrong_video_time: number | null
    action_sample_score_id: number
  }
>(/* sql */ `
select
  score_max as score
, file.filename
, file.resolution
, action_sample_score.frames
, action_sample_score.fps
, sampler.code as sampler_code
, action_sample_score_check.action_score_accuracy
, action_sample_score_check.face_landmark_accuracy
, action_sample.wrong_video_time
, action_sample_score.id as action_sample_score_id
from action_sample_score
left join action_sample_score_check
  on action_sample_score.id = action_sample_score_id
 and checker = :checker
inner join action_sample on action_sample.id = action_sample_id
inner join file on file.id = score_max_file_id
inner join sampler on sampler.id = action_sample.sampler_id
where action_sample.action_id = :action_id
  and version = :version
order by score_max asc
`)

defAPI('GET', '/action/:action_id/snapshots', {
  name: 'getActionSnapshots',
  inputParser: object({
    params: object({ action_id: id() }),
    query: object({ version: string(), checker: string() }),
  }),
  outputParser: object({
    snapshots: array(
      object({
        action_sample_score_id: id(),
        filename: string(),
        resolution: nullable(string()),
        score: number(),
        frames: int(),
        fps: float(),
        sampler_code: string(),
        action_score_accuracy: nullable(float()),
        face_landmark_accuracy: nullable(float()),
        wrong_video_time: nullable(int()),
      }),
    ),
  }),
  jwt: true,
  role: 'admin',
  fn(input) {
    let snapshots = select_action_snapshots.all({
      action_id: input.params.action_id,
      version: input.query.version,
      checker: input.query.checker,
    })
    return { snapshots }
  },
})

defAPI(
  'POST',
  '/actions/samples/:action_sample_score_id/action-score/accuracy',
  {
    name: 'updateSampleActionScoreAccuracy',
    inputParser: object({
      query: object({ checker: string() }),
      params: object({ action_sample_score_id: id() }),
      body: object({
        accuracy: float({ min: 0, max: 1 }),
      }),
    }),
    jwt: true,
    role: 'admin',
    fn(input) {
      update(
        proxy.action_sample_score_check,
        {
          checker: input.query.checker,
          action_sample_score_id: input.params.action_sample_score_id,
        },
        { action_score_accuracy: input.body.accuracy },
      ) ||
        proxy.action_sample_score_check.push({
          checker: input.query.checker,
          action_sample_score_id: input.params.action_sample_score_id,
          action_score_accuracy: input.body.accuracy,
          face_landmark_accuracy: null,
        })
      proxy.action_sample_score[
        input.params.action_sample_score_id
      ].action_sample!.wrong_video_time = null
      return {}
    },
  },
)

defAPI(
  'POST',
  '/actions/samples/:action_sample_score_id/face-landmark/accuracy',
  {
    name: 'updateSampleFaceLandmarkAccuracy',
    inputParser: object({
      query: object({ checker: string() }),
      params: object({ action_sample_score_id: id() }),
      body: object({
        accuracy: float({ min: 0, max: 1 }),
      }),
    }),
    jwt: true,
    role: 'admin',
    fn(input) {
      update(
        proxy.action_sample_score_check,
        {
          checker: input.query.checker,
          action_sample_score_id: input.params.action_sample_score_id,
        },
        { face_landmark_accuracy: input.body.accuracy },
      ) ||
        proxy.action_sample_score_check.push({
          checker: input.query.checker,
          action_sample_score_id: input.params.action_sample_score_id,
          action_score_accuracy: null,
          face_landmark_accuracy: input.body.accuracy,
        })
      proxy.action_sample_score[
        input.params.action_sample_score_id
      ].action_sample!.wrong_video_time = null
      return {}
    },
  },
)

defAPI('POST', '/actions/samples/:action_sample_score_id/video/wrong', {
  name: 'markActionSampleVideoWrong',
  inputParser: object({
    params: object({ action_sample_score_id: id() }),
  }),
  outputParser: object({}),
  jwt: true,
  role: 'admin',
  fn(input) {
    let score = proxy.action_sample_score[input.params.action_sample_score_id]
    if (!score) throw new HttpError(404, 'record not found')
    let sample = score.action_sample!
    sample.wrong_video_time = Date.now()
    return {}
  },
})

/* for local video analysis */
/* don't use this for face-at-rest */
defAPI('GET', '/actions/score/analysis', {
  name: 'getVideoForScoreAnalysis',
  inputParser: object({
    query: object({
      action_name: string(),
      version: string(),
    }),
  }),
  outputParser: object({
    video: nullable(
      object({
        action_sample_id: id(),
        filename: string(),
      }),
    ),
  }),
  jwt: true,
  role: 'admin',
  async fn(input, jwt) {
    let action_name = input.query.action_name
    let action = find(proxy.action, { name: action_name })
    if (!action) {
      throw new HttpError(httpStatus.NOT_ACCEPTABLE, 'action not found')
    }
    let action_id = action.id!
    let rows = select_action_for_analysis.all({ action_id })
    let groups = groupFinalSamples(rows)
    function pickRow() {
      for (let rows of groups) {
        let row = getFinalSamples(rows)
        if (!row) {
          console.debug('non final samples:', {
            action_id,
            action_name,
            sampler_id: rows[0].sampler_id,
            rows: rows,
          })
          continue
        }
        if (!row.file_id) {
          // aborted action
          continue
        }
        let no_score = count(proxy.action_sample_no_score, {
          action_sample_id: row.action_sample_id,
          action_id,
          version: input.query.version,
        })
        let has_score = count(proxy.action_sample_score, {
          action_sample_id: row.action_sample_id,
          action_id,
          version: input.query.version,
        })
        if (no_score || has_score) {
          // already analyzed
          continue
        }
        return row
      }
    }
    let sample = pickRow()
    if (!sample) {
      return { video: null }
    }
    let fileRow = proxy.file[sample.file_id!]
    return {
      video: {
        action_sample_id: sample.action_sample_id,
        filename: await getVideoPath(fileRow),
      },
    }
  },
})

export function formatActionNameForFilename(action_name: string) {
  return action_name
    .replaceAll('(', ' ')
    .replaceAll('（', ' ')
    .replaceAll(')', ' ')
    .replaceAll('）', ' ')
    .replaceAll('/', ' ')
    .replaceAll(';', ' ')
    .replaceAll('；', ' ')
    .trim()
    .replaceAll(' ', '-')
    .replaceAll('--', '-')
    .replaceAll('--', '-')
    .toLowerCase()
}

/* for local video analysis */
defAPI('POST', '/actions/score', {
  name: 'saveScoreAnalysisResult',
  inputParser: object({
    body: object({
      action_sample_id: id(),
      action_name: string(),
      version: string(),
      score: nullable(
        object({
          min: float(),
          max: float(),
          min_file_id: id(),
          max_file_id: id(),
        }),
      ),
      frames: int(),
      fps: float(),
    }),
  }),
  outputParser: object({}),
  jwt: true,
  role: 'admin',
  fn(input, jwt) {
    let action_sample_id = input.body.action_sample_id
    let sample = proxy.action_sample[action_sample_id]
    if (!sample) throw new HttpError(404, 'record not found')
    let score = input.body.score
    let action = find(proxy.action, { name: input.body.action_name })
    if (!action) throw new HttpError(404, 'action not found')
    let action_id = action.id!
    let action_name = formatActionNameForFilename(input.body.action_name)
    let version = input.body.version
    db.transaction(() => {
      if (!score) {
        del(proxy.action_sample_score, {
          action_sample_id,
          action_id,
          version,
        })
        seedRow(
          proxy.action_sample_no_score,
          {
            action_sample_id,
            action_id,
            version,
          },
          {
            frames: input.body.frames,
            fps: input.body.fps,
          },
        )
        return
      }
      del(proxy.action_sample_no_score, {
        action_sample_id,
        action_id,
        version,
      })
      let min_file = proxy.file[score.min_file_id]
      let max_file = proxy.file[score.max_file_id]
      let filename = sample.file!.filename
      renameFile(
        min_file,
        'uploads/sample',
        `${filename}-${action_name}-${version}-min.jpg`,
      )
      renameFile(
        max_file,
        'uploads/sample',
        `${filename}-${action_name}-${version}-max.jpg`,
      )
      seedRow(
        proxy.action_sample_score,
        {
          version,
          action_id,
          action_sample_id: sample.id!,
        },
        {
          is_final: null,
          score_min: score.min,
          score_max: score.max,
          score_min_file_id: score.min_file_id,
          score_max_file_id: score.max_file_id,
          frames: input.body.frames,
          fps: input.body.fps,
        },
      )
    })()
    return {}
  },
})

/* for local video analysis */
defAPI('GET', '/actions/confidence/analysis', {
  name: 'getVideoForConfidenceAnalysis',
  inputParser: object({
    query: object({
      action_name: string(),
      model: string(),
    }),
  }),
  outputParser: object({
    video: nullable(
      object({
        action_id: id(),
        action_name: string(),
        action_sample_id: id(),
        filename: string(),
      }),
    ),
  }),
  jwt: true,
  role: 'admin',
  async fn(input, jwt) {
    let action = find(proxy.action, { name: input.query.action_name })
    if (!action) {
      throw new HttpError(httpStatus.NOT_ACCEPTABLE, 'action not found')
    }
    let action_id = action.id!
    let rows = select_action_for_analysis.all({ action_id })
    let groups = groupFinalSamples(rows)
    function pickRow() {
      for (let rows of groups) {
        let row = getFinalSamples(rows)
        if (!row) {
          console.debug('non final samples:', {
            action_id,
            sampler_id: rows[0].sampler_id,
            rows: rows,
          })
          continue
        }
        if (!row.file_id) {
          // aborted action
          continue
        }
        if (
          count(proxy.action_sample_no_confidence, {
            action_sample_id: row.action_sample_id,
            model: input.query.model,
          }) ||
          count(proxy.action_sample_confidence, {
            action_sample_id: row.action_sample_id,
            model: input.query.model,
          })
        ) {
          // already analyzed
          continue
        }
        return row
      }
    }
    let sample = pickRow()
    if (!sample) {
      return { video: null }
    }
    let fileRow = proxy.file[sample.file_id!]
    return {
      video: {
        action_id,
        action_name: action.name,
        action_sample_id: sample.action_sample_id,
        filename: await getVideoPath(fileRow),
      },
    }
  },
})

/* for local video analysis */
defAPI('POST', '/actions/confidence', {
  name: 'saveConfidenceAnalysisResult',
  inputParser: object({
    body: object({
      action_sample_id: id(),
      model: string(),
      confidence: nullable(
        object({
          min: float(),
          max: float(),
          avg: float(),
          median: float(),
          min_file_id: id(),
          max_file_id: id(),
          avg_file_id: id(),
          median_file_id: id(),
          no_crop_region_frames: int(),
          no_keypoint_frames: int(),
          recognized_frames: int(),
        }),
      ),
    }),
  }),
  outputParser: object({}),
  jwt: true,
  role: 'admin',
  fn(input, jwt) {
    let { action_sample_id, model, confidence } = input.body
    let sample = proxy.action_sample[action_sample_id]
    if (!sample) throw new HttpError(404, 'record not found')
    db.transaction(() => {
      if (!confidence) {
        seedRow(proxy.action_sample_no_confidence, { action_sample_id, model })
        del(proxy.action_sample_confidence, { action_sample_id, model })
        return
      }
      let min_file = proxy.file[confidence.min_file_id]
      let max_file = proxy.file[confidence.max_file_id]
      let avg_file = proxy.file[confidence.avg_file_id]
      let median_file = proxy.file[confidence.median_file_id]
      let filename = sample.file!.filename
      renameFile(min_file, 'uploads/sample', `${filename}-confidence-min.jpg`)
      renameFile(max_file, 'uploads/sample', `${filename}-confidence-max.jpg`)
      renameFile(avg_file, 'uploads/sample', `${filename}-confidence-avg.jpg`)
      renameFile(
        median_file,
        'uploads/sample',
        `${filename}-confidence-median.jpg`,
      )
      del(proxy.action_sample_no_confidence, { action_sample_id, model })
      seedRow(
        proxy.action_sample_confidence,
        { action_sample_id, model },
        {
          confidence_min: confidence.min,
          confidence_max: confidence.max,
          confidence_avg: confidence.avg,
          confidence_median: confidence.median,
          confidence_min_file_id: confidence.min_file_id,
          confidence_max_file_id: confidence.max_file_id,
          confidence_avg_file_id: confidence.avg_file_id,
          confidence_median_file_id: confidence.median_file_id,
          no_crop_region_frames: confidence.no_crop_region_frames,
          no_keypoint_frames: confidence.no_keypoint_frames,
          recognized_frames: confidence.recognized_frames,
        },
      )
    })()
    return {}
  },
})

let select_action_samples = db.prepare<
  { action_id: number },
  {
    id: number
    file_id: null | number
    sampler_id: number
    mark_final_time: null | number
    filename: string
  }
>(/* sql */ `
select
  action_sample.id
, action_sample.file_id
, action_sample.sampler_id
, action_sample.mark_final_time
, file.filename
from action_sample
left join file on file.id = action_sample.file_id
inner join sampler_demographic on sampler_demographic.id = action_sample.sampler_id
where action_id = :action_id
  and sampler_demographic.inclusion_in_main_study = 'yes'
`)

/* for sync action score to server */
defAPI('GET', '/actions/:action_id/samples/id', {
  name: 'getActionSamples',
  transformInputForLog(input) {
    let { headers, ...rest } = input
    return rest
  },
  inputParser: object({
    headers: object({ 'x-admin-password': string() }),
    params: object({ action_id: id() }),
  }),
  outputParser: object({
    samples: array(object({ id: id(), filename: string() })),
  }),
  jwt: false,
  fn(input) {
    if (input.headers['x-admin-password'] !== env.ADMIN_PASSWORD) {
      throw new HttpError(401, 'unauthorized')
    }
    let rows = select_action_samples.all({
      action_id: input.params.action_id,
    })
    let samples = groupFinalSamples(rows)
      .map(group => getFinalSamples(group))
      .filter(sample => sample && sample.filename)
      .map(sample => ({
        id: sample!.id,
        filename: sample!.filename!,
      }))
    return { samples }
  },
})

/* for sync action score from local to server */
defAPI('POST', '/actions/samples/score', {
  name: 'importActionScores',
  transformInputForLog(input) {
    return {}
  },
  inputParser: object({
    headers: object({ 'x-admin-password': string() }),
    body: object({
      action_id: id(),
      version: string(),
      action_samples: array(
        object({
          id: id(),
          filename: string(),
        }),
      ),
      action_sample_no_scores: array(
        object({
          // id: id(),
          action_sample_id: id(),
          frames: int(),
          fps: float(),
        }),
      ),
      action_sample_scores: array(
        object({
          // id: id(),
          action_sample_id: id(),
          score_min: float(),
          score_max: float(),
          score_min_file_id: id(),
          score_max_file_id: id(),
          frames: int(),
          fps: float(),
          is_final: nullable(boolean()),
        }),
      ),
      files: array(
        object({
          id: id(),
          filename: string(),
          size: number(),
          checksum: number(),
        }),
      ),
    }),
  }),
  outputParser: object({
    missingFiles: array(string()),
  }),
  jwt: false,
  fn(input) {
    if (input.headers['x-admin-password'] !== env.ADMIN_PASSWORD) {
      throw new HttpError(401, 'unauthorized')
    }

    /* pass 0: skip local testing samples */
    let samples = input.body.action_samples.filter(sample => {
      let server_filename = proxy.action_sample[sample.id]?.file?.filename
      let matched = sample.filename && sample.filename == server_filename
      if (!matched) {
        console.log('action sample file not matched:', {
          local: sample.filename,
          server: server_filename,
        })
      }
      return matched
    })
    console.log({ samples: samples.length })
    let no_scores = input.body.action_sample_no_scores.filter(score =>
      samples.find(sample => sample.id == score.action_sample_id),
    )
    let scores = input.body.action_sample_scores.filter(score =>
      samples.find(sample => sample.id == score.action_sample_id),
    )
    console.log({
      no_scores: no_scores.length,
      scores: scores.length,
    })
    let files = input.body.files
      .filter(file =>
        scores.find(
          score =>
            score.score_min_file_id == file.id ||
            score.score_max_file_id == file.id,
        ),
      )
      .map(data => {
        let row = find(proxy.file, { filename: data.filename })
        if (!row) {
          let file = join('uploads/sample', data.filename)
          if (
            existsSync(file) &&
            statSync(file).size == data.size &&
            calcFileChecksum(file) == data.checksum
          ) {
            let device_id = seedRow(
              proxy.device,
              { user_agent: 'cli' },
              {
                admin_time: null,
                token: env.ADMIN_PASSWORD,
              },
            )
            let id = proxy.file.push({
              device_id,
              filename: data.filename,
              size: data.size,
              mimetype: 'image/jpeg',
              original_filename: 'snapshot.jpg',
              compress_start_time: null,
              compress_finish_time: null,
              compressed_size: null,
              final_size: null,
              duration: null,
              resolution: null,
              sample_rate: null,
              volume: null,
              payload_start_time: null,
              payload_finish_time: null,
            })
            row = proxy.file[id]
          }
        }
        return { data, row }
      })
    console.log({ files: files.length })

    /* pass 1: return list of files to be uploaded */
    let missingFiles = files
      .filter(file => !file.row)
      .map(file => file.data.filename)
    console.log({ missingFiles: missingFiles.length })
    if (missingFiles.length > 0) {
      return { missingFiles }
    }

    /* pass 2: save into database */
    db.transaction(() => {
      for (let no_score of no_scores) {
        del(proxy.action_sample_score, {
          action_sample_id: no_score.action_sample_id,
          action_id: input.body.action_id,
          version: input.body.version,
        })
        seedRow(
          proxy.action_sample_no_score,
          {
            action_sample_id: no_score.action_sample_id,
            action_id: input.body.action_id,
            version: input.body.version,
          },
          {
            frames: no_score.frames,
            fps: no_score.fps,
          },
        )
      }
      for (let score of scores) {
        del(proxy.action_sample_no_score, {
          action_sample_id: score.action_sample_id,
          action_id: input.body.action_id,
          version: input.body.version,
        })

        let score_min_file_id = files.find(
          file => file.data.id == score.score_min_file_id,
        )!.row!.id!

        let score_max_file_id = files.find(
          file => file.data.id == score.score_max_file_id,
        )!.row!.id!

        seedRow(
          proxy.action_sample_score,
          {
            action_sample_id: score.action_sample_id,
            action_id: input.body.action_id,
            version: input.body.version,
          },
          {
            score_min: score.score_min,
            score_max: score.score_max,
            score_min_file_id,
            score_max_file_id,
            frames: score.frames,
            fps: score.fps,
            is_final: score.is_final,
          },
        )
      }
    })()

    return { missingFiles: [] }
  },
})

/* for sync action score to server */
defAPI('GET', '/actions/analysis/:action_sample_id', {
  name: 'getAnalysisResult',
  inputParser: object({
    params: object({
      action_sample_id: id(),
    }),
  }),
  outputParser: object({
    scores: array(
      object({
        version: string(),
        min: float(),
        max: float(),
        min_filename: string(),
        max_filename: string(),
      }),
    ),
  }),
  jwt: true,
  role: 'admin',
  fn(input) {
    let row = proxy.action_sample[input.params.action_sample_id]
    if (!row) throw new HttpError(404, 'record not found')
    let scores = filter(proxy.action_sample_score, {
      action_sample_id: row.id!,
    })
    return {
      scores: scores.map(score => ({
        version: score.version,
        min: score.score_min,
        max: score.score_max,
        min_filename: score.score_min_file!.filename,
        max_filename: score.score_max_file!.filename,
      })),
    }
  },
})

let select_action_score_range = db.prepare<
  { action_id: number },
  { score_min: number; score_max: number }
>(/* sql */ `
select
  min(score_min) as min_score
, max(score_max) as max_score
from action_sample
inner join action_sample_score on action_sample_score.action_sample_id = action_sample.id
where action_sample.action_id = :action_id
  and action_sample_score.is_final = 1
`)

export function calcAge(args: { date_of_birth: string; upload_time: number }) {
  let birth_time = new Date(args.date_of_birth).getTime()
  let age = (args.upload_time - birth_time) / YEAR
  return age
}

export function calcAgeGroup(age: number) {
  if (20 <= age && age < 30) return '20-30'
  if (30 <= age && age < 40) return '30-40'
  if (40 <= age && age < 50) return '40-50'
  if (50 <= age && age < 60) return '50-60'
  if (60 <= age && age < 70) return '60-70'
  if (70 <= age && age < 80) return '70-80'
  if (80 <= age && age < 90) return '80-90'
  throw new Error('age out of range: ' + age)
  // return 'unknown'
}

export function getActionScoreRangeByAgeGroup(args: {
  action_id: number
  age_min: number
  age_max: number
}) {
  let scores: number[] = []
  let samplers = filter(proxy.sampler_demographic, { date_of_birth: notNull })
  for (let sampler of samplers) {
    let birth_time = new Date(sampler.date_of_birth!).getTime()
    for (let action_sample of filter(proxy.action_sample, {
      action_id: args.action_id,
      sampler_id: sampler.id!,
    })) {
      let age = calcAge({
        date_of_birth: sampler.date_of_birth!,
        upload_time: action_sample.upload_time!,
      })
      if (age < args.age_min || age > args.age_max) continue
      let score = find(proxy.action_sample_score, {
        is_final: true,
        action_sample_id: action_sample.id!,
      })
      if (!score) continue
      scores.push(score.score_max)
    }
  }
  if (scores.length === 0) {
    return null
  }
  return {
    min: min(scores),
    max: max(scores),
    average: average(scores),
    median: median(scores),
    count: scores.length,
  }
}

let reset_action_range = db.prepare<{ action_id: number }, void>(/* sql */ `
delete from action_sample_score
where action_sample_id in (
  select id from action_sample
  where action_id = :action_id
)
`)

// TODO need to reset on remote server as well
function resetActionRange(args: { recorder_action_id: number }) {
  reset_action_range.run({ action_id: args.recorder_action_id })
}

function getActionScoreRange(args: { recorder_action_id: number }) {
  let overall_range = select_action_score_range.get({
    action_id: args.recorder_action_id,
  })
  for (let age = 20; age < 80; age += 10) {
    let range = getActionScoreRangeByAgeGroup({
      action_id: args.recorder_action_id,
      age_min: age,
      age_max: age + 10,
    })
    console.log({ age: age + ' - ' + (age + 10), ...range })
  }
}

// resetActionRange({ recorder_action_id: 12 })
// console.log(getActionScoreRange({ recorder_action_id: 2 }))

actionModule.saveSDK()
