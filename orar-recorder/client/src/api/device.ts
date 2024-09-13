// This file is generated automatically
// Don't edit this file directly

import { call, toParams } from './utils'

export let api_origin = '/api'

// POST /api/devices
export function registerDevice(input: RegisterDeviceInput): Promise<RegisterDeviceOutput & { error?: string }> {
  return call('POST', api_origin + `/devices`, input.body)
}
export type RegisterDeviceInput = {
  body: {
    user_agent: string
  }
}
export type RegisterDeviceOutput = {
  device_token: string
}

// POST /api/devices/error
export function reportError(input: ReportErrorInput): Promise<ReportErrorOutput & { error?: string }> {
  return call('POST', api_origin + `/devices/error`, input.body)
}
export type ReportErrorInput = {
  body: {
    error: string
    name: null | string
    message: null | string
    stack: null | string
    client_version: string
  }
}
export type ReportErrorOutput = {
  error_id: number
}

// POST /api/devices/version
export function checkVersion(input: CheckVersionInput): Promise<CheckVersionOutput & { error?: string }> {
  return call('POST', api_origin + `/devices/version`, input.body)
}
export type CheckVersionInput = {
  body: {
    client_version: string
  }
}
export type CheckVersionOutput = {
  server_version: string
}
