import { find, seedRow } from 'better-sqlite3-proxy'
import { Action, proxy, User } from './proxy'
import { db } from './db'

// This file serve like the knex seed file.
//
// You can setup the database with initial config and sample data via the db proxy.

let action_id = 0

type Gender = 'male' | 'female' | 'non-binary' | null

function seedAdmin(input: { username: string }) {
  let user = find(proxy.user, { username: input.username })
  if (user) {
    if (!user.is_admin) {
      user.is_admin = true
    }
    return
  }
  proxy.user.push({
    username: input.username,
    password_hash: null,
    email: null,
    tel: null,
    avatar: null,
    is_admin: true,
    nickname: null,
    fullname: null,
    gender: null,
    is_muted: false,
  })
}

function seedAction(
  action: Omit<
    Action,
    'game_desc_en' | 'game_desc_zh_hk' | 'game_desc_zh_cn'
  > & {
    game_desc_en?: string
    game_desc_zh_hk?: string
    game_desc_zh_cn?: string
  },
) {
  action_id++
  proxy.action[action_id] = {
    ...action,
    game_desc_en: action.game_desc_en || null,
    game_desc_zh_hk: action.game_desc_zh_hk || null,
    game_desc_zh_cn: action.game_desc_zh_cn || null,
  }
}

function seedITCReview() {
  let user_id = seedRow(
    proxy.user,
    { username: 'clinician1001' },
    {
      password_hash: null,
      email: 'chau1001@orar.com.hk',
      tel: null,
      avatar: null,
      is_admin: null,
      nickname: '周姑娘',
      fullname: '周好善',
      gender: 'female',
      is_muted: false,
    },
  )
  let address_id = seedRow(
    proxy.address,
    {
      building: 'Orar Clinic',
    },
    {
      room: '08',
      floor: '8',
      phase: '1',
      estate: 'Healthy Estate',
      street_number: '1001',
      street: 'Healthy Street',
      district: 'Hung Hom',
      region: 'Kowloon',
      city: 'Hong Kong',
    },
  )
  let clinician_id = user_id
  proxy.clinician[clinician_id] = {
    code: '1001',
    address_id,
    organization_name: 'Orar Clinic',
  }

  function seedPatient(input: {
    nickname: string
    gender: Gender
    birthday: number[]
    tel: string
  }) {
    user_id++
    proxy.user[user_id] = {
      username: 'patient' + user_id,
      password_hash: null,
      email: null,
      tel: input.tel,
      avatar: null,
      is_admin: null,
      nickname: input.nickname,
      fullname: null,
      gender: input.gender,
      is_muted: false,
    }
    seedRow(
      proxy.service_user,
      {
        user_id,
        clinician_id,
      },
      {
        code: user_id.toString(),
        birthday_year: input.birthday[0] || null,
        birthday_month: input.birthday[1] || null,
        birthday_day: input.birthday[2] || null,
        address_id: null,
        has_stroke: false,
        has_high_blood_pressure: false,
        has_high_blood_sugar: false,
        has_high_blood_fat: false,
      },
    )
  }

  seedPatient({
    nickname: '陳伯',
    gender: 'male',
    birthday: [1958, 12, 15],
    tel: '+85265432198',
  })

  seedPatient({
    nickname: '黃婆婆',
    gender: 'female',
    birthday: [1960, 1],
    tel: '+85265432197',
  })

  seedPatient({
    nickname: '李婆婆',
    gender: 'female',
    birthday: [1976],
    tel: '+85265432196',
  })

  seedPatient({
    nickname: '周伯',
    gender: 'male',
    birthday: [],
    tel: '+85265432195',
  })
}
seedITCReview()

function clearExtraUser() {
  db.exec(/* sql */ `
    update service_user set code = null where length(code) <> 3
  `)
  db.exec(/* sql */ `
    update clinician set code = null where length(code) <> 3
  `)
}
clearExtraUser()

seedAdmin({ username: 'admin' })

// TODO take reference on the 88 actions in orar-recorder

// action_id = 1
seedAction({
  name_en: 'Open jaw wide',
  name_zh_hk: '張開口',
  name_zh_cn: '张开口',
  desc_en:
    'Please open your mouth as wide as possible and hold this position for [n] seconds.',
  desc_zh_hk: '請盡量張開你的嘴巴，並維持此動作 [n] 秒。',
  desc_zh_cn: '请尽量张开你的嘴巴，并维持此动作 [n] 秒。',
  game_desc_en:
    'Please keep facing the camera and open your mouth as wide as possible. Hold this position for [n] seconds to eat the apple',
  game_desc_zh_hk: '請保持面向鏡頭，盡量張開口，維持 [n] 秒以吃掉蘋果',
  game_desc_zh_cn: '请保持面向镜头，尽量张开口，维持 [n] 秒以吃掉苹果',
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  score_mean: 2.8291983471074382,
  score_deviation: 0.3044197655605033,
  formula_version: 'v5',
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
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  score_mean: null,
  score_deviation: null,
  formula_version: null,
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
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  score_mean: null,
  score_deviation: null,
  formula_version: null,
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
  game_desc_en:
    'Please keep facing the camera and show your teeth. Hold this position while the toothbrush cleans your teeth for [n] seconds',
  game_desc_zh_hk: '請保持面向鏡頭，咧起牙齒，讓牙刷幫你刷牙 [n] 秒',
  game_desc_zh_cn: '请保持面向镜头，咧起牙齿，让牙刷帮你刷牙 [n] 秒',
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  score_mean: 1.8843790322580656,
  score_deviation: 0.1774522307296411,
  formula_version: 'v4',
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
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  score_mean: null,
  score_deviation: null,
  formula_version: null,
})

// action_id = 6
seedAction({
  name_en: 'Frown',
  name_zh_hk: '皺眉',
  name_zh_cn: '皱眉',
  desc_en: 'Please frown your eyebrows and hold this position for [n] seconds.',
  desc_zh_hk: '請皺起你的眉毛，並維持此動作 [n] 秒。',
  desc_zh_cn: '请皱起你的眉毛，并维持此动作 [n] 秒。',
  is_oral_motor: false,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  score_mean: null,
  score_deviation: null,
  formula_version: null,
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
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  score_mean: null,
  score_deviation: null,
  formula_version: null,
})

// action_id = 8
seedAction({
  name_en: 'Tongue Up',
  name_zh_hk: '舌頭上抬',
  name_zh_cn: '舌头上抬',
  desc_en:
    'Please lift your tongue up as much as possible and hold this position for [n] seconds.',
  desc_zh_hk: '請將舌頭向上伸出，盡量伸向鼻子位置，並維持此動作 [n] 秒。',
  desc_zh_cn: '请将舌头向上伸出，尽量伸向鼻子位置，並維持此動作 [n] 秒。',
  game_desc_en:
    'Please keep facing the camera with your head centered and still. When the food appears above your lips, try to reach it with your tongue and hold for [n] seconds',
  game_desc_zh_hk:
    '請保持面向鏡頭，頭部保持正中及盡量不移動，將舌頭盡量伸去食物的所在位置，這次食物會出現在嘴唇上方。維持 [n] 秒',
  game_desc_zh_cn:
    '请保持面向镜头，头部保持正中及尽量不移动，将舌头尽量伸去食物的所在位置，这次食物会出现在嘴唇上方。维持 [n] 秒',
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  score_mean: 0.33960162601626015,
  score_deviation: 0.2118908526575825,
  formula_version: 't4',
})

// action_id = 9
seedAction({
  name_en: 'Tongue Down',
  name_zh_hk: '舌頭下壓',
  name_zh_cn: '舌头下压',
  desc_en:
    'Please push your tongue down as much as possible and hold this position for [n] seconds.',
  desc_zh_hk: '請將舌頭向下伸出，盡量伸向下巴位置，並維持此動作 [n] 秒。',
  desc_zh_cn: '请将舌头向下压，尽量压向下巴位置，並維持此動作 [n] 秒。',
  game_desc_en:
    'Please keep facing the camera with your head centered and still. When the food appears below your lips, try to reach it with your tongue and hold for [n] seconds',
  game_desc_zh_hk:
    '請保持面向鏡頭，頭部保持正中及盡量不移動，將舌頭盡量伸去食物的所在位置，這次食物會出現在嘴唇下方。維持 [n] 秒',
  game_desc_zh_cn:
    '请保持面向镜头，头部保持正中及尽量不移动，将舌头尽量伸去食物的所在位置，这次食物会出现在嘴唇下方。维持 [n] 秒',
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  score_mean: 1.098609756097561,
  score_deviation: 0.2878238200348404,
  formula_version: 't4',
})

// action_id = 10
seedAction({
  name_en: 'Tongue Left',
  name_zh_hk: '舌頭左移',
  name_zh_cn: '舌头左移',
  desc_en:
    'Please move your tongue to the left side as much as possible and hold this position for [n] seconds.',
  desc_zh_hk: '請將舌頭向左伸出，盡量伸向左邊面頰位置，並維持此動作 [n] 次。',
  desc_zh_cn: '请将舌头向左伸出，尽量伸向左边面颊位置，並維持此動作 [n] 次。',
  game_desc_en:
    'Please keep facing the camera with your head centered and still. When the food appears to the left of your lips, try to reach it with your tongue and hold for [n] seconds',
  game_desc_zh_hk:
    '請保持面向鏡頭，頭部保持正中及盡量不移動，將舌頭盡量伸去食物的所在位置，這次食物會出現在嘴唇的左面。維持 [n] 秒',
  game_desc_zh_cn:
    '请保持面向镜头，头部保持正中及尽量不移动，将舌头尽量伸去食物的所在位置，这次食物会出现在嘴唇的左面。维持 [n] 秒',
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  score_mean: 0.9072845528455281,
  score_deviation: 0.17176315757581181,
  formula_version: 't4',
})

// action_id = 11
seedAction({
  name_en: 'Tongue Right',
  name_zh_hk: '舌頭右移',
  name_zh_cn: '舌头右移',
  desc_en:
    'Please move your tongue to the right side as much as possible and hold this position for [n] seconds.',
  desc_zh_hk: '請將舌頭向右伸出，盡量伸向右邊面頰位置，並維持此動作 [n] 次。',
  desc_zh_cn: '请将舌头向右伸出，尽量伸向右边面颊位置，並維持此動作 [n] 次。',
  game_desc_en:
    'Please keep facing the camera with your head centered and still. When the food appears to the right of your lips, try to reach it with your tongue and hold for [n] seconds',
  game_desc_zh_hk:
    '請保持面向鏡頭，頭部保持正中及盡量不移動，將舌頭盡量伸去食物的所在位置，這次食物會出現在嘴唇的右面。維持 [n] 秒',
  game_desc_zh_cn:
    '请保持面向镜头，头部保持正中及尽量不移动，将舌头尽量伸去食物的所在位置，这次食物会出现在嘴唇的右面。维持 [n] 秒',
  is_oral_motor: true,
  is_speech: false,
  is_diagnosis: true,
  is_training: true,
  score_mean: 0.9169112903225802,
  score_deviation: 0.169772253571879,
  formula_version: 't4',
})

// action_id = 23
seedAction({
  name_en: 'DDK(pa)',
  name_zh_hk: '講 /pa/',
  name_zh_cn: '讲 /pa/',
  desc_en:
    'Please speak /pa/ as quickly as possible in 10 seconds, and speak it clearly and as quickly as possible, and you can start by taking a breath first.',
  desc_zh_hk:
    '請在十秒內以最快速度講 /pa/，需要講得清楚並且愈快愈好，可以先吸一口氣才開始。',
  desc_zh_cn:
    '請在十秒內以最快速度講 /pa/，需要講得清楚並且愈快愈好，可以先吸一口氣才開始。',
  is_oral_motor: false,
  is_speech: true,
  is_diagnosis: true,
  is_training: true,
  score_mean: null,
  score_deviation: null,
  formula_version: null,
})

// action_id = 24
seedAction({
  name_en: 'DDK(ta)',
  name_zh_hk: '講 /ta/',
  name_zh_cn: '讲 /ta/',
  desc_en:
    'Please speak /ta/ as quickly as possible in 10 seconds, and speak it clearly and as quickly as possible, and you can start by taking a breath first.',
  desc_zh_hk:
    '請在十秒內以最快速度講 /ta/，需要講得清楚並且愈快愈好，可以先吸一口氣才開始。',
  desc_zh_cn:
    '請在十秒內以最快速度講 /ta/，需要講得清楚並且愈快愈好，可以先吸一口氣才開始。',
  is_oral_motor: false,
  is_speech: true,
  is_diagnosis: true,
  is_training: true,
  score_mean: null,
  score_deviation: null,
  formula_version: null,
})

// action_id = 25
seedAction({
  name_en: 'DDK(ka)',
  name_zh_hk: '講 /ka/',
  name_zh_cn: '讲 /ka/',
  desc_en:
    'Please speak /ka/ as quickly as possible in 10 seconds, and speak it clearly and as quickly as possible, and you can start by taking a breath first.',
  desc_zh_hk:
    '請在十秒內以最快速度講 /ka/，需要講得清楚並且愈快愈好，可以先吸一口氣才開始。',
  desc_zh_cn:
    '請在十秒內以最快速度講 /ka/，需要講得清楚並且愈快愈好，可以先吸一口氣才開始。',
  is_oral_motor: false,
  is_speech: true,
  is_diagnosis: true,
  is_training: true,
  score_mean: null,
  score_deviation: null,
  formula_version: null,
})

// action_id = 27
seedAction({
  name_en: 'DDK(ah)',
  name_zh_hk: '講 /ah/',
  name_zh_cn: '讲 /ah/',
  desc_en:
    'Please maintain /a/ as much as possible, and speak it clearly and as quickly as possible, and you can start by taking a breath first.',
  desc_zh_hk:
    '你可以先吸一口氣，然後盡量維持講 /a/，可以維持多久就多久，需要保持清晰及正常談話的聲量。',
  desc_zh_cn:
    '你可以先吸一口气，然后尽量维持讲 /a/，可以维持多久就多久，需要保持清晰及正常谈话的声量。',
  is_oral_motor: false,
  is_speech: true,
  is_diagnosis: true,
  is_training: true,
  score_mean: null,
  score_deviation: null,
  formula_version: null,
})

// action_id = 28
seedAction({
  name_en: 'Slide from low to high',
  name_zh_hk: '從低音滑至高音',
  name_zh_cn: '从低音滑至高音',
  desc_en: 'Please slide your voice from low to high.',
  desc_zh_hk: '請從低音滑至高音。',
  desc_zh_cn: '请从低音滑至高音。',
  is_oral_motor: false,
  is_speech: true,
  is_diagnosis: true,
  is_training: true,
  score_mean: null,
  score_deviation: null,
  formula_version: null,
})
