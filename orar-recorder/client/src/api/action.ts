// This file is generated automatically
// Don't edit this file directly

import { call, toParams } from './utils'

export let api_origin = '/api'

// GET /api/actions
export function getActions(input: GetActionsInput): Promise<GetActionsOutput & { error?: string }> {
  return call('GET', api_origin + `/actions`)
}
export type GetActionsInput = {
}
export type GetActionsOutput = {
  actions: Array<{
    id: number
    name: string
    desc: string
    filename: null | string
    category: null | string
    duration: number
    voice_only: boolean
    order: number
  }>
}

// POST /api/actions/add
export function addNewAction(input: AddNewActionInput): Promise<AddNewActionOutput & { error?: string }> {
  return call('POST', api_origin + `/actions/add`)
}
export type AddNewActionInput = {
}
export type AddNewActionOutput = {
  action_id: number
  name: string
  order: number
}

// POST /api/actions/:action_id/update
export function updateAction(input: UpdateActionInput): Promise<UpdateActionOutput & { error?: string }> {
  let { params } = input
  return call('POST', api_origin + `/actions/${params.action_id}/update`, input.body)
}
export type UpdateActionInput = {
  params: {
    action_id: number
  }
  body: {
    name: string
    desc: string
    voice_only: boolean
    duration: number
    file_id: null | number
    order: number
  }
}
export type UpdateActionOutput = {
}

// DELETE /api/actions/:action_id
export function deleteAction(input: DeleteActionInput): Promise<DeleteActionOutput & { error?: string }> {
  let { params } = input
  return call('DELETE', api_origin + `/actions/${params.action_id}`)
}
export type DeleteActionInput = {
  params: {
    action_id: number
  }
}
export type DeleteActionOutput = {
}

// GET /api/actions/completed
export function getCompletedActionIds(input: GetCompletedActionIdsInput): Promise<GetCompletedActionIdsOutput & { error?: string }> {
  return call('GET', api_origin + `/actions/completed?` + toParams(input.query))
}
export type GetCompletedActionIdsInput = {
  query: {
    sampler_code: string
  }
}
export type GetCompletedActionIdsOutput = {
  completed_actions: Array<{
    action_id: number
    records: Array<{
      record_id: number
      filename: null | string
      remark: null | string
      upload_time: number
      mark_final_time: null | number
    }>
  }>
}

// POST /api/actions/sample
export function submitActionSample(input: SubmitActionSampleInput): Promise<SubmitActionSampleOutput & { error?: string }> {
  return call('POST', api_origin + `/actions/sample`, input.body)
}
export type SubmitActionSampleInput = {
  body: {
    file_id: number
    sampler_code: string
    action_id: number
  }
}
export type SubmitActionSampleOutput = {
}

// POST /api/actions/abort
export function submitActionAbort(input: SubmitActionAbortInput): Promise<SubmitActionAbortOutput & { error?: string }> {
  return call('POST', api_origin + `/actions/abort`, input.body)
}
export type SubmitActionAbortInput = {
  body: {
    sampler_code: string
    action_id: number
  }
}
export type SubmitActionAbortOutput = {
  record_id: number
  abort_time: number
}

// PATCH /api/actions/:record_id/remark
export function updateActionSampleRemark(input: UpdateActionSampleRemarkInput): Promise<UpdateActionSampleRemarkOutput & { error?: string }> {
  let { params } = input
  return call('PATCH', api_origin + `/actions/${params.record_id}/remark`, input.body)
}
export type UpdateActionSampleRemarkInput = {
  params: {
    record_id: number
  }
  body: {
    remark: string
  }
}
export type UpdateActionSampleRemarkOutput = {
}

// PATCH /api/actions/:record_id/final
export function markActionSampleFinal(input: MarkActionSampleFinalInput): Promise<MarkActionSampleFinalOutput & { error?: string }> {
  let { params } = input
  return call('PATCH', api_origin + `/actions/${params.record_id}/final`)
}
export type MarkActionSampleFinalInput = {
  params: {
    record_id: number
  }
}
export type MarkActionSampleFinalOutput = {
}

// GET /api/actions/audio-without-volume
export function getAudioWithoutVolume(input: GetAudioWithoutVolumeInput): Promise<GetAudioWithoutVolumeOutput & { error?: string }> {
  return call('GET', api_origin + `/actions/audio-without-volume?` + toParams(input.query))
}
export type GetAudioWithoutVolumeInput = {
  query: {
    action_id: number
  }
}
export type GetAudioWithoutVolumeOutput = {
  filenames: Array<string>
}

// POST /api/actions/:filename/audio-stats
export function saveAudioStats(input: SaveAudioStatsInput): Promise<SaveAudioStatsOutput & { error?: string }> {
  let { params } = input
  return call('POST', api_origin + `/actions/${params.filename}/audio-stats`, input.body)
}
export type SaveAudioStatsInput = {
  params: {
    filename: string
  }
  body: {
    sample_rate: number
    volume: number
  }
}
export type SaveAudioStatsOutput = {
}

// GET /api/actions/audio-stats
export function getAudioStats(input: GetAudioStatsInput): Promise<GetAudioStatsOutput & { error?: string }> {
  return call('GET', api_origin + `/actions/audio-stats?` + toParams(input.query))
}
export type GetAudioStatsInput = {
  query: {
    filename: string
  }
}
export type GetAudioStatsOutput = {
  sample_rate: number
  volume: number
}

// GET /api/actions/with-score
export function getActionsWithScore(input: GetActionsWithScoreInput): Promise<GetActionsWithScoreOutput & { error?: string }> {
  return call('GET', api_origin + `/actions/with-score?` + toParams(input.query))
}
export type GetActionsWithScoreInput = {
  query: {
    checker: string
  }
}
export type GetActionsWithScoreOutput = {
  actions: Array<{
    id: number
    name: string
    version: string
    has_score: number
    no_score: number
    pending: number
    max: number
    min: number
    action_score_checked: number
    action_score_unchecked: number
    face_landmark_checked: number
    face_landmark_unchecked: number
  }>
}

// GET /api/action/:action_id/snapshots
export function getActionSnapshots(input: GetActionSnapshotsInput): Promise<GetActionSnapshotsOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/action/${params.action_id}/snapshots?` + toParams(input.query))
}
export type GetActionSnapshotsInput = {
  params: {
    action_id: number
  }
  query: {
    version: string
    checker: string
  }
}
export type GetActionSnapshotsOutput = {
  snapshots: Array<{
    action_sample_score_id: number
    filename: string
    resolution: null | string
    score: number
    frames: number
    fps: number
    sampler_code: string
    action_score_accuracy: null | number
    face_landmark_accuracy: null | number
    wrong_video_time: null | number
  }>
}

// POST /api/actions/samples/:action_sample_score_id/action-score/accuracy
export function updateSampleActionScoreAccuracy(input: UpdateSampleActionScoreAccuracyInput): Promise<UpdateSampleActionScoreAccuracyOutput & { error?: string }> {
  let { params } = input
  return call('POST', api_origin + `/actions/samples/${params.action_sample_score_id}/action-score/accuracy?` + toParams(input.query), input.body)
}
export type UpdateSampleActionScoreAccuracyInput = {
  query: {
    checker: string
  }
  params: {
    action_sample_score_id: number
  }
  body: {
    accuracy: number
  }
}
export type UpdateSampleActionScoreAccuracyOutput = {
}

// POST /api/actions/samples/:action_sample_score_id/face-landmark/accuracy
export function updateSampleFaceLandmarkAccuracy(input: UpdateSampleFaceLandmarkAccuracyInput): Promise<UpdateSampleFaceLandmarkAccuracyOutput & { error?: string }> {
  let { params } = input
  return call('POST', api_origin + `/actions/samples/${params.action_sample_score_id}/face-landmark/accuracy?` + toParams(input.query), input.body)
}
export type UpdateSampleFaceLandmarkAccuracyInput = {
  query: {
    checker: string
  }
  params: {
    action_sample_score_id: number
  }
  body: {
    accuracy: number
  }
}
export type UpdateSampleFaceLandmarkAccuracyOutput = {
}

// POST /api/actions/samples/:action_sample_score_id/video/wrong
export function markActionSampleVideoWrong(input: MarkActionSampleVideoWrongInput): Promise<MarkActionSampleVideoWrongOutput & { error?: string }> {
  let { params } = input
  return call('POST', api_origin + `/actions/samples/${params.action_sample_score_id}/video/wrong`)
}
export type MarkActionSampleVideoWrongInput = {
  params: {
    action_sample_score_id: number
  }
}
export type MarkActionSampleVideoWrongOutput = {
}

// GET /api/actions/score/analysis
export function getVideoForScoreAnalysis(input: GetVideoForScoreAnalysisInput): Promise<GetVideoForScoreAnalysisOutput & { error?: string }> {
  return call('GET', api_origin + `/actions/score/analysis?` + toParams(input.query))
}
export type GetVideoForScoreAnalysisInput = {
  query: {
    recorder_action_id: number
  }
}
export type GetVideoForScoreAnalysisOutput = {
  video: null | ({
    action_id: number
    action_sample_id: number
    filename: string
  })
}

// POST /api/actions/score
export function saveScoreAnalysisResult(input: SaveScoreAnalysisResultInput): Promise<SaveScoreAnalysisResultOutput & { error?: string }> {
  return call('POST', api_origin + `/actions/score`, input.body)
}
export type SaveScoreAnalysisResultInput = {
  body: {
    action_sample_id: number
    score: null | ({
      action_id: number
      version: string
      min: number
      max: number
      min_file_id: number
      max_file_id: number
    })
    frames: number
    fps: number
  }
}
export type SaveScoreAnalysisResultOutput = {
}

// GET /api/actions/confidence/analysis
export function getVideoForConfidenceAnalysis(input: GetVideoForConfidenceAnalysisInput): Promise<GetVideoForConfidenceAnalysisOutput & { error?: string }> {
  return call('GET', api_origin + `/actions/confidence/analysis?` + toParams(input.query))
}
export type GetVideoForConfidenceAnalysisInput = {
  query: {
    action_name: string
    model: string
  }
}
export type GetVideoForConfidenceAnalysisOutput = {
  video: null | ({
    action_id: number
    action_name: string
    action_sample_id: number
    filename: string
  })
}

// POST /api/actions/confidence
export function saveConfidenceAnalysisResult(input: SaveConfidenceAnalysisResultInput): Promise<SaveConfidenceAnalysisResultOutput & { error?: string }> {
  return call('POST', api_origin + `/actions/confidence`, input.body)
}
export type SaveConfidenceAnalysisResultInput = {
  body: {
    action_sample_id: number
    model: string
    confidence: null | ({
      min: number
      max: number
      avg: number
      median: number
      min_file_id: number
      max_file_id: number
      avg_file_id: number
      median_file_id: number
      no_crop_region_frames: number
      no_keypoint_frames: number
      recognized_frames: number
    })
  }
}
export type SaveConfidenceAnalysisResultOutput = {
}

// GET /api/actions/:action_id/samples/id
export function getActionSamples(input: GetActionSamplesInput): Promise<GetActionSamplesOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/actions/${params.action_id}/samples/id`)
}
export type GetActionSamplesInput = {
  headers: {
    'x-admin-password': string
  }
  params: {
    action_id: number
  }
}
export type GetActionSamplesOutput = {
  samples: Array<{
    id: number
    filename: string
  }>
}

// POST /api/actions/samples/score
export function importActionScores(input: ImportActionScoresInput): Promise<ImportActionScoresOutput & { error?: string }> {
  return call('POST', api_origin + `/actions/samples/score`, input.body)
}
export type ImportActionScoresInput = {
  headers: {
    'x-admin-password': string
  }
  body: {
    action_id: number
    version: string
    action_samples: Array<{
      id: number
      no_score: boolean
      frames: number
      fps: number
      filename: string
    }>
    action_sample_scores: Array<{
      id: number
      action_sample_id: number
      score_min: number
      score_max: number
      score_min_file_id: number
      score_max_file_id: number
      frames: number
      fps: number
      is_final: null | boolean
    }>
    files: Array<{
      id: number
      filename: string
      size: number
      checksum: number
    }>
  }
}
export type ImportActionScoresOutput = {
  missingFiles: Array<string>
}

// GET /api/actions/analysis/:action_sample_id
export function getAnalysisResult(input: GetAnalysisResultInput): Promise<GetAnalysisResultOutput & { error?: string }> {
  let { params } = input
  return call('GET', api_origin + `/actions/analysis/${params.action_sample_id}`)
}
export type GetAnalysisResultInput = {
  params: {
    action_sample_id: number
  }
}
export type GetAnalysisResultOutput = {
  scores: Array<{
    version: string
    min: number
    max: number
    min_filename: string
    max_filename: string
  }>
}

// GET /api/actions/analysis/fix/jaw
export function getJawVideoForAlternativeAnalysis(input: GetJawVideoForAlternativeAnalysisInput): Promise<GetJawVideoForAlternativeAnalysisOutput & { error?: string }> {
  return call('GET', api_origin + `/actions/analysis/fix/jaw`)
}
export type GetJawVideoForAlternativeAnalysisInput = {
}
export type GetJawVideoForAlternativeAnalysisOutput = {
  video: null | ({
    alternative_action_id: number
    action_sample_id: number
    filename: string
  })
}
