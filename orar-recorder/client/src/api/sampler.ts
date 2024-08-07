// This file is generated automatically
// Don't edit this file directly

import { call, toParams } from './utils'

export let api_origin = '/api'

// GET /api/samplers/:code
export function checkSamplerCode(input: CheckSamplerCodeInput): Promise<CheckSamplerCodeOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/samplers/${params.code}`)
}
export type CheckSamplerCodeInput = {
  params: {
    code: string
  }
}
export type CheckSamplerCodeOutput = {
  found: boolean
}
