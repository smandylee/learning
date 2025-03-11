import { spawn, StdioOptions } from 'child_process'

export function fork(
  command: string,
  args: string[],
  options?: { stdio?: StdioOptions },
) {
  let stdio: StdioOptions = options?.stdio ?? 'inherit'
  return new Promise<{ code: number | null; stdout: string; stderr: string }>(
    (resolve, reject) => {
      if (stdio !== 'ignore') {
        console.log('[fork]', command, args)
      }
      let childProcess = spawn(command, args, {
        stdio,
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
