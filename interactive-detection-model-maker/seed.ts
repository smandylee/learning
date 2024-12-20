import { array, object, string } from 'cast.ts'

export type SeedData = {
  persons: { name: string }[]
  actions: { name: string }[]
  videos: {
    // path in local filesystem or web url
    path: string
    person_name: string
    action_name: string
  }[]
}

let parser = object({
  persons: array(object({ name: string() })),
  actions: array(object({ name: string() })),
  videos: array(
    object({
      path: string(),
      person_name: string(),
      action_name: string(),
    }),
  ),
})

async function main() {
  let file = './res/seed.json'
  let json = require(file)
  let seedData = parser.parse(json)

  for (let person of seedData.persons) {
  }
}

main().catch(e => console.error(e))
