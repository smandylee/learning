import { binArrayBy } from '@beenotung/tslib/array'
import { db } from './db'

/* don't use this for face-at-rest */
export let select_action_for_analysis = db.prepare<
  { action_id: number },
  {
    action_sample_id: number
    sampler_id: number
    file_id: null | number
    mark_final_time: null | number
  }
>(/* sql */ `
select
  action_sample.id as action_sample_id
, action_sample.sampler_id
, action_sample.file_id
, action_sample.mark_final_time
from action_sample
left join file on file.id = action_sample.file_id
inner join sampler_demographic on sampler_demographic.id = action_sample.sampler_id
where action_sample.action_id = :action_id
  and sampler_demographic.inclusion_in_main_study = 'yes'
`)

/**
 * @argument: samples of the same sampler and action
 * @returns: final samples
 */
export function getFinalSamples<
  T extends {
    file_id: null | number
    mark_final_time: null | number
  },
>(
  /** for picking final sample, likely from the result of `binArrayBy()` */
  rows: T[],
) {
  // if there is only one sample
  if (rows.length === 1) return rows[0]

  // if one of the sample is marked as final
  let final = rows.filter(row => row.mark_final_time)
  if (final.length === 1) return final[0]

  // console.debug('multiple non-final samples:', {
  //   action_id: filter.action_id,
  //   sampler_id: filter.sampler_id,
  //   rows,
  // })
  // throw new HttpError(httpStatus.CONFLICT, 'multiple non-final samples')
  return null
}

export function groupFinalSamples<
  T extends {
    sampler_id: number
    action_id?: number
    file_id: null | number
    mark_final_time: null | number
  },
>(rows: T[]) {
  let groups = Array.from(
    binArrayBy(
      rows,
      row => `${row.sampler_id}-${row.action_id || ''}`,
    ).values(),
  )
  return groups
}
