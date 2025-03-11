import { copyFileSync, existsSync, readFileSync } from 'fs'
import type { Database } from './export-database'
import { find, seedRow } from 'better-sqlite3-proxy'
import { proxy } from '../src/proxy'
import { db } from '../src/db'
import { join } from 'path'

let database_file = 'res/database.json'
database_file = 'res/low-res-database.json'
database_file = 'res/high-res-database.json'
let database: Database = JSON.parse(readFileSync(database_file, 'utf-8'))

// for auto merge the images and videos from local file system
let data_dir = ''

// skip videos without url
// FIXME this shouldn't happen
database.videos = database.videos.filter(video => video.url != null)

db.transaction(() => {
  database.persons.forEach((person, index) => {
    process.stdout.write(
      `\r import person: ${index + 1}/${database.persons.length}`,
    )
    let row = find(proxy.person, { name: person.name })
    if (!row) {
      proxy.person.push({ name: person.name, group_type: person.group_type })
    } else if (row.group_type != person.group_type) {
      console.error('\n person.group_type mismatch:', {
        person: person.name,
        db: row.group_type,
        json: person.group_type,
      })
      throw new Error(`person.group_type mismatch`)
    }
  })
  process.stdout.write('\n')

  database.actions.forEach((action, index) => {
    process.stdout.write(
      `\r import action: ${index + 1}/${database.actions.length}`,
    )
    let row = find(proxy.action, { name: action.name })
    if (!row) {
      proxy.action.push({ name: action.name })
    }
  })
  process.stdout.write('\n')

  database.classes.forEach((class_, index) => {
    process.stdout.write(
      `\r import class: ${index + 1}/${database.classes.length}`,
    )
    let class_row = find(proxy.class, { class_name: class_.name })
    if (!class_row) {
      let id = proxy.class.push({
        class_name: class_.name,
        index: class_.index,
      })
      class_row = proxy.class[id]
    } else if (class_row.index != class_.index) {
      console.error('\n class.index mismatch:', {
        class: class_.name,
        db: class_row.index,
        json: class_.index,
      })
      throw new Error(`class.index mismatch`)
    }
    class_.keypoint_templates.forEach(keypoint_template => {
      let template_row = find(proxy.keypoint_template, {
        class_id: class_row.id!,
        index: keypoint_template.index,
      })
      if (!template_row) {
        proxy.keypoint_template.push({
          class_id: class_row.id!,
          index: keypoint_template.index,
          flip_index: keypoint_template.flip_index,
          keypoint_name: keypoint_template.name,
          x: keypoint_template.x,
          y: keypoint_template.y,
        })
      } else if (template_row.flip_index != keypoint_template.flip_index) {
        console.error('\n keypoint_template.flip_index mismatch:', {
          class: class_.name,
          index: keypoint_template.index,
          db: template_row.flip_index,
          json: keypoint_template.flip_index,
        })
        throw new Error(`keypoint_template.flip_index mismatch`)
      } else if (template_row.keypoint_name != keypoint_template.name) {
        console.error('\n keypoint_template.keypoint_name mismatch:', {
          class: class_.name,
          index: keypoint_template.index,
          db: template_row.keypoint_name,
          json: keypoint_template.name,
        })
        throw new Error(`keypoint_template.keypoint_name mismatch`)
      } else if (
        template_row.x != keypoint_template.x ||
        template_row.y != keypoint_template.y
      ) {
        console.log('\n [warning] keypoint_template coordinate mismatched:', {
          class: class_.name,
          index: keypoint_template.index,
          db: { x: template_row.x, y: template_row.y },
          json: { x: keypoint_template.x, y: keypoint_template.y },
        })
      }
    })
  })
  process.stdout.write('\n')

  database.videos.forEach((video, index) => {
    process.stdout.write(
      `\r import video: ${index + 1}/${database.videos.length}`,
    )
    let video_row = find(proxy.video, { url: video.url })
    let person_row = find(proxy.person, { name: video.person })!
    let action_row = find(proxy.action, { name: video.action })!
    if (!video_row) {
      // the video will be downloaded when compose dataset
      let id = proxy.video.push({
        url: video.url,
        person_id: person_row.id!,
        action_id: action_row.id!,
        original_path: video.original_path,
        path: video.path,
        size: video.size,
        seconds: video.seconds,
        width: video.width,
        height: video.height,
      })
      video_row = proxy.video[id]
      let src = join(data_dir, video.path)
      let dest = video.path
      if (existsSync(src) && existsSync(dest)) {
        // console.error('\n video.path already exists:', {
        //   url: video.url,
        //   path: video.path,
        // })
        // throw new Error(`video.path already exists`)
      }
    } else if (video_row.person!.name != video.person) {
      console.error('\n video.person mismatch:', {
        video: video.url,
        db: video_row.person!.name,
        json: video.person,
      })
      throw new Error(`video.person mismatch`)
    } else if (video_row.action!.name != video.action) {
      console.error('\n video.action mismatch:', {
        video: video.url,
        db: video_row.action!.name,
        json: video.action,
      })
      throw new Error(`video.action mismatch`)
    } else if (video_row.size != video.size) {
      if (video_row.size == null || video.size == null) {
        video_row.size ??= video.size
      } else {
        console.error('\n video.size mismatch:', {
          video: video.url,
          db: video_row.size,
          json: video.size,
        })
        throw new Error(`video.size mismatch`)
      }
    }
    video.images.forEach((image, index) => {
      process.stdout.write(
        `\r import video: ${index + 1}/${database.videos.length}  | image: ${
          index + 1
        }/${video.images.length}`,
      )
      let image_row = find(proxy.image, {
        video_id: video_row.id!,
        seconds: image.seconds,
      })
      if (!image_row) {
        let id = proxy.image.push({
          video_id: video_row.id!,
          seconds: image.seconds,
          path: image.path,
          no_bounding_box: image.no_bounding_box,
        })
        image_row = proxy.image[id]
      } else if (image_row.no_bounding_box != image.no_bounding_box) {
        if (
          image_row.no_bounding_box == null ||
          image.no_bounding_box == null
        ) {
          image_row.no_bounding_box ??= image.no_bounding_box
        } else {
          console.error('\n image.no_bounding_box mismatch:', {
            video: video.url,
            seconds: image.seconds,
            db: image_row.no_bounding_box,
            json: image.no_bounding_box,
          })
          throw new Error(`image.no_bounding_box mismatch`)
        }
      }
      image.class_names.forEach(class_name => {
        let annotation_row = find(proxy.image_annotation, {
          image_id: image_row.id!,
          class_name,
        })
        if (!annotation_row) {
          proxy.image_annotation.push({
            image_id: image_row.id!,
            class_name,
          })
        }
      })
      image.bounding_boxes.forEach(bounding_box => {
        let box_row = find(proxy.bounding_box, {
          image_id: image_row.id!,
          class_name: bounding_box.class_name,
          x: bounding_box.x,
          y: bounding_box.y,
          width: bounding_box.width,
          height: bounding_box.height,
        })
        if (!box_row) {
          let id = proxy.bounding_box.push({
            image_id: image_row.id!,
            class_name: bounding_box.class_name,
            x: bounding_box.x,
            y: bounding_box.y,
            width: bounding_box.width,
            height: bounding_box.height,
            no_keypoint: bounding_box.no_keypoint,
          })
          box_row = proxy.bounding_box[id]
        } else if (box_row.no_keypoint != bounding_box.no_keypoint) {
          if (box_row.no_keypoint == null || bounding_box.no_keypoint == null) {
            box_row.no_keypoint ??= bounding_box.no_keypoint
          } else {
            console.error('\n bounding_box.no_keypoint mismatch:', {
              video: video.url,
              seconds: image.seconds,
              db: box_row.no_keypoint,
              json: bounding_box.no_keypoint,
            })
            throw new Error(`bounding_box.no_keypoint mismatch`)
          }
        }
        bounding_box.keypoints.forEach(keypoint => {
          let point_row = find(proxy.keypoint, {
            bounding_box_id: box_row.id!,
            index: keypoint.index,
          })
          if (!point_row) {
            let id = proxy.keypoint.push({
              bounding_box_id: box_row.id!,
              index: keypoint.index,
              x: keypoint.x,
              y: keypoint.y,
              visible: keypoint.visible,
            })
            point_row = proxy.keypoint[id]
          } else if (
            point_row.x != keypoint.x ||
            point_row.y != keypoint.y ||
            point_row.visible != keypoint.visible
          ) {
            console.log('\n [warning] keypoint coordinate mismatched:', {
              video: video.url,
              seconds: image.seconds,
              class_name: bounding_box.class_name,
              index: keypoint.index,
              db: {
                x: point_row.x,
                y: point_row.y,
                visible: point_row.visible,
              },
              json: { x: keypoint.x, y: keypoint.y, visible: keypoint.visible },
            })
          }
        })
      })
    })
  })
  process.stdout.write('\n')
})()

// merge videos and images
database.videos.forEach((video, index) => {
  process.stdout.write(`\r merge video: ${index + 1}/${database.videos.length}`)
  let video_row = find(proxy.video, { url: video.url })!
  let src = join(data_dir, video.path)
  let dest = video_row.path
  if (existsSync(src) && !existsSync(dest)) {
    copyFileSync(src, dest)
  }

  video.images.forEach((image, index) => {
    process.stdout.write(
      `\r merge video: ${index + 1}/${database.videos.length}  | image: ${
        index + 1
      }/${video.images.length}`,
    )
    let image_row = find(proxy.image, {
      video_id: video_row.id!,
      seconds: image.seconds,
    })!
    let src = join(data_dir, image.path)
    let dest = image_row.path
    if (existsSync(src) && !existsSync(dest)) {
      copyFileSync(src, dest)
    }
  })
})
process.stdout.write('\n')
