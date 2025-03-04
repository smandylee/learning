import { spawn } from 'child_process'

export function fork(command: string, args: string[]) {
  return new Promise<{ code: number | null; stdout: string; stderr: string }>(
    (resolve, reject) => {
      console.log('[fork]', command, args)
      let childProcess = spawn(command, args, {
        stdio: 'inherit',
      })
      let stdout = ''
      let stderr = ''
      childProcess.stdout?.on('data', data => {
        stdout += data.toString()
      })
      childProcess.stderr?.on('data', data => {
        stderr += data.toString()
      })
      childProcess.on('close', code => {
        resolve({ code, stdout, stderr })
      })
    },
  )
}
