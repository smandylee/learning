import { readFileSync } from 'fs'
import { proxy } from '../src/proxy'
import { db } from '../src/db'
import { execSync } from 'child_process'

// Define the video object type
interface VideoJson {
  url: string | null
  seconds: number
  size: number | null
}

console.log('Starting to import video URLs from videos.json to database...')

// Read the videos.json file
let videosJson: VideoJson[]
try {
  videosJson = JSON.parse(
    readFileSync('res/videos.json', 'utf-8'),
  ) as VideoJson[]
  console.log(
    `Successfully read videos.json, total ${videosJson.length} records`,
  )
} catch (error) {
  console.error('Failed to read videos.json:', error)
  process.exit(1)
}

// Get the number of video records in the database
let dbVideoCount = 0
try {
  const result = db
    .prepare('SELECT COUNT(*) FROM video')
    .pluck()
    .get() as number
  dbVideoCount = result
  console.log(`Database has ${dbVideoCount} video records`)
} catch (error) {
  console.error('Failed to query database:', error)
  process.exit(1)
}

// Check database table structure
console.log('Checking database table structure...')
try {
  const tableInfo = db.prepare('PRAGMA table_info(video)').all()
  console.log('Columns in video table:')
  tableInfo.forEach((column: any) => {
    console.log(`  ${column.name} (${column.type})`)
  })
} catch (error) {
  console.error('Failed to get table structure:', error)
}

// Update counters
let updatedCount = 0
let notFoundCount = 0

// Use transaction to update database
db.transaction(() => {
  // Iterate through each record in videos.json
  videosJson.forEach((videoJson, index) => {
    if (videoJson.url) {
      try {
        // Only use seconds for matching, allow 0.01 second error margin
        const secondsMin = videoJson.seconds - 0.01
        const secondsMax = videoJson.seconds + 0.01

        const result = db
          .prepare('UPDATE video SET url = ? WHERE seconds BETWEEN ? AND ?')
          .run(videoJson.url, secondsMin, secondsMax)

        if (result.changes > 0) {
          updatedCount += result.changes
          if (index < 10 || index % 100 === 0) {
            console.log(
              `[${index + 1}/${videosJson.length}] Updated video: seconds=${
                videoJson.seconds
              }, url=${videoJson.url}`,
            )
          }
        } else {
          notFoundCount++
          if (index < 10) {
            console.log(
              `[${index + 1}/${
                videosJson.length
              }] No matching record found: seconds=${videoJson.seconds}`,
            )
          }
        }
      } catch (error) {
        console.error(
          `Error updating video [${index + 1}/${videosJson.length}]:`,
          error,
        )
      }
    }
  })
})()

console.log(
  `\nUpdate completed: Updated ${updatedCount} records, ${notFoundCount} records not found`,
)

// If successfully updated video URLs, regenerate videos.json file
if (updatedCount > 0) {
  console.log('\nRegenerating videos.json file to verify update results...')
  try {
    execSync('ts-node scripts/export-video-list.ts', { stdio: 'inherit' })
    console.log('videos.json file has been updated')
  } catch (error) {
    console.error('Error generating videos.json file:', error)
  }
}
