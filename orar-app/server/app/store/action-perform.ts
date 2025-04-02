import { db } from '../../../db/db.js'
import { proxy } from '../../../db/proxy.js'
import { calcStandardScore } from '../format/action.js'
import { find } from 'better-sqlite3-proxy'

let select_last_diagnose_record = db.prepare<
  {
    action_id: number
    patient_id: number
  },
  {
    score: number
  }
>(/* sql */ `
select
  score
from action_perform
where action_id = :action_id
  and patient_id = :patient_id
  and is_diagnosis = 1
order by submit_time desc
limit 1
`)

export function getDiagnosisScore(input: {
  action_id: number
  patient_id: number
}): string | null {
  let { action_id, patient_id } = input

  let action = proxy.action[action_id]

  let final = find(proxy.action_perform, {
    action_id,
    patient_id,
    is_diagnosis: true,
    is_final: true,
  })
  if (final) {
    return calcStandardScore({
      score: final.score!,
      action,
    })
  }
  let last = select_last_diagnose_record.get({ action_id, patient_id })
  if (last) {
    return calcStandardScore({
      score: last.score!,
      action,
    })
  }
  return null
}
