import { find } from 'better-sqlite3-proxy'
import { proxy } from './proxy'

export function get_word(content: string) {
  let word = find(proxy.word, { content })
  if (word) return word
  let id = proxy.word.push({
    content,
    is_fruit: null,
    is_animal: null,
    is_transport: null,
  })
  return proxy.word[id]
}
