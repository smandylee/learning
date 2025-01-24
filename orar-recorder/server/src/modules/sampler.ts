import {
  array,
  literal,
  boolean,
  dict,
  float,
  id,
  nullable,
  number,
  object,
  or,
  Parser,
  string,
  values,
} from 'cast.ts'
import { defModule } from '../api'
import { del, filter, find, seedRow, unProxy } from 'better-sqlite3-proxy'
import {
  C4Form,
  proxy,
  S1Form,
  S2Form,
  S3Form,
  S8Form,
  B1Form,
  B3Form,
  C1Form,
  C3Form,
  D1Form,
  D2Form,
  SamplerDemographic,
  TomForm,
} from '../proxy'
import { HttpError } from '../http.error'
import { db } from '../db'
import { get_word } from '../word'

export let samplerModule = defModule({ name: 'sampler' })
let { defAPI } = samplerModule

defAPI('GET', '/samplers/:code', {
  name: 'checkSamplerCode',
  inputParser: object({
    params: object({
      code: string(),
    }),
  }),
  outputParser: object({ found: boolean() }),
  jwt: false,
  fn(input) {
    let row = find(proxy.sampler, { code: input.params.code })
    return { found: !!row }
  },
})

let search_sampler = db.prepare<
  { keyword: string },
  {
    id: number
    code: string
    name_zh: string | null
  }
>(/* sql */ `
select
  sampler.id
, sampler.code
, sampler_demographic.name_zh
from sampler
left join sampler_demographic on sampler.id = sampler_demographic.id
where sampler.code like :keyword
   or sampler_demographic.name_zh like :keyword
order by sampler.id asc
limit 10
`)

defAPI('GET', '/samplers', {
  name: 'getSamplerList',
  inputParser: object({
    query: object({
      keyword: string(),
    }),
  }),
  outputParser: object({
    samplers: array(
      object({
        id: id(),
        code: string(),
        name_zh: nullable(string()),
      }),
    ),
  }),
  jwt: true,
  fn(input, jwt) {
    if (jwt.is_admin) {
      return {
        samplers: search_sampler.all({
          keyword: '%' + input.query.keyword + '%',
        }),
      }
    }

    let sampler = find(proxy.sampler, { code: input.query.keyword })
    if (!sampler) throw new HttpError(404, 'sampler not found')

    let id = sampler.id!

    let name_zh = proxy.sampler_demographic[id]?.name_zh || null

    return {
      samplers: [{ id, code: sampler.code, name_zh }],
    }
  },
})

let tomScore = nullable(number({ min: -1, max: 5 }))

let tomForm = object({
  dysarthria_impairment_score: tomScore,
  dysphagia_impairment_score: tomScore,
  tongue_strength_score: tomScore,
  tongue_rom_score: tomScore,
  tongue_coordination_score: tomScore,
  lips_strength_score: tomScore,
  lips_rom_score: tomScore,
  lips_coordination_score: tomScore,
  jaw_strength_score: tomScore,
  jaw_rom_score: tomScore,
  jaw_coordination_score: tomScore,
  articulation_score: tomScore,
  prosody_score: tomScore,
  resonance_score: tomScore,
  phonation_score: tomScore,
  respiration_score: tomScore,
  oral_dysphagia_score: tomScore,
  pharyngeal_dysphagia_score: tomScore,
})

let select_tom_form = db.prepare<{ code: string }, TomForm>(/*sql*/ `
select
  tom_form.*
from sampler
left join tom_form on sampler.id = tom_form.id
where sampler.code = :code
`)

defAPI('GET', '/samplers/:code/form-status', {
  name: 'getSamplerFormStatus',
  inputParser: object({
    params: object({
      code: string(),
    }),
  }),
  outputParser: object({
    forms: array(
      object({
        form: string(),
        completed: boolean(),
        hasStarted: boolean(),
        not_needed: boolean(),
      }),
    ),
  }),
  jwt: true,
  fn(input) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) throw new HttpError(404, 'sampler not found')
    let is_healthy_normal =
      proxy.sampler_demographic[sampler.id!]?.is_healthy_normal

    let forms = [
      'sampler_demographic',
      'c4_form',
      's1_form',
      's2_form',
      's3_form',
      's8_form',
      'd2_form',
      'd1_form',
      'c3_form',
      'c1_form',
      'b3_form',
      'b1_form',
      'tom_form',
    ]

    let result = []

    for (let form of forms) {
      let row = db
        .prepare(`select * from ${form} where id = ?`)
        .get(sampler.id!)
      let completed = false
      let hasStarted = false
      let not_needed = false

      if (row) {
        completed = !Object.values(row).some(value => value === null)
        hasStarted = Object.values(row).some(value => value !== null)
      }

      // Special handling for tom_form, eat10_form and ohip14_form
      if (form === 'eat10_form') {
        let count = filter(proxy.eat10_response, {
          sampler_id: sampler.id!,
        }).length
        completed = count === 10
        hasStarted = count > 0
      } else if (form === 'ohip14_form') {
        let count = filter(proxy.ohip14_response, {
          sampler_id: sampler.id!,
        }).length
        completed = count === 14
        hasStarted = count > 0
      } else if (form === 'tom_form') {
        if (is_healthy_normal == 'non_stroke') {
          not_needed = true
        }
      }
      result.push({
        form,
        completed,
        hasStarted,
        not_needed,
      })
    }

    return { forms: result }
  },
})

defAPI('GET', '/samplers/:code/tom', {
  name: 'getSamplerTomForm',
  inputParser: object({
    params: object({ code: string() }),
  }),
  outputParser: object({
    formData: tomForm,
  }),
  jwt: true,
  fn(input) {
    let form = select_tom_form.get({ code: input.params.code })
    if (!form) throw new HttpError(404, 'sampler not found')
    return {
      formData: form,
    }
  },
})

let select_ohip14_questionnaire = db.prepare<
  { sampler_id: number },
  {
    id: number
    question: string
    frequency: '0' | '1' | '2' | '3' | '4' | null
  }
>(/*sql*/ `
select
  question.id
, question.question
, response.frequency
from ohip14_question as question
left join ohip14_response as response on response.question_id = question.id and response.sampler_id = :sampler_id
group by question.id
`)

defAPI('GET', '/samplers/:code/ohip14', {
  name: 'getOhip14Form',
  inputParser: object({
    params: object({
      code: string(),
    }),
  }),
  outputParser: object({
    questions: array(
      object({
        id: id(),
        question: string(),
        frequency: nullable(
          values([
            '0' as const,
            '1' as const,
            '2' as const,
            '3' as const,
            '4' as const,
          ]),
        ),
      }),
    ),
  }),
  jwt: true,
  fn(input) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) throw new HttpError(404, 'sampler not found')
    let rows = select_ohip14_questionnaire.all({ sampler_id: sampler.id! })
    return {
      questions: rows,
    }
  },
})

let select_eat10_questionnaire = db.prepare<
  { sampler_id: number },
  {
    id: number
    question: string
    severity: '0' | '1' | '2' | '3' | '4' | null
  }
>(/*sql*/ `
select
  question.id
, question.question
, response.severity
from eat10_question as question
left join eat10_response as response on response.question_id = question.id and response.sampler_id = :sampler_id
group by question.id
`)

defAPI('GET', '/samplers/:code/eat10', {
  name: 'getEat10Form',
  inputParser: object({
    params: object({
      code: string(),
    }),
  }),
  outputParser: object({
    questions: array(
      object({
        id: id(),
        question: string(),
        severity: nullable(
          values([
            '0' as const,
            '1' as const,
            '2' as const,
            '3' as const,
            '4' as const,
          ]),
        ),
      }),
    ),
  }),
  jwt: true,
  fn(input) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) throw new HttpError(404, 'sampler not found')
    let rows = select_eat10_questionnaire.all({ sampler_id: sampler.id! })
    return {
      questions: rows,
    }
  },
})

const demographicForm = object({
  // id: id(),
  code: string(),
  is_healthy_normal: nullable(
    values(['non_stroke' as const, 'stroke' as const]),
  ),
  name_zh: nullable(string()),
  gender: nullable(
    values(['male' as const, 'female' as const, 'others' as const]),
  ),
  gender_others: nullable(string()),
  nationality: nullable(string()),
  date_of_birth: nullable(string()),
  state_of_employment: nullable(
    values([
      'employed' as const,
      'unemployed' as const,
      'retired' as const,
      'others' as const,
    ]),
  ),
  state_of_employment_others: nullable(string()),
  occupation: nullable(string()),
  economic_status: nullable(
    values([
      '1' as const,
      '2' as const,
      '3' as const,
      '4' as const,
      '5' as const,
    ]),
  ),
  marital_status: nullable(
    values([
      'single' as const,
      'married' as const,
      'divorced' as const,
      'widowed' as const,
      'separated' as const,
      'others' as const,
    ]),
  ),
  marital_status_others: nullable(string()),
  residential_type: nullable(
    values([
      'living_alone' as const,
      'live_with_family' as const,
      'community_dwelling' as const,
      'institutionalized' as const,
    ]),
  ),
  level_of_dependence_in_adl: nullable(
    values([
      'independent' as const,
      'partially_dependent' as const,
      'totally_dependent' as const,
    ]),
  ),
  education_level: nullable(
    values([
      'below_primary_school' as const,
      'primary_school' as const,
      'secondary_school' as const,
      'tertiary_education_or_above' as const,
    ]),
  ),
  literacy: nullable(values(['literate' as const, 'illiterate' as const])),
  literacy_year: nullable(number({ min: 0 })),
  medical_history: nullable(array(string())),
  medical_history_others: nullable(string()),
  stroke_onset_date_year: nullable(or([string(), number()])) as Parser<
    number | string | null
  >,
  stroke_onset_date_month: nullable(or([string(), number()])) as Parser<
    number | string | null
  >,
  stroke_onset_date_day: nullable(or([string(), number()])) as Parser<
    number | string | null
  >,
  num_of_times_of_stroke: nullable(number({ min: 0 })),
  hemiparesis: nullable(
    values(['left' as const, 'right' as const, 'both' as const]),
  ),
  stroke_subtype: nullable(
    array(
      values([
        'Ischemia' as const,
        'Hemorrhagic' as const,
        'TIA' as const,
        'AVM' as const,
      ]),
    ),
  ),
  stroke_subtype_others: nullable(string()),
  use_of_denture_occlusion: nullable(
    values([
      'nil' as const,
      'partial_upper' as const,
      'partial_lower' as const,
      'partial_upper_and_lower' as const,
      'full' as const,
    ]),
  ),
  num_of_occluded_teeth_pair: nullable(number({ min: 0 })),
  moca_score: nullable(number({ min: 0, max: 30 })),
  moca_corrected_percentile: nullable(
    values([
      '>16th' as const,
      '≤16th' as const,
      '≤7th' as const,
      '≤2nd' as const,
    ]),
  ),
  diet_consumed_liquid: nullable(
    values([
      'liquid_0' as const,
      'liquid_1' as const,
      'liquid_2' as const,
      'liquid_3' as const,
      'liquid_4' as const,
    ]),
  ),
  diet_consumed_solid: nullable(
    values([
      'solid_4' as const,
      'solid_5' as const,
      'solid_6' as const,
      'solid_7' as const,
    ]),
  ),
  diet_consumed_remarks: nullable(string()),
  inclusion_in_main_study: nullable(values(['yes' as const, 'no' as const])),
})

let emptyDemographic: SamplerDemographic = {
  id: null,
  is_healthy_normal: null,
  name_zh: null,
  gender: null,
  gender_others: null,
  nationality: null,
  date_of_birth: null,
  state_of_employment: null,
  state_of_employment_others: null,
  occupation: null,
  economic_status: null,
  marital_status: null,
  marital_status_others: null,
  residential_type: null,
  level_of_dependence_in_adl: null,
  education_level: null,
  literacy: null,
  literacy_year: null,
  medical_history: null,
  medical_history_others: null,
  stroke_onset_date_year: null,
  stroke_onset_date_month: null,
  stroke_onset_date_day: null,
  num_of_times_of_stroke: null,
  hemiparesis: null,
  stroke_subtype: null,
  stroke_subtype_others: null,
  use_of_denture_occlusion: null,
  num_of_occluded_teeth_pair: null,
  moca_score: null,
  moca_corrected_percentile: null,
  diet_consumed_liquid: null,
  diet_consumed_solid: null,
  diet_consumed_remarks: null,
  inclusion_in_main_study: null,
}

defAPI('GET', '/samplers/:code/demographic', {
  name: 'getSamplerDemographicForm',
  inputParser: object({
    params: object({ code: string() }),
  }),
  outputParser: object({
    sampler: demographicForm,
  }),
  jwt: true,
  fn(input) {
    function getForm() {
      let sampler = find(proxy.sampler, { code: input.params.code })
      if (!sampler) throw new HttpError(404, 'sampler not found')
      let demographic: SamplerDemographic =
        proxy.sampler_demographic[sampler.id!] || emptyDemographic
      return {
        sampler: {
          id: sampler.id!,
          code: sampler.code,
          is_healthy_normal: demographic.is_healthy_normal,
          name_zh: demographic.name_zh,
          gender: demographic.gender,
          gender_others: demographic.gender_others,
          nationality: demographic.nationality,
          date_of_birth: demographic.date_of_birth,
          state_of_employment: demographic.state_of_employment,
          state_of_employment_others: demographic.state_of_employment_others,
          occupation: demographic.occupation,
          economic_status: demographic.economic_status,
          marital_status: demographic.marital_status,
          marital_status_others: demographic.marital_status_others,
          residential_type: demographic.residential_type,
          level_of_dependence_in_adl: demographic.level_of_dependence_in_adl,
          education_level: demographic.education_level,
          literacy: demographic.literacy,
          literacy_year: demographic.literacy_year,
          medical_history: JSON.parse(demographic.medical_history || '[]'),
          medical_history_others: demographic.medical_history_others,
          stroke_onset_date_year: demographic.stroke_onset_date_year,
          stroke_onset_date_month: demographic.stroke_onset_date_month,
          stroke_onset_date_day: demographic.stroke_onset_date_day,
          num_of_times_of_stroke: demographic.num_of_times_of_stroke,
          hemiparesis: demographic.hemiparesis,
          stroke_subtype: JSON.parse(demographic.stroke_subtype || '[]'),
          stroke_subtype_others: demographic.stroke_subtype_others,
          use_of_denture_occlusion: demographic.use_of_denture_occlusion,
          num_of_occluded_teeth_pair: demographic.num_of_occluded_teeth_pair,
          moca_score: demographic.moca_score,
          moca_corrected_percentile: demographic.moca_corrected_percentile,
          diet_consumed_liquid: demographic.diet_consumed_liquid,
          diet_consumed_solid: demographic.diet_consumed_solid,
          diet_consumed_remarks: demographic.diet_consumed_remarks,
          inclusion_in_main_study: demographic.inclusion_in_main_study,
        },
      }
    }
    return getForm()
  },
})

let d2Form = object({
  read_semg_pitch_1_done: nullable(boolean()),
  read_semg_pitch_1_input: nullable(string()),
  read_semg_pitch_2_done: nullable(boolean()),
  read_semg_pitch_2_input: nullable(string()),
  read_semg_pitch_3_done: nullable(boolean()),
  read_semg_pitch_3_input: nullable(string()),
  read_semg_pitch_4_done: nullable(boolean()),
  read_semg_pitch_4_input: nullable(string()),
  read_semg_pitch_5_done: nullable(boolean()),
  read_semg_pitch_5_input: nullable(string()),
  read_semg_pitch_6_done: nullable(boolean()),
  read_semg_pitch_6_input: nullable(string()),
})

defAPI('GET', '/samplers/:code/d2', {
  name: 'getSamplerD2Form',
  inputParser: object({
    params: object({ code: string() }),
  }),
  outputParser: object({
    formData: d2Form,
  }),
  jwt: true,
  fn(input) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) throw new HttpError(404, 'sampler not found')
    let form = proxy.d2_form[sampler.id!]
    return {
      formData: {
        read_semg_pitch_1_done: form?.read_semg_pitch_1_done ?? null,
        read_semg_pitch_1_input: form?.read_semg_pitch_1_input ?? null,
        read_semg_pitch_2_done: form?.read_semg_pitch_2_done ?? null,
        read_semg_pitch_2_input: form?.read_semg_pitch_2_input ?? null,
        read_semg_pitch_3_done: form?.read_semg_pitch_3_done ?? null,
        read_semg_pitch_3_input: form?.read_semg_pitch_3_input ?? null,
        read_semg_pitch_4_done: form?.read_semg_pitch_4_done ?? null,
        read_semg_pitch_4_input: form?.read_semg_pitch_4_input ?? null,
        read_semg_pitch_5_done: form?.read_semg_pitch_5_done ?? null,
        read_semg_pitch_5_input: form?.read_semg_pitch_5_input ?? null,
        read_semg_pitch_6_done: form?.read_semg_pitch_6_done ?? null,
        read_semg_pitch_6_input: form?.read_semg_pitch_6_input ?? null,
      },
    }
  },
})

let d1Form = object({
  read_semg_vowel_1_done: nullable(boolean()),
  read_semg_vowel_1_input: nullable(string()),
  read_semg_vowel_2_done: nullable(boolean()),
  read_semg_vowel_2_input: nullable(string()),
  read_semg_vowel_3_done: nullable(boolean()),
  read_semg_vowel_3_input: nullable(string()),
})

defAPI('GET', '/samplers/:code/d1', {
  name: 'getSamplerD1Form',
  inputParser: object({
    params: object({ code: string() }),
  }),
  outputParser: object({
    formData: d1Form,
  }),
  jwt: true,
  fn(input) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) throw new HttpError(404, 'sampler not found')
    let form = proxy.d1_form[sampler.id!]
    return {
      formData: {
        read_semg_vowel_1_done: form?.read_semg_vowel_1_done ?? null,
        read_semg_vowel_1_input: form?.read_semg_vowel_1_input ?? null,
        read_semg_vowel_2_done: form?.read_semg_vowel_2_done ?? null,
        read_semg_vowel_2_input: form?.read_semg_vowel_2_input ?? null,
        read_semg_vowel_3_done: form?.read_semg_vowel_3_done ?? null,
        read_semg_vowel_3_input: form?.read_semg_vowel_3_input ?? null,
      },
    }
  },
})

let c4Form = object({
  liquid: nullable(
    values([
      'liquid_0' as const,
      'liquid_1' as const,
      'liquid_2' as const,
      'liquid_3' as const,
      'liquid_4' as const,
    ]),
  ),
})

defAPI('GET', '/samplers/:code/c4', {
  name: 'getSamplerC4Form',
  inputParser: object({
    params: object({ code: string() }),
  }),
  outputParser: object({
    formData: c4Form,
  }),
  jwt: true,
  fn(input) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) throw new HttpError(404, 'sampler not found')
    let sampler_id = sampler.id!
    let form = proxy.c4_form[sampler_id]
    return {
      formData: {
        liquid: form?.liquid || null,
      },
    }
  },
})

let c3Form = object({
  read_semg_rsst_c3: nullable(number()),
})

defAPI('GET', '/samplers/:code/c3', {
  name: 'getSamplerC3Form',
  inputParser: object({
    params: object({ code: string() }),
  }),
  outputParser: object({
    formData: object({
      read_semg_rsst_c3: nullable(number()),
    }),
  }),
  jwt: true,
  fn(input) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) throw new HttpError(404, 'sampler not found')
    let form = proxy.c3_form[sampler.id!]
    return {
      formData: {
        read_semg_rsst_c3: form?.read_semg_rsst_c3 ?? null,
      },
    }
  },
})

let c1Form = object({
  read_semg_resting_c1: nullable(boolean()),
})

defAPI('GET', '/samplers/:code/c1', {
  name: 'getSamplerC1Form',
  inputParser: object({
    params: object({ code: string() }),
  }),
  outputParser: object({
    formData: c1Form,
  }),
  jwt: true,
  fn(input) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) throw new HttpError(404, 'sampler not found')
    let form = proxy.c1_form[sampler.id!]
    return {
      formData: {
        read_semg_resting_c1: form?.read_semg_resting_c1 ?? null,
      },
    }
  },
})

let b3Form = object({
  read_semg_chewing_b3: nullable(number()),
})

defAPI('GET', '/samplers/:code/b3', {
  name: 'getSamplerB3Form',
  inputParser: object({
    params: object({ code: string() }),
  }),
  outputParser: object({
    formData: object({
      read_semg_chewing_b3: nullable(number()),
    }),
  }),
  jwt: true,
  fn(input) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) throw new HttpError(404, 'sampler not found')
    let form = proxy.b3_form[sampler.id!]
    return {
      formData: {
        read_semg_chewing_b3: form?.read_semg_chewing_b3 ?? null,
      },
    }
  },
})

let b1Form = object({
  read_semg_resting_b1: nullable(boolean()),
})

defAPI('GET', '/samplers/:code/b1', {
  name: 'getSamplerB1Form',
  inputParser: object({
    params: object({ code: string() }),
  }),
  outputParser: object({
    formData: b1Form,
  }),
  jwt: true,
  fn(input) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) throw new HttpError(404, 'sampler not found')
    let form = proxy.b1_form[sampler.id!]
    return {
      formData: {
        read_semg_resting_b1: form?.read_semg_resting_b1 ?? null,
      },
    }
  },
})

let s8Form = object({
  read_face_1: nullable(boolean()),
  read_silk_1: nullable(boolean()),
  read_church_1: nullable(boolean()),
  read_flower_1: nullable(boolean()),
  read_red_1: nullable(boolean()),
  read_face_2: nullable(boolean()),
  read_silk_2: nullable(boolean()),
  read_church_2: nullable(boolean()),
  read_flower_2: nullable(boolean()),
  read_red_2: nullable(boolean()),
  fluency_total_word: nullable(number({ min: 0 })),
  fluency_wrong_word: nullable(number({ min: 0 })),
  fluency_repeat_word: nullable(number({ min: 0 })),
  // animals: array(
  //   object({
  //     content: string({ trim: true }),
  //     order: float(),
  //     is_animal: nullable(boolean()),
  //   }),
  // ),
  orientation_day: nullable(boolean()),
  orientation_month: nullable(boolean()),
  orientation_year: nullable(boolean()),
  orientation_weekday: nullable(boolean()),
  orientation_location: nullable(boolean()),
  orientation_region: nullable(boolean()),
  recall_face: nullable(boolean()),
  recall_silk: nullable(boolean()),
  recall_church: nullable(boolean()),
  recall_flower: nullable(boolean()),
  recall_red: nullable(boolean()),
  category_hint_face: nullable(boolean()),
  category_hint_silk: nullable(boolean()),
  category_hint_church: nullable(boolean()),
  category_hint_flower: nullable(boolean()),
  category_hint_red: nullable(boolean()),
  multiple_choice_face: nullable(boolean()),
  multiple_choice_silk: nullable(boolean()),
  multiple_choice_church: nullable(boolean()),
  multiple_choice_flower: nullable(boolean()),
  multiple_choice_red: nullable(boolean()),
})

let select_s8_form_animals = db.prepare<
  { s8_form_id: number },
  {
    content: string
    order: number
    is_fruit: boolean | null
    is_transport: boolean | null
    is_animal: boolean | null
  }
>(/*sql*/ `
select
  word.content
, s8_animal."order"
, word.is_fruit
, word.is_transport
, word.is_animal
from s8_animal
left join word on word.id = s8_animal.word_id
where s8_form_id = :s8_form_id
order by "order" asc
`)

let select_s8_hint = db.prepare<
  void[],
  {
    content: string
    is_fruit: 0 | null
    is_transport: 0 | null
    is_animal: 0 | null
  }
>(/* sql */ `
select
  word.content
, word.is_fruit
, word.is_transport
, word.is_animal
from word
inner join s8_animal on s8_animal.word_id = word.id
where word.is_animal is null or word.is_animal = 0
group by word.id
`)

defAPI('GET', '/samplers/:code/s8', {
  name: 'getSamplerS8Form',
  inputParser: object({
    params: object({ code: string() }),
  }),
  outputParser: object({
    formData: s8Form,
    // hints: array(
    //   object({
    //     content: string(),
    //     is_fruit: nullable(literal(0)),
    //     is_transport: nullable(literal(0)),
    //     is_animal: nullable(literal(0)),
    //   }),
    // ),
  }),
  jwt: true,
  fn(input) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) throw new HttpError(404, 'sampler not found')

    let form = proxy.s8_form[sampler.id!]
    // let animals = select_s8_form_animals.all({ s8_form_id: sampler.id! })

    // let hints = select_s8_hint.all()

    return {
      formData: {
        read_face_1: form?.read_face_1 ?? null,
        read_silk_1: form?.read_silk_1 ?? null,
        read_church_1: form?.read_church_1 ?? null,
        read_flower_1: form?.read_flower_1 ?? null,
        read_red_1: form?.read_red_1 ?? null,
        read_face_2: form?.read_face_2 ?? null,
        read_silk_2: form?.read_silk_2 ?? null,
        read_church_2: form?.read_church_2 ?? null,
        read_flower_2: form?.read_flower_2 ?? null,
        read_red_2: form?.read_red_2 ?? null,
        fluency_total_word: form?.fluency_total_word ?? null,
        fluency_wrong_word: form?.fluency_wrong_word ?? null,
        fluency_repeat_word: form?.fluency_repeat_word ?? null,
        // animals,
        orientation_day: form?.orientation_day ?? null,
        orientation_month: form?.orientation_month ?? null,
        orientation_year: form?.orientation_year ?? null,
        orientation_weekday: form?.orientation_weekday ?? null,
        orientation_location: form?.orientation_location ?? null,
        orientation_region: form?.orientation_region ?? null,
        recall_face: form?.recall_face ?? null,
        recall_silk: form?.recall_silk ?? null,
        recall_church: form?.recall_church ?? null,
        recall_flower: form?.recall_flower ?? null,
        recall_red: form?.recall_red ?? null,
        category_hint_face: form?.category_hint_face ?? null,
        category_hint_silk: form?.category_hint_silk ?? null,
        category_hint_church: form?.category_hint_church ?? null,
        category_hint_flower: form?.category_hint_flower ?? null,
        category_hint_red: form?.category_hint_red ?? null,
        multiple_choice_face: form?.multiple_choice_face ?? null,
        multiple_choice_silk: form?.multiple_choice_silk ?? null,
        multiple_choice_church: form?.multiple_choice_church ?? null,
        multiple_choice_flower: form?.multiple_choice_flower ?? null,
        multiple_choice_red: form?.multiple_choice_red ?? null,
      },
      // hints,
    }
  },
})

let s3Form = object({
  s3_dry_swallow: nullable(number({ min: 0 })),
})

defAPI('GET', '/samplers/:code/s3', {
  name: 'getSamplerS3Form',
  inputParser: object({
    params: object({ code: string() }),
  }),
  outputParser: object({
    formData: s3Form,
  }),
  jwt: true,
  fn(input) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) throw new HttpError(404, 'sampler not found')
    let sampler_id = sampler.id!
    let form = proxy.s3_form[sampler_id]
    return {
      formData: {
        s3_dry_swallow: form?.dry_swallow || null,
      },
    }
  },
})

let partialCheckboxValueParser = values([
  'yes' as const,
  'partial' as const,
  'no' as const,
  null,
])

let s2Form = object({
  time: partialCheckboxValueParser,
  setting_location: partialCheckboxValueParser,
  characters: partialCheckboxValueParser,
  introduction: partialCheckboxValueParser,
  plot: partialCheckboxValueParser,
  conflict: partialCheckboxValueParser,
  resolution_to_conflict: partialCheckboxValueParser,
  conclusion: partialCheckboxValueParser,
  use_of_connectives: partialCheckboxValueParser,
  use_of_complex_sentences: partialCheckboxValueParser,
  use_of_vocabularies: partialCheckboxValueParser,
})

defAPI('GET', '/samplers/:code/s2', {
  name: 'getSamplerS2Form',
  inputParser: object({
    params: object({ code: string() }),
  }),
  outputParser: object({
    formData: s2Form,
  }),
  jwt: true,
  fn(input) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) throw new HttpError(404, 'sampler not found')
    let sampler_id = sampler.id!
    let form = proxy.s2_form[sampler_id]
    return {
      formData: {
        time: form?.time || null,
        setting_location: form?.setting_location || null,
        characters: form?.characters || null,
        introduction: form?.introduction || null,
        plot: form?.plot || null,
        conflict: form?.conflict || null,
        resolution_to_conflict: form?.resolution_to_conflict || null,
        conclusion: form?.conclusion || null,
        use_of_connectives: form?.use_of_connectives || null,
        use_of_complex_sentences: form?.use_of_complex_sentences || null,
        use_of_vocabularies: form?.use_of_vocabularies || null,
      },
    }
  },
})

let s1Form = object({
  // fruits_correct: nullable(number({ min: 0 })),
  // transportation_correct: nullable(number({ min: 0 })),
  fruits: array(
    object({
      content: string({ trim: true }),
      order: float(),
      is_fruit: nullable(boolean()),
    }),
  ),
  transports: array(
    object({
      content: string({ trim: true }),
      order: float(),
      is_transport: nullable(boolean()),
    }),
  ),
})

let select_s1_fruits = db.prepare<
  { s1_form_id: number },
  {
    content: string
    order: number
    is_fruit: boolean | null
    is_transport: boolean | null
    is_animal: boolean | null
  }
>(/*sql*/ `
select
  word.content
, s1_fruit."order"
, word.is_fruit
, word.is_transport
, word.is_animal
from s1_fruit
left join word on word.id = s1_fruit.word_id
where s1_form_id = :s1_form_id
order by "order" asc
`)

let select_s1_transport = db.prepare<
  { s1_form_id: number },
  {
    content: string
    order: number
    is_fruit: boolean | null
    is_transport: boolean | null
    is_animal: boolean | null
  }
>(/*sql*/ `
select
  word.content
, s1_transport."order"
, word.is_fruit
, word.is_transport
, word.is_animal
from s1_transport
left join word on word.id = s1_transport.word_id
where s1_form_id = :s1_form_id
order by "order" asc
`)

let select_s1_fruit_hint = db.prepare<
  void[],
  {
    content: string
    is_fruit: 0 | null
    is_transport: 0 | null
    is_animal: 0 | null
  }
>(/* sql */ `
select
  word.content
, word.is_fruit
, word.is_transport
, word.is_animal
from word
inner join s1_fruit on s1_fruit.word_id = word.id
where word.is_fruit is null or word.is_fruit = 0
group by word.id
`)

let select_s1_transport_hint = db.prepare<
  void[],
  {
    content: string
    is_fruit: 0 | null
    is_transport: 0 | null
    is_animal: 0 | null
  }
>(/* sql */ `
select
  word.content
, word.is_fruit
, word.is_transport
, word.is_animal
from word
inner join s1_transport on s1_transport.word_id = word.id
where word.is_transport is null or word.is_transport = 0
group by word.id
`)

let hint_item = object({
  content: string(),
  is_fruit: nullable(literal(0)),
  is_transport: nullable(literal(0)),
  is_animal: nullable(literal(0)),
})

defAPI('GET', '/samplers/:code/s1', {
  name: 'getSamplerS1Form',
  inputParser: object({
    params: object({ code: string() }),
  }),
  outputParser: object({
    formData: s1Form,
    fruit_hints: array(hint_item),
    transport_hints: array(hint_item),
  }),
  jwt: true,
  fn(input) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) throw new HttpError(404, 'sampler not found')
    let sampler_id = sampler.id!
    let form = proxy.s1_form[sampler_id]

    let fruits = select_s1_fruits.all({ s1_form_id: sampler_id })
    let transports = select_s1_transport.all({ s1_form_id: sampler_id })

    let fruit_hints = select_s1_fruit_hint.all()
    let transport_hints = select_s1_transport_hint.all()

    return {
      formData: {
        // fruits_correct: form?.fruits_correct || null,
        // transportation_correct: form?.transportation_correct || null,
        fruits,
        transports,
      },
      fruit_hints,
      transport_hints,
    }
  },
})

let saveForm = <T>(table: T[], id: number, data: Omit<T, 'id'>) => {
  let row = table[id]
  if (!row) {
    table.push({ id, ...data } as T)
    return
  }
  for (let entry of Object.entries(data)) {
    let key = entry[0] as keyof Omit<T, 'id'>
    if (row[key] !== data[key]) {
      row[key] = data[key] as any
    }
  }
}
saveForm = db.transaction(saveForm)

let saveFruitList = (options: {
  sampler_id: number
  new_fruits: { order: number; content: string; is_fruit: boolean | null }[]
}) => {
  let { sampler_id, new_fruits } = options

  // delete fruits that are no longer in the input, or update the word if changed
  let existing_fruits = filter(proxy.s1_fruit, { s1_form_id: sampler_id })
  for (let existing_fruit of existing_fruits) {
    let fruit = new_fruits.find(fruit => fruit.order === existing_fruit.order)
    if (!fruit) {
      delete proxy.s1_fruit[existing_fruit.id!]
    } else if (existing_fruit.word!.content !== fruit.content) {
      existing_fruit.word_id = get_word(fruit.content).id!
    }
  }

  // insert new fruits from the input
  for (let new_fruit of new_fruits) {
    let row = find(proxy.s1_fruit, {
      s1_form_id: sampler_id,
      order: new_fruit.order,
    })
    if (!row) {
      proxy.s1_fruit.push({
        s1_form_id: sampler_id,
        order: new_fruit.order,
        word_id: get_word(new_fruit.content).id!,
      })
    }
  }

  // set word state
  for (let fruit of new_fruits) {
    let word = get_word(fruit.content)
    if (word.is_fruit != fruit.is_fruit) {
      word.is_fruit = fruit.is_fruit
    }
  }
}
saveFruitList = db.transaction(saveFruitList)

let saveTransportList = (options: {
  sampler_id: number
  new_transports: {
    order: number
    content: string
    is_transport: boolean | null
  }[]
}) => {
  let { sampler_id, new_transports } = options

  // delete transports that are no longer in the input, or update the word if changed
  let existing_transport_list = filter(proxy.s1_transport, {
    s1_form_id: sampler_id,
  })
  for (let existing_transport of existing_transport_list) {
    let transport = new_transports.find(
      transport => transport.order === existing_transport.order,
    )
    if (!transport) {
      delete proxy.s1_transport[existing_transport.id!]
    } else if (existing_transport.word!.content !== transport.content) {
      existing_transport.word_id = get_word(transport.content).id!
    }
  }

  // insert new transports from the input
  for (let new_transport of new_transports) {
    let row = find(proxy.s1_transport, {
      s1_form_id: sampler_id,
      order: new_transport.order,
    })
    if (!row) {
      proxy.s1_transport.push({
        s1_form_id: sampler_id,
        order: new_transport.order,
        word_id: get_word(new_transport.content).id!,
      })
    }
  }

  // set word state
  for (let transport of new_transports) {
    let word = get_word(transport.content)
    if (word.is_transport != transport.is_transport) {
      word.is_transport = transport.is_transport
    }
  }
}
saveTransportList = db.transaction(saveTransportList)

let saveAnimalList = (options: {
  sampler_id: number
  new_animals: { order: number; content: string; is_animal: boolean | null }[]
}) => {
  let { sampler_id, new_animals } = options

  // delete animals that are no longer in the input, or update the word if changed
  let existing_animals = filter(proxy.s8_animal, { s8_form_id: sampler_id })
  for (let existing_animal of existing_animals) {
    let animal = new_animals.find(
      animal => animal.order === existing_animal.order,
    )
    if (!animal) {
      delete proxy.s8_animal[existing_animal.id!]
    } else if (existing_animal.word!.content !== animal.content) {
      existing_animal.word_id = get_word(animal.content).id!
    }
  }

  // insert new animals from the input
  for (let new_animal of new_animals) {
    let row = find(proxy.s8_animal, {
      s8_form_id: sampler_id,
      order: new_animal.order,
    })
    if (!row) {
      proxy.s8_animal.push({
        s8_form_id: sampler_id,
        order: new_animal.order,
        word_id: get_word(new_animal.content).id!,
      })
    }
  }

  // set word state
  for (let animal of new_animals) {
    let word = get_word(animal.content)
    if (word.is_animal != animal.is_animal) {
      word.is_animal = animal.is_animal
    }
  }
}
saveAnimalList = db.transaction(saveAnimalList)

defAPI('POST', '/samplers/:code/s1', {
  name: 'saveSamplerS1Form',
  inputParser: object({
    params: object({ code: string() }),
    body: s1Form,
  }),
  outputParser: object({}),
  jwt: true,
  fn(input, jwt) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) {
      throw new HttpError(404, 'sampler not found')
    }

    let new_fruits = input.body.fruits.filter(fruit => fruit.content.length > 0)
    let new_transports = input.body.transports.filter(
      transport => transport.content.length > 0,
    )

    // let row: Omit<S1Form, 'id'> = {
    //   fruits_correct: input.body.fruits_correct,
    //   transportation_correct: input.body.transportation_correct,
    // }

    // saveForm(proxy.s1_form, sampler.id!, row)

    saveFruitList({
      sampler_id: sampler.id!,
      new_fruits,
    })

    saveTransportList({
      sampler_id: sampler.id!,
      new_transports,
    })

    return {}
  },
})

defAPI('POST', '/samplers/:code/s2', {
  name: 'saveSamplerS2Form',
  inputParser: object({
    params: object({ code: string() }),
    body: s2Form,
  }),
  outputParser: object({}),
  jwt: true,
  fn(input, jwt) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) {
      throw new HttpError(404, 'sampler not found')
    }
    let row: Omit<S2Form, 'id'> = {
      time: input.body.time,
      setting_location: input.body.setting_location,
      characters: input.body.characters,
      introduction: input.body.introduction,
      plot: input.body.plot,
      conflict: input.body.conflict,
      resolution_to_conflict: input.body.resolution_to_conflict,
      conclusion: input.body.conclusion,
      use_of_connectives: input.body.use_of_connectives,
      use_of_complex_sentences: input.body.use_of_complex_sentences,
      use_of_vocabularies: input.body.use_of_vocabularies,
    }
    saveForm(proxy.s2_form, sampler.id!, row)
    return {}
  },
})

defAPI('POST', '/samplers/:code/s3', {
  name: 'saveSamplerS3Form',
  inputParser: object({
    params: object({ code: string() }),
    body: s3Form,
  }),
  outputParser: object({}),
  jwt: true,
  fn(input, jwt) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) {
      throw new HttpError(404, 'sampler not found')
    }
    let row: Omit<S3Form, 'id'> = {
      dry_swallow: input.body.s3_dry_swallow,
    }
    saveForm(proxy.s3_form, sampler.id!, row)
    return {}
  },
})

defAPI('POST', '/samplers/:code/s8', {
  name: 'saveSamplerS8Form',
  inputParser: object({
    params: object({ code: string() }),
    body: s8Form,
  }),
  outputParser: object({}),
  jwt: true,
  fn(input, jwt) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) {
      throw new HttpError(404, 'sampler not found')
    }

    // let new_animals = input.body.animals.filter(
    //   animal => animal.content.length > 0,
    // )

    let row: Omit<S8Form, 'id'> = {
      read_face_1: input.body.read_face_1,
      read_silk_1: input.body.read_silk_1,
      read_church_1: input.body.read_church_1,
      read_flower_1: input.body.read_flower_1,
      read_red_1: input.body.read_red_1,
      read_face_2: input.body.read_face_2,
      read_silk_2: input.body.read_silk_2,
      read_church_2: input.body.read_church_2,
      read_flower_2: input.body.read_flower_2,
      read_red_2: input.body.read_red_2,
      fluency_total_word: input.body.fluency_total_word,
      fluency_wrong_word: input.body.fluency_wrong_word,
      fluency_repeat_word: input.body.fluency_repeat_word,
      orientation_day: input.body.orientation_day,
      orientation_month: input.body.orientation_month,
      orientation_year: input.body.orientation_year,
      orientation_weekday: input.body.orientation_weekday,
      orientation_location: input.body.orientation_location,
      orientation_region: input.body.orientation_region,
      recall_face: input.body.recall_face,
      recall_silk: input.body.recall_silk,
      recall_church: input.body.recall_church,
      recall_flower: input.body.recall_flower,
      recall_red: input.body.recall_red,
      category_hint_face: input.body.category_hint_face,
      category_hint_silk: input.body.category_hint_silk,
      category_hint_church: input.body.category_hint_church,
      category_hint_flower: input.body.category_hint_flower,
      category_hint_red: input.body.category_hint_red,
      multiple_choice_face: input.body.multiple_choice_face,
      multiple_choice_silk: input.body.multiple_choice_silk,
      multiple_choice_church: input.body.multiple_choice_church,
      multiple_choice_flower: input.body.multiple_choice_flower,
      multiple_choice_red: input.body.multiple_choice_red,
    }

    saveForm(proxy.s8_form, sampler.id!, row)

    // saveAnimalList({
    //   sampler_id: sampler.id!,
    //   new_animals,
    // })

    return {}
  },
})

defAPI('POST', '/samplers/:code/b1', {
  name: 'saveSamplerB1Form',
  inputParser: object({
    params: object({
      code: string(),
    }),
    body: b1Form,
  }),
  outputParser: object({}),
  jwt: true,
  fn(input) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) throw new HttpError(404, 'sampler not found')

    let row: Omit<B1Form, 'id'> = {
      read_semg_resting_b1: input.body.read_semg_resting_b1,
    }

    saveForm(proxy.b1_form, sampler.id!, row)

    return {}
  },
})

defAPI('POST', '/samplers/:code/b3', {
  name: 'saveSamplerB3Form',
  inputParser: object({
    params: object({ code: string() }),
    body: b3Form,
  }),
  outputParser: object({}),
  jwt: true,
  fn(input, jwt) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) throw new HttpError(404, 'sampler not found')

    let row: Omit<B3Form, 'id'> = {
      read_semg_chewing_b3: input.body.read_semg_chewing_b3,
    }
    saveForm(proxy.b3_form, sampler.id!, row)
    return {}
  },
})

defAPI('POST', '/samplers/:code/c1', {
  name: 'saveSamplerC1Form',
  inputParser: object({
    params: object({ code: string() }),
    body: c1Form,
  }),
  outputParser: object({}),
  jwt: true,
  fn(input, jwt) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) {
      throw new HttpError(404, 'sampler not found')
    }
    let row: Omit<C1Form, 'id'> = {
      read_semg_resting_c1: input.body.read_semg_resting_c1,
    }
    saveForm(proxy.c1_form, sampler.id!, row)
    return {}
  },
})

defAPI('POST', '/samplers/:code/c3', {
  name: 'saveSamplerC3Form',
  inputParser: object({
    params: object({ code: string() }),
    body: c3Form,
  }),
  outputParser: object({}),
  jwt: true,
  fn(input, jwt) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) throw new HttpError(404, 'sampler not found')

    let row: Omit<C3Form, 'id'> = {
      read_semg_rsst_c3: input.body.read_semg_rsst_c3,
    }
    saveForm(proxy.c3_form, sampler.id!, row)
    return {}
  },
})

defAPI('POST', '/samplers/:code/c4', {
  name: 'saveSamplerC4Form',
  inputParser: object({
    params: object({ code: string() }),
    body: c4Form,
  }),
  outputParser: object({}),
  jwt: true,
  fn(input, jwt) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) {
      throw new HttpError(404, 'sampler not found')
    }
    let row: Omit<C4Form, 'id'> = {
      liquid: input.body.liquid,
    }
    saveForm(proxy.c4_form, sampler.id!, row)
    return {}
  },
})

defAPI('POST', '/samplers/:code/d1', {
  name: 'saveSamplerD1Form',
  inputParser: object({
    params: object({ code: string() }),
    body: d1Form,
  }),
  outputParser: object({}),
  jwt: true,
  fn(input, jwt) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) throw new HttpError(404, 'sampler not found')

    let row: Omit<D1Form, 'id'> = {
      read_semg_vowel_1_done: input.body.read_semg_vowel_1_done,
      read_semg_vowel_1_input: input.body.read_semg_vowel_1_input,
      read_semg_vowel_2_done: input.body.read_semg_vowel_2_done,
      read_semg_vowel_2_input: input.body.read_semg_vowel_2_input,
      read_semg_vowel_3_done: input.body.read_semg_vowel_3_done,
      read_semg_vowel_3_input: input.body.read_semg_vowel_3_input,
    }
    saveForm(proxy.d1_form, sampler.id!, row)
    return {}
  },
})

defAPI('POST', '/samplers/:code/d2', {
  name: 'saveSamplerD2Form',
  inputParser: object({
    params: object({ code: string() }),
    body: d2Form,
  }),
  outputParser: object({}),
  jwt: true,
  fn(input, jwt) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) throw new HttpError(404, 'sampler not found')

    let row: Omit<D2Form, 'id'> = {
      read_semg_pitch_1_done: input.body.read_semg_pitch_1_done,
      read_semg_pitch_1_input: input.body.read_semg_pitch_1_input,
      read_semg_pitch_2_done: input.body.read_semg_pitch_2_done,
      read_semg_pitch_2_input: input.body.read_semg_pitch_2_input,
      read_semg_pitch_3_done: input.body.read_semg_pitch_3_done,
      read_semg_pitch_3_input: input.body.read_semg_pitch_3_input,
      read_semg_pitch_4_done: input.body.read_semg_pitch_4_done,
      read_semg_pitch_4_input: input.body.read_semg_pitch_4_input,
      read_semg_pitch_5_done: input.body.read_semg_pitch_5_done,
      read_semg_pitch_5_input: input.body.read_semg_pitch_5_input,
      read_semg_pitch_6_done: input.body.read_semg_pitch_6_done,
      read_semg_pitch_6_input: input.body.read_semg_pitch_6_input,
    }
    saveForm(proxy.d2_form, sampler.id!, row)
    return {}
  },
})

defAPI('POST', '/samplers/demographic', {
  name: 'saveSamplerDemographic',
  inputParser: object({
    body: demographicForm,
  }),
  outputParser: object({}),
  jwt: true,
  fn(input, jwt) {
    let sampler = find(proxy.sampler, { code: input.body.code })
    if (!sampler) {
      throw new HttpError(404, 'sampler not found')
    }
    let row: Omit<SamplerDemographic, 'id'> = {
      is_healthy_normal: input.body.is_healthy_normal,
      name_zh: input.body.name_zh,
      gender: input.body.gender,
      gender_others: input.body.gender_others,
      nationality: input.body.nationality,
      date_of_birth: input.body.date_of_birth,
      state_of_employment: input.body.state_of_employment,
      state_of_employment_others: input.body.state_of_employment_others,
      occupation: input.body.occupation,
      economic_status: input.body.economic_status,
      marital_status: input.body.marital_status,
      marital_status_others: input.body.marital_status_others,
      residential_type: input.body.residential_type,
      level_of_dependence_in_adl: input.body.level_of_dependence_in_adl,
      education_level: input.body.education_level,
      literacy: input.body.literacy,
      literacy_year: input.body.literacy_year,
      medical_history: JSON.stringify(input.body.medical_history),
      medical_history_others: input.body.medical_history_others,
      stroke_onset_date_year: +input.body.stroke_onset_date_year! || null,
      stroke_onset_date_month: +input.body.stroke_onset_date_month! || null,
      stroke_onset_date_day: +input.body.stroke_onset_date_day! || null,
      num_of_times_of_stroke: input.body.num_of_times_of_stroke,
      hemiparesis: input.body.hemiparesis,
      stroke_subtype: JSON.stringify(input.body.stroke_subtype),
      stroke_subtype_others: input.body.stroke_subtype_others,
      use_of_denture_occlusion: input.body.use_of_denture_occlusion,
      num_of_occluded_teeth_pair: input.body.num_of_occluded_teeth_pair,
      moca_score: input.body.moca_score,
      moca_corrected_percentile: input.body.moca_corrected_percentile,
      diet_consumed_liquid: input.body.diet_consumed_liquid,
      diet_consumed_solid: input.body.diet_consumed_solid,
      diet_consumed_remarks: input.body.diet_consumed_remarks,
      inclusion_in_main_study: input.body.inclusion_in_main_study,
    }
    saveForm(proxy.sampler_demographic, sampler.id!, row)
    return {}
  },
})

defAPI('POST', '/samplers/:code/eat10', {
  name: 'saveEat10Form',
  inputParser: object({
    params: object({ code: string() }),
    body: object({
      responses: array(
        object({
          question_id: id(),
          severity: values([
            '0' as const,
            '1' as const,
            '2' as const,
            '3' as const,
            '4' as const,
          ]),
        }),
      ),
    }),
  }),
  outputParser: object({}),
  jwt: true,
  fn(input, jwt) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) throw new HttpError(404, 'sampler not found')
    for (let response of input.body.responses) {
      let row = find(proxy.eat10_response, {
        sampler_id: sampler.id!,
        question_id: response.question_id,
      })
      if (!row) {
        proxy.eat10_response.push({
          sampler_id: sampler.id!,
          question_id: response.question_id,
          severity: response.severity,
        })
        continue
      }
      if (row.severity != response.severity) {
        row.severity = response.severity
      }
    }
    return {}
  },
})

defAPI('POST', '/samplers/:code/ohip14', {
  name: 'saveOhip14Form',
  inputParser: object({
    params: object({ code: string() }),
    body: object({
      responses: array(
        object({
          question_id: id(),
          frequency: values([
            '0' as const,
            '1' as const,
            '2' as const,
            '3' as const,
            '4' as const,
          ]),
        }),
      ),
    }),
  }),
  outputParser: object({}),
  jwt: true,
  fn(input, jwt) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) throw new HttpError(404, 'sampler not found')
    for (let response of input.body.responses) {
      let row = find(proxy.ohip14_response, {
        sampler_id: sampler.id!,
        question_id: response.question_id,
      })
      if (!row) {
        proxy.ohip14_response.push({
          sampler_id: sampler.id!,
          question_id: response.question_id,
          frequency: response.frequency,
        })
        continue
      }
      if (row.frequency != response.frequency) {
        row.frequency = response.frequency
      }
    }
    return {}
  },
})

defAPI('POST', '/samplers/:code/tom', {
  name: 'saveSamplerTomForm',
  inputParser: object({
    params: object({ code: string() }),
    body: tomForm,
  }),
  outputParser: object({}),
  jwt: true,
  fn(input, jwt) {
    let sampler = find(proxy.sampler, { code: input.params.code })
    if (!sampler) {
      throw new HttpError(404, 'sampler not found')
    }
    let row: Omit<TomForm, 'id'> = {
      dysarthria_impairment_score: input.body.dysarthria_impairment_score,
      dysphagia_impairment_score: input.body.dysphagia_impairment_score,
      tongue_strength_score: input.body.tongue_strength_score,
      tongue_rom_score: input.body.tongue_rom_score,
      tongue_coordination_score: input.body.tongue_coordination_score,
      lips_strength_score: input.body.lips_strength_score,
      lips_rom_score: input.body.lips_rom_score,
      lips_coordination_score: input.body.lips_coordination_score,
      jaw_strength_score: input.body.jaw_strength_score,
      jaw_rom_score: input.body.jaw_rom_score,
      jaw_coordination_score: input.body.jaw_coordination_score,
      articulation_score: input.body.articulation_score,
      prosody_score: input.body.prosody_score,
      resonance_score: input.body.resonance_score,
      phonation_score: input.body.phonation_score,
      respiration_score: input.body.respiration_score,
      oral_dysphagia_score: input.body.oral_dysphagia_score,
      pharyngeal_dysphagia_score: input.body.pharyngeal_dysphagia_score,
    }
    saveForm(proxy.tom_form, sampler.id!, row)
    return {}
  },
})

samplerModule.saveSDK()
