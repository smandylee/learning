import { Timer } from '@beenotung/tslib/timer'
import type { WebUI } from './server'
import { proxy } from './proxy'
import { find } from 'better-sqlite3-proxy'
import { object, ParseResult, string } from 'cast.ts'
import { db } from './db'
import { class_name_parser, class_names } from './env'
import { waitForAnnotation } from './annotate-utils'

let select_image = db.prepare<void[], { path: string }>(/* sql */ `
select
  image.path
from image
where image.id not in (
  select image_id from image_annotation
)
`)

export function hasImageToBeAnnotated() {
  return select_image.all().length > 0
}

export function getImageAnnotation(options: { timer: Timer }) {
  let image = select_image.get()
  if (!image) {
    throw new Error('no image for annotation')
  }
  let image_url = '/' + image.path
  return { class_names, image_url }
}

export let postImageAnnotationParser = object({
  class_name: class_name_parser,
  image_path: string(),
})

export function postImageAnnotation(options: {
  timer: Timer
  body: ParseResult<typeof postImageAnnotationParser>
}) {
  let { timer, body } = options
  let image = find(proxy.image, { path: body.image_path })
  if (!image) {
    throw new Error('image not found')
  }
  proxy.image_annotation.push({
    image_id: image.id!,
    class_name: body.class_name,
  })
}

export async function annotateImage(options: { timer: Timer; server: WebUI }) {
  let { timer, server } = options

  await waitForAnnotation({
    timer,
    server,
    page: 'annotate-image',
    select_image,
  })
}
