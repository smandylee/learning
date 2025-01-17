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

// GET /api/sEMG/uploaded
export function getUploadedEMGSamples(input: GetUploadedEMGSamplesInput): Promise<GetUploadedEMGSamplesOutput & { error?: string }> {
  return call('GET', api_origin + `/sEMG/uploaded`)
}
export type GetUploadedEMGSamplesInput = {
}
export type GetUploadedEMGSamplesOutput = {
  files: Array<{
    filename: string
    action_type: string
  }>
}

// POST /api/sEMG/upload
export function uploadEMGSample(input: UploadEMGSampleInput): Promise<UploadEMGSampleOutput & { error?: string }> {
  return call('POST', api_origin + `/sEMG/upload`, input.body)
}
export type UploadEMGSampleInput = {
  body: {
    action_type: string
    sampler_code: string
    sampler_name: string
    channel_set: string
    session_date: string
    session_time: string
    start_time: number
    end_time: number
    rows: Array<{
      0: number
      1: number
      2: number
      3: string
    }>
  }
}
export type UploadEMGSampleOutput = {
  sample_id: number
}
