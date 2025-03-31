import { proxySchema } from 'better-sqlite3-proxy'
import { db } from './db'

export type Device = {
  id?: null | number
  token: null | string
  user_agent: string
  admin_time: null | number
}

export type File = {
  id?: null | number
  device_id: number
  device?: Device
  filename: string
  size: number
  mimetype: string
  original_filename: null | string
  compress_start_time: null | number
  compress_finish_time: null | number
  compressed_size: null | number
  final_size: null | number
  duration: null | number
  resolution: null | string
  sample_rate: null | number
  volume: null | number
  payload_start_time: null | number
  payload_finish_time: null | number
}

export type Level = {
  id?: null | number
  name: string
}

export type Log = {
  id?: null | number
  device_id: null | number
  device?: Device
  method: string
  url: string
  input: string // json
  output: string // json
  time_used: number
  user_agent: null | string
}

export type Error = {
  id?: null | number
  device_id: number
  device?: Device
  error: string
  message: null | string
  name: null | string
  stack: null | string
  client_version: null | string
  server_version: null | string
}

export type ActionCategory = {
  id?: null | number
  name: string
}

export type Action = {
  id?: null | number
  action_category_id: null | number
  action_category?: ActionCategory
  name: string
  desc: string
  file_id: null | number
  file?: File
  duration: null | number
  cover_image: null | string
  order: null | number
  voice_only: null | boolean
  score_average: null | number
  score_standard_deviation: null | number
}

export type Sampler = {
  id?: null | number
  code: string
  name: string
  level_id: number
  level?: Level
}

export type ActionSample = {
  id?: null | number
  device_id: number
  device?: Device
  file_id: null | number
  file?: File
  sampler_id: number
  sampler?: Sampler
  action_id: number
  action?: Action
  remark: null | string
  upload_time: number
  mark_final_time: null | number
  z_score: null | number
  wrong_video_time: null | number
}

export type DdkSampleScore = {
  id?: null | number
  action_sample_id: number
  action_sample?: ActionSample
  total_times: null | number
  correct_times: null | number
  checker: null | string
  action_start_time: null | number
  action_end_time: null | number
}

export type DdkSegment = {
  id?: null | number
  ddk_sample_score_id: number
  ddk_sample_score?: DdkSampleScore
  start_time: number
  end_time: number
  status: null | ('accurate' | 'inaccurate')
}

export type ActionSampleNoScore = {
  id?: null | number
  action_sample_id: number
  action_sample?: ActionSample
  action_id: null | number
  action?: Action
  version: string
  frames: null | number
  fps: null | number
}

export type ActionSampleScore = {
  id?: null | number
  action_sample_id: number
  action_sample?: ActionSample
  action_id: null | number
  action?: Action
  version: string
  score_min: number
  score_max: number
  score_min_file_id: number
  score_min_file?: File
  score_max_file_id: number
  score_max_file?: File
  frames: null | number
  fps: null | number
  is_final: null | boolean
}

export type ActionSampleNoConfidence = {
  id?: null | number
  action_sample_id: number
  action_sample?: ActionSample
  model: string
}

export type ActionSampleConfidence = {
  id?: null | number
  action_sample_id: number
  action_sample?: ActionSample
  model: string
  confidence_min: number
  confidence_max: number
  confidence_avg: number
  confidence_median: number
  confidence_min_file_id: number
  confidence_min_file?: File
  confidence_max_file_id: number
  confidence_max_file?: File
  confidence_avg_file_id: number
  confidence_avg_file?: File
  confidence_median_file_id: number
  confidence_median_file?: File
  no_crop_region_frames: number
  no_keypoint_frames: number
  recognized_frames: number
}

export type ActionSampleScoreCheck = {
  id?: null | number
  action_sample_score_id: number
  action_sample_score?: ActionSampleScore
  checker: string
  action_score_accuracy: null | number
  face_landmark_accuracy: null | number
}

export type SamplerDemographic = {
  id?: null | number
  sampler?: Sampler
  is_healthy_normal: null | ('non_stroke' | 'stroke')
  name_zh: null | string
  gender: null | ('male' | 'female' | 'others')
  gender_others: null | string
  nationality: null | string
  date_of_birth: null | string
  state_of_employment: null | ('employed' | 'unemployed' | 'retired' | 'others')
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
  medical_history: null | string // json
  medical_history_others: null | string
  stroke_onset_date_year: null | number
  stroke_onset_date_month: null | number
  stroke_onset_date_day: null | number
  num_of_times_of_stroke: null | number
  hemiparesis: null | ('left' | 'right' | 'both')
  stroke_subtype: null | string // json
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

export type A2Form = {
  id?: null | number
  sampler?: Sampler
  pa_repetitions: null | number
  ta_repetitions: null | number
  ka_repetitions: null | number
  pataka_repetitions: null | number
}

export type C4Form = {
  id?: null | number
  sampler?: Sampler
  liquid:
    | null
    | ('liquid_0' | 'liquid_1' | 'liquid_2' | 'liquid_3' | 'liquid_4')
}

export type S1Form = {
  id?: null | number
  sampler?: Sampler
  fruits_correct: null | number
  transportation_correct: null | number
  fruits_confirmed: null | boolean
  transportation_confirmed: null | boolean
}

export type S2Form = {
  id?: null | number
  sampler?: Sampler
  time: null | ('yes' | 'partial' | 'no')
  setting_location: null | ('yes' | 'partial' | 'no')
  characters: null | ('yes' | 'partial' | 'no')
  introduction: null | ('yes' | 'partial' | 'no')
  plot: null | ('yes' | 'partial' | 'no')
  conflict: null | ('yes' | 'partial' | 'no')
  resolution_to_conflict: null | ('yes' | 'partial' | 'no')
  conclusion: null | ('yes' | 'partial' | 'no')
  use_of_connectives: null | ('yes' | 'partial' | 'no')
  use_of_complex_sentences: null | ('yes' | 'partial' | 'no')
  use_of_vocabularies: null | ('yes' | 'partial' | 'no')
}

export type S3Form = {
  id?: null | number
  sampler?: Sampler
  dry_swallow: null | number
}

export type S8Form = {
  id?: null | number
  sampler?: Sampler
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

export type Word = {
  id?: null | number
  content: string
  is_animal: null | boolean
  is_fruit: null | boolean
  is_transport: null | boolean
}

export type D2Form = {
  id?: null | number
  sampler?: Sampler
  low_to_high: null | ('wfl' | 'reduced_range' | 'monopitch')
  high_to_low: null | ('wfl' | 'reduced_range' | 'monopitch')
}

export type C3Form = {
  id?: null | number
  sampler?: Sampler
  times: null | number
}

export type B3Form = {
  id?: null | number
  sampler?: Sampler
  reading_mg_dL: null | number
}

export type S1Fruit = {
  id?: null | number
  s1_form_id: number
  s1_form?: S1Form
  order: number
  word_id: number
  word?: Word
}

export type S1Transport = {
  id?: null | number
  s1_form_id: number
  s1_form?: S1Form
  order: number
  word_id: number
  word?: Word
}

export type S8Animal = {
  id?: null | number
  s8_form_id: number
  s8_form?: S8Form
  order: number
  word_id: number
  word?: Word
}

export type Ohip14Question = {
  id?: null | number
  question: string
}

export type Ohip14Response = {
  id?: null | number
  sampler_id: number
  sampler?: Sampler
  question_id: number
  question?: Ohip14Question
  frequency: '0' | '1' | '2' | '3' | '4'
}

export type Eat10Question = {
  id?: null | number
  question: string
}

export type Eat10Response = {
  id?: null | number
  sampler_id: number
  sampler?: Sampler
  question_id: number
  question?: Eat10Question
  severity: '0' | '1' | '2' | '3' | '4'
}

export type TomForm = {
  id?: null | number
  sampler?: Sampler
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

export type B2Form = {
  id?: null | number
  sampler?: Sampler
  note: null | string
  pressureFilter: null | string
  areaRight: null | number
  areaLeft: null | number
  areaTotal: null | number
  aveRight: null | number
  aveLeft: null | number
  aveTotal: null | number
  maxRight: null | number
  maxLeft: null | number
  maxTotal: null | number
  forceRight: null | number
  forceLeft: null | number
  forceTotal: null | number
}

export type DBProxy = {
  device: Device[]
  file: File[]
  level: Level[]
  log: Log[]
  error: Error[]
  action_category: ActionCategory[]
  action: Action[]
  sampler: Sampler[]
  action_sample: ActionSample[]
  ddk_sample_score: DdkSampleScore[]
  ddk_segment: DdkSegment[]
  action_sample_no_score: ActionSampleNoScore[]
  action_sample_score: ActionSampleScore[]
  action_sample_no_confidence: ActionSampleNoConfidence[]
  action_sample_confidence: ActionSampleConfidence[]
  action_sample_score_check: ActionSampleScoreCheck[]
  sampler_demographic: SamplerDemographic[]
  a2_form: A2Form[]
  c4_form: C4Form[]
  s1_form: S1Form[]
  s2_form: S2Form[]
  s3_form: S3Form[]
  s8_form: S8Form[]
  word: Word[]
  d2_form: D2Form[]
  c3_form: C3Form[]
  b3_form: B3Form[]
  s1_fruit: S1Fruit[]
  s1_transport: S1Transport[]
  s8_animal: S8Animal[]
  ohip14_question: Ohip14Question[]
  ohip14_response: Ohip14Response[]
  eat10_question: Eat10Question[]
  eat10_response: Eat10Response[]
  tom_form: TomForm[]
  b2_form: B2Form[]
}

export let proxy = proxySchema<DBProxy>({
  db,
  tableFields: {
    device: [],
    file: [
      /* foreign references */
      ['device', { field: 'device_id', table: 'device' }],
    ],
    level: [],
    log: [
      /* foreign references */
      ['device', { field: 'device_id', table: 'device' }],
    ],
    error: [
      /* foreign references */
      ['device', { field: 'device_id', table: 'device' }],
    ],
    action_category: [],
    action: [
      /* foreign references */
      [
        'action_category',
        { field: 'action_category_id', table: 'action_category' },
      ],
      ['file', { field: 'file_id', table: 'file' }],
    ],
    sampler: [
      /* foreign references */
      ['level', { field: 'level_id', table: 'level' }],
    ],
    action_sample: [
      /* foreign references */
      ['device', { field: 'device_id', table: 'device' }],
      ['file', { field: 'file_id', table: 'file' }],
      ['sampler', { field: 'sampler_id', table: 'sampler' }],
      ['action', { field: 'action_id', table: 'action' }],
    ],
    ddk_sample_score: [
      /* foreign references */
      ['action_sample', { field: 'action_sample_id', table: 'action_sample' }],
    ],
    ddk_segment: [
      /* foreign references */
      [
        'ddk_sample_score',
        { field: 'ddk_sample_score_id', table: 'ddk_sample_score' },
      ],
    ],
    action_sample_no_score: [
      /* foreign references */
      ['action_sample', { field: 'action_sample_id', table: 'action_sample' }],
      ['action', { field: 'action_id', table: 'action' }],
    ],
    action_sample_score: [
      /* foreign references */
      ['action_sample', { field: 'action_sample_id', table: 'action_sample' }],
      ['action', { field: 'action_id', table: 'action' }],
      ['score_min_file', { field: 'score_min_file_id', table: 'file' }],
      ['score_max_file', { field: 'score_max_file_id', table: 'file' }],
    ],
    action_sample_no_confidence: [
      /* foreign references */
      ['action_sample', { field: 'action_sample_id', table: 'action_sample' }],
    ],
    action_sample_confidence: [
      /* foreign references */
      ['action_sample', { field: 'action_sample_id', table: 'action_sample' }],
      [
        'confidence_min_file',
        { field: 'confidence_min_file_id', table: 'file' },
      ],
      [
        'confidence_max_file',
        { field: 'confidence_max_file_id', table: 'file' },
      ],
      [
        'confidence_avg_file',
        { field: 'confidence_avg_file_id', table: 'file' },
      ],
      [
        'confidence_median_file',
        { field: 'confidence_median_file_id', table: 'file' },
      ],
    ],
    action_sample_score_check: [
      /* foreign references */
      [
        'action_sample_score',
        { field: 'action_sample_score_id', table: 'action_sample_score' },
      ],
    ],
    sampler_demographic: [
      /* foreign references */
      ['sampler', { field: 'id', table: 'sampler' }],
    ],
    a2_form: [
      /* foreign references */
      ['sampler', { field: 'id', table: 'sampler' }],
    ],
    c4_form: [
      /* foreign references */
      ['sampler', { field: 'id', table: 'sampler' }],
    ],
    s1_form: [
      /* foreign references */
      ['sampler', { field: 'id', table: 'sampler' }],
    ],
    s2_form: [
      /* foreign references */
      ['sampler', { field: 'id', table: 'sampler' }],
    ],
    s3_form: [
      /* foreign references */
      ['sampler', { field: 'id', table: 'sampler' }],
    ],
    s8_form: [
      /* foreign references */
      ['sampler', { field: 'id', table: 'sampler' }],
    ],
    word: [],
    d2_form: [
      /* foreign references */
      ['sampler', { field: 'id', table: 'sampler' }],
    ],
    c3_form: [
      /* foreign references */
      ['sampler', { field: 'id', table: 'sampler' }],
    ],
    b3_form: [
      /* foreign references */
      ['sampler', { field: 'id', table: 'sampler' }],
    ],
    s1_fruit: [
      /* foreign references */
      ['s1_form', { field: 's1_form_id', table: 's1_form' }],
      ['word', { field: 'word_id', table: 'word' }],
    ],
    s1_transport: [
      /* foreign references */
      ['s1_form', { field: 's1_form_id', table: 's1_form' }],
      ['word', { field: 'word_id', table: 'word' }],
    ],
    s8_animal: [
      /* foreign references */
      ['s8_form', { field: 's8_form_id', table: 's8_form' }],
      ['word', { field: 'word_id', table: 'word' }],
    ],
    ohip14_question: [],
    ohip14_response: [
      /* foreign references */
      ['sampler', { field: 'sampler_id', table: 'sampler' }],
      ['question', { field: 'question_id', table: 'ohip14_question' }],
    ],
    eat10_question: [],
    eat10_response: [
      /* foreign references */
      ['sampler', { field: 'sampler_id', table: 'sampler' }],
      ['question', { field: 'question_id', table: 'eat10_question' }],
    ],
    tom_form: [
      /* foreign references */
      ['sampler', { field: 'id', table: 'sampler' }],
    ],
    b2_form: [
      /* foreign references */
      ['sampler', { field: 'id', table: 'sampler' }],
    ],
  },
})
