import { o } from '../jsx/jsx.js'
import { Locale } from './locale.js'

export function NotFoundText(attrs: { name: string }) {
  let name = attrs.name
  return (
    <>
      <Locale
        en={`${name} not found`}
        zh_hk={`無法找到 ${name}`}
        zh_cn={`无法找到 ${name}`}
      />
    </>
  )
}

export function NotFoundServiceUserText() {
  return (
    <NotFoundText
      name={<Locale en="Service User" zh_hk="服務使用者" zh_cn="服务使用者" />}
    />
  )
}

export let serviceUserListTitle = (
  <Locale en="Service Users" zh_hk="使用者列表" zh_cn="用户列表" />
)

export let manageServiceUserListTitle = (
  <Locale
    en="Manage Service Users"
    zh_hk="管理服務使用者"
    zh_cn="管理服务使用者"
  />
)
