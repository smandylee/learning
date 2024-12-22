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
