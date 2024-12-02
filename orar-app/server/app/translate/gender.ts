import { Locale } from '../components/locale.js'
import { Context } from '../context.js'

export function translateGender(gender: string | null, context: Context) {
  switch (gender) {
    case 'male':
      return Locale({ en: 'Male', zh_hk: '男', zh_cn: '男' }, context)
    case 'female':
      return Locale({ en: 'Female', zh_hk: '女', zh_cn: '女' }, context)
    case 'non-binary':
      return Locale(
        { en: 'Non-binary', zh_hk: '非二元', zh_cn: '非二元' },
        context,
      )
    default:
      return null
  }
}
