import { criteria } from '@pos/shared'

/** A real filmable criterion from the checklist, so tests follow the content role's JSON. */
export const filmable = criteria.find((c) => c.filmable)!
