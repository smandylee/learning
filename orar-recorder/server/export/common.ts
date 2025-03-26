import { writeFileSync } from 'fs'
import { dirname } from 'path'
import { db } from '../src/db'
import { env } from '../src/env'
import { mkdirSync } from 'fs'
import { proxy, SamplerDemographic } from '../src/proxy'
import { find } from 'better-sqlite3-proxy'

export type SeedData = {
  videos: {
    // path in local filesystem or web url
    path: string
    person_name: string
    action_name: string
  }[]
}

type VideoRow = NonNullable<ReturnType<typeof select_videos.get>>

let select_videos = db.prepare<
  { action_id: number },
  {
    sampler_code: string
    sampler_id: number
    is_healthy_normal: SamplerDemographic['is_healthy_normal']
    action_name: string
    filename: string
    duration: number | null
  }
>(/* sql */ `
select
  sampler.code as sampler_code
, sampler.id as sampler_id
, is_healthy_normal
, action.name as action_name
, file.filename
, file.duration
from action_sample
inner join sampler on action_sample.sampler_id = sampler.id
left join sampler_demographic on sampler_demographic.id = sampler.id
inner join action on action.id = action_sample.action_id
inner join file on file.id = action_sample.file_id
where action_id = :action_id
  and (sampler_demographic.inclusion_in_main_study = 'yes'
    or sampler_demographic.inclusion_in_main_study is null)
  and sampler.id >= 10
`)

export function exportVideos(input: { action_id: number }): SeedData['videos'] {
  return select_videos.all(input).map(row => ({
    path: filename_to_path(row.filename),
    person_name: row_to_person_name(row),
    action_name: row.action_name,
  }))
}

function row_to_person_name(row: VideoRow) {
  return `${row.sampler_code} (${healthy_to_label(row)})`
}

function healthy_to_label(row: VideoRow) {
  // if (row.is_healthy_normal === 'non_stroke') return 'normal'
  // if (row.is_healthy_normal === 'stroke') return 'abnormal'
  if (row.is_healthy_normal === 'non_stroke') return 5
  if (row.is_healthy_normal === 'stroke') {
    let tom = proxy.tom_form[row.sampler_id]
    let score = tom?.dysarthria_impairment_score
    if (score! >= 0) return score
  }
  return 'unknown'
}

function filename_to_path(filename: string) {
  if (env.NODE_ENV === 'production') {
    return `uploads/sample/${filename}`
  } else {
    return `https://orar.feelingss.ai/uploads/sample/${filename}`
  }
}

export function save_json(data: SeedData, file: string) {
  let dir = dirname(file)
  mkdirSync(dir, { recursive: true })
  writeFileSync(file, JSON.stringify(data, null, 2))
  console.log('saved to', file)
}

export function addByActionName(seedData: SeedData, name: string) {
  let action_id = find(proxy.action, { name })!.id!
  seedData.videos.push(...exportVideos({ action_id }))
}

export function addByActionNames(seedData: SeedData, names: string[]) {
  for (let name of names) {
    addByActionName(seedData, name)
  }
}
