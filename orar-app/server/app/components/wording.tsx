import { o } from '../jsx/jsx.js'
import { BackToLink } from './back-to-link.js'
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

export let noAccessToServiceUserMessage = (
  <div>
    <p class="error">
      <Locale
        en="You are not allowed to access this service user."
        zh_hk="你無權限查看此服務使用者。"
        zh_cn="你无权限查看此服务使用者。"
      />
    </p>
    <BackToLink title={serviceUserListTitle} href="/patient-list" />
  </div>
)

export function ServiceUserNotFoundMessage(attrs: { service_user_id: number }) {
  let { service_user_id } = attrs
  return (
    <div>
      <p class="error">
        <Locale
          en={`Service User #${service_user_id} is not found.`}
          zh_hk={`找不到服務使用者 #${service_user_id} 。`}
          zh_cn={`找不到服务使用者 #${service_user_id} 。`}
        />
      </p>
      <BackToLink title={serviceUserListTitle} href="/patient-list" />
    </div>
  )
}
