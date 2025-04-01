import { proxy } from '../../../db/proxy.js'
import { Context } from '../context.js'
import { getAuthUserId, getAuthUserRole } from './user.js'

export function canAccessServiceUser(
  options: { patient_id: number },
  context: Context,
): boolean {
  let { patient_id } = options
  let patient = proxy.patient[patient_id]
  let clinician_id = patient?.clinician_id
  let auth_user_id = getAuthUserId(context)
  let role = getAuthUserRole(context)

  // check if the patient is viewing their own profile
  if (role == 'patient' && auth_user_id == patient_id) {
    return true
  }

  // check if the clinician is viewing their own patient
  if (role == 'clinician' && auth_user_id == clinician_id) {
    return true
  }

  // otherwise deny access, don't allow admin viewing patient profile for now
  return false
}
