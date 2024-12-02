import { User } from '../../../db/proxy.js'
import { Locale } from '../components/locale.js'
import { Context } from '../context.js'

export function getUserNickname(user: User, context: Context) {
  let nickname = user.nickname
  if (nickname) {
    return nickname
  }
  let first_name = user.fullname?.split(' ')[0] || ''
  let is_en = first_name.split('').every(c => /[a-zA-Z]/.test(c))
  let gender = user.gender
  if (gender == 'male') {
    if (is_en) {
      return `Mr ${first_name}`
    }
    return Locale(
      {
        en: `Mr ${first_name}`,
        zh_hk: `${first_name}先生`,
        zh_cn: `${first_name}先生`,
      },
      context,
    )
  }
  if (gender == 'female') {
    if (is_en) {
      return `Ms ${first_name}`
    }
    return Locale(
      {
        en: `Ms ${first_name}`,
        zh_hk: `${first_name}女士`,
        zh_cn: `${first_name}女士`,
      },
      context,
    )
  }
  return first_name
}
