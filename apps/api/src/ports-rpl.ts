// What the onboarding and knowledge test routes need: their own records, a private file store and
// Gemini for spoken answers. Kept apart from ports.ts, which covers the filmed clips.
import type { AnswerResult, ApplicationRequest, DocumentReview, DocumentType, Lang, Route, TestFlag, TestReview } from '@pos/shared'

/** `by` is the officer's uid, kept for the record and never shown to the worker. */
export type StoredReview<T> = T & { by: string }

/** applications/{uid}: personal details. Server-only collection. */
export interface Application extends ApplicationRequest {
  uid: string
  route: Route
  updatedAt: string
  documents: Partial<Record<DocumentType, { path: string; uploadedAt: string; review?: StoredReview<DocumentReview> }>>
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
  /** Missing until an officer decides. */
  review?: StoredReview<TestReview>
  answers: TestAnswer[]
  flags: { type: TestFlag; at: string; seconds?: number }[]
  recordingPath: string | null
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
}

/** Documents and test recordings. Only an officer gets a view URL (routes/officer.ts). */
export interface PrivateFiles {
  createUploadUrl(path: string): Promise<string>
  createViewUrl(path: string, ttlSeconds: number): Promise<string>
  download(path: string): Promise<Uint8Array | null>
  exists(path: string): Promise<boolean>
  remove(path: string): Promise<void>
}

export interface TestMarker {
  /** Writes down a spoken answer. Empty when nobody spoke. */
  transcribe(input: { bytes: Uint8Array; mimeType: string; question: string; language: Lang }): Promise<string>
  /** Gemini's raw reply; scoreAnswer() in @pos/shared/knowledge turns it into marks. */
  markAnswer(input: { question: string; points: string[]; transcript: string }): Promise<unknown>
}
