import { extract_lines } from '@beenotung/tslib/string'
import { execSync } from 'child_process'
import { readFileSync, writeFileSync } from 'fs'

export function setup_env() {
  setup_requirements()
  install_requirements()
}

function install_requirements() {
  execSync('pip install -r requirements.txt', { stdio: 'inherit' })
}

function setup_requirements() {
  let file = 'requirements.txt'
  let content = ''
  try {
    content = readFileSync(file).toString()
  } catch (error) {
    // e.g. file not found
  }
  let lines = extract_lines(content)

  let code = `
# roboflow>=1.1.50
ultralytics>=8.3.51
albumentations>=1.4.24
# sng4onnx>=1.0.1
# onnx_graphsurgeon>=0.3.26
# onnx>=1.12.0
# onnx2tf>1.17.5,<=1.22.3
# onnxslim>=0.1.31
# tflite_support>=0.4.4
# onnxruntime>=1.20.1
# tensorflowjs>=4.22.0
`

  extract_lines(code).forEach(line => {
    if (line.startsWith('#')) return
    let { name } = parse_line(line)!
    let index = lines.findIndex(line => parse_line(line)!.name == name)
    if (index == -1) {
      lines.push(line)
    } else {
      lines[index] = line
    }
  })

  content = lines.join('\n') + '\n'
  writeFileSync(file, content)
}

export function parse_line(line: string) {
  let index_1 = line.indexOf('>')
  let index_2 = line.indexOf('<')
  let index_3 = line.indexOf('=')

  if (index_1 == -1) index_1 = Number.MAX_VALUE
  if (index_2 == -1) index_2 = Number.MAX_VALUE
  if (index_3 == -1) index_3 = Number.MAX_VALUE

  let min_index = Math.min(index_1, index_2, index_3)
  if (min_index == Number.MAX_VALUE) return null

  let name = line.slice(0, min_index)
  let version = line.slice(min_index)

  return { name, version }
}
