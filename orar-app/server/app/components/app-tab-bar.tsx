import { proxy } from '../../../db/proxy.js'
import { getAuthUser } from '../auth/user.js'
import { Context } from '../context.js'
import { o } from '../jsx/jsx.js'
import { IonTabBar } from './ion-tab-bar.js'

let clinician_tabs = (
  <IonTabBar
    tabs={[
      {
        tab: 'patients',
        icon: 'happy',
        label: 'Patients',
        href: '/patient-list',
      },
      {
        tab: 'bookings',
        icon: 'calendar',
        label: 'Bookings',
        href: '/app/home',
      },
      {
        tab: 'profile',
        icon: 'person-circle',
        label: 'Profile',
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
        label: 'Train',
        href: '/app/train',
      },
      {
        tab: 'home',
        icon: 'home',
        label: 'Home',
        href: '/app/home',
      },
      {
        tab: 'profile',
        icon: 'happy',
        label: 'Profile',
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
        label: 'Login',
        href: '/',
      },
    ]}
  />
)

let unknown_tabs = <IonTabBar tabs={[]} />

function AppTabBar(attrs: {}, context: Context) {
  let user = getAuthUser(context)
  if (!user) {
    return guest_tabs
  }
  if (user.id! in proxy.clinician) {
    return clinician_tabs
  }
  if (user.id! in proxy.patient) {
    return patient_tabs
  }
  return unknown_tabs
}

export let appIonTabBar = <AppTabBar />
