import { proxySchema } from 'better-sqlite3-proxy'
import { db } from './db'

export type Method = {
  id?: null | number
  method: string
}

export type Url = {
  id?: null | number
  url: string
}

export type UaType = {
  id?: null | number
  name: string
  count: number
}

export type RequestSession = {
  id?: null | number
  language: null | string
  timezone: null | string
  timezone_offset: null | number
}

export type UaBot = {
  id?: null | number
  name: string
  count: number
}

export type UserAgent = {
  id?: null | number
  user_agent: string
  count: number
  ua_type_id: null | number
  ua_type?: UaType
  ua_bot_id: null | number
  ua_bot?: UaBot
}

export type UaStat = {
  id?: null | number
  last_request_log_id: number
}

export type User = {
  id?: null | number
  username: null | string
  password_hash: null | string // char(60)
  email: null | string
  tel: null | string
  avatar: null | string
  is_admin: null | boolean
  nickname: null | string
  fullname: null | string
  gender: null | ('male' | 'female' | 'non-binary')
  is_muted: null | boolean
}

export type RequestLog = {
  id?: null | number
  method_id: number
  method?: Method
  url_id: number
  url?: Url
  user_agent_id: null | number
  user_agent?: UserAgent
  request_session_id: null | number
  request_session?: RequestSession
  user_id: null | number
  user?: User
  timestamp: number
}

export type VerificationAttempt = {
  id?: null | number
  passcode: string // char(6)
  email: null | string
  tel: null | string
}

export type VerificationCode = {
  id?: null | number
  uuid: null | string
  passcode: string // char(6)
  email: null | string
  tel: null | string
  request_time: number
  revoke_time: null | number
  match_id: null | number
  match?: VerificationAttempt
  user_id: null | number
  user?: User
}

export type Address = {
  id?: null | number
  room: null | string
  floor: null | string
  building: null | string
  phase: null | string
  estate: null | string
  street_number: null | string
  street: null | string
  district: null | string
  region: null | string
  city: null | string
}

export type Clinician = {
  id?: null | number
  user?: User
  code: null | string
  address_id: null | number
  address?: Address
  organization_name: null | string
}

export type ServiceUser = {
  id?: null | number
  user_id: number
  user?: User
  code: null | string
  birthday_year: null | number
  birthday_month: null | number
  birthday_day: null | number
  address_id: null | number
  address?: Address
  clinician_id: null | number
  clinician?: Clinician
  has_stroke: null | boolean
  has_high_blood_pressure: null | boolean
  has_high_blood_sugar: null | boolean
  has_high_blood_fat: null | boolean
}

export type DiagnosisReport = {
  id?: null | number
  service_user_id: number
  service_user?: ServiceUser
  diagnosis_time: number
  tongue_strength_score: null | number
  tongue_rom_score: null | number
  tongue_coordination_score: null | number
  lips_strength_score: null | number
  lips_rom_score: null | number
  lips_coordination_score: null | number
  jaw_strength_score: null | number
  jaw_rom_score: null | number
  jaw_coordination_score: null | number
  remark: null | string
}

export type Relative = {
  id?: null | number
  service_user_id: number
  service_user?: ServiceUser
  relationship: null | string
  nickname: null | string
  fullname: null | string
  tel: null | string
  email: null | string
}

export type Action = {
  id?: null | number
  name_en: null | string
  name_zh_hk: null | string
  name_zh_cn: null | string
  desc_en: null | string
  desc_zh_hk: null | string
  desc_zh_cn: null | string
  game_desc_en: null | string
  game_desc_zh_hk: null | string
  game_desc_zh_cn: null | string
  is_oral_motor: null | boolean
  is_speech: null | boolean
  is_diagnosis: null | boolean
  is_training: null | boolean
  score_mean: null | number
  score_deviation: null | number
  formula_version: null | string
}

export type ActionPerform = {
  id?: null | number
  action_id: number
  action?: Action
  service_user_id: number
  service_user?: ServiceUser
  is_diagnosis: null | boolean
  is_training: null | boolean
  submit_time: number
  duration: number
  timestamps: null | Buffer
  face_landmarks: null | Buffer
  face_blendshapes: null | Buffer
  tongue_landmarks: null | Buffer
  score: null | number
  is_final: null | boolean
}

export type DiagnosisReportAction = {
  id?: null | number
  diagnosis_report_id: number
  diagnosis_report?: DiagnosisReport
  action_id: number
  action?: Action
  remark: null | string
}

export type TrainingPlan = {
  id?: null | number
  service_user_id: number
  service_user?: ServiceUser
  action_id: number
  action?: Action
  days_per_week: number
  times_per_day: number
  target_score: null | number
}

export type VitalSigns = {
  id?: null | number
  service_user_id: number
  service_user?: ServiceUser
  start_blood_oxygen: null | number
  start_heart_rate: null | number
  end_blood_oxygen: null | number
  end_heart_rate: null | number
  start_time: number
  end_time: number
}

export type ErrorLog = {
  id?: null | number
  user_id: null | number
  user?: User
  timestamp: number
  title: string
  error: string
  client_url_id: number
  client_url?: Url
  api_url_id: number
  api_url?: Url
  request_log_id: number
  request_log?: RequestLog
}

export type DBProxy = {
  method: Method[]
  url: Url[]
  ua_type: UaType[]
  request_session: RequestSession[]
  ua_bot: UaBot[]
  user_agent: UserAgent[]
  ua_stat: UaStat[]
  user: User[]
  request_log: RequestLog[]
  verification_attempt: VerificationAttempt[]
  verification_code: VerificationCode[]
  address: Address[]
  clinician: Clinician[]
  service_user: ServiceUser[]
  diagnosis_report: DiagnosisReport[]
  relative: Relative[]
  action: Action[]
  action_perform: ActionPerform[]
  diagnosis_report_action: DiagnosisReportAction[]
  training_plan: TrainingPlan[]
  vital_signs: VitalSigns[]
  error_log: ErrorLog[]
}

export let proxy = proxySchema<DBProxy>({
  db,
  tableFields: {
    method: [],
    url: [],
    ua_type: [],
    request_session: [],
    ua_bot: [],
    user_agent: [
      /* foreign references */
      ['ua_type', { field: 'ua_type_id', table: 'ua_type' }],
      ['ua_bot', { field: 'ua_bot_id', table: 'ua_bot' }],
    ],
    ua_stat: [],
    user: [],
    request_log: [
      /* foreign references */
      ['method', { field: 'method_id', table: 'method' }],
      ['url', { field: 'url_id', table: 'url' }],
      ['user_agent', { field: 'user_agent_id', table: 'user_agent' }],
      ['request_session', { field: 'request_session_id', table: 'request_session' }],
      ['user', { field: 'user_id', table: 'user' }],
    ],
    verification_attempt: [],
    verification_code: [
      /* foreign references */
      ['match', { field: 'match_id', table: 'verification_attempt' }],
      ['user', { field: 'user_id', table: 'user' }],
    ],
    address: [],
    clinician: [
      /* foreign references */
      ['user', { field: 'id', table: 'user' }],
      ['address', { field: 'address_id', table: 'address' }],
    ],
    service_user: [
      /* foreign references */
      ['user', { field: 'user_id', table: 'user' }],
      ['address', { field: 'address_id', table: 'address' }],
      ['clinician', { field: 'clinician_id', table: 'clinician' }],
    ],
    diagnosis_report: [
      /* foreign references */
      ['service_user', { field: 'service_user_id', table: 'service_user' }],
    ],
    relative: [
      /* foreign references */
      ['service_user', { field: 'service_user_id', table: 'service_user' }],
    ],
    action: [],
    action_perform: [
      /* foreign references */
      ['action', { field: 'action_id', table: 'action' }],
      ['service_user', { field: 'service_user_id', table: 'service_user' }],
    ],
    diagnosis_report_action: [
      /* foreign references */
      ['diagnosis_report', { field: 'diagnosis_report_id', table: 'diagnosis_report' }],
      ['action', { field: 'action_id', table: 'action' }],
    ],
    training_plan: [
      /* foreign references */
      ['service_user', { field: 'service_user_id', table: 'service_user' }],
      ['action', { field: 'action_id', table: 'action' }],
    ],
    vital_signs: [
      /* foreign references */
      ['service_user', { field: 'service_user_id', table: 'service_user' }],
    ],
    error_log: [
      /* foreign references */
      ['user', { field: 'user_id', table: 'user' }],
      ['client_url', { field: 'client_url_id', table: 'url' }],
      ['api_url', { field: 'api_url_id', table: 'url' }],
      ['request_log', { field: 'request_log_id', table: 'request_log' }],
    ],
  },
})
