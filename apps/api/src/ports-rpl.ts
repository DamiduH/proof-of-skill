// What the onboarding and knowledge test routes need: their own records, a private file store and
// Gemini for spoken answers. Kept apart from ports.ts, which covers the filmed clips.
import type { StoredFile } from './ports.ts'
import type { AnswerResult, ApplicationRequest, DocumentReview, DocumentType, FinalResult, Lang, Marks, Route, TestFlag, TestReview } from '@pos/shared'

/** `by` is the officer's uid, kept for the record and never shown to the worker. */
export type StoredReview<T> = T & { by: string }

/** applications/{uid}: personal details. Server-only collection. */
export interface Application extends ApplicationRequest {
  uid: string
  route: Route
  updatedAt: string
  /** `path` is null once the photo was deleted after a competent result; the decision on it stays. */
  documents: Partial<Record<DocumentType, { path: string | null; uploadedAt: string; review?: StoredReview<DocumentReview> }>>
  /** An assessor approved the filmed tasks for the final (the pre-assessment). Counts for that trade only. */
  portfolio?: { trade: string; at: string; by: string }
  /** The face cropped from the accepted NIC photo, for the final's two assessors. */
  face?: { path: string; at: string; by: string }
  /** Where an officer may upload a crop of this NIC photo. */
  pendingFace?: { path: string; nicUploadedAt: string }
  /** Paths handed out for upload and not confirmed yet. */
  pending: Partial<Record<DocumentType, string>>
}

export interface TestAnswer {
  questionId: string
  /** waiting -> open -> uploading -> transcribed -> marking -> done */
  state: 'waiting' | 'open' | 'uploading' | 'transcribed' | 'marking' | 'done'
  /** ISO time after which no new recording is accepted. */
  closesAt: string | null
  takes: number
  audioPath: string | null
  mimeType: string | null
  transcript: string | null
  marks: number
  covered: AnswerResult['covered']
}

/** knowledgeAttempts/{id}. Server-only collection, so a score can't be faked from the browser. */
export interface KnowledgeAttempt {
  id: string
  uid: string
  trade: string
  language: Lang
  spokenCode: string
  startedAt: string
  finishedAt: string | null
  status: 'open' | 'waiting-for-officer'
  /** An assessor's own marking of every answer, in the order of `answers`. It counts instead of the AI's; the AI's stays in `answers`. */
  check?: { at: string; by: string; answers: { marks: number; points: string[] }[] }
  /** Missing until an officer decides. */
  review?: StoredReview<TestReview>
  answers: TestAnswer[]
  flags: { type: TestFlag; at: string; seconds?: number }[]
  recordingPath: string | null
  /** When the camera video and spoken answers were deleted. The written answers and marks stay. */
  recordingsDeletedAt?: string
}

/** finals/{uid}_{n}. Server-only collection: marks, the result and the certificate. */
export interface FinalAssessment {
  id: string
  uid: string
  trade: string
  language: Lang
  /** As checked against the NIC when the final was booked. Goes on the certificate. */
  fullName: string
  slot: string
  bookedAt: string
  assessors: string[]
  /** By assessor uid. */
  sheets: Record<string, { at: string; marks: Marks }>
  result: FinalResult | null
  certificate: { code: string; issuedAt: string } | null
}

export interface RplStore {
  getApplication(uid: string): Promise<Application | null>
  /** Reads, changes and writes in one transaction. `change` may throw to stop. */
  changeApplication(uid: string, change: (current: Application | null) => Application): Promise<Application>
  /** Most recently changed first. */
  listApplications(limit: number): Promise<Application[]>
  createAttempt(attempt: KnowledgeAttempt): Promise<void>
  /** Reads, changes and writes in one transaction. `change` may throw to stop. */
  changeAttempt(id: string, change: (current: KnowledgeAttempt | null) => KnowledgeAttempt): Promise<KnowledgeAttempt>
  getAttempt(id: string): Promise<KnowledgeAttempt | null>
  attemptsFor(uid: string): Promise<KnowledgeAttempt[]>
  /** Fails when the id is taken. */
  createFinal(final: FinalAssessment): Promise<void>
  /** Reads, changes and writes in one transaction. `change` may throw to stop. */
  changeFinal(id: string, change: (current: FinalAssessment | null) => FinalAssessment): Promise<FinalAssessment>
  getFinal(id: string): Promise<FinalAssessment | null>
  finalsFor(uid: string): Promise<FinalAssessment[]>
  /** Latest time first. */
  listFinals(limit: number): Promise<FinalAssessment[]>
  /** Finals with a result from `before` (ISO time) or earlier. */
  finishedFinals(before: string): Promise<FinalAssessment[]>
  deleteApplication(uid: string): Promise<void>
  deleteAttempts(ids: string[]): Promise<void>
  deleteFinals(ids: string[]): Promise<void>
  finalByCertificate(code: string): Promise<FinalAssessment | null>
}

/** Documents and test recordings. Only an officer gets a view URL (routes/officer.ts), except for spoken answers, which assessors hear too (routes/tests.ts). */
export interface PrivateFiles {
  createUploadUrl(path: string): Promise<string>
  createViewUrl(path: string, ttlSeconds: number): Promise<string>
  download(path: string): Promise<Uint8Array | null>
  exists(path: string): Promise<boolean>
  remove(paths: string | string[]): Promise<void>
  /** Every file under a folder, at any depth. */
  list(folder: string): Promise<StoredFile[]>
}

export interface TestMarker {
  /** Writes down a spoken answer. Empty when nobody spoke. */
  transcribe(input: { bytes: Uint8Array; mimeType: string; question: string; language: Lang }): Promise<string>
  /** Gemini's raw reply; scoreAnswer() in @pos/shared/knowledge turns it into marks. */
  markAnswer(input: { question: string; points: string[]; transcript: string }): Promise<unknown>
}
