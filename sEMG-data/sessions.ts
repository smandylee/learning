import { extract_lines } from '@beenotung/tslib/string'
import { d2 } from 'cast.ts'
import { readdirSync, readFileSync } from 'fs'
import { join } from 'path'

let session_types = extract_lines(
  `
B1
B2
B3
C1
C2(1)
C2(2)
C2(3)
C2(4)
C2(5)
C2(6)
C3
C4(1)
C4(2)
C4(3)
C4(4)
C4(5)
C4(6)
D1(1)
D1(2)
D1(3)
D2(1)
D2(2)
D2(3)
D2(4)
D2(5)
D2(6)
`,
)

function parse_filename(file: string) {
  // e.g. "subj147 24_12_2024 15_48_51.txt"
  // e.g. "s147 24_12_2024 15_48_51.txt"
  let pattern = /^s[a-z]*(\d+) (\d+)_(\d+)_(\d+) (\d+)_(\d+)_(\d+)\.txt$/
  let match = file.match(pattern)
  if (!match) {
    return null
  }
  let subject_id = +match[1]
  let date = d2(+match[2])
  let month = d2(+match[3])
  let year = +match[4]
  let hour = d2(+match[5])
  let minute = d2(+match[6])
  let second = d2(+match[7])
  let timestamp = `${year}-${month}-${date} ${hour}:${minute}:${second}`
  return { subject_id, timestamp }
}

function scan_dir(dir: string) {
  let filenames = readdirSync(dir)
  filenames
    .map(filename => {
      let file = join(dir, filename)
      let res = parse_filename(filename)
      if (!res) {
        return null
      }
      let text = readFileSync(file).toString().trim()
      if (
        !text.startsWith(
          'Export Channel Data with rate of 2048 samples per second.',
        )
      ) {
        console.error(`Error: unexpected file content.`)
        console.error(`File: ${file}`)
        console.error(
          `Details: Missing starting line "Export Channel Data with rate of 2048 samples per second."`,
        )
        return null
      }
      let { subject_id, timestamp } = res
      return { file, filename, subject_id, timestamp }
    })
    .filter(s => s)
    .map(s => s!)
    .forEach(entry => {})
}

function parse_file(file: string) {
  /*
Example file content:
```
0: Export Channel Data with rate of 2048 samples per second.
1: 
2: "Client: 147 - Chan, Tai Man"	"Channel Set: MyOnyx - Rehab - 2 EMG.chs"
3: Session Date: 24/12/2024		Session Time: 15:48:51
4: Start Time: 00:00:00.000		End Time: 00:00:14.2500
5: 
6: Time,A: EMG,B: EMG,Event
7:  ,2048,2048, 
8: 0.00048828125,-1.384,0.708, 
9: 0.00097656250,-6.322,1.803, 
```
*/
  let text = readFileSync(file).toString().trim()
  let lines = text.split('\n').map(line => line.trim())

  let expected = 'Export Channel Data with rate of 2048 samples per second.'
  if (lines[0] !== expected) {
    console.error(`Error: unexpected file content.`)
    console.error(`File: ${file}`)
    console.error(`Details: Expected line 1 to be "${expected}"`)
    return null
  }

  if (lines[1] !== '') {
    console.error(`Error: unexpected file content.`)
    console.error(`File: ${file}`)
    console.error(`Details: Missing starting line "${expected}"`)
    return null
  }
}

function test() {
  let s1 = 'subj147 24_12_2024 15_48_51.txt'
  let s2 = 's147 24_12_2024 15_48_51.txt'

  console.log(parse_filename(s1))
  console.log(parse_filename(s2))
}

test()
