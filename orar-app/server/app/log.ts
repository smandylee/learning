import type { Request } from 'express'
import { storeRequestLog } from '../../db/request-log.js'

declare global {
  namespace Express {
    interface Request {
      request_log_id?: number
    }
  }
}

export function logRequest(
  req: Request,
  method: string,
  url: string,
  session_id: number | null,
) {
  let id = storeRequestLog({
    method,
    url,
    user_agent: req.headers['user-agent'] || null,
    session_id,
    user_id: +req.signedCookies.user_id || null,
  })
  req.request_log_id = id
}
