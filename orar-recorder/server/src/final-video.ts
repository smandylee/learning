import { binArrayBy } from '@beenotung/tslib/array'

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
