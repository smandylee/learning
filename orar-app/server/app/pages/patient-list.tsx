import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { apiEndpointTitle, title } from '../../config.js'
import { filter, notNull, upsert } from 'better-sqlite3-proxy'
import Style from '../components/style.js'
import {
  Context,
  DynamicContext,
  getContextFormBody,
  throwIfInAPI,
  toExpressContext,
} from '../context.js'
import { mapArray } from '../components/fragment.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { email, object, string, values } from 'cast.ts'
import { Link, Redirect } from '../components/router.js'
import { Locale, Title } from '../components/locale.js'
import { renderError } from '../components/error.js'
import { getAuthIds, getAuthRows, getAuthUserRole } from '../auth/user.js'
import { appIonTabBar } from '../components/app-tab-bar.js'
import { fitIonFooter, selectIonTab } from '../styles/mobile-style.js'
import { proxy } from '../../../db/proxy.js'
import { getUserNickname } from '../format/nickname.js'
import { profileUrl } from './app-profile.js'
import { db } from '../../../db/db.js'
import { IonButton } from '../components/ion-button.js'
import { toRouteUrl } from '../../url.js'
import { Script } from '../components/script.js'
import { array } from 'cast.ts'
import { Router } from 'express'
import {
  manageServiceUserListTitle,
  serviceUserListTitle,
} from '../components/wording.js'

let style = Style(/* css */ `
#PatientList {

}

.hint-block ul {
  padding-inline-start: 1rem;
}
.hint-block li {
  margin-block-end: 1rem;
}
`)

let script = Script(/* js */ `
function downloadImportTemplate() {
  let samples = [
    {
      code: '',
      nickname: '陳伯',
      gender: 'male',
      birthday_year: '1960',
      birthday_month: '05',
      birthday_day: '',
      age: ''
    },
    {
      code: '',
      nickname: '孫婆婆',
      gender: 'female',
      birthday_year: '',
      birthday_month: '',
      birthday_day: '',
      age: '65'
    }
  ]
  let keys = Object.keys(samples[0])
  let rows = [keys]
  for (let sample of samples) {
    let row = keys.map(key => sample[key])
    rows.push(row)
  }
  let text = rows.map(row => row.join(',')).join('\\n')
  let blob = new Blob([text], { type: 'text/csv' })
  let url = URL.createObjectURL(blob)
  
  let a = document.createElement('a')
  a.href = url
  a.download = 'service_user_import_template.csv'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

// TODO move this to server side
function calculateExactAge(birthYear, birthMonth, birthDay) {
  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth() + 1; // JavaScript月份从0开始
  const currentDay = today.getDate();
  
  // 如果只有出生年份，简单计算年龄差
  if (!birthMonth && !birthDay) {
    return currentYear - birthYear;
  }
  
  // 如果有完整的出生年月日，精确计算
  let age = currentYear - birthYear;
  
  // 如果今年的生日还没到，年龄减1
  if (
    parseInt(birthMonth) > parseInt(currentMonth))
    {  
      age--;
    } else if (parseInt(birthMonth) === parseInt(currentMonth) && parseInt(birthDay) > parseInt(currentDay)){
      age--;
    }
    console.log(parseInt(birthMonth), parseInt(currentMonth), parseInt(age), parseInt(birthDay), parseInt(currentDay))
  
  return age;
}


// TODO only do file upload on client side, do the processing on server side
function importPatientData() {
  // 创建一个隐藏的文件输入元素
  let fileInput = document.createElement('input')
  fileInput.type = 'file'
  fileInput.accept = '.csv'
  
  fileInput.onchange = async function(e) {
    let file = e.target.files[0]
    if (!file) return
    
    // 验证文件类型
    if (file.type !== 'text/csv' && !file.name.toLowerCase().endsWith('.csv')) {
      alert('请上传CSV格式的文件');
      return;
    }
    
    let reader = new FileReader()
    reader.onload = async function(e) {
      let content = e.target.result
      let lines = content.split('\\n')
      
      // 验证CSV格式
      if (lines.length < 2) {
        alert('CSV文件格式不正确，至少需要包含标题行和一行数据');
        return;
      }
      
      // 解析CSV头部
      let headers = lines[0].split(',')
      let codeIndex = headers.indexOf('code')
      let nicknameIndex = headers.indexOf('nickname')
      let genderIndex = headers.indexOf('gender')
      let birthdayYearIndex = headers.indexOf('birthday_year')
      let birthdayMonthIndex = headers.indexOf('birthday_month')
      let birthdayDayIndex = headers.indexOf('birthday_day')
      let ageIndex = headers.indexOf('age')
      
      // 准备数据
      let patients = []
      let parseErrors = [] // 收集解析过程中的所有错误
      
      for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue
        
        let values = lines[i].split(',')
        
        // 必须有昵称
        if (nicknameIndex < 0 || !values[nicknameIndex].trim()) {
          parseErrors.push('第' + (i+1) + '行缺少必要的昵称字段，無法匯入');
          continue;
        }
        
        // 处理年龄和出生年份的关系
        let birthday_year = birthdayYearIndex >= 0 ? values[birthdayYearIndex].trim() : '';
        let birthday_month = birthdayMonthIndex >= 0 ? values[birthdayMonthIndex].trim() : '';
        let birthday_day = birthdayDayIndex >= 0 ? values[birthdayDayIndex].trim() : '';
        let age = ageIndex >= 0 ? values[ageIndex].trim() : '';
        
        // 如果有年龄但没有出生年份，计算出生年份
        if (!birthday_year && age) {
          let currentYear = new Date().getFullYear();
          birthday_year = String(currentYear - parseInt(age));
        }
        // 如果有出生年份但没有年龄，计算年龄
        else if (birthday_year && !age) {
          age = calculateExactAge(birthday_year, birthday_month, birthday_day);
        }
        
        let patient = {
          code: codeIndex >= 0 ? values[codeIndex].trim() : '', // 从CSV中读取code值
          nickname: nicknameIndex >= 0 ? values[nicknameIndex] : '',
          gender: genderIndex >= 0 ? values[genderIndex] : '',
          birthday_year: birthday_year,
          birthday_month: birthday_month,
          birthday_day: birthday_day,
          age: age
        };
        patients.push(patient);
      }
      
      if (patients.length === 0) {
        if (parseErrors.length > 0) {
          // 一次性显示所有解析错误
          alert('解析CSV文件时发生以下错误：\\n' + parseErrors.join('\\n'));
        } else {
          alert('没有有效的服務使用者數據可匯入');
        }
        return;
      }
      
      // 如果有解析错误，显示警告但继续导入有效数据
      if (parseErrors.length > 0) {
        if (!confirm('解析CSV文件时发生以下错误：\\n' + parseErrors.join('\\n') + '\\n\\n是否繼續匯入其余有效數據？')) {
          return;
        }
      }
      
      // 发送到服务器
      try {
        let response = await fetch('/api/import-patients', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({ patients })
        })
        
        if (!response.ok) {
          throw new Error('服务器响应错误: ' + response.status);
        }
        
        let result = await response.json()
        if (result.success) {
          let message = '成功匯入 ' + result.count + ' 名服務使用者。';
          
          if (result.importedPatients && result.importedPatients.length > 0) {
            message += '\\n\\n成功匯入的服務使用者：';
            for (let patient of result.importedPatients) {
              message += '\\n編號: ' + patient.code + ', 暱稱: ' + patient.nickname;
            }
          }
          
          if (result.warnings && result.warnings.length > 0) {
            message += '\\n\\n警告：\\n' + result.warnings.join('\\n');
          }
          
          alert(message);
          // 刷新页面以显示新导入的服務使用者
          window.location.reload()
        } else {
          alert('匯入失敗：' + (result.error || '未知錯誤'))
        }
      } catch (error) {
        console.error('匯入錯誤:', error);
        alert('匯入過程中發生錯誤：' + error.message)
      }
    }
    
    reader.readAsText(file)
  }
  
  // 触发文件选择对话框
  fileInput.click()
}

function exportPatientData() {
  // 获取当前治疗师的所有服務使用者数据
  fetch('/api/export-patients', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify({})
  })
    .then(response => {
      if (!response.ok) {
        throw new Error('服务器响应错误: ' + response.status);
      }
      return response.json();
    })
    .then(data => {
      if (!data.success) {
        // 显示所有错误
        let errorMessage = '导出失败：' + (data.error || '未知错误');
        if (data.errors && data.errors.length > 0) {
          errorMessage += '\\n\\n详细错误：\\n' + data.errors.join('\\n');
        }
        throw new Error(errorMessage);
      }
      
      if (!data.patients || !data.patients.length) {
        alert('没有可导出的服務使用者数据');
        return;
      }
      
      // 准备CSV数据
      let headers = ['code', 'nickname', 'gender', 'birthday_year', 'birthday_month', 'birthday_day', 'age']
      let rows = [headers]
      
      for (let patient of data.patients) {
        let row = [
          patient.code || '',
          patient.nickname || '',
          patient.gender || '',
          patient.birthday_year || '',
          patient.birthday_month || '',
          patient.birthday_day || '',
          patient.age || ''
        ]
        rows.push(row)
      }
      
      // 生成CSV文本
      let csvContent = rows.map(row => row.join(',')).join('\\n')
      
      // 创建下载链接
      let blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
      let url = URL.createObjectURL(blob)
      let link = document.createElement('a')
      
      // 设置文件名，包含当前日期
      let date = new Date()
      let dateStr = date.getFullYear() + '-' + 
                   (date.getMonth() + 1).toString().padStart(2, '0') + '-' + 
                   date.getDate().toString().padStart(2, '0')
      
      link.href = url
      link.download = 'service_users_export_' + dateStr + '.csv'
      
      // 触发下载
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      
      // 显示导出成功信息，包括导出的服務使用者数量和详细信息
      let message = '导出成功！共导出 ' + data.patients.length + ' 名服務使用者。\\n\\n导出的服務使用者：';
      for (let patient of data.patients) {
        message += '\\n编号: ' + patient.code + ', 昵称: ' + patient.nickname;
      }
      console.log(message);
    })
    .catch(error => {
      console.error('导出错误:', error);
      alert(error.message || '导出失败：未知错误');
    });
}
`)

let page = (
  <>
    {style}
    <ion-header>
      <ion-toolbar color="primary">
        <ion-title role="heading" aria-level="1">
          {manageServiceUserListTitle}
        </ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content id="PatientList" class="ion-padding">
      <Main />
    </ion-content>
    <ion-footer>
      {appIonTabBar}
      {selectIonTab('service_users')}
    </ion-footer>
    {fitIonFooter}
    {script}
  </>
)

let items = [
  { title: 'Android', slug: 'md' },
  { title: 'iOS', slug: 'ios' },
]

function Main(attrs: {}, context: Context) {
  let auth = getAuthRows(context)
  if (!auth.clinician) {
    return (
      <p class="error">
        {
          <Locale
            en="This page is only available to clinicians"
            zh_hk="此頁面僅供治療師使用"
            zh_cn="此页面仅供治疗师使用"
          />
        }
      </p>
    )
  }
  let clinician_id = auth.clinician.id!
  let service_users = filter(proxy.service_user, { clinician_id })
  return (
    <>
      <ion-list>
        {mapArray(service_users, service_user => {
          let user = service_user.user!
          return (
            <ion-item
              href={profileUrl({ service_user: service_user.id! })}
              onclick="emitHref(event)"
            >
              <div>
                <div>
                  {
                    <Locale
                      en="Service User"
                      zh_hk="服務使用者"
                      zh_cn="服务使用者"
                    />
                  }{' '}
                  • {service_user.code}
                </div>
                <b>{getUserNickname(user, context)}</b>
                {user.fullname ? ` (${user.fullname})` : ''}
              </div>
            </ion-item>
          )
        })}
      </ion-list>
      <IonButton url={toRouteUrl(routes, '/patient-list/add')}>
        <Locale
          en="Add Service User"
          zh_hk="添加服務使用者"
          zh_cn="添加服务使用者"
        />
      </IonButton>
      <h2>
        <Locale
          en="Import / Export Service User Data"
          zh_hk="匯入/匯出服務使用者數據"
          zh_cn="导入/导出服務使用者數據"
        />
      </h2>
      <ion-button onclick="downloadImportTemplate(); templateHint.hidden = false;">
        <Locale en="Download Template" zh_hk="下載範本" zh_cn="下载模板" />
      </ion-button>
      <div class="hint-block" id="templateHint" hidden>
        <Locale
          en="Remarks on Data Import:"
          zh_hk="匯入數據注意事項："
          zh_cn="导入数据注意事项："
        />
        <ul>
          <li>
            <Locale
              en="You can fill in either date of birth or age"
              zh_hk="出生年月日與年齡可以只填寫一項"
              zh_cn="出生年月日与年龄可以只填写一项"
            />
          </li>
          <li>
            <Locale
              en="Date of birth can be partially filled"
              zh_hk="出生年月日可以只填寫部分資料"
              zh_cn="出生年月日可以只填写部分信息"
            />
          </li>
          <li>
            <Locale
              en="If birth year is provided without age, the system will calculate age automatically"
              zh_hk="如果提供了出生年份但沒有年齡，系統會自動計算年齡"
              zh_cn="如果提供了出生年份但没有年龄，系统会自动计算年龄"
            />
          </li>
          <li>
            <Locale
              en="Code field can be left empty, the system will assign a unique code automatically; If you manually input the Code field, the system will check if it conflicts with existing patient codes, and the import will fail if there is a conflict"
              zh_hk="編號欄位可以留空，系統會自動分配不重複的編號；如果手動輸入編號欄位，系統會檢查是否與現有病人編號重複，如果重複則該條記錄匯入失敗"
              zh_cn="编号字段可以留空，系统会自动分配不重复的编号；如果手动输入编号字段，系统会检查是否与现有病人编号重复，如果重复则该条记录导入失败"
            />
          </li>
        </ul>
      </div>
      <ion-button onclick="importPatientData()">
        <Locale
          en="Import Service User Data"
          zh_hk="匯入服務使用者數據"
          zh_cn="导入服務使用者數據"
        />
      </ion-button>
      <ion-button onclick="exportPatientData()">
        <Locale
          en="Export Service User Data"
          zh_hk="匯出服務使用者數據"
          zh_cn="导出服務使用者數據"
        />
      </ion-button>
    </>
  )
}

// TODO: all patient fields are optional, except a unique id from clinician organization. details refer to tasks.ts
function AddPageContent(attrs: {}, context: Context) {
  return (
    <>
      {Style(/* css */ `
#AddPatientList .hint {
  margin-inline-start: 1rem;
  margin-block: 0.25rem;
}
`)}
      <ion-header>
        <ion-toolbar>
          <IonBackButton href="/patient-list" backText={serviceUserListTitle} />
          <ion-title role="heading" aria-level="1">
            {
              <Locale
                en="Add Service User"
                zh_hk="添加服務使用者"
                zh_cn="添加服务使用者"
              />
            }
          </ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content id="AddPatientList" class="ion-padding">
        <form
          method="POST"
          action="/patient-list/add/submit"
          onsubmit="emitForm(event)"
        >
          <ion-list>
            <ion-item>
              <ion-input
                name="nickname"
                label={Locale(
                  {
                    en: 'Nickname*:',
                    zh_hk: '暱稱*:',
                    zh_cn: '昵称*:',
                  },
                  context,
                )}
                label-placement="floating"
                required
              />
            </ion-item>
            <ion-item>
              <ion-select
                name="gender"
                label={Locale(
                  {
                    en: 'Gender:',
                    zh_hk: '性別:',
                    zh_cn: '性别:',
                  },
                  context,
                )}
                label-placement="floating"
                required
              >
                <ion-select-option value="">
                  <Locale en="Not Specified" zh_hk="不提供" zh_cn="不提供" />
                </ion-select-option>
                <ion-select-option value="male">
                  <Locale en="Male" zh_hk="男" zh_cn="男" />
                </ion-select-option>
                <ion-select-option value="female">
                  <Locale en="Female" zh_hk="女" zh_cn="女" />
                </ion-select-option>
                <ion-select-option value="non-binary">
                  <Locale en="Non-binary" zh_hk="非二元" zh_cn="非二元" />
                </ion-select-option>
              </ion-select>
            </ion-item>
            {/* TODO take reference on the register.tsx to apply same validation */}
            <ion-item>
              <ion-input
                name="username"
                label={Locale(
                  {
                    en: 'Username*:',
                    zh_hk: '使用者名稱*:',
                    zh_cn: '用户名*:',
                  },
                  context,
                )}
                label-placement="floating"
                required
                pattern="[a-z0-9_]{1,32}"
                oninput="this.value = this.value.toLowerCase()"
                minlength="1"
                maxlength="32"
              />
            </ion-item>
            <p class="hint">
              {
                <Locale
                  en="(1-32 characters, only english letters, digits and underscore)"
                  zh_hk="(1-32個字符, 只可用英文大小寫字母, 數字和底線)"
                  zh_cn="(1-32个字符, 只可用英文大小写字母, 数字和下划线)"
                />
              }
            </p>
            <ion-item>
              <ion-input
                name="fullname"
                label={Locale(
                  {
                    en: 'Fullname*:',
                    zh_hk: '全名*:',
                    zh_cn: '全名*:',
                  },
                  context,
                )}
                label-placement="floating"
                required
              />
            </ion-item>
            <ion-item>
              <ion-input
                name="email"
                type="email"
                label={Locale(
                  {
                    en: 'Email*:',
                    zh_hk: '電子郵件*:',
                    zh_cn: '电子邮件*:',
                  },
                  context,
                )}
                label-placement="floating"
                required
                pattern="[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}"
              />
            </ion-item>
            <ion-item>
              <ion-input
                name="tel"
                label={Locale(
                  {
                    en: 'Tel*:',
                    zh_hk: '電話*:',
                    zh_cn: '电话*:',
                  },
                  context,
                )}
                label-placement="floating"
              />
            </ion-item>
            <ion-item>
              <ion-input
                name="password"
                label={Locale(
                  {
                    en: 'Password:',
                    zh_hk: '密碼:',
                    zh_cn: '密码:',
                  },
                  context,
                )}
                label-placement="floating"
              />
            </ion-item>
          </ion-list>
          <div style="margin-inline-start: 1rem">
            <ion-button type="submit">
              {<Locale en="Submit" zh_hk="提交" zh_cn="提交" />}
            </ion-button>
          </div>
          <p>
            {<Locale en="Remark" zh_hk="備註" zh_cn="备注" />}
            <br />
            {
              <Locale
                en="* Required field"
                zh_hk="*: 必填欄位"
                zh_cn="*: 必填栏位"
              />
            }
          </p>
          <p id="add-message"></p>
        </form>
      </ion-content>
    </>
  )
}

function AddPage(attrs: {}, context: DynamicContext) {
  let auth = getAuthRows(context)
  if (!auth.user) return <Redirect href="/login" />
  return <AddPageContent />
}

let submitParser = object({
  gender: values([
    '' as const,
    'male' as const,
    'female' as const,
    'non-binary' as const,
  ]),
  username: string({ minLength: 3, maxLength: 50 }),
  fullname: string(),
  nickname: string(),
  email: email(),
  tel: string(),
})

function Submit(attrs: {}, context: DynamicContext) {
  try {
    let role = getAuthUserRole(context)
    if (role == 'guest') throw 'You must be logged in to submit service user'
    if (role !== 'clinician')
      throw 'You must be a clinician to submit service user'
    let ids = getAuthIds(context)

    let clinician_id = ids.clinician_id!
    let body = getContextFormBody(context)
    let input = submitParser.parse(body)

    let user_id = proxy.user.push({
      username: input.username,
      email: input.email,
      tel: input.tel,
      password_hash: null,
      avatar: null,
      is_admin: false,
      nickname: input.nickname,
      fullname: input.fullname,
      gender: input.gender || null,
      is_muted: null,
    })
    /* TODO handle date of birth input by clinician */
    let service_user_id = proxy.service_user.push({
      user_id,
      code: genNextServiceUserCode({ clinician_id }), // 自动生成不重复的code
      birthday_year: null,
      birthday_month: null,
      birthday_day: null,
      clinician_id,
      address_id: null,
      has_stroke: null,
      has_high_blood_pressure: null,
      has_high_blood_sugar: null,
      has_high_blood_fat: null,
    })
    /* TODO highlight the patient in list */
    return (
      <Redirect href={`/patient-list/result?service_user=${service_user_id}`} />
    )
  } catch (error) {
    throwIfInAPI(error, '#add-message', context)
    return (
      <Redirect
        href={
          '/patient-list/result?' +
          new URLSearchParams({ error: String(error) })
        }
      />
    )
  }
}

// TODO handle non-number cases
let select_max_code = db
  .prepare<{ clinician_id: number }, number>(
    /* add zero to cast the result as number */
    /* sql */ `
select ifnull(max(code), 0)
from service_user
where clinician_id = :clinician_id
`,
  )
  .pluck()
function genNextServiceUserCode(args: { clinician_id: number }): string {
  let code = select_max_code.get(args) || 0
  return (code + 1).toString().padStart(3, '0')
}

function SubmitResult(attrs: {}, context: DynamicContext) {
  let params = new URLSearchParams(context.routerMatch?.search)
  let error = params.get('error')
  let id = params.get('id')
  return (
    <>
      <ion-header>
        <ion-toolbar>
          <IonBackButton href="/patient-list/add" backText="Form" />
          <ion-title role="heading" aria-level="1">
            {
              <Locale
                en="Submitted Service Users"
                zh_hk="服務使用者已提交"
                zh_cn="服务使用者已提交"
              />
            }
          </ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content id="AddPatientList" class="ion-padding">
        {error ? (
          renderError(error, context)
        ) : (
          <>
            <p>
              {
                <Locale
                  en="Your submission is received"
                  zh_hk="已收到您的提交"
                  zh_cn="已收到您的提交"
                />
              }{' '}
              (#{id}).
            </p>
            <Link href="/patient-list" tagName="ion-button">
              {
                <Locale
                  en="Back to Service Users"
                  zh_hk="返回服務使用者界面"
                  zh_cn="返回服务使用者界面"
                />
              }
            </Link>
          </>
        )}
      </ion-content>
    </>
  )
}

// TODO validate data in typescript
// 导入服務使用者数据的API端点
function ImportPatients(attrs: {}, context: DynamicContext) {
  try {
    let role = getAuthUserRole(context)
    if (role == 'guest') throw 'You must be logged in to import service users'
    if (role !== 'clinician')
      throw 'You must be a clinician to import service users'

    let ids = getAuthIds(context)
    let clinician_id = ids.clinician_id!
    let body = getContextFormBody(context) as any

    if (!body.patients || !Array.isArray(body.patients)) {
      throw 'Invalid service user data format'
    }

    let patients = body.patients
    let importedCount = 0
    let warnings = []
    let successfulImports = [] // 记录成功导入的服務使用者信息

    for (let i = 0; i < patients.length; i++) {
      let patientData = patients[i]

      // 使用默认值或空值处理缺少的字段
      const nickname = patientData.nickname || `Patient_${Date.now()}_${i}`
      if (!nickname) {
        warnings.push(`第${i + 1}行：缺少昵称，已跳过`)
        continue
      }

      // 检查code是否已存在
      if (patientData.code && patientData.code.trim()) {
        // 查找是否有相同code的服務使用者
        const existingPatients = filter(proxy.service_user, {
          code: patientData.code.trim(),
          clinician_id,
        })
        if (existingPatients && existingPatients.length > 0) {
          warnings.push(
            `第${i + 1}行：编号(Code) "${patientData.code.trim()}" 已存在，匯入失敗`,
          )
          continue
        }
      }

      // 处理性别字段
      let gender = null
      if (patientData.gender) {
        if (['male', 'female', 'non-binary', ''].includes(patientData.gender)) {
          gender = patientData.gender || null
        } else {
          gender = null
          warnings.push(`第${i + 1}行：性别值无效，已设为空值`)
        }
      }

      // 处理生日信息和年龄
      let birthday_year = null
      let birthday_month = null
      let birthday_day = null
      let hasDateError = false

      // 从CSV中获取生日信息
      if (patientData.birthday_year) {
        const year = parseInt(patientData.birthday_year)
        if (year && year >= 1900 && year <= new Date().getFullYear()) {
          birthday_year = year
        } else {
          warnings.push(`第${i + 1}行：出生年份无效，已设为空值`)
          hasDateError = true
        }
      }

      if (patientData.birthday_month) {
        const month = parseInt(patientData.birthday_month)
        if (month && month >= 1 && month <= 12) {
          birthday_month = month
        } else {
          warnings.push(`第${i + 1}行：出生月份无效，已设为空值`)
          hasDateError = true
        }
      }

      if (patientData.birthday_day) {
        const day = parseInt(patientData.birthday_day)
        if (day && day >= 1 && day <= 31) {
          birthday_day = day
        } else {
          warnings.push(`第${i + 1}行：出生日期无效，已设为空值`)
          hasDateError = true
        }
      }

      // 如果有年龄但没有出生年份，计算出生年份
      if (!birthday_year && patientData.age) {
        const age = parseInt(patientData.age)
        if (age > 0 && age < 150) {
          birthday_year = new Date().getFullYear() - age
        } else {
          warnings.push(`第${i + 1}行：年龄值无效，无法计算出生年份`)
          hasDateError = true
        }
      }

      // 如果有严重错误，跳过此行
      if (hasDateError && !birthday_year) {
        warnings.push(`第${i + 1}行：由于日期/年龄错误，此服務使用者记录已跳过`)
        continue
      }

      // 生成用户名（如果没有提供）
      let username =
        'patient_' + Date.now() + '_' + Math.floor(Math.random() * 1000)

      try {
        // 创建用户记录
        let user_id = proxy.user.push({
          username: username,
          email: null,
          tel: null,
          password_hash: null,
          avatar: null,
          is_admin: false,
          nickname: nickname,
          fullname: nickname,
          gender: gender,
          is_muted: null,
        })

        let code =
          patientData.code?.trim() || genNextServiceUserCode({ clinician_id })

        // 创建服務使用者记录
        let service_user_id = proxy.service_user.push({
          user_id,
          code,
          birthday_year,
          birthday_month,
          birthday_day,
          clinician_id,
          address_id: null,
          has_stroke: null,
          has_high_blood_pressure: null,
          has_high_blood_sugar: null,
          has_high_blood_fat: null,
        })

        // 记录成功导入的服務使用者信息
        successfulImports.push({
          code,
          nickname: nickname,
        })

        importedCount++
      } catch (err) {
        warnings.push(
          `第${i + 1}行：数据库错误 - ${(err as Error).message || String(err)}`,
        )
      }
    }

    return {
      success: true,
      count: importedCount,
      warnings: warnings.length > 0 ? warnings : undefined,
      importedPatients: successfulImports, // 返回成功导入服務使用者的信息
    }
  } catch (error) {
    console.error('Import error:', error)
    return {
      success: false,
      error: String(error),
    }
  }
}

// 导出服務使用者数据的API端点
function ExportPatients(attrs: {}, context: DynamicContext) {
  try {
    let role = getAuthUserRole(context)
    if (role == 'guest') throw 'You must be logged in to export service users'
    if (role !== 'clinician')
      throw 'You must be a clinician to export service users'

    let ids = getAuthIds(context)
    let clinician_id = ids.clinician_id!
    let service_users = filter(proxy.service_user, { clinician_id })
    let errors = [] // 收集所有错误

    if (service_users.length === 0) {
      errors.push('没有找到可导出的服務使用者数据')
      return {
        success: false,
        error: '没有找到可导出的服務使用者数据',
        errors: errors,
      }
    }

    let service_users_data = service_users.map(service_user => {
      let user = service_user.user!

      // TODO calculate with year, month, day
      // 计算年龄
      let age = ''
      if (service_user.birthday_year) {
        let currentYear = new Date().getFullYear()
        age = String(currentYear - service_user.birthday_year)
      }

      return {
        code: service_user.code,
        nickname: user.nickname,
        gender: user.gender || '',
        birthday_year: service_user.birthday_year
          ? String(service_user.birthday_year)
          : '',
        birthday_month: service_user.birthday_month
          ? String(service_user.birthday_month).padStart(2, '0')
          : '',
        birthday_day: service_user.birthday_day
          ? String(service_user.birthday_day).padStart(2, '0')
          : '',
        age,
      }
    })

    return {
      success: true,
      patients: service_users_data,
    }
  } catch (error) {
    console.error('Export error:', error)
    return {
      success: false,
      error: String(error),
      errors: [String(error)],
    }
  }
}

// TODO rename it to service-users
let routes = {
  '/patient-list': {
    title: (
      <Title
        t={<Locale en="Service Users" zh_hk="服務使用者" zh_cn="服务使用者" />}
      />
    ),
    description: 'Manage service users by clinicians',
    node: page,
  },
  '/patient-list/add': {
    title: (
      <Title
        t={
          <Locale
            en="Add Service User"
            zh_hk="新增服務使用者"
            zh_cn="新增服务使用者"
          />
        }
      />
    ),
    description: 'Create ',
    node: <AddPage />,
    streaming: false,
  },
  '/patient-list/add/submit': {
    title: apiEndpointTitle,
    description: 'TODO',
    node: <Submit />,
    streaming: false,
  },
  '/patient-list/result': {
    title: apiEndpointTitle,
    description: 'TODO',
    node: <SubmitResult />,
    streaming: false,
  },
  '/api/import-patients': {
    title: apiEndpointTitle,
    description: 'Import service users from CSV',
    node: <ImportPatients />,
    streaming: false,
  },
  '/api/export-patients': {
    title: apiEndpointTitle,
    description: 'Export service users to CSV',
    node: <ExportPatients />,
    streaming: false,
  },
} satisfies Routes

// 添加Express路由处理POST请求
function attachRoutes(app: Router) {
  // TODO rename it to service-users
  // 处理导入服務使用者数据的POST请求
  app.post('/api/import-patients', async (req, res, next) => {
    try {
      let context = toExpressContext(req, res, next)
      let role = getAuthUserRole(context)
      if (role == 'guest') {
        return res.status(401).json({
          success: false,
          error: 'You must be logged in to import service users',
        })
      }

      if (role !== 'clinician') {
        return res.status(403).json({
          success: false,
          error: 'You must be a clinician to import service users',
        })
      }

      let ids = getAuthIds(context)
      let clinician_id = ids.clinician_id!
      let body = req.body

      if (!body.patients || !Array.isArray(body.patients)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid service user data format',
        })
      }

      let patients = body.patients
      let importedCount = 0
      let warnings = []
      let successfulImports = [] // 记录成功导入的服務使用者信息

      for (let i = 0; i < patients.length; i++) {
        let patientData = patients[i]

        // 使用默认值或空值处理缺少的字段
        let nickname = patientData.nickname || null
        let fullname = null

        // 检查code是否已存在
        if (patientData.code && patientData.code.trim()) {
          // 查找是否有相同code的服務使用者
          const existingPatients = filter(proxy.service_user, {
            code: patientData.code.trim(),
            clinician_id,
          })
          if (existingPatients && existingPatients.length > 0) {
            warnings.push(
              `第${i + 1}行：编号(Code) "${patientData.code.trim()}" 已存在，匯入失敗`,
            )
            continue
          }
        }

        // 处理性别字段
        let gender = null
        if (patientData.gender) {
          if (
            ['male', 'female', 'non-binary', ''].includes(patientData.gender)
          ) {
            gender = patientData.gender || null
          } else {
            gender = null
            warnings.push(`第${i + 1}行：性别值无效，已设为空值`)
          }
        }

        // 处理生日信息和年龄
        let birthday_year = null
        let birthday_month = null
        let birthday_day = null
        let hasDateError = false

        // 从CSV中获取生日信息
        if (patientData.birthday_year) {
          const year = parseInt(patientData.birthday_year)
          if (year && year >= 1900 && year <= new Date().getFullYear()) {
            birthday_year = year
          } else {
            warnings.push(`第${i + 1}行：出生年份无效，已设为空值`)
            hasDateError = true
          }
        }

        if (patientData.birthday_month) {
          const month = parseInt(patientData.birthday_month)
          if (month && month >= 1 && month <= 12) {
            birthday_month = month
          } else {
            warnings.push(`第${i + 1}行：出生月份无效，已设为空值`)
            hasDateError = true
          }
        }

        if (patientData.birthday_day) {
          const day = parseInt(patientData.birthday_day)
          if (day && day >= 1 && day <= 31) {
            birthday_day = day
          } else {
            warnings.push(`第${i + 1}行：出生日期无效，已设为空值`)
            hasDateError = true
          }
        }

        // 如果有年龄但没有出生年份，计算出生年份
        if (!birthday_year && patientData.age) {
          const age = parseInt(patientData.age)
          if (age > 0 && age < 150) {
            birthday_year = new Date().getFullYear() - age
          } else {
            warnings.push(`第${i + 1}行：年龄值无效，无法计算出生年份`)
            hasDateError = true
          }
        }

        // 如果有严重错误，跳过此行
        if (hasDateError && !birthday_year) {
          warnings.push(
            `第${i + 1}行：由于日期/年龄错误，此服務使用者记录已跳过`,
          )
          continue
        }

        // 生成用户名（如果没有提供）
        let username =
          'patient_' + Date.now() + '_' + Math.floor(Math.random() * 1000)

        try {
          // 创建用户记录
          let user_id = proxy.user.push({
            username: username,
            email: null,
            tel: null,
            password_hash: null,
            avatar: null,
            is_admin: false,
            nickname,
            fullname,
            gender: gender,
            is_muted: null,
          })

          // 使用CSV中的code或自动生成
          let code =
            patientData.code?.trim() || genNextServiceUserCode({ clinician_id })

          // 创建服務使用者记录
          let service_user_id = proxy.service_user.push({
            user_id,
            code,
            birthday_year,
            birthday_month,
            birthday_day,
            clinician_id,
            address_id: null,
            has_stroke: null,
            has_high_blood_pressure: null,
            has_high_blood_sugar: null,
            has_high_blood_fat: null,
          })

          // 记录成功导入的服務使用者信息
          successfulImports.push({
            code,
            nickname: nickname,
          })

          importedCount++
        } catch (err) {
          warnings.push(
            `第${i + 1}行：数据库错误 - ${(err as Error).message || String(err)}`,
          )
        }
      }

      return res.json({
        success: true,
        count: importedCount,
        warnings: warnings.length > 0 ? warnings : undefined,
        importedPatients: successfulImports, // 返回成功导入的服務使用者信息
      })
    } catch (error) {
      console.error('Import error:', error)
      return res.status(500).json({
        success: false,
        error: String(error),
      })
    }
  })

  // 处理导出服務使用者数据的POST请求
  app.post('/api/export-patients', (req, res, next) => {
    try {
      let context = toExpressContext(req, res, next)
      let auth = getAuthRows(context)
      if (!auth.user) {
        return res.status(401).json({
          success: false,
          error: 'You must be logged in to export service users',
          errors: ['You must be logged in to export service users'],
        })
      }

      if (!auth.clinician) {
        return res.status(403).json({
          success: false,
          error: 'You must be a clinician to export service users',
          errors: ['You must be a clinician to export service users'],
        })
      }

      let clinician_id = auth.clinician.id!
      let service_users = filter(proxy.service_user, { clinician_id })
      let errors = [] // 收集所有错误

      if (!service_users || service_users.length === 0) {
        errors.push('没有找到可导出的服務使用者数据')
        return res.status(404).json({
          success: false,
          error: '没有找到可导出的服務使用者数据',
          errors: errors,
        })
      }

      let patientData = service_users.map(service_user => {
        let user = service_user.user!

        // 计算年龄
        let age = ''
        if (service_user.birthday_year) {
          let currentYear = new Date().getFullYear()
          age = String(currentYear - service_user.birthday_year)
        }

        return {
          code: service_user.code,
          nickname: user.nickname,
          gender: user.gender || '',
          birthday_year: service_user.birthday_year
            ? String(service_user.birthday_year)
            : '',
          birthday_month: service_user.birthday_month
            ? String(service_user.birthday_month).padStart(2, '0')
            : '',
          birthday_day: service_user.birthday_day
            ? String(service_user.birthday_day).padStart(2, '0')
            : '',
          age,
        }
      })

      return res.json({
        success: true,
        patients: patientData,
      })
    } catch (error) {
      console.error('Export error:', error)
      return res.status(500).json({
        success: false,
        error: String(error),
        errors: [String(error)],
      })
    }
  })
}

export default { routes, attachRoutes }
