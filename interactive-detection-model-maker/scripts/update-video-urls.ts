import { readFileSync, writeFileSync } from 'fs'

// Define the video object type
interface Video {
  url: string | null
  seconds: number
  size: number
}

// Read videos.json and videos_correct.json
const videosJson = JSON.parse(
  readFileSync('res/videos.json', 'utf-8'),
) as Video[]
const videosCorrectJson = JSON.parse(
  readFileSync('res/videos_correct.json', 'utf-8'),
) as Video[]

// Create a mapping for quick lookup of videos in videos_correct.json
const correctVideosMap = new Map<string, string>()
videosCorrectJson.forEach((video: Video) => {
  // Use seconds and size as key
  const key = `${video.seconds}_${video.size}`
  correctVideosMap.set(key, video.url as string)
})

// Update URLs in videos.json
let updatedCount = 0
videosJson.forEach((video: Video) => {
  if (video.url === null && video.seconds && video.size) {
    const key = `${video.seconds}_${video.size}`
    const url = correctVideosMap.get(key)
    if (url) {
      video.url = url
      updatedCount++
    }
  }
})

// Check if there are still videos with null URLs
const remainingNullUrls = videosJson.filter(
  (video: Video) => video.url === null,
).length

console.log(`Updated URLs for ${updatedCount} videos`)
console.log(`There are still ${remainingNullUrls} videos with null URLs`)

// Save the updated videos.json
writeFileSync('res/videos_updated.json', JSON.stringify(videosJson, null, 2))
console.log('Updated data has been saved to res/videos_updated.json')
