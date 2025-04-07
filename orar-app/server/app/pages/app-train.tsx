import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { config, title } from '../../config.js'
import Style from '../components/style.js'
import { DynamicContext } from '../context.js'
import { appIonTabBar } from '../components/app-tab-bar.js'
import { fitIonFooter, selectIonTab } from '../styles/mobile-style.js'
import { IonButton } from '../components/ion-button.js'
import { Locale } from '../components/locale.js'
import { actionListUrl, countAllActionPerform } from './action-list.js'
import { getAuthRows, getAuthUserRole } from '../auth/user.js'
import { proxy, ServiceUser } from '../../../db/proxy.js'
import { getTrainingPlan } from '../store/training.js'
import { toRouteUrl } from '../../url.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { profileUrl } from './app-profile.js'
import { Script } from '../components/script.js'
import { saveVitalSigns } from '../store/vital-signs.js'

let style = Style(/* css */ `
#train {
}
.wrapper {
  background-color: #eaddff; /* 紫色背景 */
  width: 90%; /* 宽度为屏幕宽度的40% */
  height: 80%; /* 高度为屏幕高度的70% */
  position: absolute; /* 绝对定位 */
  top: 50%; /* 从顶部开始，距离为屏幕高度的50% */
  left: 50%; /* 从左侧开始，距离为屏幕宽度的50% */
  transform: translate(-50%, -50%); /* 使.wrapper居中 */
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 20px; /* 添加内边距以便卡片离.wrapper左右各20px */
}

.tutorial-text {
  font-size: 20px; /* 可以根据需要调整字体大小 */
  color: #9b5cff; /* 文本颜色为白色 */
}

ion-card {
  --background: #ffffff;
  --color: #ffffff;
  --border-radius: 40px;
  width: 80%;
  height: 80%;
  /* margin-top: 100px; */
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  margin-bottom: 40px;
}

ion-card-title {
  text-align: center;
  --color: #9b5cff;
}

ion-card-subtitle {
  text-align: center;
  --color: #9b5cff;
}

.vital-signs-modal .input-group {
  margin: 15px 0;
}

.vital-signs-modal .input-group label {
  display: block;
  margin-bottom: 5px;
  font-weight: 500;
}

.vital-signs-modal .input-group input {
  width: 100%;
  padding: 10px;
  border: 1px solid #ccc;
  border-radius: 5px;
}

.vital-signs-modal .input-group input.error-input {
  border-color: #c5000f;
  background-color: #fff0f0;
}

.vital-signs-error {
  color: #c5000f;
  margin: 10px 0;
  padding: 8px;
  background-color: #fff0f0;
  border-radius: 4px;
  border-left: 3px solid #c5000f;
  display: none;
}

.vital-signs-modal .buttons {
  display: flex;
  justify-content: flex-end;
  margin-top: 20px;
}

.vital-signs-modal .buttons ion-button {
  margin-left: 10px;
}
`)

// 添加脚本处理生命体征数据录入和保存
let vitalSignsScript = Script(/* js */ `
function saveVitalSigns() {
  let serviceUserId = +document.getElementById('vital-signs-form').dataset.serviceUserId;

  let isValid = true
  let bloodOxygenValue = +bloodOxygenInput.value || null
  let heartRateValue = +heartRateInput.value || null

  if (bloodOxygenInput.value != '' && !(bloodOxygenValue >= 80 && bloodOxygenValue <= 100)) {
    bloodOxygenError.textContent = '輸入無效，血氧應為 80 - 100 之間的百分比';
    bloodOxygenError.style.display = 'block'
    bloodOxygenInput.classList.add('error-input')
    isValid = false
  } else {
    bloodOxygenError.textContent = ''
    bloodOxygenError.style.display = 'none'
    bloodOxygenInput.classList.remove('error-input')
  }

  if (heartRateInput.value != '' && !(heartRateValue >= 40 && heartRateValue <= 120)) {
    heartRateError.textContent = '輸入無效，心率應為 40 - 120 之間的次/分';
    heartRateError.style.display = 'block'
    heartRateInput.classList.add('error-input')
    isValid = false
  } else {
    heartRateError.textContent = ''
    heartRateError.style.display = 'none'
    heartRateInput.classList.remove('error-input')
  }

  if (!isValid) {
    return
  }

  // 获取要跳转的URL
  const startButton = document.getElementById('start-training-button');
  const actionListUrl = startButton ? startButton.dataset.url : null;
  
  // 如果两个值都为空，则直接跳转（同跳过行为）
  if (bloodOxygenValue === null && heartRateValue === null) {
    // 在后台静默发送数据
    setTimeout(() => {
      fetch('/api/save-vital-signs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_user_id: serviceUserId,
          blood_oxygen: null,
          heart_rate: null
        })
      }).catch(err => console.error('Error saving vital signs:', err));
    }, 0);

    const modal = document.getElementById('vital-signs-modal');
    if (modal) {
      modal.dismiss();
    }
    
    if (actionListUrl) {
      goto(actionListUrl)
    }
    return;
  }
  
  // 如果有数据输入，则在表单中显示成功提示，不关闭模态框
  const form = document.getElementById('vital-signs-form');
  const formContent = form.innerHTML;
  
  // 隐藏表单上的所有元素
  const formElements = form.querySelectorAll('*:not(#vital-signs-error)');
  formElements.forEach(el => {
    el.style.display = 'none';
  });
  
  // 显示成功消息
  const successMessageDiv = document.createElement('div');
  successMessageDiv.style.textAlign = 'center';
  successMessageDiv.style.padding = '30px 20px';
  successMessageDiv.style.background = '#f8fffa';
  successMessageDiv.style.borderRadius = '12px';
  successMessageDiv.style.boxShadow = '0 4px 15px rgba(0, 0, 0, 0.05)';
  successMessageDiv.style.color = '#333';
  successMessageDiv.style.fontSize = '18px';
  successMessageDiv.style.maxWidth = '100%';
  successMessageDiv.style.margin = '20px auto';
  
  // 创建成功图标
  const iconElement = document.createElement('div');
  iconElement.innerHTML = '<ion-icon name="checkmark-circle" style="font-size: 60px; color: #4caf50;"></ion-icon>';
  iconElement.style.marginBottom = '20px';
  
  // 创建成功文本
  const titleElement = document.createElement('div');
  titleElement.textContent = '身體指標數據保存成功';
  titleElement.style.fontSize = '20px';
  titleElement.style.fontWeight = 'bold';
  titleElement.style.color = '#4caf50';
  titleElement.style.marginBottom = '10px';
  
  // 创建提示文本
  const tipElement = document.createElement('div');
  tipElement.textContent = '即將跳轉到訓練頁面...';
  tipElement.style.color = '#888';
  tipElement.style.fontSize = '14px';
  tipElement.style.marginBottom = '20px';
  
  // 创建倒计时元素
  const countdownElement = document.createElement('div');
  countdownElement.style.width = '40px';
  countdownElement.style.height = '40px';
  countdownElement.style.lineHeight = '36px';
  countdownElement.style.borderRadius = '50%';
  countdownElement.style.border = '2px solid #4caf50';
  countdownElement.style.color = '#4caf50';
  countdownElement.style.fontSize = '18px';
  countdownElement.style.fontWeight = 'bold';
  countdownElement.style.margin = '0 auto 15px';
  countdownElement.textContent = '3';
  
  // 创建数据摘要容器
  const dataElement = document.createElement('div');
  dataElement.style.marginTop = '10px';
  dataElement.style.background = '#f0f9f1';
  dataElement.style.padding = '15px';
  dataElement.style.borderRadius = '8px';
  dataElement.style.fontSize = '14px';
  dataElement.style.fontWeight = '500';

  
  // 添加血氧数据
  if (bloodOxygenValue !== null) {
    const bloodOxygenElement = document.createElement('div');
    bloodOxygenElement.style.margin = '5px 0';
    bloodOxygenElement.style.display = 'flex';
    bloodOxygenElement.style.justifyContent = 'space-between';
    
    const label = document.createElement('span');
    label.textContent = "血氧:";
    label.style.color = '#666';
    
    const value = document.createElement('span');
    value.textContent = bloodOxygenValue.toFixed(1) + "%";
    value.style.fontWeight = 'bold';
    value.style.color = '#4caf50';
    
    bloodOxygenElement.appendChild(label);
    bloodOxygenElement.appendChild(value);
    dataElement.appendChild(bloodOxygenElement);
  }
  
  // 添加心率数据
  if (heartRateValue !== null) {
    const heartRateElement = document.createElement('div');
    heartRateElement.style.margin = '5px 0';
    heartRateElement.style.display = 'flex';
    heartRateElement.style.justifyContent = 'space-between';
    
    const label = document.createElement('span');
    label.textContent = "心率:";
    label.style.color = '#666';
    
    const value = document.createElement('span');
    value.textContent = heartRateValue.toFixed(0) + " 次/分";
    value.style.fontWeight = 'bold';
    value.style.color = '#4caf50';
    
    heartRateElement.appendChild(label);
    heartRateElement.appendChild(value);
    dataElement.appendChild(heartRateElement);
  }
  
  // 组装所有元素
  successMessageDiv.appendChild(iconElement);
  successMessageDiv.appendChild(titleElement);
  successMessageDiv.appendChild(tipElement);
  successMessageDiv.appendChild(countdownElement);
  
  // 只有在有数据时才添加数据摘要
  if (bloodOxygenValue !== null || heartRateValue !== null) {
    successMessageDiv.appendChild(dataElement);
  }
  
  form.appendChild(successMessageDiv);
  
  // 在后台静默发送数据
  setTimeout(() => {
    fetch('/api/save-vital-signs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patient_id: parseInt(patientId),
        blood_oxygen: bloodOxygenValue,
        heart_rate: heartRateValue
      })
    }).catch(err => console.error('Error saving vital signs:', err));
  }, 0);
  
  // 实现倒计时动画
  let countdown = 3;
  const countdownInterval = setInterval(() => {
    countdown--;
    if (countdown <= 0) {
      clearInterval(countdownInterval);
      countdownElement.textContent = '0';
      
      // 倒计时结束后执行跳转
      setTimeout(() => {
        const modal = document.getElementById('vital-signs-modal');
        if (modal) {
          modal.dismiss();
        }
        
        // 恢复表单原始内容，以便下次打开
        form.innerHTML = formContent;
        
        if (actionListUrl) {
          window.location.href = actionListUrl;
        }
      }, 200);
    } else {
      countdownElement.textContent = countdown.toString();
    }
  }, 1000);
}

function skipVitalSigns() {
  const modal = document.getElementById('vital-signs-modal');
  const serviceUserId = +document.getElementById('vital-signs-form').dataset.serviceUserId;
  
  // 在后台静默发送数据
  setTimeout(() => {
    fetch('/api/save-vital-signs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_user_id: serviceUserId,
        blood_oxygen: null,
        heart_rate: null
      })
    }).catch(err => console.error('Error saving vital signs:', err));
  }, 0);
  
  if (modal) {
    modal.dismiss();
  }
  
  const startButton = document.getElementById('start-training-button');
  if (startButton) {
    const actionListUrl = startButton.dataset.url;
    if (actionListUrl) {
      window.location.href = actionListUrl;
    }
  }
}
`)

function TrainingPage(
  attrs: { title: string; service_user: ServiceUser | null },
  context: DynamicContext,
) {
  let { title, service_user } = attrs
  let role = getAuthUserRole(context)

  function render_status(service_user: ServiceUser) {
    let done_action_count = 0
    let incomplete_action_count = 0

    let done_times_count = 0
    let incomplete_times_count = 0
    let planned_times_count = 0

    let actionPerforms = countAllActionPerform({
      service_user_id: service_user.id!,
      type: 'training',
    })
    for (let actionPerform of actionPerforms) {
      let train_plan = getTrainingPlan({
        service_user_id: service_user.id!,
        action_id: actionPerform.action_id,
      })
      let perform_count = actionPerform.daily_perform_count
      let times_per_day = train_plan?.times_per_day || 0
      planned_times_count += times_per_day
      done_times_count += Math.min(perform_count, times_per_day)
      if (perform_count < times_per_day) {
        incomplete_action_count++
        incomplete_times_count += times_per_day - perform_count
      } else {
        done_action_count++
      }
    }

    if (incomplete_action_count === 0 && done_action_count === 0) {
      return (
        <p>
          <Locale en="No training assigned" zh_hk="未有訓練" zh_cn="没有训练" />
        </p>
      )
    }

    const actionListUrlStr = actionListUrl({
      type: 'training',
      service_user: service_user.id!,
    })

    return (
      <>
        <ion-progress-bar
          value={done_times_count / (incomplete_times_count + done_times_count)}
        />
        {planned_times_count === 0 ? (
          <>
            <p>
              <Locale
                en="No training assigned"
                zh_hk="未有訓練"
                zh_cn="没有训练"
              />
            </p>
          </>
        ) : incomplete_action_count === 0 && done_action_count > 0 ? (
          <>
            <p>
              <Locale
                en="Finished all exercises"
                zh_hk="已完成所有練習"
                zh_cn="已完成所有练习"
              />
            </p>
          </>
        ) : (
          <>
            <p>
              <Locale
                en={`Completed ${done_action_count} exercises`}
                zh_hk={`已完成 ${done_action_count} 個練習`}
                zh_cn={`已完成 ${done_action_count} 个练习`}
              />
            </p>
            <p>
              <Locale
                en={`Pending ${incomplete_action_count} exercises`}
                zh_hk={`還有 ${incomplete_action_count} 個練習`}
                zh_cn={`还剩 ${incomplete_action_count} 个练习`}
              />
            </p>
          </>
        )}
        <div class="ion-text-center">
          <IonButton
            url={actionListUrlStr}
            size="large"
            color="primary"
            disabled={planned_times_count == 0}
            hidden={!config.skip_vital_sign}
          >
            {done_times_count > 0 ? (
              <Locale
                en="Continue Training"
                zh_hk="繼續訓練"
                zh_cn="继续训练"
              />
            ) : (
              <Locale en="Start Training" zh_hk="開始訓練" zh_cn="开始训练" />
            )}
          </IonButton>
          <ion-button
            id="start-training-button"
            data-url={actionListUrlStr}
            size="large"
            color="primary"
            disabled={planned_times_count == 0}
            hidden={config.skip_vital_sign}
          >
            {done_times_count > 0 ? (
              <Locale
                en="Continue Training"
                zh_hk="繼續訓練"
                zh_cn="继续训练"
              />
            ) : (
              <Locale en="Start Training" zh_hk="開始訓練" zh_cn="开始训练" />
            )}
          </ion-button>

          {/* 生命体征数据输入模态框 */}
          <ion-modal id="vital-signs-modal" trigger="start-training-button">
            <ion-header>
              <ion-toolbar color="primary">
                <ion-title>
                  <Locale
                    en="Record Vital Signs"
                    zh_hk="記錄身體指標"
                    zh_cn="记录身体指标"
                  />
                </ion-title>
              </ion-toolbar>
            </ion-header>
            <ion-content class="ion-padding vital-signs-modal">
              <form
                id="vital-signs-form"
                data-service-user-id={service_user.id}
              >
                <p>
                  <Locale
                    en="Please enter your current vital signs (optional)"
                    zh_hk="請輸入您目前的身體指標（可選）"
                    zh_cn="请输入您当前的身体指标（可选）"
                  />
                </p>

                <div class="input-group">
                  <label htmlFor="bloodOxygenInput">
                    <Locale
                      en="Blood Oxygen (%)"
                      zh_hk="血氧 (%)"
                      zh_cn="血氧 (%)"
                    />
                  </label>
                  <input
                    id="bloodOxygenInput"
                    type="text"
                    inputmode="numeric"
                    placeholder="95.0"
                  />
                </div>
                <div id="bloodOxygenError" class="vital-signs-error"></div>

                <div class="input-group">
                  <label htmlFor="heartRateInput">
                    <Locale
                      en="Heart Rate (bpm)"
                      zh_hk="心率 (次/分)"
                      zh_cn="心率 (次/分)"
                    />
                  </label>
                  <input
                    id="heartRateInput"
                    type="text"
                    inputmode="numeric"
                    placeholder="75"
                  />
                </div>
                <div id="heartRateError" class="vital-signs-error"></div>

                <div class="buttons">
                  <ion-button onClick="skipVitalSigns()" fill="outline">
                    <Locale en="Skip" zh_hk="跳過" zh_cn="跳过" />
                  </ion-button>
                  <ion-button onClick="saveVitalSigns()" color="primary">
                    <Locale en="Continue" zh_hk="繼續" zh_cn="继续" />
                  </ion-button>
                </div>
              </form>
            </ion-content>
          </ion-modal>
        </div>
      </>
    )
  }

  function main() {
    if (!service_user) {
      return (
        <>
          <p class="error">
            <Locale
              en="This page is only available to logged in users"
              zh_hk="此頁面只限已登入用戶使用"
              zh_cn="此页面仅限已登录用户使用"
            />
          </p>
          <IonButton url="/">
            <Locale en="Login" zh_hk="登入" zh_cn="登录" />
          </IonButton>
        </>
      )
    }
    return (
      <>
        <h1>
          <Locale en="Today's Training" zh_hk="今日訓練" zh_cn="今日训练" />
        </h1>
        <div style="font-size: 1.5rem">{render_status(service_user)}</div>
      </>
    )
  }

  return (
    <>
      {style}
      {vitalSignsScript}
      <ion-header>
        <ion-toolbar color="primary">
          <ion-title role="heading" aria-level="1">
            {title}
          </ion-title>
          {role === 'clinician' && service_user ? (
            <IonBackButton
              href={profileUrl({ service_user: service_user.id! })}
              color="light"
              backText={Locale(
                {
                  en: 'User Profile',
                  zh_hk: '使用者資料',
                  zh_cn: '使用者资料',
                },
                context,
              )}
            />
          ) : null}
        </ion-toolbar>
      </ion-header>

      <div class="wrapper" hidden>
        <div class="tutorial-text">Tutorial</div>
        <ion-card>
          <ion-card-header>
            <ion-card-title>Step Number</ion-card-title>
            <ion-card-subtitle>Step Content</ion-card-subtitle>
          </ion-card-header>

          <ion-button fill="clear">Step 1</ion-button>
          <ion-button fill="clear">Step 2</ion-button>
          <ion-button fill="clear">Step 3</ion-button>

          <IonButton shape="round" url="/detection">
            Next
          </IonButton>
          <ionButton shape="round">Previous</ionButton>
        </ion-card>
      </div>

      <ion-content id="train" class="ion-padding">
        {main()}
      </ion-content>

      <ion-footer>
        {appIonTabBar}
        {selectIonTab('train')}
      </ion-footer>
      {fitIonFooter}
    </>
  )
}

function SaveVitalSignsApi(attrs: {}, context: DynamicContext) {
  // 获取请求数据
  let data

  if (context.type === 'express') {
    data = context.req.body || {}
  } else if (context.type === 'ws') {
    // WS环境中，数据直接在args中
    data = context.args?.[0] || {}
  } else {
    data = {}
  }

  const { service_user_id, blood_oxygen, heart_rate } = data

  // 保存生命体征数据
  saveVitalSigns({
    service_user_id,
    blood_oxygen,
    heart_rate,
  })

  // 不返回任何内容
  return null
}

let routes = {
  '/app/train': {
    resolve(context) {
      let role = getAuthUserRole(context)
      let t = Locale(
        { en: 'Training Progress', zh_hk: '訓練進度', zh_cn: '训练进度' },
        context,
      )
      let params = new URLSearchParams(context.routerMatch?.search)
      let service_user_id = +params.get('service_user')!
      let service_user =
        role === 'clinician'
          ? proxy.service_user[service_user_id]
          : getAuthRows(context).service_user
      return {
        title: title(t),
        description: 'training action list',
        node: <TrainingPage title={t} service_user={service_user} />,
      }
    },
  },
  '/api/save-vital-signs': {
    title: 'Save Vital Signs API',
    description: 'API endpoint to save vital signs data',
    streaming: false,
    node: <SaveVitalSignsApi />,
  },
} satisfies Routes

export function trainProgressUrl(query: { service_user: number }) {
  return toRouteUrl(routes, '/app/train', { query })
}

export default { routes }
