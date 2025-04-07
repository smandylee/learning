import { proxy } from '../../../db/proxy.js'
import { getAuthUserRole } from '../auth/user.js'
import { Context } from '../context.js'
import { o } from '../jsx/jsx.js'
import { IonTabBar } from './ion-tab-bar.js'
import { Locale } from './locale.js'

let clinician_tabs = (
  <IonTabBar
    tabs={[
      {
        tab: 'service_users',
        icon: 'happy',
        label: (
          <Locale en="Service User" zh_hk="服務使用者" zh_cn="服务使用者" />
        ),
        // TODO rename it to service-users
        href: '/patient-list',
      },
      // {
      //   tab: 'bookings',
      //   icon: 'calendar',
      //   label: <Locale en="Bookings" zh_hk="預約" zh_cn="预约" />,
      //   href: '/app/home',
      // },
      {
        tab: 'profile',
        icon: 'person-circle',
        label: <Locale en="Profile" zh_hk="個人資料" zh_cn="个人资料" />,
        href: '/app/profile',
      },
    ]}
  />
)

let patient_tabs = (
  <IonTabBar
    tabs={[
      {
        tab: 'train',
        icon: 'chatbox',
        label: <Locale en="Train" zh_hk="訓練" zh_cn="训练" />,
        href: '/app/train',
      },
      {
        tab: 'home',
        icon: 'home',
        label: <Locale en="Home" zh_hk="主頁" zh_cn="主页" />,
        href: '/app/home',
      },
      {
        tab: 'profile',
        icon: 'happy',
        label: <Locale en="Profile" zh_hk="個人資料" zh_cn="个人资料" />,
        href: '/app/profile',
      },
    ]}
  />
)

let general_public_tabs = patient_tabs

// TODO
let admin_tabs = (
  <IonTabBar
    tabs={[
      {
        tab: 'admin-code',
        icon: 'shield-checkmark',
        label: <Locale en="Verification Code" zh_hk="驗證碼" zh_cn="验证码" />,
        href: '/admin/code',
      },
      {
        tab: 'profile',
        icon: 'happy',
        label: <Locale en="Profile" zh_hk="個人資料" zh_cn="个人资料" />,
        href: '/app/profile',
      },
    ]}
  />
)

let guest_tabs = (
  <IonTabBar
    tabs={[
      {
        tab: 'login',
        icon: 'log-in',
        label: <Locale en="Login" zh_hk="登入" zh_cn="登录" />,
        href: '/',
      },
    ]}
  />
)

let unknown_tabs = <IonTabBar tabs={[]} />

function AppTabBar(attrs: {}, context: Context) {
  let role = getAuthUserRole(context)
  switch (role) {
    case 'guest':
      return guest_tabs
    case 'admin':
      return admin_tabs
    case 'clinician':
      return clinician_tabs
    case 'patient':
      return patient_tabs
    case 'general_public':
      return general_public_tabs
    default:
      return unknown_tabs
  }
}

export let appIonTabBar = <AppTabBar />
