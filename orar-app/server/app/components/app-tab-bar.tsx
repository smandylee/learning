import { o } from '../jsx/jsx.js'
import { IonTabBar } from './ion-tab-bar.js'

export let appIonTabBar = (
  <IonTabBar
    tabs={[
      {
        tab: 'Train',
        icon: 'chatbox',
        label: 'Train',
        href: '/app/train',
      },
      {
        tab: 'Home',
        icon: 'Home',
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
