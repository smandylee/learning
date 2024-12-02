import { o } from '../jsx/jsx.js'
import { filter } from 'better-sqlite3-proxy'
import { Routes } from '../routes.js'
import { title } from '../../config.js'
import Style from '../components/style.js'
import { DynamicContext } from '../context.js'
import { mapArray } from '../components/fragment.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { Link } from '../components/router.js'
import { getAuthUser } from '../auth/user.js'
import { Action, proxy } from '../../../db/proxy.js'
import { BackToLink } from '../components/back-to-link.js'
import { db } from '../../../db/db.js'
import { DetectionType } from './detection.js'
import { Locale } from '../components/locale.js'

let style = Style(/* css */ `
#ActionList ion-badge {

}
.action--labels {
  display: flex;
  gap: 0.25rem;
  padding-bottom: 0.25rem;
}
`)

function ActionListPage(
  attrs: { title: string; params: URLSearchParams },
  context: DynamicContext,
) {
  let { title, params } = attrs
  let patient_id = +params.get('patient')!
  return (
    <>
      {style}
      <ion-header>
        <ion-toolbar>
          <IonBackButton
            href={`/app/profile?id=${patient_id}`}
            backText={<Locale en="Patient" zh_hk="病人" zh_cn="病人" />}
          />
          <ion-title role="heading" aria-level="1">
            {title}
          </ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content id="ActionList" class="ion-padding">
        <Main title={title} params={params} patient_id={patient_id} />
      </ion-content>
    </>
  )
}

let select_last_perform = db
  .prepare<
    {
      action_id: number
      patient_id: number
      is_diagnosis: number
      is_training: number
    },
    number
  >(
    /* sql */ `
select id
from action_perform
where action_id = :action_id
  and patient_id = :patient_id
  and is_diagnosis = :is_diagnosis
  and is_training = :is_training
order by submit_time desc
limit 1
`,
  )
  .pluck()

function Main(
  attrs: {
    title: string
    params: URLSearchParams
    patient_id: number
  },
  context: DynamicContext,
) {
  let { title, params, patient_id } = attrs
  let user = getAuthUser(context)
  let type = params.get('type') as DetectionType
  let patient = proxy.patient[patient_id]
  if (!patient) {
    return (
      <div>
        <p class="error">Patient not found.</p>
        <BackToLink title="Patient List" href="/patient-list" />
      </div>
    )
  }
  let query: Partial<Action> = {}
  if (type === 'diagnose') query.is_diagnosis = true
  if (type === 'training') query.is_training = true
  let actions = filter(proxy.action, query)
  return (
    <>
      <ion-list>
        <ion-list-header>
          <Locale
            en={title + ' Actions'}
            zh_hk={title + '動作'}
            zh_cn={title + '动作'}
          />
        </ion-list-header>
        {mapArray(actions, action => {
          let filter =
            type === 'diagnose'
              ? {
                  action_id: action.id!,
                  patient_id,
                  is_diagnosis: 1,
                  is_training: 0,
                }
              : {
                  action_id: action.id!,
                  patient_id,
                  is_diagnosis: 0,
                  is_training: 1,
                }
          let last_perform_id = select_last_perform.get(filter)
          let last_perform = last_perform_id
            ? proxy.action_perform[last_perform_id]
            : null
          return (
            <ion-card>
              <ion-card-header>
                <ion-card-title class="d-flex">
                  <span class="flex-grow" style="flex-shrink: 0">
                    <Locale
                      en={action.name_en}
                      zh_hk={action.name_zh_hk}
                      zh_cn={action.name_zh_cn}
                    />
                  </span>
                  <div>
                    {last_perform ? (
                      <ion-badge color="success" fill="outline">
                        Last score: {last_perform.score}
                      </ion-badge>
                    ) : (
                      <ion-badge color="dark" fill="outline">
                        Not performed
                      </ion-badge>
                    )}
                  </div>
                </ion-card-title>
              </ion-card-header>
              <ion-card-content>
                <div class="action--labels">
                  {action.is_oral_motor ? (
                    <ion-badge color="light">oral motor</ion-badge>
                  ) : null}
                  {action.is_tongue ? (
                    <ion-badge color="light">tongue</ion-badge>
                  ) : null}
                  {action.is_speech ? (
                    <ion-badge color="light">speech</ion-badge>
                  ) : null}
                </div>
                <p>
                  <Locale
                    en={action.desc_en}
                    zh_hk={action.desc_zh_hk}
                    zh_cn={action.desc_zh_cn}
                  />
                </p>
                <Link
                  fill="block"
                  class="ion-margin-top"
                  color="primary"
                  href={`/detection?patient=${patient_id}&type=${type}&action=${action.id}`}
                  tagName="ion-button"
                  shape="round"
                >
                  <ion-icon name="play-outline" slot="start" />
                  Perform Now
                </Link>
              </ion-card-content>
            </ion-card>
          )
        })}
      </ion-list>
    </>
  )
}

let routes = {
  '/action-list': {
    resolve(context) {
      let params = new URLSearchParams(context.routerMatch?.search)
      let type = params.get('type') as DetectionType
      let t =
        type === 'diagnose'
          ? Locale({ en: 'Diagnosis', zh_hk: '診斷', zh_cn: '诊断' }, context)
          : Locale({ en: 'Training', zh_hk: '訓練', zh_cn: '训练' }, context)
      return {
        title: title(t),
        description: 'show list of actions for diagnosis or training',
        node: <ActionListPage title={t} params={params} />,
      }
    },
  },
} satisfies Routes

export default { routes }
