import type { ServerMessage } from './types'
import type * as tf from '@tensorflow/tfjs'
import type { FaceLandmarker } from '@mediapipe/tasks-vision'

export type WindowStub = {
  emit(...args: unknown[]): void
  goto(url: string): void
  emitHref(event: Event, flag?: LinkFlag): void
  emitForm(event: Event): void
  submitForm(form: HTMLFormElement): void
  onServerMessage(message: ServerMessage): void
  get(url: string): Promise<Response>
  del(url: string): Promise<Response>
  uploadForm(event: Event): Promise<Response>
  upload(url: string, formData: FormData): Promise<Response>
  remount(): void
  fetch_json(input: RequestInfo | URL, init?: RequestInit): Promise<any>
  showError(error: unknown): void
  _navigation_type_: 'static' | 'express' | 'ws'
  _navigation_method_: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  ws_status?: HTMLElement
  tongue_model?: tf.GraphModel
  jaw_model?: tf.GraphModel
  face_landmarker?: FaceLandmarker
  camera_round?: number
  camera_stream?: MediaStream
  camera_session?: CameraSession
  tf?: typeof tf
  tongueGameState?: {
    hasTongueReturned: boolean
    hasRice: boolean
    currentRice: HTMLImageElement | null
    currentRiceOffset?: { x: number; y: number }
  }
  tongue_game_state?: {
    rice: {
      image: HTMLImageElement
      dx: number
      dy: number
    } | null
  }
}

export type CameraSession = {
  all_timestamps: number[]
  all_face_landmarks: number[]
  all_face_blendshapes: number[]
}

export type LinkFlag = ['q', 'f', 'b']
