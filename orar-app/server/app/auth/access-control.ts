import { proxy } from '../../../db/proxy.js'
import { Context } from '../context.js'
import { getAuthRows } from './user.js'

export function canAccessServiceUser(
  target: { service_user_id: number },
  context: Context,
): boolean {
  let target_service_user = proxy.service_user[target.service_user_id]
  let auth = getAuthRows(context)

  // check if the patient is viewing their own profile
  if (auth.patient?.id == target.service_user_id) {
    return true
  }

  // check if the clinician is viewing their own patient
  if (auth.clinician?.id == target_service_user.clinician_id) {
    return true
  }

  // check if general public is viewing their own profile
  if (auth.general_public?.id == target.service_user_id) {
    return true
  }

  // check if admin is viewing general public profile
  if (auth.admin && !target_service_user.clinician_id) {
    return true
  }

  // otherwise deny access, don't allow admin viewing patient profile for now
  return false
}
