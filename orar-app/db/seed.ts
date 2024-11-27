import { seedRow } from 'better-sqlite3-proxy'
import { proxy, User } from './proxy'

// This file serve like the knex seed file.
//
// You can setup the database with initial config and sample data via the db proxy.

let user_id = 0
let address_id = 0
let relative_id = 0

function parseName(args: { name: string; id: number }) {
  let parts = args.name.split(' ')
  let last_name = parts[0]
  let first_name = parts.slice(1).join(' ')
  let email = parts.join('').toLowerCase() + '@gmail.com'
  let tel = '+852' + (98765432 + args.id)
  return { last_name, first_name, email, tel }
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

  proxy.clinician[1] = {
    code: args.code,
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

  proxy.patient[user_id] = {
    code: args.code,
    birthday_year: args.birthday[0],
    birthday_month: args.birthday[1],
    birthday_day: args.birthday[2],
    address_id,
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

seedClinician({
  code: '001',
  name: 'Helena Wong',
  gender: 'female',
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
