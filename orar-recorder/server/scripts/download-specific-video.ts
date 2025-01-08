import { startTimer } from '@beenotung/tslib/timer'
import { mkdirSync, writeFileSync } from 'fs'
import { dirname, join } from 'path'

interface Video {
  path: string
  person_name: string
  action_name: string
}

async function main() {
  let seedData = require('../res/word-reading.json')

  // 指定要下载的文件夹名称
  const targetFolders = '(Word reading) 龜'

  // 过滤出目标文件夹的视频
  const targetVideos = seedData.videos.filter((video: Video) => {
    return targetFolders.includes(video.action_name)
  })

  if (targetVideos.length === 0) {
    console.log(`没有找到 ${targetFolders} 文件夹下的视频`)
    return
  }

  console.log(
    `开始下载 ${targetFolders} 文件夹下的 ${targetVideos.length} 个视频...`,
  )

  let timer = startTimer('download-video')
  timer.setEstimateProgress(targetVideos.length)

  for (let video of targetVideos) {
    let { path: url, person_name, action_name } = video
    let filename = url.split('/').pop()!
    let file = join('res', 'videos', action_name, person_name, filename)
    let dir = dirname(file)
    mkdirSync(dir, { recursive: true })

    try {
      let response = await fetch(url)
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      let blob = await response.blob()
      let arrayBuffer = await blob.arrayBuffer()
      let buffer = Buffer.from(arrayBuffer)
      writeFileSync(file, buffer)
      console.log(`已下载: ${filename}`)
      timer.tick()
    } catch (error) {
      console.error(`下载失败 ${url}:`, error)
    }
  }

  timer.end()
  console.log('下载完成!')
}

main().catch(e => console.error(e))
