// This file is generated automatically
// Don't edit this file directly

import { call, toParams } from './utils'

export let api_origin = '/api'

// GET /api/samplers/:code
export function checkSamplerCode(
  input: CheckSamplerCodeInput,
): Promise<CheckSamplerCodeOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/samplers/${params.code}`)
}
export type CheckSamplerCodeInput = {
  params: {
    code: string
  }
}
export type CheckSamplerCodeOutput = {
  found: boolean
}

// GET /api/samplers
export function getSamplerList(
  input: GetSamplerListInput,
): Promise<GetSamplerListOutput & { error?: string }> {
  return call('GET', api_origin + `/samplers?` + toParams(input.query))
}
export type GetSamplerListInput = {
  query: {
    keyword: string
  }
}
export type GetSamplerListOutput = {
  samplers: Array<{
    id: number
    code: string
    name_zh: null | string
  }>
}

// GET /api/samplers/:code/tom
export function getSamplerTomForm(
  input: GetSamplerTomFormInput,
): Promise<GetSamplerTomFormOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/samplers/${params.code}/tom`)
}
export type GetSamplerTomFormInput = {
  params: {
    code: string
  }
}
export type GetSamplerTomFormOutput = {
  formData: {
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
  }
}

// GET /api/samplers/:code/ohip14
export function getOhip14Form(
  input: GetOhip14FormInput,
): Promise<GetOhip14FormOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/samplers/${params.code}/ohip14`)
}
export type GetOhip14FormInput = {
  params: {
    code: string
  }
}
export type GetOhip14FormOutput = {
  questions: Array<{
    id: number
    question: string
    frequency: null | ('0' | '1' | '2' | '3' | '4')
  }>
}

// GET /api/samplers/:code/eat10
export function getEat10Form(
  input: GetEat10FormInput,
): Promise<GetEat10FormOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/samplers/${params.code}/eat10`)
}
export type GetEat10FormInput = {
  params: {
    code: string
  }
}
export type GetEat10FormOutput = {
  questions: Array<{
    id: number
    question: string
    severity: null | ('0' | '1' | '2' | '3' | '4')
  }>
}

// GET /api/samplers/:code/demographic
export function getSamplerDemographicForm(
  input: GetSamplerDemographicFormInput,
): Promise<GetSamplerDemographicFormOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/samplers/${params.code}/demographic`)
}
export type GetSamplerDemographicFormInput = {
  params: {
    code: string
  }
}
export type GetSamplerDemographicFormOutput = {
  sampler: {
    code: string
    is_healthy_normal: null | ('non_stroke' | 'stroke')
    name_zh: null | string
    gender: null | ('male' | 'female' | 'others')
    gender_others: null | string
    nationality: null | string
    date_of_birth: null | string
    state_of_employment:
      | null
      | ('employed' | 'unemployed' | 'retired' | 'others')
    state_of_employment_others: null | string
    occupation: null | string
    economic_status: null | ('1' | '2' | '3' | '4' | '5')
    marital_status:
      | null
      | ('single' | 'married' | 'divorced' | 'widowed' | 'separated' | 'others')
    marital_status_others: null | string
    residential_type:
      | null
      | (
          | 'living_alone'
          | 'live_with_family'
          | 'community_dwelling'
          | 'institutionalized'
        )
    level_of_dependence_in_adl:
      | null
      | ('independent' | 'partially_dependent' | 'totally_dependent')
    education_level:
      | null
      | (
          | 'below_primary_school'
          | 'primary_school'
          | 'secondary_school'
          | 'tertiary_education_or_above'
        )
    literacy: null | ('literate' | 'illiterate')
    literacy_year: null | number
    medical_history: null | Array<string>
    medical_history_others: null | string
    stroke_onset_date_year: null | (string | number)
    stroke_onset_date_month: null | (string | number)
    stroke_onset_date_day: null | (string | number)
    num_of_times_of_stroke: null | number
    hemiparesis: null | ('left' | 'right' | 'both')
    stroke_subtype: null | Array<'Ischemia' | 'Hemorrhagic' | 'TIA' | 'AVM'>
    stroke_subtype_others: null | string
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
    moca_score: null | number
    moca_corrected_percentile: null | ('>16th' | '≤16th' | '≤7th' | '≤2nd')
    diet_consumed_liquid:
      | null
      | ('liquid_0' | 'liquid_1' | 'liquid_2' | 'liquid_3' | 'liquid_4')
    diet_consumed_solid: null | ('solid_4' | 'solid_5' | 'solid_6' | 'solid_7')
    diet_consumed_remarks: null | string
    inclusion_in_main_study: null | ('yes' | 'no')
  }
}

// GET /api/samplers/:code/d2
export function getSamplerD2Form(
  input: GetSamplerD2FormInput,
): Promise<GetSamplerD2FormOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/samplers/${params.code}/d2`)
}
export type GetSamplerD2FormInput = {
  params: {
    code: string
  }
}
export type GetSamplerD2FormOutput = {
  formData: {
    read_semg_pitch_1_done: null | boolean
    read_semg_pitch_1_input: null | string
    read_semg_pitch_2_done: null | boolean
    read_semg_pitch_2_input: null | string
    read_semg_pitch_3_done: null | boolean
    read_semg_pitch_3_input: null | string
    read_semg_pitch_4_done: null | boolean
    read_semg_pitch_4_input: null | string
    read_semg_pitch_5_done: null | boolean
    read_semg_pitch_5_input: null | string
    read_semg_pitch_6_done: null | boolean
    read_semg_pitch_6_input: null | string
  }
}

// GET /api/samplers/:code/d1
export function getSamplerD1Form(
  input: GetSamplerD1FormInput,
): Promise<GetSamplerD1FormOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/samplers/${params.code}/d1`)
}
export type GetSamplerD1FormInput = {
  params: {
    code: string
  }
}
export type GetSamplerD1FormOutput = {
  formData: {
    read_semg_vowel_1_done: null | boolean
    read_semg_vowel_1_input: null | string
    read_semg_vowel_2_done: null | boolean
    read_semg_vowel_2_input: null | string
    read_semg_vowel_3_done: null | boolean
    read_semg_vowel_3_input: null | string
  }
}

// GET /api/samplers/:code/c4
export function getSamplerC4Form(
  input: GetSamplerC4FormInput,
): Promise<GetSamplerC4FormOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/samplers/${params.code}/c4`)
}
export type GetSamplerC4FormInput = {
  params: {
    code: string
  }
}
export type GetSamplerC4FormOutput = {
  formData: {
    liquid:
      | null
      | ('liquid_0' | 'liquid_1' | 'liquid_2' | 'liquid_3' | 'liquid_4')
  }
}

// GET /api/samplers/:code/c3
export function getSamplerC3Form(
  input: GetSamplerC3FormInput,
): Promise<GetSamplerC3FormOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/samplers/${params.code}/c3`)
}
export type GetSamplerC3FormInput = {
  params: {
    code: string
  }
}
export type GetSamplerC3FormOutput = {
  formData: {
    read_semg_rsst_c3: null | number
  }
}

// GET /api/samplers/:code/c1
export function getSamplerC1Form(
  input: GetSamplerC1FormInput,
): Promise<GetSamplerC1FormOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/samplers/${params.code}/c1`)
}
export type GetSamplerC1FormInput = {
  params: {
    code: string
  }
}
export type GetSamplerC1FormOutput = {
  formData: {
    read_semg_resting_c1: null | boolean
  }
}

// GET /api/samplers/:code/b3
export function getSamplerB3Form(
  input: GetSamplerB3FormInput,
): Promise<GetSamplerB3FormOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/samplers/${params.code}/b3`)
}
export type GetSamplerB3FormInput = {
  params: {
    code: string
  }
}
export type GetSamplerB3FormOutput = {
  formData: {
    read_semg_chewing_b3: null | number
  }
}

// GET /api/samplers/:code/b1
export function getSamplerB1Form(
  input: GetSamplerB1FormInput,
): Promise<GetSamplerB1FormOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/samplers/${params.code}/b1`)
}
export type GetSamplerB1FormInput = {
  params: {
    code: string
  }
}
export type GetSamplerB1FormOutput = {
  formData: {
    read_semg_resting_b1: null | boolean
  }
}

// GET /api/samplers/:code/s8
export function getSamplerS8Form(
  input: GetSamplerS8FormInput,
): Promise<GetSamplerS8FormOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/samplers/${params.code}/s8`)
}
export type GetSamplerS8FormInput = {
  params: {
    code: string
  }
}
export type GetSamplerS8FormOutput = {
  formData: {
    read_face_1: null | boolean
    read_silk_1: null | boolean
    read_church_1: null | boolean
    read_flower_1: null | boolean
    read_red_1: null | boolean
    read_face_2: null | boolean
    read_silk_2: null | boolean
    read_church_2: null | boolean
    read_flower_2: null | boolean
    read_red_2: null | boolean
    fluency_total_word: null | number
    fluency_wrong_word: null | number
    fluency_repeat_word: null | number
    orientation_day: null | boolean
    orientation_month: null | boolean
    orientation_year: null | boolean
    orientation_weekday: null | boolean
    orientation_location: null | boolean
    orientation_region: null | boolean
    recall_face: null | boolean
    recall_silk: null | boolean
    recall_church: null | boolean
    recall_flower: null | boolean
    recall_red: null | boolean
    category_hint_face: null | boolean
    category_hint_silk: null | boolean
    category_hint_church: null | boolean
    category_hint_flower: null | boolean
    category_hint_red: null | boolean
    multiple_choice_face: null | boolean
    multiple_choice_silk: null | boolean
    multiple_choice_church: null | boolean
    multiple_choice_flower: null | boolean
    multiple_choice_red: null | boolean
  }
}

// GET /api/samplers/:code/s3
export function getSamplerS3Form(
  input: GetSamplerS3FormInput,
): Promise<GetSamplerS3FormOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/samplers/${params.code}/s3`)
}
export type GetSamplerS3FormInput = {
  params: {
    code: string
  }
}
export type GetSamplerS3FormOutput = {
  formData: {
    s3_dry_swallow: null | number
  }
}

// GET /api/samplers/:code/s2
export function getSamplerS2Form(
  input: GetSamplerS2FormInput,
): Promise<GetSamplerS2FormOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/samplers/${params.code}/s2`)
}
export type GetSamplerS2FormInput = {
  params: {
    code: string
  }
}
export type GetSamplerS2FormOutput = {
  formData: {
    time: 'yes' | 'partial' | 'no' | null
    setting_location: 'yes' | 'partial' | 'no' | null
    characters: 'yes' | 'partial' | 'no' | null
    introduction: 'yes' | 'partial' | 'no' | null
    plot: 'yes' | 'partial' | 'no' | null
    conflict: 'yes' | 'partial' | 'no' | null
    resolution_to_conflict: 'yes' | 'partial' | 'no' | null
    conclusion: 'yes' | 'partial' | 'no' | null
    use_of_connectives: 'yes' | 'partial' | 'no' | null
    use_of_complex_sentences: 'yes' | 'partial' | 'no' | null
    use_of_vocabularies: 'yes' | 'partial' | 'no' | null
  }
}

// GET /api/samplers/:code/s1
export function getSamplerS1Form(
  input: GetSamplerS1FormInput,
): Promise<GetSamplerS1FormOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/samplers/${params.code}/s1`)
}
export type GetSamplerS1FormInput = {
  params: {
    code: string
  }
}
export type GetSamplerS1FormOutput = {
  formData: {
    fruits: Array<{
      content: string
      order: number
      is_fruit: null | boolean
    }>
    transports: Array<{
      content: string
      order: number
      is_transport: null | boolean
    }>
  }
  fruit_hints: Array<{
    content: string
    is_fruit: null | 0
    is_transport: null | 0
    is_animal: null | 0
  }>
  transport_hints: Array<{
    content: string
    is_fruit: null | 0
    is_transport: null | 0
    is_animal: null | 0
  }>
}

// POST /api/samplers/:code/s1
export function saveSamplerS1Form(
  input: SaveSamplerS1FormInput,
): Promise<SaveSamplerS1FormOutput & { error?: string }> {
  let { params } = input
  return call('POST', api_origin + `/samplers/${params.code}/s1`, input.body)
}
export type SaveSamplerS1FormInput = {
  params: {
    code: string
  }
  body: {
    fruits: Array<{
      content: string
      order: number
      is_fruit: null | boolean
    }>
    transports: Array<{
      content: string
      order: number
      is_transport: null | boolean
    }>
  }
}
export type SaveSamplerS1FormOutput = {}

// POST /api/samplers/:code/s2
export function saveSamplerS2Form(
  input: SaveSamplerS2FormInput,
): Promise<SaveSamplerS2FormOutput & { error?: string }> {
  let { params } = input
  return call('POST', api_origin + `/samplers/${params.code}/s2`, input.body)
}
export type SaveSamplerS2FormInput = {
  params: {
    code: string
  }
  body: {
    time: 'yes' | 'partial' | 'no' | null
    setting_location: 'yes' | 'partial' | 'no' | null
    characters: 'yes' | 'partial' | 'no' | null
    introduction: 'yes' | 'partial' | 'no' | null
    plot: 'yes' | 'partial' | 'no' | null
    conflict: 'yes' | 'partial' | 'no' | null
    resolution_to_conflict: 'yes' | 'partial' | 'no' | null
    conclusion: 'yes' | 'partial' | 'no' | null
    use_of_connectives: 'yes' | 'partial' | 'no' | null
    use_of_complex_sentences: 'yes' | 'partial' | 'no' | null
    use_of_vocabularies: 'yes' | 'partial' | 'no' | null
  }
}
export type SaveSamplerS2FormOutput = {}

// POST /api/samplers/:code/s3
export function saveSamplerS3Form(
  input: SaveSamplerS3FormInput,
): Promise<SaveSamplerS3FormOutput & { error?: string }> {
  let { params } = input
  return call('POST', api_origin + `/samplers/${params.code}/s3`, input.body)
}
export type SaveSamplerS3FormInput = {
  params: {
    code: string
  }
  body: {
    s3_dry_swallow: null | number
  }
}
export type SaveSamplerS3FormOutput = {}

// POST /api/samplers/:code/s8
export function saveSamplerS8Form(
  input: SaveSamplerS8FormInput,
): Promise<SaveSamplerS8FormOutput & { error?: string }> {
  let { params } = input
  return call('POST', api_origin + `/samplers/${params.code}/s8`, input.body)
}
export type SaveSamplerS8FormInput = {
  params: {
    code: string
  }
  body: {
    read_face_1: null | boolean
    read_silk_1: null | boolean
    read_church_1: null | boolean
    read_flower_1: null | boolean
    read_red_1: null | boolean
    read_face_2: null | boolean
    read_silk_2: null | boolean
    read_church_2: null | boolean
    read_flower_2: null | boolean
    read_red_2: null | boolean
    fluency_total_word: null | number
    fluency_wrong_word: null | number
    fluency_repeat_word: null | number
    orientation_day: null | boolean
    orientation_month: null | boolean
    orientation_year: null | boolean
    orientation_weekday: null | boolean
    orientation_location: null | boolean
    orientation_region: null | boolean
    recall_face: null | boolean
    recall_silk: null | boolean
    recall_church: null | boolean
    recall_flower: null | boolean
    recall_red: null | boolean
    category_hint_face: null | boolean
    category_hint_silk: null | boolean
    category_hint_church: null | boolean
    category_hint_flower: null | boolean
    category_hint_red: null | boolean
    multiple_choice_face: null | boolean
    multiple_choice_silk: null | boolean
    multiple_choice_church: null | boolean
    multiple_choice_flower: null | boolean
    multiple_choice_red: null | boolean
  }
}
export type SaveSamplerS8FormOutput = {}

// POST /api/samplers/:code/b1
export function saveSamplerB1Form(
  input: SaveSamplerB1FormInput,
): Promise<SaveSamplerB1FormOutput & { error?: string }> {
  let { params } = input
  return call('POST', api_origin + `/samplers/${params.code}/b1`, input.body)
}
export type SaveSamplerB1FormInput = {
  params: {
    code: string
  }
  body: {
    read_semg_resting_b1: null | boolean
  }
}
export type SaveSamplerB1FormOutput = {}

// POST /api/samplers/:code/b3
export function saveSamplerB3Form(
  input: SaveSamplerB3FormInput,
): Promise<SaveSamplerB3FormOutput & { error?: string }> {
  let { params } = input
  return call('POST', api_origin + `/samplers/${params.code}/b3`, input.body)
}
export type SaveSamplerB3FormInput = {
  params: {
    code: string
  }
  body: {
    read_semg_chewing_b3: null | number
  }
}
export type SaveSamplerB3FormOutput = {}

// POST /api/samplers/:code/c1
export function saveSamplerC1Form(
  input: SaveSamplerC1FormInput,
): Promise<SaveSamplerC1FormOutput & { error?: string }> {
  let { params } = input
  return call('POST', api_origin + `/samplers/${params.code}/c1`, input.body)
}
export type SaveSamplerC1FormInput = {
  params: {
    code: string
  }
  body: {
    read_semg_resting_c1: null | boolean
  }
}
export type SaveSamplerC1FormOutput = {}

// POST /api/samplers/:code/c3
export function saveSamplerC3Form(
  input: SaveSamplerC3FormInput,
): Promise<SaveSamplerC3FormOutput & { error?: string }> {
  let { params } = input
  return call('POST', api_origin + `/samplers/${params.code}/c3`, input.body)
}
export type SaveSamplerC3FormInput = {
  params: {
    code: string
  }
  body: {
    read_semg_rsst_c3: null | number
  }
}
export type SaveSamplerC3FormOutput = {}

// POST /api/samplers/:code/c4
export function saveSamplerC4Form(
  input: SaveSamplerC4FormInput,
): Promise<SaveSamplerC4FormOutput & { error?: string }> {
  let { params } = input
  return call('POST', api_origin + `/samplers/${params.code}/c4`, input.body)
}
export type SaveSamplerC4FormInput = {
  params: {
    code: string
  }
  body: {
    liquid:
      | null
      | ('liquid_0' | 'liquid_1' | 'liquid_2' | 'liquid_3' | 'liquid_4')
  }
}
export type SaveSamplerC4FormOutput = {}

// POST /api/samplers/:code/d1
export function saveSamplerD1Form(
  input: SaveSamplerD1FormInput,
): Promise<SaveSamplerD1FormOutput & { error?: string }> {
  let { params } = input
  return call('POST', api_origin + `/samplers/${params.code}/d1`, input.body)
}
export type SaveSamplerD1FormInput = {
  params: {
    code: string
  }
  body: {
    read_semg_vowel_1_done: null | boolean
    read_semg_vowel_1_input: null | string
    read_semg_vowel_2_done: null | boolean
    read_semg_vowel_2_input: null | string
    read_semg_vowel_3_done: null | boolean
    read_semg_vowel_3_input: null | string
  }
}
export type SaveSamplerD1FormOutput = {}

// POST /api/samplers/:code/d2
export function saveSamplerD2Form(
  input: SaveSamplerD2FormInput,
): Promise<SaveSamplerD2FormOutput & { error?: string }> {
  let { params } = input
  return call('POST', api_origin + `/samplers/${params.code}/d2`, input.body)
}
export type SaveSamplerD2FormInput = {
  params: {
    code: string
  }
  body: {
    read_semg_pitch_1_done: null | boolean
    read_semg_pitch_1_input: null | string
    read_semg_pitch_2_done: null | boolean
    read_semg_pitch_2_input: null | string
    read_semg_pitch_3_done: null | boolean
    read_semg_pitch_3_input: null | string
    read_semg_pitch_4_done: null | boolean
    read_semg_pitch_4_input: null | string
    read_semg_pitch_5_done: null | boolean
    read_semg_pitch_5_input: null | string
    read_semg_pitch_6_done: null | boolean
    read_semg_pitch_6_input: null | string
  }
}
export type SaveSamplerD2FormOutput = {}

// POST /api/samplers/demographic
export function saveSamplerDemographic(
  input: SaveSamplerDemographicInput,
): Promise<SaveSamplerDemographicOutput & { error?: string }> {
  return call('POST', api_origin + `/samplers/demographic`, input.body)
}
export type SaveSamplerDemographicInput = {
  body: {
    code: string
    is_healthy_normal: null | ('non_stroke' | 'stroke')
    name_zh: null | string
    gender: null | ('male' | 'female' | 'others')
    gender_others: null | string
    nationality: null | string
    date_of_birth: null | string
    state_of_employment:
      | null
      | ('employed' | 'unemployed' | 'retired' | 'others')
    state_of_employment_others: null | string
    occupation: null | string
    economic_status: null | ('1' | '2' | '3' | '4' | '5')
    marital_status:
      | null
      | ('single' | 'married' | 'divorced' | 'widowed' | 'separated' | 'others')
    marital_status_others: null | string
    residential_type:
      | null
      | (
          | 'living_alone'
          | 'live_with_family'
          | 'community_dwelling'
          | 'institutionalized'
        )
    level_of_dependence_in_adl:
      | null
      | ('independent' | 'partially_dependent' | 'totally_dependent')
    education_level:
      | null
      | (
          | 'below_primary_school'
          | 'primary_school'
          | 'secondary_school'
          | 'tertiary_education_or_above'
        )
    literacy: null | ('literate' | 'illiterate')
    literacy_year: null | number
    medical_history: null | Array<string>
    medical_history_others: null | string
    stroke_onset_date_year: null | (string | number)
    stroke_onset_date_month: null | (string | number)
    stroke_onset_date_day: null | (string | number)
    num_of_times_of_stroke: null | number
    hemiparesis: null | ('left' | 'right' | 'both')
    stroke_subtype: null | Array<'Ischemia' | 'Hemorrhagic' | 'TIA' | 'AVM'>
    stroke_subtype_others: null | string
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
    moca_score: null | number
    moca_corrected_percentile: null | ('>16th' | '≤16th' | '≤7th' | '≤2nd')
    diet_consumed_liquid:
      | null
      | ('liquid_0' | 'liquid_1' | 'liquid_2' | 'liquid_3' | 'liquid_4')
    diet_consumed_solid: null | ('solid_4' | 'solid_5' | 'solid_6' | 'solid_7')
    diet_consumed_remarks: null | string
    inclusion_in_main_study: null | ('yes' | 'no')
  }
}
export type SaveSamplerDemographicOutput = {}

// POST /api/samplers/:code/eat10
export function saveEat10Form(
  input: SaveEat10FormInput,
): Promise<SaveEat10FormOutput & { error?: string }> {
  let { params } = input
  return call('POST', api_origin + `/samplers/${params.code}/eat10`, input.body)
}
export type SaveEat10FormInput = {
  params: {
    code: string
  }
  body: {
    responses: Array<{
      question_id: number
      severity: '0' | '1' | '2' | '3' | '4'
    }>
  }
}
export type SaveEat10FormOutput = {}

// POST /api/samplers/:code/ohip14
export function saveOhip14Form(
  input: SaveOhip14FormInput,
): Promise<SaveOhip14FormOutput & { error?: string }> {
  let { params } = input
  return call(
    'POST',
    api_origin + `/samplers/${params.code}/ohip14`,
    input.body,
  )
}
export type SaveOhip14FormInput = {
  params: {
    code: string
  }
  body: {
    responses: Array<{
      question_id: number
      frequency: '0' | '1' | '2' | '3' | '4'
    }>
  }
}
export type SaveOhip14FormOutput = {}

// POST /api/samplers/:code/tom
export function saveSamplerTomForm(
  input: SaveSamplerTomFormInput,
): Promise<SaveSamplerTomFormOutput & { error?: string }> {
  let { params } = input
  return call('POST', api_origin + `/samplers/${params.code}/tom`, input.body)
}
export type SaveSamplerTomFormInput = {
  params: {
    code: string
  }
  body: {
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
  }
}
export type SaveSamplerTomFormOutput = {}
