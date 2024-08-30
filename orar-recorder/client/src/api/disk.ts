// This file is generated automatically
// Don't edit this file directly

import { call, toParams } from './utils'

export let api_origin = '/api'

// GET /api/disk
export function getDiskSpace(input: GetDiskSpaceInput): Promise<GetDiskSpaceOutput & { error?: string }> {
  return call('GET', api_origin + `/disk`)
}
export type GetDiskSpaceInput = {
}
export type GetDiskSpaceOutput = {
  system: {
    size: string
    used: string
    available: string
  }
  overview: {
    total_size: number
    count: number
  }
  actions: Array<{
    id: number
    name: string
    total_size: number
    count: number
  }>
  samplers: Array<{
    id: number
    code: string
    name: string
    total_size: number
    count: number
  }>
}
