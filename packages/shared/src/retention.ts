// How long worker data is kept. The API deletes by these (apps/api/src/lib/cleanup.ts), and the consent and
// privacy texts are written from them, so what we promise and what the server does can't drift apart.

/** Days after the final result until document photos, test recordings and unused clips are deleted. */
export const RETENTION_DAYS = 90

/**
 * Off: the server deletes nothing by itself, and the consent and privacy texts say so.
 * Deleting can't be undone. Before turning it on, read the list from `npm run cleanup:list -w apps/api`.
 * Turning it on changes CONSENT_VERSION, so every worker reads the new text and is asked again.
 */
export const AUTO_DELETE_ON: boolean = false
