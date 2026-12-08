// The NVQ L4 Cook checklist. Source of truth: data/cook-l4-checklist.json, owned by the
// content role. Built from the TVEC workbook until the official NCS arrives.
import data from './data/cook-l4-checklist.json' with { type: 'json' }
import { flattenCriteria } from './checklist-core.ts'
import type { Checklist, Criterion } from './types.ts'

export const checklist = data as unknown as Checklist
export const criteria: Criterion[] = flattenCriteria(checklist)
export const findCriterion = (id: string | null | undefined): Criterion | undefined =>
  criteria.find((c) => c.id === id)
