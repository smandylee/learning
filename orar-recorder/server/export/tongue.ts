import { mkdirSync, writeFileSync } from 'fs'
import { SeedData } from './types'
import { db } from '../src/db'
import { find } from 'better-sqlite3-proxy'
import { proxy } from '../src/proxy'
import { dirname } from 'path'
import { env } from '../src/env'

let seedData: SeedData = {
  persons: [],
  actions: [],
  videos: [],
}

let select_videos = db.prepare<
  { action_id: number },
  {
    filename: string
    person_name: string
  }
>(/* sql */ `
select
  file.filename
, sampler.code as person_name
from file
inner join action_sample on action_sample.file_id = file.id
inner join sampler on sampler.id = action_sample.sampler_id
where action_id = :action_id
--and sampler.id >= 10
`)

// export persons
for (let person of proxy.sampler) {
  seedData.persons.push({ name: person.code })
}

// export actions and videos
function export_action(action_name: string) {
  let action = find(proxy.action, { name: action_name })!
  seedData.actions.push({ name: action.name })
  let videos = select_videos.all({ action_id: action.id! })
  for (let video of videos) {
    let path: string
    if (env.NODE_ENV === 'production') {
      path = `uploads/sample/${video.filename}`
    } else {
      path = `https://orar.feelingss.ai/uploads/sample/${video.filename}`
    }
    seedData.videos.push({
      path,
      person_name: video.person_name,
      action_name: action.name,
    })
  }
}
export_action('Tongue Up')
export_action('Tongue Down')

let file = './res/tongue.json'
mkdirSync(dirname(file), { recursive: true })
writeFileSync(file, JSON.stringify(seedData, null, 2))
