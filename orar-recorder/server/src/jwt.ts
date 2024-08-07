import { Request } from 'express'
import httpStatus from 'http-status'
import jwt from 'jwt-simple'
import { Bearer } from 'permit'
import { env } from './env'
import { HttpError } from './http.error'
import { proxy } from './proxy'
import { find } from 'better-sqlite3-proxy'

// FIXME using device id in header for now
export type JWTPayload = {
  // device id
  id: number
  is_admin?: boolean
}

const permit = new Bearer({ query: 'access_token' })

// This is not really JWT, this is access token
export function getJWT(req: Request): JWTPayload {
  let token = req.headers['x-device-token']!
  if (!token || typeof token !== 'string')
    throw new HttpError(httpStatus.UNAUTHORIZED, 'missing device token')
  let device = find(proxy.device, { token })
  if (!device) {
    let id = proxy.device.push({
      token,
      user_agent: req.headers['user-agent']!,
      admin_time: null,
    })
    device = proxy.device[id]
  }
  if (!device)
    throw new HttpError(httpStatus.UNAUTHORIZED, 'invalid device token')
  return { id: device.id!, is_admin: !!device.admin_time }
}

function decodeJWT(token: string): JWTPayload {
  try {
    let payload: JWTPayload = jwt.decode(token, env.JWT_SECRET)
    return payload
  } catch (error) {
    throw new HttpError(httpStatus.UNAUTHORIZED, 'invalid JWT token')
  }
}

export function encodeJWT(payload: JWTPayload) {
  return jwt.encode(payload, env.JWT_SECRET)
}

export function checkAdmin(jwt: JWTPayload) {
  if (!jwt.is_admin)
    throw new HttpError(
      httpStatus.FORBIDDEN,
      'This API is only accessible by admin',
    )
}
