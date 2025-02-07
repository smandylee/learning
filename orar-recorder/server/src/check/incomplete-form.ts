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

export let forms: (keyof DBProxy)[] = [
  'a2_form',
  'c4_form',
  's2_form',
  's3_form',
  // 's8_form',
  'd2_form',
  'c3_form',
  'b3_form',
]

export function checkForm(table: keyof DBProxy, sampler_id: number) {
  // console.log('Checking table:', table, 'sampler_id:', sampler_id)
  let row = db.prepare(`select * from ${table} where id = ?`).get(sampler_id)
  // console.log('Row found:', row)

  if (!row) {
    // console.log('No row found, returning "all"')
    return 'all'
  }

  let fields = Object.entries(row)
    .filter(([key]) => !['id', 'created_at', 'updated_at'].includes(key))
    .filter(([key, value]) => value == null)
    .map(([key]) => key)
  // console.log('Null fields:', fields)

  if (
    fields.length ==
    Object.entries(row)
      .filter(([key]) => !['id', 'created_at', 'updated_at'].includes(key))
      .map(([key]) => key).length
  ) {
    // console.log('All fields are null, returning "all"')
    return 'all'
  }

  if (fields.length == 0) {
    // console.log('No null fields, returning "completed"')
    return 'completed'
  }

  // console.log('Returning fields:', fields.join(','))
  return fields.join(',')
}

export type SamplerFormProgressItem = {
  form: string
  fields: string
}

export function checkSamplerFormProgress(sampler: {
  id: number
}): SamplerFormProgressItem[] {
  let result: SamplerFormProgressItem[] = []
  for (let form of forms) {
    let fields = checkForm(form, sampler.id!)
    if (fields != 'completed') {
      result.push({
        form,
        fields,
      })
    }
  }

  let demographic = checkForm('sampler_demographic', sampler.id!)
  if (demographic === 'all') {
    result.push({
      form: 'sampler_demographic',
      fields: demographic,
    })
  } else if (demographic == 'completed') {
    // this form is already completed
  } else {
    let fields = new Set(demographic.split(','))
    let form = proxy.sampler_demographic[sampler.id!]

    // check conditional fields
    if (form.literacy == 'illiterate') {
      fields.delete('literacy_year')
    }
    if (form.gender != 'others') {
      fields.delete('gender_others')
    }
    if (form.state_of_employment != 'others') {
      fields.delete('state_of_employment_others')
    }
    if (form.marital_status != 'others') {
      fields.delete('marital_status_others')
    }

    // skip optional fields
    fields.delete('medical_history_others')
    fields.delete('stroke_subtype_others')
    fields.delete('diet_consumed_remarks')

    if (fields.size > 0) {
      result.push({
        form: 'sampler_demographic',
        fields: Array.from(fields).join(','),
      })
    }
  }

  if (
    proxy.sampler_demographic[sampler.id!]?.is_healthy_normal != 'non_stroke'
  ) {
    let tom = checkForm('sampler_demographic', sampler.id!)
    if (tom != 'completed') {
      result.push({
        form: 'tom_form',
        fields: tom,
      })
    }
  }

  let s1 = proxy.s1_form[sampler.id!]
  let s1_fields = []
  if (!s1?.fruits_confirmed) {
    s1_fields.push('fruits')
  }
  if (!s1?.transportation_confirmed) {
    s1_fields.push('transportation')
  }
  if (s1_fields.length == 0) {
    // s1 form is already completed
  } else if (s1_fields.length == 2) {
    result.push({
      form: 's1_form',
      fields: 'all',
    })
  } else {
    result.push({
      form: 's1_form',
      fields: s1_fields.join(','),
    })
  }

  let eat = count(proxy.eat10_response, { sampler_id: sampler.id })
  if (eat != 10) {
    result.push({
      form: 'eat10_form',
      fields: `${eat}/10`,
    })
  }

  let ohip = count(proxy.ohip14_response, { sampler_id: sampler.id })
  if (ohip != 14) {
    result.push({
      form: 'ohip14_form',
      fields: `${ohip}/14`,
    })
  }

  return result
}

export function checkFormProgress() {
  let samplers = select_sampler.all()
  type Row = {
    sampler_code: string
    form: string
    fields: string
  }
  let result: Row[] = []
  for (let sampler of samplers) {
    let demographic = proxy.sampler_demographic[sampler.id]
    if (demographic?.inclusion_in_main_study == 'no') {
      continue
    }
    let progress = checkSamplerFormProgress(sampler)
    for (let item of progress) {
      if (
        item.form == 'tom_form' &&
        demographic?.is_healthy_normal == 'non_stroke'
      ) {
        continue
      }
      result.push({
        sampler_code: sampler.code,
        form: item.form,
        fields: item.fields,
      })
    }
  }
  return result
}

let main_file = process.argv[1]
if (main_file == __filename) {
  let result = checkFormProgress()
  let text = to_csv(json_to_csv(result))
  let file = 'res/incomplete-form.csv'
  writeFileSync(file, text)
  console.log('saved to', file)
  console.log('total', result.length, 'rows')
}
