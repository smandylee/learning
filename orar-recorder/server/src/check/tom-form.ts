import { find, unProxy } from 'better-sqlite3-proxy'
import { proxy, TomForm } from '../proxy'

for (let sampler of proxy.sampler.slice().sort((a, b) => a.id! - b.id!)) {
  let id = sampler.id!
  let code = sampler.code
  if (id < 10) continue
  if (!find(proxy.action_sample, { sampler_id: id })) continue
  let demographic = proxy.sampler_demographic[id]
  let tom = proxy.tom_form[id]
  if (!demographic && !tom) {
    console.log(code, ': missing demographic and tom')
    continue
  }
  if (!demographic) {
    console.log(code, ': missing demographic')
    continue
  }
  if (!demographic.inclusion_in_main_study) {
    console.log(code, ': missing inclusion in main study')
    continue
  }
  if (demographic.inclusion_in_main_study == 'no') {
    continue
  }
  let is_healthy_normal = demographic.is_healthy_normal
  if (!is_healthy_normal) {
    console.log(code, ': missing healthy normal')
    continue
  }
  if (is_healthy_normal == 'non_stroke') {
    continue
  }
  if (!tom) {
    console.log(code, ': missing tom form')
    continue
  }
  tom = unProxy(tom)
  let missingFields = Object.keys(tom).filter(
    key => tom[key as keyof TomForm] == null,
  )
  if (missingFields.length > 0) {
    console.log(code, ': missing tom fields:', missingFields.join(', '))
  }
}
