// This file is generated automatically
// Don't edit this file directly

import { call, toParams } from './utils'

export let api_origin = '/api'

// GET /api/sEMG/types
export function getsEMGTypes(input: GetsEMGTypesInput): Promise<GetsEMGTypesOutput & { error?: string }> {
  return call('GET', api_origin + `/sEMG/types`)
}
export type GetsEMGTypesInput = {
}
export type GetsEMGTypesOutput = {
  types: Array<string>
}

// POST /api/sEMG/upload
export function uploadsEMG(input: UploadsEMGInput): Promise<UploadsEMGOutput & { error?: string }> {
  return call('POST', api_origin + `/sEMG/upload`, input.body)
}
export type UploadsEMGInput = {
  body: {
    files: Array<{
      sampler_code: string
      timestamp: string
      action_type: string
    }>
  }
}
export type UploadsEMGOutput = {
}
