import { proxy } from '../../../db/proxy.js'
import { getUrlId } from '../../../db/request-log.js'
import { getAuthIds } from '../auth/user.js'
import { DynamicContext } from '../context.js'

export function storeErrorLog(
  options: { title: string; error: unknown },
  context: DynamicContext,
) {
  let ids = getAuthIds(context)
  let url_id = getUrlId(context.url)
  let error = String(options.error)
  if (error == '[object Object]') {
    error = JSON.stringify(options.error)
  }
  proxy.error_log.push({
    user_id: ids.user_id,
    timestamp: Date.now(),
    title: options.title,
    error,
    url_id,
  })
}
