import { proxy } from '../../../db/proxy.js'
import { filter } from 'better-sqlite3-proxy'
import { average, last } from '@beenotung/tslib/array.js'
import { db } from '../../../db/db.js'

export function saveVitalSigns(args: {
  service_user_id: number
  blood_oxygen?: number | null
  heart_rate?: number | null
}) {
  let { service_user_id, blood_oxygen, heart_rate } = args

  // 总是创建记录，即使两个值都为null，用于记录用户交互
  proxy.vital_signs.push({
    service_user_id,
    start_blood_oxygen: blood_oxygen !== undefined ? blood_oxygen : null,
    start_heart_rate: heart_rate !== undefined ? heart_rate : null,
    end_blood_oxygen: null,
    end_heart_rate: null,
    start_time: Date.now(),
    end_time: 0,
  })
}

let select_vital_signs = db
  .prepare<{ service_user_id: number }, number>(
    /* sql */ `
select id from vital_signs
where service_user_id = :service_user_id
order by id desc
limit 1
`,
  )
  .pluck()

export function getCurrentVitalSigns(args: { service_user_id: number }) {
  const { service_user_id } = args

  let id = select_vital_signs.get({ service_user_id })

  // check if not started
  if (!id) {
    return null
  }

  const latestSign = proxy.vital_signs[id]

  // check if already ended
  if (latestSign.end_time) {
    return null
  }

  return latestSign
}

// 更新结束生命体征数据
export function updateVitalSignsEnd(args: {
  service_user_id: number
  blood_oxygen?: number | null
  heart_rate?: number | null
}) {
  const { service_user_id, blood_oxygen, heart_rate } = args

  // 查找最近的一条记录（按开始时间降序排序）
  const latestRecords = filter(proxy.vital_signs, {
    service_user_id,
  }).sort((a, b) => b.start_time - a.start_time)

  // 如果找到记录，更新结束数据
  if (latestRecords.length > 0) {
    const latestRecord = latestRecords[0]

    // 只有当end_time为0（未记录结束时间）时才更新
    if (latestRecord.end_time === 0) {
      latestRecord.end_blood_oxygen =
        blood_oxygen !== undefined ? blood_oxygen : null
      latestRecord.end_heart_rate = heart_rate !== undefined ? heart_rate : null
      latestRecord.end_time = Date.now()
    }

    return true
  }

  return false
}
