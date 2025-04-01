import { Context } from '../context.js'
import { getAuthUser, getAuthUserRole } from './user.js'

export function canAccessServiceUser(
  options: { patient_id: number },
  context: Context,
): boolean {
  let authUser = getAuthUser(context)
  let role = getAuthUserRole(context)

  // check if the patient is viewing their own profile
  if (role == 'patient' && authUser?.id == options.patient_id) {
    return true
  }

  // check if the clinician is viewing their own patient
  if (role == 'clinician' && authUser?.id == options.patient_id) {
    return true
  }

  // otherwise deny access, don't allow admin viewing patient profile for now
  return false
}
