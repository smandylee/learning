import { DAY } from '@beenotung/tslib/time.js'
import { Request, Response, NextFunction } from 'express'
import { Context } from '../context.js'
import { getContextCookies, mustCookieSecure } from '../cookie.js'
import { Clinician, ServiceUser, User, proxy } from '../../../db/proxy.js'
import { debugLog } from '../../debug.js'
import { find } from 'better-sqlite3-proxy'
import { CookieOptions } from 'express-serve-static-core'

let log = debugLog('user.ts')
log.enabled = true

const auto_logout_interval = 90 * DAY
const auto_renew_interval = 30 * DAY

/**
 * Auth Role in Cookies:
 * - guest -> no any ids
 * - admin -> user_id
 * - clinician -> user_id
 * - patient -> user_id + clinician_id
 * - general_public -> user_id
 */

export function getAuthIds(context: Context): {
  user_id: number | null
  clinician_id: number | null
} {
  let cookies = getContextCookies(context)?.signedCookies

  let user_id = +cookies?.user_id! || null
  let clinician_id = +cookies?.clinician_id! || null

  if (user_id && !(user_id in proxy.user)) {
    user_id = null
  }

  if (clinician_id && !(clinician_id in proxy.clinician)) {
    clinician_id = null
  }

  return { user_id, clinician_id }
}

export type AuthRows = {
  user: User | null
  admin: User | null
  clinician: Clinician | null
  service_user: ServiceUser | null
  patient: ServiceUser | null
  general_public: ServiceUser | null
}

export function getAuthRows(context: Context): AuthRows {
  let { user_id, clinician_id } = getAuthIds(context)

  let user = user_id ? proxy.user[user_id!] : null
  let admin = user?.is_admin ? user : null
  let clinician =
    user_id && user_id in proxy.clinician ? proxy.clinician[user_id] : null
  let service_user = user_id
    ? find(proxy.service_user, { user_id, clinician_id }) || null
    : null
  let patient = service_user?.clinician_id ? service_user : null
  let general_public = !service_user?.clinician_id ? service_user : null

  return { user, admin, clinician, service_user, patient, general_public }
}

export type AuthUserRole =
  | 'guest'
  | 'admin'
  | 'clinician'
  | 'patient'
  | 'general_public'

export function getAuthUserRole(context: Context): AuthUserRole {
  let { user_id, clinician_id } = getAuthIds(context)
  if (!user_id) return 'guest'
  let user = proxy.user[user_id!]
  if (user.is_admin) return 'admin'
  if (user_id in proxy.clinician) return 'clinician'
  let service_user = find(proxy.service_user, { user_id, clinician_id })
  if (service_user && clinician_id) return 'patient'
  if (service_user && !clinician_id) return 'general_public'
  console.error('Invalid auth user role', { user_id, clinician_id })
  // throw new Error('Invalid auth user role')
  return 'guest'
}

export function writeAuthIdsToCookie(
  res: Response,
  ids: {
    user_id: number
    clinician_id: number | null
  },
) {
  const now = Date.now()
  let cookieOptions: CookieOptions = {
    secure: mustCookieSecure,
    sameSite: 'lax',
    httpOnly: true,
    signed: true,
    expires: new Date(now + auto_logout_interval),
  }
  let renew_after = now + auto_renew_interval
  res.cookie('user_id', String(ids.user_id), cookieOptions)
  if (ids.clinician_id) {
    res.cookie('clinician_id', String(ids.clinician_id), cookieOptions)
  }
  res.cookie('renew_after', String(renew_after), cookieOptions)
}

export function eraseAuthIdsFromCookie(res: Response) {
  res.clearCookie('user_id')
  res.clearCookie('clinician_id')
  res.clearCookie('renew_after')
  delete res.req.signedCookies.user_id
  delete res.req.signedCookies.clinician_id
  delete res.req.signedCookies.renew_after
}

export function clearInvalidAuthIds(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  let user_id = req.signedCookies.user_id
  let clinician_id = req.signedCookies.clinician_id
  if (user_id && !(user_id in proxy.user)) {
    log('erase invalid user_id:', user_id)
    eraseAuthIdsFromCookie(res)
  } else if (clinician_id && !(clinician_id in proxy.clinician)) {
    log('erase invalid clinician_id:', clinician_id)
    eraseAuthIdsFromCookie(res)
  }
  next()
}

export function renewAuthCookieMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  let renew_after = +req.cookies.renew_after
  let user_id = +req.signedCookies.user_id
  let clinician_id = +req.signedCookies.clinician_id
  if (renew_after && user_id && Date.now() > renew_after) {
    writeAuthIdsToCookie(res, {
      user_id,
      clinician_id,
    })
  }
  next()
}
