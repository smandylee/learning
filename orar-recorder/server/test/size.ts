import 'fs'

let points: any[] = []

function tick() {
  let points_3d = array(number, 3)
  let points_2d = array(number, 2)

  let facial = array(points_3d, 478)
  let tongue = array(points_2d, 33)

  let frame = object({ facial, tongue })
  let second = array(frame, 30)
  let all = array(second, 1000)

  let n = (478 * 3 + 33 * 2) * 30 * 1000
  let light = array(number, n)

  console.log({
    'nested json': all.toLocaleString(),
    'flat json': light.toLocaleString(),
    'binary float32': ((n * 32) / 5).toLocaleString(),
    'binary float12': ((n * 12) / 8).toLocaleString(),
    'n': n.toLocaleString(),
  })
}

let number = 17
let bracket = 2
let comma = 1
let colon = 1

function array(payload: number, n: number) {
  let acc = 0
  acc += payload * n
  acc += comma * (n - 1)
  acc += bracket
  return acc
}

function object(dict: Record<string, number>) {
  let acc = 0
  for (let key in dict) {
    acc += JSON.stringify(key).length
    acc += colon
    acc += dict[key]
    acc += comma
  }
  acc -= comma
  acc += bracket
  return acc
}

tick()
