// Request and response shapes of apps/api, shared with the web client (apps/web/src/lib/api.js).
// Bump API_VERSION and the /v1 prefix together if a change is not backwards compatible.
import type { DocumentType, HeldLevel, Route, WorkType } from './route.ts'
import type { Analysis, Lang } from './types.ts'

export const API_VERSION = 'v1'

export interface GpsArea {
  lat: number
  lng: number
  precision: string
  label: string
}

/** POST /v1/takes: the server issues the spoken code and starts the clock. */
export interface StartTakeRequest {
  criterionId: string
  source?: 'in-app' | 'upload'
}
export interface StartTakeResponse {
  takeId: string
  spokenCode: string
  issuedAt: string
  expiresAt: string
}

/** POST /v1/takes/:takeId/upload-url: the client hashes the clip and asks where to put it. */
export interface UploadUrlRequest {
  sha256: string
  sizeBytes: number
  mimeType: string
  durationSec: number
}
export interface UploadUrlResponse {
  uploadUrl: string
  storagePath: string
}

/** POST /v1/takes/:takeId/analyze: the server checks the stored clip and calls Gemini. */
export interface AnalyzeRequest {
  gpsArea?: GpsArea | null
  language?: Lang
}
export interface ServerChecks {
  /** SHA-256 of the stored object equals the hash the phone sent before upload. */
  hashMatches: boolean
  /** The spoken code came from the server, not the phone. */
  codeIssuedByServer: boolean
  /** Seconds from the server issuing the code to the server checking the stored clip. */
  secondsFromIssueToCheck: number
  /** The clip was checked within the code's lifetime. */
  withinTimeWindow: boolean
}
export interface AnalyzeResponse {
  clipDocId: string
  analysis: Analysis & { _prompt?: string; _model?: string; _sample?: boolean }
  sha256: string
  serverChecks: ServerChecks
}

/** POST /v1/retake-message (assessor only). */
export interface RetakeMessageRequest {
  reason: string
  criterionId: string
  language: Lang
}
export interface RetakeMessageResponse {
  text: string
  method: 'gemini' | 'english-note'
}

/** GET /v1/clips/:clipDocId/playback (owner or assessor). */
export interface PlaybackResponse {
  url: string
  expiresInSec: number
}

/** POST /v1/admin/assessors (admin only). */
export interface SetAssessorRequest {
  email: string
  assessor: boolean
}

/** POST /v1/application: the worker's details. Personal data: stored by the API, never sent to Gemini. */
export interface ApplicationRequest {
  language: Lang
  trade: string
  fullName: string
  nic: string
  /** YYYY-MM-DD */
  birthDate: string
  address: string
  district: string
  workType: WorkType
  yearsExperience: number
  /** The year they started the trade, for the Grama Niladhari request. */
  startYear: number
  heldLevel: HeldLevel
}
/** GET and POST /v1/application. The worker's own details only. */
export interface ApplicationResponse {
  application: (ApplicationRequest & { route: Route; documents: Partial<Record<DocumentType, { uploadedAt: string }>> }) | null
}
/** POST /v1/application/documents/:type/upload-url, then PUT the JPEG, then POST .../confirm. */
export interface DocumentUploadRequest {
  sizeBytes: number
}

/** POST /v1/knowledge/attempts */
export interface StartTestResponse {
  attemptId: string
  /** Read out on camera at the start, so the recording can't be an old one. */
  spokenCode: string
  questions: number
}
/** POST /v1/knowledge/attempts/:id/questions/:n/open. The clock starts here. */
export interface OpenQuestionResponse {
  question: string
  /** Seconds left, by the server's clock. */
  secondsLeft: number
}
/** POST /v1/knowledge/attempts/:id/questions/:n/upload-url */
export interface AnswerUploadRequest {
  sizeBytes: number
  mimeType: string
}
/** POST /v1/knowledge/attempts/:id/questions/:n/transcribe */
export interface TranscribeResponse {
  transcript: string
  canRetake: boolean
  secondsLeft: number
}
export interface AnswerResult {
  question: string
  transcript: string | null
  marks: number
  outOf: number
  /** Points the answer got, with the worker's own words. Missed points are never listed. */
  covered: { point: string; quote: string }[]
}
export type TestFlag = 'left-app' | 'camera-stopped' | 'no-recording'
/** POST /v1/knowledge/attempts/:id/flags */
export interface FlagRequest {
  type: Exclude<TestFlag, 'no-recording'>
  seconds?: number
}
/** POST /v1/knowledge/attempts/:id/finish and GET /v1/knowledge/result */
export interface TestResult {
  attemptId: string
  /** An official decides; the app never says pass or fail. */
  status: 'waiting-for-officer'
  finishedAt: string
  marks: number
  outOf: number
  answers: AnswerResult[]
  flags: { type: TestFlag; at: string; seconds?: number }[]
}

export interface ApiError {
  error: { code: string; message: string }
}
