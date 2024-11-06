import { o } from '../jsx/jsx.js'
import { IonTabBar } from './ion-tab-bar.js'

// The footer tab bar for the app
export let appIonTabBar = (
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
