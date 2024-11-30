import { find, seedRow } from 'better-sqlite3-proxy'
import { Action, proxy, User } from './proxy'

// This file serve like the knex seed file.
//
// You can setup the database with initial config and sample data via the db proxy.

let user_id = 0
let address_id = 0
let relative_id = 0
let action_id = 0

function parseName(args: { name: string; id: number }) {
  let parts = args.name.split(' ')
  let last_name = parts[0]
  let first_name = parts.slice(1).join(' ')
  let email = parts.join('').toLowerCase() + '@gmail.com'
  let tel = '+852' + (98765432 + args.id)
  return { last_name, first_name, email, tel }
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
  let { last_name, first_name, email, tel } = parseName({
    name: args.name,
    id: user_id,
  })
  proxy.user[user_id] = {
    username: 'clinician' + args.code,
    password_hash: null,
    email,
    tel,
    avatar: null,
    is_admin: null,
    nickname: args.name,
    first_name,
    last_name,
    gender: args.gender,
  }

  proxy.clinician[user_id] = {
    code: args.code,
    address_id: seedAddress(user_id),
  }
}

function seedPatient(args: {
  code: string
  name: string
  gender: 'male' | 'female' | 'non-binary'
  birthday: [year: number, month: number, day: number]
  relatives: { name: string; relationship: string }[]
}) {
  user_id++
  let { last_name, first_name, email, tel } = parseName({
    name: args.name,
    id: user_id,
  })
  proxy.user[user_id] = {
    username: 'patient' + args.code,
    password_hash: null,
    email,
    tel,
    avatar: null,
    is_admin: null,
    nickname: args.name,
    first_name,
    last_name,
    gender: args.gender,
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
    address_id: seedAddress(user_id),
  }

  for (let relative of args.relatives) {
    relative_id++
    let { last_name, first_name, email, tel } = parseName({
      name: relative.name,
      id: relative_id,
    })
    proxy.relative[relative_id] = {
      patient_id: user_id,
      relationship: relative.relationship,
      first_name,
      last_name,
      tel,
      email,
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

seedPatient({
  code: '001',
  name: 'Chan Man Tan',
  gender: 'male',
  birthday: [1958, 12, 15],
  relatives: [
    { name: 'Chan Man Tim', relationship: 'Brother' },
    { name: 'Wong Wing Sum', relationship: 'Carer' },
  ],
})

seedPatient({
  code: '002',
  name: 'Wong Wing Yee',
  gender: 'female',
  birthday: [1960, 1, 16],
  relatives: [{ name: 'Wong Wing Sum', relationship: 'Sister' }],
})

seedPatient({
  code: '003',
  name: 'Lee Man Yee',
  gender: 'female',
  birthday: [1976, 6, 13],
  relatives: [
    { name: 'Lee Man Wai', relationship: 'Brother' },
    { name: 'Wong Wai Man', relationship: 'Husband' },
  ],
})

// TODO take reference on the 88 actions in orar-recorder

seedAction({
  name: '張開口',
  desc: '盡量張大口，維持3至5秒。',
  is_tongue: false,
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  min_score: 0.01,
  max_score: 0.5,
  pass_score: 0.3,
})

seedAction({
  name: '嘟嘴',
  desc: '嘴巴盡量嘟起來，維持3至5秒。',
  is_tongue: false,
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  min_score: null,
  max_score: null,
  pass_score: null,
})

seedAction({
  name: '舌頭向上',
  desc: '舌頭盡量向上，維持3至5秒。',
  is_tongue: true,
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  min_score: null,
  max_score: null,
  pass_score: null,
})

seedAction({
  name: '啊',
  desc: '發出「啊」的聲音，維持3至5秒。',
  is_tongue: false,
  is_oral_motor: true,
  is_speech: true,
  is_diagnosis: true,
  is_training: true,
  min_score: null,
  max_score: null,
  pass_score: null,
})
