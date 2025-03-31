import { find, seedRow } from 'better-sqlite3-proxy'
import { Action, proxy, User } from './proxy'
import { db } from './db'

// This file serve like the knex seed file.
//
// You can setup the database with initial config and sample data via the db proxy.

let user_id = 0
let address_id = 0
let relative_id = 0
let action_id = 0

type Gender = 'male' | 'female' | 'non-binary' | null

function parseName(args: { fullname: string; id: number; code: string }) {
  let fullname = args.fullname
  let parts = fullname.split(' ')
  let email = parts.join('').toLowerCase() + '.' + args.code + '@gmail.com'
  let tel = '+852' + (98765432 + args.id)
  let nickname = null
  return { fullname, nickname, email, tel }
}

function seedAddress(user_id: number) {
  address_id++
  proxy.address[address_id] = {
    room: String((user_id % 20) + 1),
    floor: String(((user_id + 3) % 20) + 1),
    building: 'Happy House',
    phase: String(((user_id + 6) % 5) + 1),
    estate: 'Happy Estate',
    street_number: String(((user_id + 9) % 10) + 1),
    street: 'Happy Street',
    district: 'Hung Hom',
    region: 'Kowloon',
    city: 'Hong Kong',
  }
  return address_id
}

function seedClinician(args: {
  code: string
  name: string
  gender: User['gender']
}) {
  user_id++
  let info = parseName({
    fullname: args.name,
    id: user_id,
    code: args.code,
  })
  proxy.user[user_id] = {
    username: 'clinician' + args.code,
    password_hash: null,
    email: info.email,
    tel: info.tel,
    avatar: null,
    is_admin: null,
    nickname: info.nickname,
    fullname: info.fullname,
    gender: args.gender,
    is_muted: false,
  }

  proxy.clinician[user_id] = {
    code: args.code,
    address_id: seedAddress(user_id),
    organization_name: 'PolyU Orar Clinic',
  }

  return user_id
}

function seedPatient(args: {
  code: string
  name: string
  gender: Gender
  birthday: [year: number, month: number, day: number]
  clinician_id: number
  relatives: { name: string; relationship: string; gender: Gender }[]
}) {
  user_id++
  let info = parseName({
    fullname: args.name,
    id: user_id,
    code: args.code,
  })
  proxy.user[user_id] = {
    username: 'patient' + args.code,
    password_hash: null,
    email: info.email,
    tel: info.tel,
    avatar: null,
    is_admin: null,
    nickname: info.nickname,
    fullname: info.fullname,
    gender: args.gender,
    is_muted: false,
  }

  {
    let row = find(proxy.patient, { code: args.code })
    if (row && row.id !== user_id) {
      row.code = args.code + Math.random().toString(36).substring(2, 5)
    }
  }
  proxy.patient[user_id] = {
    code: args.code,
    birthday_year: args.birthday[0],
    birthday_month: args.birthday[1],
    birthday_day: args.birthday[2],
    clinician_id: args.clinician_id,
    address_id: seedAddress(user_id),
  }

  for (let relative of args.relatives) {
    relative_id++
    let info = parseName({
      fullname: relative.name,
      id: relative_id,
      code: args.code + '.' + relative_id,
    })
    proxy.relative[relative_id] = {
      patient_id: user_id,
      relationship: relative.relationship,
      nickname: info.nickname,
      fullname: info.fullname,
      tel: info.tel,
      email: info.email,
    }
  }
}

function seedAction(action: Action) {
  action_id++
  proxy.action[action_id] = action
}

seedClinician({
  code: '001',
  name: 'Helena Wong',
  gender: 'female',
})

seedClinician({
  code: '002',
  name: 'Victor Wang',
  gender: 'male',
})

seedClinician({
  code: '003',
  name: 'Wong Wing Yee',
  gender: 'female',
})

seedClinician({
  code: '004',
  name: 'Lee Man Yee',
  gender: 'female',
})

seedPatient({
  code: '001',
  name: 'Chan Man Tan',
  gender: 'male',
  birthday: [1958, 12, 15],
  clinician_id: find(proxy.clinician, { code: '001' })!.id!,
  relatives: [
    { name: 'Chan Man Tim', relationship: 'Brother', gender: 'male' },
    { name: 'Wong Wing Sum', relationship: 'Carer', gender: 'female' },
  ],
})

seedPatient({
  code: '002',
  name: 'Wong Wing Yee',
  gender: 'female',
  birthday: [1960, 1, 16],
  clinician_id: find(proxy.clinician, { code: '001' })!.id!,
  relatives: [
    { name: 'Wong Wing Sum', relationship: 'Sister', gender: 'female' },
  ],
})

seedPatient({
  code: '003',
  name: 'Lee Man Yee',
  gender: 'female',
  birthday: [1976, 6, 13],
  clinician_id: find(proxy.clinician, { code: '001' })!.id!,
  relatives: [
    { name: 'Lee Man Wai', relationship: 'Brother', gender: 'male' },
    { name: 'Wong Wai Man', relationship: 'Husband', gender: 'male' },
  ],
})

function seedTrialUser(args: { code: string; name: string }) {
  seedPatient({
    code: args.code,
    name: args.name,
    gender: 'male',
    clinician_id: find(proxy.clinician, { code: '002' })!.id!,
    birthday: [1980, 1, 1],
    relatives: [],
  })
}

/* 2024-12-03 */
seedTrialUser({ code: '134', name: 'Chiu' })
seedTrialUser({ code: '135', name: 'Wong' })
seedTrialUser({ code: '139', name: 'Chow' })
seedTrialUser({ code: '142', name: 'Chow' })

/* 2024-12-04 */
seedTrialUser({ code: '092', name: 'Chan' })
seedTrialUser({ code: '128', name: 'Chow' })
seedTrialUser({ code: '077', name: 'Li' })

/* 2024-12-05 */
seedTrialUser({ code: '132', name: 'Wong' })
seedTrialUser({ code: '120', name: 'Wong' })
seedTrialUser({ code: '099', name: 'Lin' })
seedTrialUser({ code: '137', name: 'Yan' })
seedTrialUser({ code: '035', name: 'Zhao' })

/* 2024-12-06 */
seedTrialUser({ code: '122', name: 'Ng' })
seedTrialUser({ code: '125', name: 'Chan' })
seedTrialUser({ code: '124', name: 'Chan' })
seedTrialUser({ code: '131', name: 'Kwan' })

function seedPersonInfo() {
  let female_names = [
    'Alice',
    'Bobby',
    'Cathy',
    'Diana',
    'Eva',
    'Fiona',
    'Grace',
    'Helen',
    'Iris',
    'Julia',
    'Kate',
    'Linda',
    'Nancy',
  ]
  let male_names = [
    'George',
    'Harry',
    'Ian',
    'Jack',
    'Kevin',
    'Neo',
    'Oliver',
    'Paul',
    'Ricky',
    'Samuel',
    'Tom',
    'Victor',
    'William',
  ]
  const gender = user_id % 2 === 0 ? ('female' as const) : ('male' as const)
  const names = gender === 'female' ? female_names : male_names
  const name = names[Math.floor(Math.random() * names.length)]
  return { name, gender }
}

function seedClinicianTrial() {
  // clinician_code: 510, 520, 530, ... 630 (only multiples of 10)
  // patient_code: 511, 512, 513, ... 639 (excluding the multiplies of 10)
  for (let clinician_code = 510; clinician_code <= 630; clinician_code += 10) {
    let clinician = seedPersonInfo()
    let clinician_id = seedClinician({
      code: clinician_code.toString(),
      name: clinician.name,
      gender: clinician.gender,
    })
    for (
      let patient_code = clinician_code + 1;
      patient_code < clinician_code + 10;
      patient_code++
    ) {
      let patient = seedPersonInfo()
      let year = 2024 - ((user_id * 5 + 4) % 50) - 30
      let month = ((user_id * 6 + 7) % 12) + 1
      let day = ((user_id * 8 + 11) % 28) + 1
      seedPatient({
        code: patient_code.toString(),
        name: patient.name,
        gender: patient.gender,
        birthday: [year, month, day],
        clinician_id,
        relatives: [],
      })
    }
  }
}
seedClinicianTrial()

function clearExtraUser() {
  db.exec(/* sql */ `
    update patient set code = null where length(code) <> 3
  `)
  db.exec(/* sql */ `
    update clinician set code = null where length(code) <> 3
  `)
}
clearExtraUser()

// TODO take reference on the 88 actions in orar-recorder

/*

Open jaw wide
請盡量張開你的嘴巴，並維持此動作10秒。

Jaw left
請將你的下巴橫向滑至你的左手邊，並維持此動作10秒。

Jaw right
請將你的下巴橫向滑至你的右手邊，並維持此動作10秒。

Lip retraction
請盡量展開嘴唇，想像發出「伊」音時的口型，並維持此動作10秒。

Lip protrusion
請盡量嘟起嘴唇，想像吹蠟燭時的嘴型，並維持此動作10秒。

Frown
請皺起你的眉毛，並維持此動作10秒。

Puff cheek
請將兩邊面頰漲起，並維持此動作10秒。



*/

// action_id = 1
seedAction({
  name_en: 'Open jaw wide',
  name_zh_hk: '張開口',
  name_zh_cn: '张开口',
  desc_en:
    'Please open your mouth as wide as possible and hold this position for [n] seconds.',
  desc_zh_hk: '請盡量張開你的嘴巴，並維持此動作 [n] 秒。',
  desc_zh_cn: '请尽量张开你的嘴巴，并维持此动作 [n] 秒。',
  is_tongue: false,
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  min_score: 0.01,
  max_score: 0.5,
  pass_score: 0.4,
})

// action_id = 2
seedAction({
  name_en: 'Jaw left',
  name_zh_hk: '向左歪嘴',
  name_zh_cn: '向左歪嘴',
  desc_en:
    'Please slide your jaw horizontally to your left side and hold this position for [n] seconds.',
  desc_zh_hk: '請將你的下巴橫向滑至你的左手邊，並維持此動作 [n] 秒。',
  desc_zh_cn: '请将你的下巴横向滑至你的左手边，并维持此动作 [n] 秒。',
  is_tongue: false,
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  min_score: 0.0,
  max_score: 1.2,
  pass_score: 0.8,
})

// action_id = 3
seedAction({
  name_en: 'Jaw right',
  name_zh_hk: '向右歪嘴',
  name_zh_cn: '向右歪嘴',
  desc_en:
    'Please slide your jaw horizontally to your right side and hold this position for [n] seconds.',
  desc_zh_hk: '請將你的下巴橫向滑至你的右手邊，並維持此動作 [n] 秒。',
  desc_zh_cn: '请将你的下巴横向滑至你的右手边，并维持此动作 [n] 秒。',
  is_tongue: false,
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  min_score: 0.0,
  max_score: 1.2,
  pass_score: 0.8,
})

// action_id = 4
seedAction({
  name_en: 'Lip retraction',
  name_zh_hk: '嘴唇回縮',
  name_zh_cn: '嘴唇回缩',
  desc_en:
    'Please pull your lips outwards as much as possible and hold this position for [n] seconds.',
  desc_zh_hk: '請盡量展開嘴唇，想像發出「伊」音時的口型，並維持此動作 [n] 秒。',
  desc_zh_cn: '请尽量展开嘴唇，想像发出「伊」音时的口型，并维持此动作 [n] 秒。',
  is_tongue: false,
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  min_score: 0.45,
  max_score: 0.65,
  pass_score: 0.6,
})

// action_id = 5
seedAction({
  name_en: 'Lip protrusion',
  name_zh_hk: '嘟嘴',
  name_zh_cn: '嘟嘴',
  desc_en:
    'Please push your lips outwards as much as possible and hold this position for [n] seconds.',
  desc_zh_hk: '請盡量嘟起嘴唇，想像吹蠟燭時的嘴型，並維持此動作 [n] 秒。',
  desc_zh_cn: '请尽量嘟起嘴唇，想像吹蜡烛时的嘴型，并维持此动作 [n] 秒。',
  is_tongue: false,
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  min_score: 0.8,
  max_score: 1.0,
  pass_score: 0.9,
})

// action_id = 6
seedAction({
  name_en: 'Frown',
  name_zh_hk: '皺眉',
  name_zh_cn: '皱眉',
  desc_en: 'Please frown your eyebrows and hold this position for [n] seconds.',
  desc_zh_hk: '請皺起你的眉毛，並維持此動作 [n] 秒。',
  desc_zh_cn: '请皱起你的眉毛，并维持此动作 [n] 秒。',
  is_tongue: false,
  is_oral_motor: false,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  min_score: 0,
  max_score: 0,
  pass_score: 0,
})

// action_id = 7
seedAction({
  name_en: 'Puff cheek',
  name_zh_hk: '鼓腮',
  name_zh_cn: '鼓腮',
  desc_en:
    'Please puff out your cheeks as much as possible and hold this position for [n] seconds.',
  desc_zh_hk: '請將兩邊面頰漲起，並維持此動作 [n] 秒。',
  desc_zh_cn: '请将两边面颊涨起，并维持此动作 [n] 秒。',
  is_tongue: false,
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  min_score: 0,
  max_score: 0,
  pass_score: 0,
})

// action_id = 8
seedAction({
  name_en: 'Tongue Up',
  name_zh_hk: '舌頭上抬',
  name_zh_cn: '舌头上抬',
  desc_en:
    'Please lift your tongue up as much as possible and hold this position for [n] seconds.',
  desc_zh_hk: '請將舌頭向上伸出，盡量伸向鼻子位置，並維持此動作 [n] 秒。',
  desc_zh_cn: '请将舌头向上伸出，尽量伸向鼻子位置，并维持此动作 [n] 秒。',
  is_tongue: true,
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  min_score: 0,
  max_score: 0,
  pass_score: 0,
})

// action_id = 9
seedAction({
  name_en: 'Tongue Down',
  name_zh_hk: '舌頭下壓',
  name_zh_cn: '舌头下压',
  desc_en:
    'Please push your tongue down as much as possible and hold this position for [n] seconds.',
  desc_zh_hk: '請將舌頭向下伸出，盡量伸向下巴位置，並維持此動作 [n] 秒。',
  desc_zh_cn: '请将舌头向下伸出，尽量伸向下巴位置，并维持此动作 [n] 秒。',
  is_tongue: true,
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  min_score: 0,
  max_score: 0,
  pass_score: 0,
})

// action_id = 10
seedAction({
  name_en: 'Tongue Left',
  name_zh_hk: '舌頭左移',
  name_zh_cn: '舌头左移',
  desc_en:
    'Please move your tongue to the left side as much as possible and hold this position for [n] times.',
  desc_zh_hk: '請將舌頭向左伸出，盡量伸向左邊面頰位置，並維持此動作 [n] 次。',
  desc_zh_cn: '请将舌头向左伸出，尽量伸向左边面颊位置，并维持此动作 [n] 次。',
  is_tongue: true,
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  min_score: 0.0,
  max_score: 1.2,
  pass_score: 0.5,
})

// action_id = 11
seedAction({
  name_en: 'Tongue Right',
  name_zh_hk: '舌頭右移',
  name_zh_cn: '舌头右移',
  desc_en:
    'Please move your tongue to the right side as much as possible and hold this position for [n] times.',
  desc_zh_hk: '請將舌頭向右伸出，盡量伸向右邊面頰位置，並維持此動作 [n] 次。',
  desc_zh_cn: '请将舌头向右伸出，尽量伸向右边面颊位置，并维持此动作 [n] 次。',
  is_tongue: true,
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  min_score: 0,
  max_score: 0,
  pass_score: 0,
})

// action_id = 23
seedAction({
  name_en: 'Speech /pa/',
  name_zh_hk: '講 /pa/',
  name_zh_cn: '讲 /pa/',
  desc_en:
    'Please speak /pa/ as quickly as possible in 10 seconds, and speak it clearly and as quickly as possible, and you can start by taking a breath first.',
  desc_zh_hk:
    '請在十秒內以最快速度講 /pa/，需要講得清楚並且愈快愈好，可以先吸一口氣才開始。',
  desc_zh_cn:
    '请在十秒内以最快速度讲 /pa/，需要讲得清楚并且愈快愈好，可以先吸一口气才开讲。',
  is_tongue: false,
  is_oral_motor: false,
  is_speech: true,
  is_diagnosis: true,
  is_training: true,
  min_score: 0,
  max_score: 0,
  pass_score: 0,
})

// action_id = 24
seedAction({
  name_en: 'Speech /ta/',
  name_zh_hk: '講 /ta/',
  name_zh_cn: '讲 /ta/',
  desc_en:
    'Please speak /ta/ as quickly as possible in 10 seconds, and speak it clearly and as quickly as possible, and you can start by taking a breath first.',
  desc_zh_hk:
    '請在十秒內以最快速度講 /ta/，需要講得清楚並且愈快愈好，可以先吸一口氣才開始。',
  desc_zh_cn:
    '请在十秒内以最快速度讲 /ta/，需要讲得清楚并且愈快愈好，可以先吸一口气才开讲。',
  is_tongue: false,
  is_oral_motor: false,
  is_speech: true,
  is_diagnosis: true,
  is_training: true,
  min_score: 0,
  max_score: 0,
  pass_score: 0,
})

// action_id = 25
seedAction({
  name_en: 'Speech /ka/',
  name_zh_hk: '講 /ka/',
  name_zh_cn: '讲 /ka/',
  desc_en:
    'Please speak /ka/ as quickly as possible in 10 seconds, and speak it clearly and as quickly as possible, and you can start by taking a breath first.',
  desc_zh_hk:
    '請在十秒內以最快速度講 /ka/，需要講得清楚並且愈快愈好，可以先吸一口氣才開始。',
  desc_zh_cn:
    '请在十秒内以最快速度讲 /ka/，需要讲得清楚并且愈快愈好，可以先吸一口气才开讲。',
  is_tongue: false,
  is_oral_motor: false,
  is_speech: true,
  is_diagnosis: true,
  is_training: true,
  min_score: 0,
  max_score: 0,
  pass_score: 0,
})

// action_id = 27
seedAction({
  name_en: 'Maintain /a/',
  name_zh_hk: '維持講 /a/',
  name_zh_cn: '维持讲 /a/',
  desc_en:
    'Please maintain /a/ as much as possible, and speak it clearly and as quickly as possible, and you can start by taking a breath first.',
  desc_zh_hk:
    '你可以先吸一口氣，然後盡量維持講 /a/，可以維持多久就多久，需要保持清晰及正常談話的聲量。',
  desc_zh_cn:
    '你可以先吸一口气，然后尽量维持讲 /a/，可以维持多久就多久，需要保持清晰及正常谈话的声量。',
  is_tongue: false,
  is_oral_motor: false,
  is_speech: true,
  is_diagnosis: true,
  is_training: true,
  min_score: 0,
  max_score: 0,
  pass_score: 0,
})

// action_id = 28
seedAction({
  name_en: 'Slide from low to high',
  name_zh_hk: '從低音滑至高音',
  name_zh_cn: '从低音滑至高音',
  desc_en: 'Please slide your voice from low to high.',
  desc_zh_hk: '請從低音滑至高音。',
  desc_zh_cn: '请从低音滑至高音。',
  is_tongue: false,
  is_oral_motor: false,
  is_speech: true,
  is_diagnosis: true,
  is_training: true,
  min_score: 0,
  max_score: 0,
  pass_score: 0,
})

for (let action of proxy.action) {
  for (let patient of proxy.patient) {
    seedRow(
      proxy.training_plan,
      { action_id: action.id!, patient_id: patient.id! },
      {
        days_per_week: 5,
        times_per_day: 3,
      },
    )
  }
}

function trainingProgress(args: { patient_id: number }) {
  let score = 0.5
  for (let action of proxy.action) {
    seedRow(proxy.action_perform, {
      action_id: action.id!,
      patient_id: args.patient_id,
      is_training: true,
      is_diagnosis: false,
      submit_time: 1715664000000,
      score,
    })
  }
}

// trainingProgress({
//   patient_id: find(proxy.patient, { code: '001' })!.id!,
// })
