import { proxy } from '../../../db/proxy.js'
import { filter } from 'better-sqlite3-proxy'
import { average } from '@beenotung/tslib/array.js'

export function saveVitalSigns(args: {
  patient_id: number
  blood_oxygen?: number | null
  heart_rate?: number | null
}) {
  let { patient_id, blood_oxygen, heart_rate } = args

  // 总是创建记录，即使两个值都为null，用于记录用户交互
  proxy.vital_signs.push({
    patient_id,
    start_blood_oxygen: blood_oxygen !== undefined ? blood_oxygen : null,
    start_heart_rate: heart_rate !== undefined ? heart_rate : null,
    end_blood_oxygen: null,
    end_heart_rate: null,
    start_time: Date.now(),
    end_time: 0,
  })
}

export function getCurrentVitalSigns(args: { patient_id: number }) {
  const { patient_id } = args

  // 获取最新的生命体征数据
  const vitalSigns = filter(proxy.vital_signs, {
    patient_id,
  }).sort((a, b) => b.start_time - a.start_time) // 按时间降序排序

  // 如果没有数据，返回null
  if (vitalSigns.length === 0) {
    return null
  }

  // 只获取最新的一条记录
  const latestSign = vitalSigns[0]

  return {
    blood_oxygen:
      latestSign.start_blood_oxygen !== null
        ? {
            value: latestSign.start_blood_oxygen,
            time: latestSign.start_time,
          }
        : null,
    heart_rate:
      latestSign.start_heart_rate !== null
        ? {
            value: latestSign.start_heart_rate,
            time: latestSign.start_time,
          }
        : null,
    end_blood_oxygen:
      latestSign.end_blood_oxygen !== null && latestSign.end_time !== 0
        ? {
            value: latestSign.end_blood_oxygen,
            time: latestSign.end_time,
          }
        : null,
    end_heart_rate:
      latestSign.end_heart_rate !== null && latestSign.end_time !== 0
        ? {
            value: latestSign.end_heart_rate,
            time: latestSign.end_time,
          }
        : null,
  }
}

// 获取最近的一次生命体征数据（即使不是当次的）
export function getLatestVitalSigns(args: { patient_id: number }) {
  const { patient_id } = args

  // 获取所有生命体征数据并按时间降序排序
  const allVitalSigns = filter(proxy.vital_signs, {
    patient_id,
  }).sort((a, b) => b.start_time - a.start_time)

  // 如果没有数据，返回null
  if (allVitalSigns.length === 0) {
    return null
  }

  // 查找最近的血氧数据
  let latestBloodOxygen = null
  let bloodOxygenTime = null
  for (const sign of allVitalSigns) {
    if (sign.start_blood_oxygen !== null) {
      latestBloodOxygen = sign.start_blood_oxygen
      bloodOxygenTime = sign.start_time
      break
    }
  }

  // 查找最近的心率数据
  let latestHeartRate = null
  let heartRateTime = null
  for (const sign of allVitalSigns) {
    if (sign.start_heart_rate !== null) {
      latestHeartRate = sign.start_heart_rate
      heartRateTime = sign.start_time
      break
    }
  }

  return {
    blood_oxygen:
      latestBloodOxygen !== null
        ? {
            value: latestBloodOxygen,
            time: bloodOxygenTime,
          }
        : null,
    heart_rate:
      latestHeartRate !== null
        ? {
            value: latestHeartRate,
            time: heartRateTime,
          }
        : null,
  }
}

// 更新结束生命体征数据
export function updateVitalSignsEnd(args: {
  patient_id: number
  blood_oxygen?: number | null
  heart_rate?: number | null
}) {
  const { patient_id, blood_oxygen, heart_rate } = args

  // 查找最近的一条记录（按开始时间降序排序）
  const latestRecords = filter(proxy.vital_signs, {
    patient_id,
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
