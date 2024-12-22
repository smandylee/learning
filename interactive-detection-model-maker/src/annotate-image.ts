import { Timer } from '@beenotung/tslib/timer'
import { Router } from 'express'

export async function annotateImage(options: { timer: Timer; app: Router }) {
  let { timer, app } = options

  timer.next('classify image')

  app.get('/annotate-image', (req, res) => {
    let image = '/images/a1-p1-v1-s0.5.jpg'
    let classes = ['Not Present', 'Present']
    res.json({ image, classes })
  })
}
