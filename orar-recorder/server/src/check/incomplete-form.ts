import { count, unProxy } from 'better-sqlite3-proxy'
import { db } from '../db'
import { DBProxy, proxy } from '../proxy'
import { json_to_csv, to_csv } from '@beenotung/tslib/csv'
import { writeFileSync } from 'fs'

let select_sampler = db.prepare<
  void[],
  { id: number; code: string }
>(/* sql */ `
select
  id
, code
from sampler
where id > 9
  and id in (select sampler_id from action_sample)
`)

let forms: (keyof DBProxy)[] = [
  'sampler_demographic',
  'c4_form',
  's1_form',
  's2_form',
  's3_form',
  's8_form',
  'd2_form',
  'd1_form',
  'c3_form',
  'c1_form',
  'b3_form',
  'b1_form',
  'tom_form',
]

function checkFormProgress() {
  let samplers = select_sampler.all()
  type Row = {
    sampler_code: string
    form: string
    fields: string
  }
  let result: Row[] = []
  for (let sampler of samplers) {
    for (let form of forms) {
      let row = db.prepare(`select * from ${form} where id = ?`).get(sampler.id)
      if (!row) {
        result.push({
          sampler_code: sampler.code,
          form,
          fields: 'all',
        })
        continue
      }
      let fields = Object.entries(row)
        .filter(([key, value]) => value == null)
        .map(([key]) => key)
      if (fields.length == 0) continue
      result.push({
        sampler_code: sampler.code,
        form,
        fields: fields.join(','),
      })
    }
    let eat = count(proxy.eat10_response, { sampler_id: sampler.id })
    if (eat != 10) {
      result.push({
        sampler_code: sampler.code,
        form: 'eat10_form',
        fields: `${eat}/10`,
      })
    }
    let ohip = count(proxy.ohip14_response, { sampler_id: sampler.id })
    if (ohip != 14) {
      result.push({
        sampler_code: sampler.code,
        form: 'ohip14_form',
        fields: `${ohip}/14`,
      })
    }
  }
  let text = to_csv(json_to_csv(result))
  let file = 'res/incomplete-form.csv'
  writeFileSync(file, text)
  console.log('saved to', file)
  console.log('total', result.length, 'rows')
}

checkFormProgress()
