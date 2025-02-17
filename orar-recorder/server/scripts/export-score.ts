import { YEAR } from '@beenotung/tslib/time'
import { proxy, Sampler } from '../src/proxy'
import { filter, find, unProxy } from 'better-sqlite3-proxy'
import { writeFileSync } from 'fs'
import { json_to_csv, to_csv } from '@beenotung/tslib/csv'

type Row1 = {
  sampler_code: string

  // score
  frowning: null | number
  open_jaw_wide: null | number
  jaw_left: null | number
  jaw_right: null | number
  lip_retraction: null | number
  lip_protrusion: null | number
  // puff_cheek: null | number

  // TOM score
  dysarthria_impairment_score: null | number
  dysphagia_impairment_score: null | number
  tongue_strength_score: null | number
  tongue_rom_score: null | number
  tongue_coordination_score: null | number
  lips_strength_score: null | number
  lips_rom_score: null | number
  lips_coordination_score: null | number
  jaw_strength_score: null | number
  jaw_rom_score: null | number
  jaw_coordination_score: null | number
  articulation_score: null | number
  prosody_score: null | number
  resonance_score: null | number
  phonation_score: null | number
  respiration_score: null | number
  oral_dysphagia_score: null | number
  pharyngeal_dysphagia_score: null | number

  // demographic
  age: null | number
  is_healthy_normal: null | ('non_stroke' | 'stroke')
  gender: null | ('male' | 'female' | 'others')
  nationality: null | string
  state_of_employment: null | ('employed' | 'unemployed' | 'retired' | 'others')
  state_of_employment_others: null | string
  occupation: null | string
  medical_history: null | string // json
  medical_history_others: null | string
  moca_score: null | number
  moca_corrected_percentile: null | ('>16th' | '≤16th' | '≤7th' | '≤2nd')
  use_of_denture_occlusion:
    | null
    | (
        | 'nil'
        | 'partial_upper'
        | 'partial_lower'
        | 'partial_upper_and_lower'
        | 'full'
      )
  num_of_occluded_teeth_pair: null | number
  diet_consumed_liquid:
    | null
    | ('liquid_0' | 'liquid_1' | 'liquid_2' | 'liquid_3' | 'liquid_4')
  diet_consumed_solid: null | ('solid_4' | 'solid_5' | 'solid_6' | 'solid_7')
}

type Row = {
  sampler_code: string
  is_healthy_normal: null | 'non_stroke' | 'stroke'
  gender: null | 'male' | 'female' | 'others'
  age: null | number
  age_group: null | string
  moca_score: null | number
  num_of_occluded_teeth_pair: null | number
  diet_consumed_liquid: null | string
  diet_consumed_solid: null | string
  raw_score_mouth_open: null | number
  raw_score_lip_retraction: null | number
}

function calc_age(date_of_birth: string | null) {
  if (!date_of_birth) return null
  let age = Date.now() - new Date(date_of_birth).getTime()
  return Math.floor(age / YEAR)
}

function calc_age_group(age: number | null) {
  if (!age) return null
  let low = Math.floor(age / 10) * 10
  let high = low + 9
  return `${low}-${high}`
}

function get_score(input: {
  sampler_id: number
  action_name: string
}): null | number {
  let sampler_id = input.sampler_id

  let action = find(proxy.action, { name: input.action_name })
  if (!action) throw new Error(`action not found: ${input.action_name}`)
  let action_id = action.id!

  let rows = filter(proxy.action_sample, {
    sampler_id,
    action_id,
  })
  if (rows.length === 0) return null

  let row = rows.length === 1 ? rows[0] : rows.find(row => row.mark_final_time)
  if (!row) {
    console.debug({
      rows: rows.length,
      all: rows.map(unProxy),
    })
    throw new Error('which row is final?')
  }

  // return row.score_max
  return 0.5 // TODO update the query using action_sample_score
}

let population: Row[] = []

let samplers = proxy.sampler
  .slice()
  .filter(sampler => sampler.id! >= 10)
  .sort((a, b) => a.id! - b.id!)

for (let sampler of samplers) {
  let demographic = proxy.sampler_demographic[sampler.id!] || null
  if (!demographic) continue
  if (demographic.inclusion_in_main_study == 'no') continue
  let tom = proxy.tom_form[sampler.id!] || null

  let age = calc_age(demographic.date_of_birth)

  population.push({
    sampler_code: sampler.code,

    // score
    // frowning: get_score({
    //   sampler_id: sampler.id!,
    //   action_name: 'Frowning',
    // }),
    raw_score_mouth_open: get_score({
      sampler_id: sampler.id!,
      action_name: 'Open jaw wide',
    }),
    raw_score_lip_retraction: get_score({
      sampler_id: sampler.id!,
      action_name: 'Lip retraction',
    }),
    // lip_protrusion: get_score({
    //   sampler_id: sampler.id!,
    //   action_name: 'Lip protrusion',
    // }),
    // puff_cheek: get_score({
    //   sampler_id: sampler.id!,
    //   action_name: 'Puff Cheek',
    // }),

    // TOM score
    // dysarthria_impairment_score: tom?.dysarthria_impairment_score,
    // dysphagia_impairment_score: tom?.dysphagia_impairment_score,
    // tongue_strength_score: tom?.tongue_strength_score,
    // tongue_rom_score: tom?.tongue_rom_score,
    // tongue_coordination_score: tom?.tongue_coordination_score,
    // lips_strength_score: tom?.lips_strength_score,
    // lips_rom_score: tom?.lips_rom_score,
    // lips_coordination_score: tom?.lips_coordination_score,
    // jaw_strength_score: tom?.jaw_strength_score,
    // jaw_rom_score: tom?.jaw_rom_score,
    // jaw_coordination_score: tom?.jaw_coordination_score,
    // articulation_score: tom?.articulation_score,
    // prosody_score: tom?.prosody_score,
    // resonance_score: tom?.resonance_score,
    // phonation_score: tom?.phonation_score,
    // respiration_score: tom?.respiration_score,
    // oral_dysphagia_score: tom?.oral_dysphagia_score,
    // pharyngeal_dysphagia_score: tom?.pharyngeal_dysphagia_score,

    // demographic
    age,
    age_group: calc_age_group(age),
    is_healthy_normal: demographic?.is_healthy_normal,
    gender: demographic?.gender,
    // nationality: demographic?.nationality,
    // state_of_employment: demographic?.state_of_employment,
    // state_of_employment_others: demographic?.state_of_employment_others,
    // occupation: demographic?.occupation,
    // medical_history: demographic?.medical_history,
    // medical_history_others: demographic?.medical_history_others,
    moca_score: demographic?.moca_score,
    // moca_corrected_percentile: demographic?.moca_corrected_percentile,
    // use_of_denture_occlusion: demographic?.use_of_denture_occlusion,
    num_of_occluded_teeth_pair: demographic?.num_of_occluded_teeth_pair,
    diet_consumed_liquid: demographic?.diet_consumed_liquid,
    diet_consumed_solid: demographic?.diet_consumed_solid,
  })
}

writeFileSync('res/population.json', JSON.stringify(population, null, 2))
writeFileSync('res/population.csv', to_csv(json_to_csv(population)))
