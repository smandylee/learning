import { db } from '../../../db/db.js'
import { proxy } from '../../../db/proxy.js'
import { find } from 'better-sqlite3-proxy'

let select_last_diagnose_record = db.prepare<
  {
    action_id: number
    service_user_id: number
  },
  {
    score: number
  }
>(/* sql */ `
select
  score
from action_perform
where action_id = :action_id
  and service_user_id = :service_user_id
  and is_diagnosis = 1
order by submit_time desc
limit 1
`)

export function getDiagnosisScore(input: {
  action_id: number
  service_user_id: number
}): number | null {
  let { action_id, service_user_id } = input

  let final = find(proxy.action_perform, {
    action_id,
    service_user_id,
    is_diagnosis: true,
    is_final: true,
  })
  if (final) {
    return final.score
  }

  let last = select_last_diagnose_record.get({ action_id, service_user_id })
  if (last) {
    return last.score
  }

  return null
}
