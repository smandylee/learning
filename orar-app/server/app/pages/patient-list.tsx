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
import { Locale } from '../components/locale.js'
import { renderError } from '../components/error.js'
import { getAuthUser, getAuthUserRole } from '../auth/user.js'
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

let pageTitle = 'Patients'
let addPageTitle = 'Add Patient'

let style = Style(/* css */ `
#PatientList {

}
`)

let script = Script(/* js */ `
function downloadImportTemplate() {
  let samples = [
    {
      code: '006',
      nickname: 'Frank',
      fullname: 'Frank Smith',
      gender: 'male',
      email: '123@gmail.com',
      tel: '23456789',
      date_of_birth: '1960-01-13',
      age: ''
    },
    {
      code: '007',
      nickname: 'Chloe',
      fullname: 'Chloe Wong',
      gender: 'female',
      email: '321@gmail.com',
      tel: '98765432',
      date_of_birth: '',
      age: '65'
    }
    {
      code: '010',
      nickname: 'Diana',
      fullname: 'Diana Wong',
      gender: 'female',
      email: 'diana@gmail.com',
      tel: '111',
      date_of_birth: '1980-01-01',
      age: '40'
    }
    {
      code: '011',
      nickname: 'Jack',
      fullname: 'Jack Wong',  
      gender: 'male',
      email: 'jack@gmail.com',
      tel: '222',
      date_of_birth: '1980-01-01',
      age: '40'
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
  a.download = 'patient_import_template.csv'
  a.click()
  URL.revokeObjectURL(url)
}

function importPatientData() {
  // Create a hidden file input element
  let fileInput = document.createElement('input')
  fileInput.type = 'file'
  fileInput.accept = '.csv'
  
  fileInput.onchange = async function(e) {
    let file = e.target.files[0]
    if (!file) return
    
    // Validate file type
    if (file.type !== 'text/csv' && !file.name.toLowerCase().endsWith('.csv')) {
      alert('Please upload a CSV format file');
      return;
    }
    
    let reader = new FileReader()
    reader.onload = async function(e) {
      let content = e.target.result
      let lines = content.split('\\n')
      
      // Validate CSV format
      if (lines.length < 2) {
        alert('CSV file format is incorrect, it must contain at least a header row and one data row');
        return;
      }
      
      // Parse CSV header
      let headers = lines[0].split(',')
      let codeIndex = headers.indexOf('code')
      let nicknameIndex = headers.indexOf('nickname')
      let genderIndex = headers.indexOf('gender')
      let dateOfBirthIndex = headers.indexOf('date_of_birth')
      let ageIndex = headers.indexOf('age')
      
      // Prepare data
      let patients = []
      for (let i = 1; i < lines.length; i++) {
        if (!lines[i].trim()) continue
        
        let values = lines[i].split(',')
        let patient = {
          code: codeIndex >= 0 ? values[codeIndex] : '',
          nickname: nicknameIndex >= 0 ? values[nicknameIndex] : '',
          fullname: headers.indexOf('fullname') >= 0 ? values[headers.indexOf('fullname')] : '',
          gender: genderIndex >= 0 ? values[genderIndex] : '',
          email: headers.indexOf('email') >= 0 ? values[headers.indexOf('email')] : '',
          tel: headers.indexOf('tel') >= 0 ? values[headers.indexOf('tel')] : '',
          date_of_birth: dateOfBirthIndex >= 0 ? values[dateOfBirthIndex] : '',
          age: ageIndex >= 0 ? values[ageIndex] : ''
        }
        patients.push(patient)
      }
      
      if (patients.length === 0) {
        alert('No valid patient data to import');
        return;
      }
      
      // Send to server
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
          throw new Error('Server response error: ' + response.status);
        }
        
        let result = await response.json()
        if (result.success) {
          let message = 'Import successful! Imported ' + result.count + ' patients.';
          
          if (result.warnings && result.warnings.length > 0) {
            message += '\\nWarnings:\\n' + result.warnings.join('\\n');
          }
          
          alert(message);
          // Refresh page to display newly imported patients
          window.location.reload()
        } else {
          alert('Import failed: ' + (result.error || 'Unknown error'))
        }
      } catch (error) {
        console.error('Import error:', error);
        alert('Error during import: ' + error.message)
      }
    }
    
    reader.readAsText(file)
  }
  
  // Trigger file selection dialog
  fileInput.click()
}

function exportPatientData() {
  // Get all patient data for the current clinician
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
        throw new Error('Server response error: ' + response.status);
      }
      return response.json();
    })
    .then(data => {
      if (!data.success) {
        throw new Error(data.error || 'Export failed');
      }
      
      if (!data.patients || !data.patients.length) {
        alert('No patient data to export');
        return;
      }
      
      // Prepare CSV data
      let headers = ['code', 'nickname', 'fullname', 'gender', 'email', 'tel', 'date_of_birth', 'age']
      let rows = [headers]
      
      for (let patient of data.patients) {
        let row = [
          patient.code || '',
          patient.nickname || '',
          patient.fullname || '',
          patient.gender || '',
          patient.email || '',
          patient.tel || '',
          patient.date_of_birth || '',
          patient.age || ''
        ]
        rows.push(row)
      }
      
      // Generate CSV text
      let csvContent = rows.map(row => row.join(',')).join('\\n')
      
      // Create download link
      let blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
      let url = URL.createObjectURL(blob)
      let link = document.createElement('a')
      
      // Set filename with current date
      let date = new Date()
      let dateStr = date.getFullYear() + '-' + 
                   (date.getMonth() + 1).toString().padStart(2, '0') + '-' + 
                   date.getDate().toString().padStart(2, '0')
      
      link.href = url
      link.download = 'patients_export_' + dateStr + '.csv'
      
      // Trigger download
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    })
    .catch(error => {
      console.error('Export error:', error);
      alert('Export failed: ' + error.message);
    });
}
`)

let page = (
  <>
    {style}
    <ion-header>
      <ion-toolbar color="primary">
        <ion-title role="heading" aria-level="1">
          {<Locale en="Patients" zh_hk="病人" zh_cn="病人" />}
        </ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content id="PatientList" class="ion-padding">
      <Main />
    </ion-content>
    <ion-footer>
      {appIonTabBar}
      {selectIonTab('patients')}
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
  let user = getAuthUser(context)
  let role = getAuthUserRole(context)
  if (role !== 'clinician') {
    return (
      <p class="error">
        {
          <Locale
            en="This page is only available to clinicians"
            zh_hk="此頁面僅供臨床醫生使用"
            zh_cn="此页面仅供临床医生使用"
          />
        }
      </p>
    )
  }
  let clinician_id = user!.id!
  let patients = filter(proxy.patient, { clinician_id })
  return (
    <>
      <ion-list>
        {mapArray(patients, patient => {
          let user = patient.user!
          let gender = user.gender
          return (
            <ion-item
              href={profileUrl({ id: patient.id! })}
              onclick="emitHref(event)"
            >
              <div>
                <div>
                  {<Locale en="Patient" zh_hk="病人" zh_cn="病人" />} •{' '}
                  {patient.code}
                </div>
                <b>{getUserNickname(user, context)}</b> ({user.fullname})
              </div>
            </ion-item>
          )
        })}
      </ion-list>
      <IonButton url={toRouteUrl(routes, '/patient-list/add')}>
        <Locale en="Add Patient" zh_hk="添加病人" zh_cn="添加病人" />
      </IonButton>
      <h2>
        <Locale
          en="Import / Export Patient Data"
          zh_hk="导入/导出病人数据"
          zh_cn="导入/导出病人数据"
        />
      </h2>
      <ion-button onclick="downloadImportTemplate()">
        <Locale en="Download Template" zh_hk="下载模板" zh_cn="下载模板" />
      </ion-button>
      <ion-button onclick="importPatientData()">
        <Locale
          en="Import Patient Data"
          zh_hk="導入病人數據"
          zh_cn="导入病人数据"
        />
      </ion-button>
      <ion-button onclick="exportPatientData()">
        <Locale
          en="Export Patient Data"
          zh_hk="導出病人數據"
          zh_cn="导出病人数据"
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
          <IonBackButton href="/patient-list" backText={pageTitle} />
          <ion-title role="heading" aria-level="1">
            {<Locale en="Add Patient" zh_hk="添加病人" zh_cn="添加病人" />}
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
  let user = getAuthUser(context)
  if (!user) return <Redirect href="/login" />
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
    let user = getAuthUser(context)
    if (!user) throw 'You must be logged in to submit ' + pageTitle
    let role = getAuthUserRole(context)
    if (role !== 'clinician')
      throw 'You must be a clinician to submit ' + pageTitle
    let clinician_id = user!.id!
    let body = getContextFormBody(context)
    let input = submitParser.parse(body)

    let patient_id = proxy.user.push({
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
    proxy.patient[patient_id] = {
      code: genNextPatientCode(), // TODO input by clinician
      birthday_year: null,
      birthday_month: null,
      birthday_day: null,
      clinician_id,
      address_id: null,
    }
    /* TODO highlight the patient in list */
    return <Redirect href={`/patient-list/result?id=${patient_id}`} />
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

// TODO replace the code based auth with email/sms auth.
let select_max_code = db
  .prepare<void[], number>(
    /* add zero to cast the result as number */
    /* sql */ `
select max(code) + 0 from patient
`,
  )
  .pluck()
function genNextPatientCode(): string {
  let code = select_max_code.get() || 0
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
                en="Submitted Patients"
                zh_hk="病人已提交"
                zh_cn="病人已提交"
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
                  en="Back to Patients"
                  zh_hk="返回病人界面"
                  zh_cn="返回病人界面"
                />
              }
            </Link>
          </>
        )}
      </ion-content>
    </>
  )
}

// Import patient data API endpoint
function ImportPatients(attrs: {}, context: DynamicContext) {
  try {
    let user = getAuthUser(context)
    if (!user) throw 'You must be logged in to import patients'
    let role = getAuthUserRole(context)
    if (role !== 'clinician') throw 'You must be a clinician to import patients'

    let clinician_id = user!.id!
    let body = getContextFormBody(context) as any

    if (!body.patients || !Array.isArray(body.patients)) {
      throw 'Invalid patient data format'
    }

    let patients = body.patients
    let importedCount = 0
    let warnings = []

    for (let i = 0; i < patients.length; i++) {
      let patientData = patients[i]

      // Use default values or empty values for missing fields
      const nickname = patientData.nickname || `Patient_${Date.now()}_${i}`

      // Process gender field
      let gender = null
      if (patientData.gender) {
        if (['male', 'female', 'non-binary', ''].includes(patientData.gender)) {
          gender = patientData.gender || null
        } else {
          gender = null
          warnings.push(`Row ${i + 1}: Invalid gender value, set to empty`)
        }
      }

      // Process birthday information
      let birthday_year = null
      let birthday_month = null
      let birthday_day = null

      if (patientData.date_of_birth) {
        let dateParts = patientData.date_of_birth.split('-')
        if (dateParts.length === 3) {
          const year = parseInt(dateParts[0])
          const month = parseInt(dateParts[1])
          const day = parseInt(dateParts[2])

          // Validate date validity but don't skip records
          if (year && year >= 1900 && year <= new Date().getFullYear()) {
            birthday_year = year
          } else if (year) {
            warnings.push(`Row ${i + 1}: Invalid birth year, set to empty`)
          }

          if (month && month >= 1 && month <= 12) {
            birthday_month = month
          } else if (month) {
            warnings.push(`Row ${i + 1}: Invalid birth month, set to empty`)
          }

          if (day && day >= 1 && day <= 31) {
            birthday_day = day
          } else if (day) {
            warnings.push(`Row ${i + 1}: Invalid birth day, set to empty`)
          }
        } else {
          warnings.push(
            `Row ${i + 1}: Invalid date of birth format, should be YYYY-MM-DD`,
          )
        }
      }

      // Generate username (if not provided)
      let username =
        patientData.username ||
        'patient_' + Date.now() + '_' + Math.floor(Math.random() * 1000)

      try {
        // Create user record
        let patient_id = proxy.user.push({
          username: username,
          email: patientData.email || null,
          tel: patientData.tel || null,
          password_hash: null,
          avatar: null,
          is_admin: false,
          nickname: nickname,
          fullname: patientData.fullname || nickname,
          gender: gender,
          is_muted: null,
        })

        // Create patient record
        proxy.patient[patient_id] = {
          code: patientData.code || genNextPatientCode(),
          birthday_year,
          birthday_month,
          birthday_day,
          clinician_id,
          address_id: null,
        }

        importedCount++
      } catch (err) {
        warnings.push(
          `Row ${i + 1}: Database error - ${(err as Error).message || String(err)}`,
        )
      }
    }

    return {
      success: true,
      count: importedCount,
      warnings: warnings.length > 0 ? warnings : undefined,
    }
  } catch (error) {
    console.error('Import error:', error)
    return {
      success: false,
      error: String(error),
    }
  }
}

// Export patient data API endpoint
function ExportPatients(attrs: {}, context: DynamicContext) {
  try {
    let user = getAuthUser(context)
    if (!user) throw 'You must be logged in to export patients'
    let role = getAuthUserRole(context)
    if (role !== 'clinician') throw 'You must be a clinician to export patients'

    let clinician_id = user!.id!
    let patients = filter(proxy.patient, { clinician_id })

    let patientData = patients.map(patient => {
      let user = patient.user!

      // 格式化生日
      let date_of_birth = ''
      if (
        patient.birthday_year &&
        patient.birthday_month &&
        patient.birthday_day
      ) {
        date_of_birth = `${patient.birthday_year}-${String(patient.birthday_month).padStart(2, '0')}-${String(patient.birthday_day).padStart(2, '0')}`
      }

      // 计算年龄
      let age = ''
      if (patient.birthday_year) {
        let currentYear = new Date().getFullYear()
        age = String(currentYear - patient.birthday_year)
      }

      return {
        code: patient.code,
        nickname: user.nickname,
        fullname: user.fullname,
        gender: user.gender || '',
        email: user.email || '',
        tel: user.tel || '',
        date_of_birth,
        age,
      }
    })

    return {
      success: true,
      patients: patientData,
    }
  } catch (error) {
    return {
      success: false,
      error: String(error),
    }
  }
}

// Add Express routes to handle POST requests
function attachRoutes(app: Router) {
  // Handle import patient data POST request
  app.post('/api/import-patients', async (req, res, next) => {
    try {
      let context = toExpressContext(req, res, next)
      let user = getAuthUser(context)
      if (!user) {
        return res.status(401).json({
          success: false,
          error: 'You must be logged in to import patients',
        })
      }

      let role = getAuthUserRole(context)
      if (role !== 'clinician') {
        return res.status(403).json({
          success: false,
          error: 'You must be a clinician to import patients',
        })
      }

      let clinician_id = user.id!
      let body = req.body

      if (!body.patients || !Array.isArray(body.patients)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid patient data format',
        })
      }

      let patients = body.patients
      let importedCount = 0
      let warnings = []

      for (let i = 0; i < patients.length; i++) {
        let patientData = patients[i]

        // Use default values or empty values for missing fields
        const nickname = patientData.nickname || `Patient_${Date.now()}_${i}`

        // Process gender field
        let gender = null
        if (patientData.gender) {
          if (
            ['male', 'female', 'non-binary', ''].includes(patientData.gender)
          ) {
            gender = patientData.gender || null
          } else {
            gender = null
            warnings.push(`Row ${i + 1}: Invalid gender value, set to empty`)
          }
        }

        // Process birthday information
        let birthday_year = null
        let birthday_month = null
        let birthday_day = null

        if (patientData.date_of_birth) {
          let dateParts = patientData.date_of_birth.split('-')
          if (dateParts.length === 3) {
            const year = parseInt(dateParts[0])
            const month = parseInt(dateParts[1])
            const day = parseInt(dateParts[2])

            // Validate date validity but don't skip records
            if (year && year >= 1900 && year <= new Date().getFullYear()) {
              birthday_year = year
            } else if (year) {
              warnings.push(`Row ${i + 1}: Invalid birth year, set to empty`)
            }

            if (month && month >= 1 && month <= 12) {
              birthday_month = month
            } else if (month) {
              warnings.push(`Row ${i + 1}: Invalid birth month, set to empty`)
            }

            if (day && day >= 1 && day <= 31) {
              birthday_day = day
            } else if (day) {
              warnings.push(`Row ${i + 1}: Invalid birth day, set to empty`)
            }
          } else {
            warnings.push(
              `Row ${i + 1}: Invalid date of birth format, should be YYYY-MM-DD`,
            )
          }
        }

        // Generate username (if not provided)
        let username =
          patientData.username ||
          'patient_' + Date.now() + '_' + Math.floor(Math.random() * 1000)

        try {
          // Create user record
          let patient_id = proxy.user.push({
            username: username,
            email: patientData.email || null,
            tel: patientData.tel || null,
            password_hash: null,
            avatar: null,
            is_admin: false,
            nickname: nickname,
            fullname: patientData.fullname || nickname,
            gender: gender,
            is_muted: null,
          })

          // Create patient record
          proxy.patient[patient_id] = {
            code: patientData.code || genNextPatientCode(),
            birthday_year,
            birthday_month,
            birthday_day,
            clinician_id,
            address_id: null,
          }

          importedCount++
        } catch (err) {
          warnings.push(
            `Row ${i + 1}: Database error - ${(err as Error).message || String(err)}`,
          )
        }
      }

      return res.json({
        success: true,
        count: importedCount,
        warnings: warnings.length > 0 ? warnings : undefined,
      })
    } catch (error) {
      console.error('Import error:', error)
      return res.status(500).json({
        success: false,
        error: String(error),
      })
    }
  })

  // Handle export patient data POST request
  app.post('/api/export-patients', (req, res, next) => {
    try {
      let context = toExpressContext(req, res, next)
      let user = getAuthUser(context)
      if (!user) {
        return res.status(401).json({
          success: false,
          error: 'You must be logged in to export patients',
        })
      }

      let role = getAuthUserRole(context)
      if (role !== 'clinician') {
        return res.status(403).json({
          success: false,
          error: 'You must be a clinician to export patients',
        })
      }

      let clinician_id = user.id!
      let patients = filter(proxy.patient, { clinician_id })

      let patientData = patients.map(patient => {
        let user = patient.user!

        // Format birthday
        let date_of_birth = ''
        if (
          patient.birthday_year &&
          patient.birthday_month &&
          patient.birthday_day
        ) {
          date_of_birth = `${patient.birthday_year}-${String(patient.birthday_month).padStart(2, '0')}-${String(patient.birthday_day).padStart(2, '0')}`
        }

        // Calculate age
        let age = ''
        if (patient.birthday_year) {
          let currentYear = new Date().getFullYear()
          age = String(currentYear - patient.birthday_year)
        }

        return {
          code: patient.code,
          nickname: user.nickname,
          fullname: user.fullname,
          gender: user.gender || '',
          email: user.email || '',
          tel: user.tel || '',
          date_of_birth,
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
      })
    }
  })
}

let routes = {
  '/patient-list': {
    title: title(pageTitle),
    description: 'TODO',
    node: page,
  },
  '/patient-list/add': {
    title: title(addPageTitle),
    description: 'TODO',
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
    description: 'Import patients from CSV',
    node: <ImportPatients />,
    streaming: false,
  },
  '/api/export-patients': {
    title: apiEndpointTitle,
    description: 'Export patients to CSV',
    node: <ExportPatients />,
    streaming: false,
  },
} satisfies Routes

export default { routes, attachRoutes }
