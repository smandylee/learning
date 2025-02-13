// This file is generated automatically
// Don't edit this file directly

import { call, toParams } from './utils'

export let api_origin = '/api'

// GET /api/word-reading/actions
export function getWordReadingActions(input: GetWordReadingActionsInput): Promise<GetWordReadingActionsOutput & { error?: string }> {
  return call('GET', api_origin + `/word-reading/actions`)
}
export type GetWordReadingActionsInput = {
}
export type GetWordReadingActionsOutput = {
  actions: Array<{
    id: number
    name: string
    done: number
    total: number
  }>
}

// GET /api/word-reading/actions/:action_id
export function getWordReadingSamples(input: GetWordReadingSamplesInput): Promise<GetWordReadingSamplesOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/word-reading/actions/${params.action_id}`)
}
export type GetWordReadingSamplesInput = {
  params: {
    action_id: number
  }
}
export type GetWordReadingSamplesOutput = {
  samplers: Array<{
    sampler_code: string
    samples: Array<{
      id: number
      filename: string
    }>
  }>
}
