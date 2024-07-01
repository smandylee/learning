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
  device_id: number
}

// POST /api/devices/error
export function reportError(input: ReportErrorInput): Promise<ReportErrorOutput & { error?: string }> {
  return call('POST', api_origin + `/devices/error`, input.body)
}
export type ReportErrorInput = {
  body: {
    device_id: number
    error: string
    name: string
    message: string
    stack: string
  }
}
export type ReportErrorOutput = {
  error_id: number
}
