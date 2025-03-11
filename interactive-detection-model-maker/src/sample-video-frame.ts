import { Timer } from '@beenotung/tslib/timer'
import { Image, proxy, Video } from './proxy'
import { GroupType } from './types'
import { db } from './db'
import { execSync } from 'child_process'
import { secondsToString } from 'ffmpeg-progress'
import { existsSync, mkdirSync } from 'fs'
import { env } from './env'
import { scanVideoDuration } from './scan-duration'
import { find } from 'better-sqlite3-proxy'
import { copyFile, rename } from 'fs/promises'
import { download_file } from '@beenotung/tslib/download-file'
import { fork } from './child_process'

let frame_interval_seconds = 1 / 30

mkdirSync('images', { recursive: true })

// sample frames from videos (by group, action, person, video, timestamp)
export async function sampleVideoFrame(options: { timer: Timer }) {
  let { timer } = options

  timer.next('count images by group')
  let sample_count = Math.ceil(proxy.image.length * env.SAMPLE_GROWTH_RATE) || 1

  let ratio_total = env.RATIO_TRAIN + env.RATIO_VAL + env.RATIO_TEST
  let train_ratio = env.RATIO_TRAIN / ratio_total
  let val_ratio = env.RATIO_VAL / ratio_total
  let test_ratio = env.RATIO_TEST / ratio_total

  let train_count = count_by_group.get({ group_type: 'train' })!
  let val_count = count_by_group.get({ group_type: 'val' })!
  let test_count = count_by_group.get({ group_type: 'test' })!
  let total_count = train_count + val_count + test_count

  let new_train_samples = Math.ceil(sample_count * train_ratio) || 1
  total_count += new_train_samples

  let new_val_samples = (Math.ceil(total_count * val_ratio) || 1) - val_count
  let new_test_samples = (Math.ceil(total_count * test_ratio) || 1) - test_count

  let total_new_samples = new_train_samples + new_val_samples + new_test_samples

  timer.next('sample video frames')
  timer.setEstimateProgress(total_new_samples)

  if (new_train_samples > 0) {
    await sampleByGroup({
      timer,
      group_type: 'train',
      sample_count: new_train_samples,
    })
  }

  if (new_val_samples > 0) {
    await sampleByGroup({
      timer,
      group_type: 'val',
      sample_count: new_val_samples,
    })
  }

  if (new_test_samples > 0) {
    await sampleByGroup({
      timer,
      group_type: 'test',
      sample_count: new_test_samples,
    })
  }
}

let count_by_group = db
  .prepare<{ group_type: GroupType }, number>(
    /* sql */ `
select ifnull(count(*), 0)
from image
inner join video on video.id = image.video_id
inner join person on person.id = video.person_id
where person.group_type = :group_type
`,
  )
  .pluck()

let select_image_by_group = db.prepare<
  { group_type: GroupType },
  {
    person_id: number
    action_id: number
    video_id: number
    seconds: number
  }
>(/* sql */ `
select
  person_id
, action_id
, video_id
, image.seconds
from image
inner join video on video.id = image.video_id
inner join person on person.id = video.person_id
where person.group_type = :group_type
`)

let select_video_by_group = db.prepare<
  { group_type: GroupType },
  {
    video_id: number
    person_id: number
    action_id: number
    seconds: number
    path: string
  }
>(/* sql */ `
select
  video.id as video_id
, person_id
, action_id
, seconds
, path
from video
inner join person on person.id = video.person_id
where person.group_type = :group_type
`)

async function sampleByGroup(options: {
  timer: Timer
  group_type: GroupType
  sample_count: number
}) {
  let { timer, group_type, sample_count } = options

  let all_images = select_image_by_group.all({ group_type })
  let all_videos = select_video_by_group.all({ group_type })

  if (all_videos.length == 0) {
    throw new Error(`no videos for group "${group_type}"`)
  }

  for (let video of all_videos) {
    if (video.seconds) continue
    let row = proxy.video[video.video_id]
    await scanVideoDuration(row)
    video.seconds = row.seconds!
  }

  let all_action_ids = Array.from(
    new Set(all_videos.map(video => video.action_id)),
  )

  function pick_sample() {
    // 1. pick a action without sample yet, otherwise pick the one with least samples
    let action_id =
      all_action_ids.find(
        action_id => !all_images.some(image => image.action_id === action_id),
      ) ||
      all_action_ids
        .map(action_id => ({
          action_id,
          samples: count(all_images, image => image.action_id == action_id),
        }))
        .reduce((action_1, action_2) => {
          if (action_1.samples < action_2.samples) return action_1
          if (action_2.samples < action_1.samples) return action_2
          return Math.random() < 0.5 ? action_1 : action_2
        }).action_id

    let action_images = all_images.filter(
      image => image.action_id === action_id,
    )
    let action_videos = all_videos.filter(
      video => video.action_id === action_id,
    )
    let action_person_ids = Array.from(
      new Set(action_videos.map(video => video.person_id)),
    )

    // 2. pick a person without sample yet, otherwise pick the one with least samples
    let person_id =
      action_person_ids.find(
        person_id =>
          !action_images.some(image => image.person_id === person_id),
      ) ||
      action_person_ids
        .map(person_id => ({
          person_id,
          samples: count(action_images, image => image.person_id == person_id),
        }))
        .reduce((person_1, person_2) => {
          if (person_1.samples < person_2.samples) return person_1
          if (person_2.samples < person_1.samples) return person_2
          return Math.random() < 0.5 ? person_1 : person_2
        }).person_id

    let person_videos = action_videos.filter(
      video => video.person_id == person_id,
    )
    let person_images = action_images.filter(
      image => image.person_id === person_id,
    )

    // 3. pick a video without sample yet, otherwise pick the one with least samples
    let video =
      person_videos.find(
        video =>
          !person_images.some(image => image.video_id === video.video_id),
      ) ||
      person_videos
        .map(video => ({
          video: video,
          samples: count(
            person_images,
            image => image.video_id === video.video_id,
          ),
        }))
        .reduce((video_1, video_2) => {
          if (video_1.samples < video_2.samples) return video_1
          if (video_2.samples < video_1.samples) return video_2
          return Math.random() < 0.5 ? video_1 : video_2
        }).video

    let video_id = video.video_id
    let video_seconds = person_images
      .filter(image => image.video_id === video_id)
      .map(image => image.seconds)

    // 4. pick a timestamp from video
    function pick_timestamp(): number {
      // 4.1. if no samples yet, pick mid-point of video
      if (video_seconds.length == 0) {
        return video.seconds / 2
      }

      // 4.2. if only 1 sample, pick end of video
      if (video_seconds.length == 1) {
        return video.seconds - frame_interval_seconds * 2
      }

      // 4.3. if only 2 samples, pick start of video
      if (video_seconds.length == 2) {
        // fix if the first sample was taken without video duration
        if (video_seconds.some(s => s === 0)) {
          return video.seconds / 2
        }
        return 0
      }

      // 4.4. if more than 2 samples, pick the middle between largest gap
      video_seconds.sort((a, b) => a - b)
      let clip = video_seconds
        .map((to, i, ts) => {
          let from = ts[i - 1]
          let duration = to - from
          return { from, to, duration }
        })
        .slice(1) // skip first record without from
        .reduce((a, b) => {
          if (a.duration > b.duration) return a
          if (b.duration > a.duration) return b
          return Math.random() < 0.5 ? a : b
        })
      return (clip.from + clip.to) / 2
    }
    let seconds = pick_timestamp()
    return {
      video,
      seconds,
    }
  }

  for (let i = 0; i < sample_count; i++) {
    let sample = pick_sample()
    let video_file = sample.video.path
    let seconds = sample.seconds
    let { person_id, action_id, video_id } = sample.video

    if (!existsSync(video_file)) {
      await populateVideo(proxy.video[video_id])
    }

    for (; seconds >= 0; seconds -= frame_interval_seconds) {
      seconds = +seconds.toFixed(2)
      let image_file = `images/a${action_id}-p${person_id}-v${video_id}-s${seconds}.jpg`

      if (!existsSync(image_file)) {
        await take_from_video({ video_file, seconds, image_file })
        if (!existsSync(image_file)) {
          // slicing after video ends, move backward a bit
          continue
        }
      }

      let row = find(proxy.image, { path: image_file })
      if (row) {
        // slicing into same frame, taking too much images from this video
        // TODO mark in db to skip this video from future picking
        break
      }

      // successfully slice from the video
      proxy.image.push({
        video_id,
        seconds,
        path: image_file,
        no_bounding_box: null,
      })
      all_images.push({
        person_id,
        action_id,
        video_id,
        seconds,
      })

      timer.tick()
      break
    }
  }
}

async function take_from_video(options: {
  video_file: string
  seconds: number
  image_file: string
}) {
  let video_file = JSON.stringify(options.video_file)
  let image_file = JSON.stringify(options.image_file)
  let timestamp = secondsToString(options.seconds)
  await fork(
    'ffmpeg',
    [
      '-ss',
      timestamp,
      '-i',
      video_file,
      '-frames:v',
      '1',
      '-f',
      'image2',
      '-update',
      '1',
      '-y',
      image_file,
    ],
    { stdio: 'ignore' },
  )
}

function count<T>(array: T[], fn: (item: T) => boolean) {
  let count = 0
  for (let item of array) {
    if (fn(item)) count++
  }
  return count
}

export async function populateImage(image: Image) {
  let video = image.video!
  let video_file = video.path
  if (!existsSync(video_file)) {
    await populateVideo(video)
  }
  await take_from_video({
    video_file,
    seconds: image.seconds,
    image_file: image.path,
  })
}

export async function populateVideo(video: Video) {
  if (video.original_path && existsSync(video.original_path)) {
    await copyFile(video.original_path, video.path)
    return
  }
  if (video.url) {
    let file = video.path
    let tmp_file = file + '.tmp'
    await download_file(video.url, tmp_file)
    await rename(tmp_file, file)
    return
  }
  throw new Error(`no source for video "${video.path}"`)
}
