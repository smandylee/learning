// This file is generated automatically
// Don't edit this file directly

import { call, toParams } from './utils'

export let api_origin = '/api'

// GET /api/words
export function getWords(input: GetWordsInput): Promise<GetWordsOutput & { error?: string }> {
  return call('GET', api_origin + `/words?` + toParams(input.query))
}
export type GetWordsInput = {
  query: {
    type: "is_animal" | "is_fruit" | "is_transport"
  }
}
export type GetWordsOutput = {
  words: Array<string>
}

// GET /api/words/check
export function checkWord(input: CheckWordInput): Promise<CheckWordOutput & { error?: string }> {
  return call('GET', api_origin + `/words/check?` + toParams(input.query))
}
export type CheckWordInput = {
  query: {
    word: string
    type: "is_animal" | "is_fruit" | "is_transport"
  }
}
export type CheckWordOutput = {
  state: "correct" | "incorrect" | "default"
}
