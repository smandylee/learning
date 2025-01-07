import { checkAdminPassword } from './api/auth'
import { switchToRemoteServer } from './api/utils'

export async function check_admin_password_for_sync() {
  let admin_password = new URLSearchParams(location.search).get('admin')
  if (!admin_password) {
    throw new Error('missing admin password')
  }
  switchToRemoteServer()
  let json = await checkAdminPassword({ body: { password: admin_password } })
  if (!json.matched) {
    throw new Error('invalid admin password')
  }
}
