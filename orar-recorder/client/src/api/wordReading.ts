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
  }>
}
