// This file is generated automatically
// Don't edit this file directly

import { call, toParams } from './utils'

export let api_origin = '/api'

// GET /api/actions
export function getActions(input: GetActionsInput): Promise<GetActionsOutput & { error?: string }> {
  return call('GET', api_origin + `/actions`)
}
export type GetActionsInput = {
}
export type GetActionsOutput = {
  actions: Array<{
    id: number
    name: string
    desc: string
    file_id: number
    cover_image: string
    filename: string
    voice_only: boolean
    order: number
  }>
}

// GET /api/actions/:action_id/voice_only
export function getActionVoiceOnly(input: GetActionVoiceOnlyInput): Promise<GetActionVoiceOnlyOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/actions/${params.action_id}/voice_only`)
}
export type GetActionVoiceOnlyInput = {
  params: {
    action_id: number
  }
}
export type GetActionVoiceOnlyOutput = {
  voice_only: boolean
}

// GET /api/actions/:action_id/name
export function getActionName(input: GetActionNameInput): Promise<GetActionNameOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/actions/${params.action_id}/name`)
}
export type GetActionNameInput = {
  params: {
    action_id: number
  }
}
export type GetActionNameOutput = {
  action_name: string
}

// POST /api/actions/:action_id/update
export function updateAction(input: UpdateActionInput): Promise<UpdateActionOutput & { error?: string }> {
  let { params } = input
  return call('POST', api_origin + `/actions/${params.action_id}/update`, input.body)
}
export type UpdateActionInput = {
  params: {
    action_id: number
  }
  body: {
    name: string
    desc: string
    voice_only: boolean
    order: number
  }
}
export type UpdateActionOutput = {
}

// GET /api/actions/completed
export function getCompletedActionIds(input: GetCompletedActionIdsInput): Promise<GetCompletedActionIdsOutput & { error?: string }> {
  return call('GET', api_origin + `/actions/completed?` + toParams(input.query))
}
export type GetCompletedActionIdsInput = {
  query: {
    sampler_code: string
  }
}
export type GetCompletedActionIdsOutput = {
  completed_actions: Array<{
    action_id: number
    records: Array<{
      record_id: number
      filename: string
      upload_time: number
      mark_final_time: null | number
    }>
  }>
}

// POST /api/actions/sample
export function submitActionSample(input: SubmitActionSampleInput): Promise<SubmitActionSampleOutput & { error?: string }> {
  return call('POST', api_origin + `/actions/sample`, input.body)
}
export type SubmitActionSampleInput = {
  body: {
    file_id: number
    sampler_code: string
    action_id: number
  }
}
export type SubmitActionSampleOutput = {
}

// PATCH /api/actions/:record_id/final
export function markActionSampleFinal(input: MarkActionSampleFinalInput): Promise<MarkActionSampleFinalOutput & { error?: string }> {
  let { params } = input
  return call('PATCH', api_origin + `/actions/${params.record_id}/final`)
}
export type MarkActionSampleFinalInput = {
  params: {
    record_id: number
  }
}
export type MarkActionSampleFinalOutput = {
}
