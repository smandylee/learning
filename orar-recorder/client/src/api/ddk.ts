// This file is generated automatically
// Don't edit this file directly

import { call, toParams } from './utils'

export let api_origin = '/api'

// GET /api/ddk/actions
export function getDDKActionList(input: GetDDKActionListInput): Promise<GetDDKActionListOutput & { error?: string }> {
  return call('GET', api_origin + `/ddk/actions`)
}
export type GetDDKActionListInput = {
}
export type GetDDKActionListOutput = {
  actions: Array<{
    id: number
    name: string
    done: number
    total: number
  }>
}

// GET /api/ddk/samples
export function getDDKSampleList(input: GetDDKSampleListInput): Promise<GetDDKSampleListOutput & { error?: string }> {
  return call('GET', api_origin + `/ddk/samples?` + toParams(input.query))
}
export type GetDDKSampleListInput = {
  query: {
    action_id: number
  }
}
export type GetDDKSampleListOutput = {
  samples: Array<{
    action_sample_id: number
    sampler_code: string
    is_healthy_normal: null | string
    total_times: null | number
    correct_times: null | number
    url: string
    checker: null | string
    action_start_time: null | number
    action_end_time: null | number
    segments: Array<{
      start_time: number
      end_time: number
      status: null | ("accurate" | "inaccurate")
    }>
  }>
}

// POST /api/ddk/sample
export function saveDDKSample(input: SaveDDKSampleInput): Promise<SaveDDKSampleOutput & { error?: string }> {
  return call('POST', api_origin + `/ddk/sample`, input.body)
}
export type SaveDDKSampleInput = {
  body: {
    action_sample_id: number
    total_times: null | number
    correct_times: null | number
    checker: string
    action_start_time: null | number
    action_end_time: null | number
    segments: Array<{
      start_time: number
      end_time: number
      status: null | ("accurate" | "inaccurate")
    }>
  }
}
export type SaveDDKSampleOutput = {
}
