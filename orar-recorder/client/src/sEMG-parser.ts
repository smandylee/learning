import { HOUR, MINUTE, SECOND } from '@beenotung/tslib/time'
import { d2 } from 'cast.ts'

function f(s: string) {
  return JSON.stringify(s)
}

export function parse_sEMG_filename(filename: string) {
  // e.g. "s029 27_9_2024 1_25_51 pm.txt" or "s147 24_12_2024 14_48_51.txt"
  if (!filename.endsWith('.txt')) {
    throw new Error(
      `invalid sEMG filename: ${f(filename)}, expected ".txt" extension`,
    )
  }
  // remove ".txt" extension
  let parts = filename.slice(0, -4).split(' ')
  if (!(parts.length == 4 || parts.length == 3)) {
    throw new Error(
      `invalid sEMG filename: ${f(filename)}, expected format: "sxxx d_m_yyyy H_MM_SS am.txt" or "sxxx d_m_yyyy H_MM_SS.txt"`,
    )
  }
  let [subject, date_str, time_str, am_pm_str] = parts

  // e.g. "s016"
  let match = subject.match(/^s(\d{3})$/)
  if (!match) {
    throw new Error(
      `invalid subject code: ${f(subject)}, expected format "sxxx"`,
    )
  }
  let sampler_code = match[1]

  // e.g. "13_9_2024"
  match = date_str.match(/^(\d{1,2})_(\d{1,2})_(\d{4})$/)
  if (!match) {
    throw new Error(`invalid date: ${f(date_str)}, expected format "d_m_yyyy"`)
  }
  let d = +match[1]
  let m = +match[2]
  let y = +match[3]
  let date = `${y}-${d2(m)}-${d2(d)}`

  // e.g. "11_34_04"
  match = time_str.match(/^(\d{1,2})_(\d{1,2})_(\d{1,2})$/)
  if (!match) {
    throw new Error(`invalid time: ${f(time_str)}, expected format "H_MM_SS"`)
  }
  let H = +match[1]
  let M = +match[2]
  let S = +match[3]

  if (am_pm_str == 'am') {
    // no need to change in am
  } else if (am_pm_str == 'pm') {
    // 12pm is in fact 12nn
    if (H != 12) {
      H += 12
    }
  } else if (am_pm_str == undefined && parts.length == 3) {
    // no need to change in 24 hour format
  } else {
    throw new Error(`invalid am/pm: ${f(am_pm_str)}, expected "am" or "pm"`)
  }
  let time = `${d2(H)}:${d2(M)}:${d2(S)}`

  let timestamp = `${date} ${time}`
  return {
    sampler_code,
    timestamp,
  }
}

/* e.g.
---
0: Export Channel Data with rate of 2048 samples per second.
1: 
2: "Client: 016 - Chan, Tai Man"	"Channel Set: MyOnyx - Rehab - 2 EMG.chs"
3: Session Date: 13/9/2024		Session Time: 11:24:29 am
4: Start Time: 00:00:00.000		End Time: 00:00:22.0000
5: 
6: Time,A: EMG,B: EMG,Event
7:  ,2048,2048, 
8: 0.00048828125,2.950,-1.966, 
9: 0.00097656250,3.611,-7.454, 
---
*/
function parse_sEMG_file_content(text: string) {
  let lines = text.split('\n').map(line => line.trim())

  let expected = `Export Channel Data with rate of 2048 samples per second.`
  if (lines[0] != expected) {
    throw new Error(
      `invalid sEMG file, line: 1, expected: '${expected}', got: '${lines[0]}'`,
    )
  }

  expected = ''
  if (lines[1] != expected) {
    throw new Error(
      `invalid sEMG file, line: 2, expected: (empty line), got: '${lines[1]}'`,
    )
  }

  expected = `"Client: 016 - Chan, Tai Man"	"Channel Set: MyOnyx - Rehab - 2 EMG.chs"`
  let match = lines[2].match(/^"Client: (\d{3}) - (.+)"\s+"Channel Set: (.+)"$/)
  if (!match) {
    throw new Error(
      `invalid sEMG file, line: 3, expected: '${expected}', got: '${lines[2]}'`,
    )
  }
  let sampler_code = match[1]
  let sampler_name = match[2]
  let channel_set = match[3]

  expected = `Session Date: 13/9/2024		Session Time: 11:24:29 am`
  match = lines[3].match(
    /^Session Date: (\d{1,2})\/(\d{1,2})\/(\d{4})\s+Session Time: (\d{1,2}):(\d{1,2}):(\d{1,2}) (am|pm)$/,
  )
  if (!match) {
    throw new Error(
      `invalid sEMG file, line: 4, expected: '${expected}', got: '${lines[3]}'`,
    )
  }
  let d = +match[1]
  let m = +match[2]
  let y = +match[3]
  let H = +match[4]
  let M = +match[5]
  let S = +match[6]
  let am_pm = match[7]
  if (am_pm == 'pm' && H != 12) {
    H += 12
  }
  let session_date = `${y}-${d2(m)}-${d2(d)}`
  let session_time = `${d2(H)}:${d2(M)}:${d2(S)}`

  expected = `Start Time: 00:00:00.000		End Time: 00:00:22.0000`
  match = lines[4].match(
    /^Start Time: (\d{2}:\d{2}:\d{2}\.\d+)\s+End Time: (\d{2}:\d{2}:\d{2}\.\d+)$/,
  )
  if (!match) {
    throw new Error(
      `invalid sEMG file, line: 5, expected: '${expected}', got: '${lines[4]}'`,
    )
  }
  let start_time = parse_time(match[1])
  let end_time = parse_time(match[2])
  let duration = end_time - start_time

  expected = ''
  if (lines[5] != expected) {
    throw new Error(
      `invalid sEMG file, line: 6, expected: (empty line), got: '${lines[5]}'`,
    )
  }

  let expected_1 = 'Time,A: EMG,B: EMG,Event'
  let expected_2 = 'Time,A: EMG,B: EMG'
  if (lines[6] != expected_1 && lines[6] != expected_2) {
    throw new Error(
      `invalid sEMG file, line: 7, expected: '${expected_1}' or '${expected_2}', got: '${lines[6]}'`,
    )
  }
  let has_event = lines[6] == expected_1

  expected = has_event ? ',2048,2048,' : ',2048,2048'
  if (lines[7] != expected) {
    throw new Error(
      `invalid sEMG file, line: 8, expected: '${expected}', got: '${lines[7]}'`,
    )
  }

  // example event: "M1", "M2", "" (empty string means no event)
  let rows: [time: number, emg_a: number, emg_b: number, event: string][] = []

  expected = has_event
    ? '0.00048828125,2.950,-1.966,'
    : '0.00048828125,2.950,-1.966'
  for (let i = 8; i < lines.length; i++) {
    let line = lines[i]

    let parts = line.split(',')
    if (parts.length !== (has_event ? 4 : 3)) {
      console.log({
        start_time,
        end_time,
        last_row: rows[rows.length - 1],
      })
      throw new Error(
        `invalid sEMG file, line: ${i + 1}, expected: '${expected}', got: '${line}'`,
      )
    }
    let time = +parts[0]
    let emg_a = +parts[1]
    let emg_b = +parts[2]
    let event = has_event ? parts[3] : ''
    if (time == end_time) {
      break
    }
    rows.push([time, emg_a, emg_b, event])
  }

  return {
    sampler_code,
    sampler_name,
    channel_set,
    session_date,
    session_time,
    start_time,
    end_time,
    duration,
    rows,
  }
}

export async function parse_sEMG_file(file: File) {
  let text = await file.text()
  let content_result = parse_sEMG_file_content(text)
  let filename_result = parse_sEMG_filename(file.name)
  if (content_result.sampler_code !== filename_result.sampler_code) {
    throw new Error(
      `sampler_code mismatch, expected: ${filename_result.sampler_code}, got: ${content_result.sampler_code}`,
    )
  }
  let content_timestamp =
    content_result.session_date + ' ' + content_result.session_time
  if (content_timestamp !== filename_result.timestamp) {
    throw new Error(
      `session_date mismatch, expected: ${filename_result.timestamp}, got: ${content_timestamp}`,
    )
  }
  return content_result
}

// e.g. "00:00:22.0000" -> time in seconds
function parse_time(text: string): number {
  let match = text.match(/^(\d{2}):(\d{2}):(\d{2})\.(\d+)$/)
  if (!match) {
    throw new Error(`invalid time: ${f(text)}, expected format "HH:MM:SS.S+"`)
  }
  let H = +match[1]
  let M = +match[2]
  let S_digits = match[3]
  let S_frac = match[4]
  let time = H * HOUR + M * MINUTE + +(S_digits + '.' + S_frac) * SECOND
  return time / SECOND
}
