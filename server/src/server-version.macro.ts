import { toDateString, toTimeString } from 'cast.ts'

let date = new Date()
let version = toDateString(date) + ' ' + toTimeString(date)

;`export let server_version = '${version}'
`
