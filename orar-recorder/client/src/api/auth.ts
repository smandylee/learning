// This file is generated automatically
// Don't edit this file directly

import { call, toParams } from './utils'

export let api_origin = '/api'

// POST /api/auth/admin/check
export function checkAdminPassword(input: CheckAdminPasswordInput): Promise<CheckAdminPasswordOutput & { error?: string }> {
  return call('POST', api_origin + `/auth/admin/check`, input.body)
}
export type CheckAdminPasswordInput = {
  body: {
    password: string
  }
}
export type CheckAdminPasswordOutput = {
  matched: boolean
}
