import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { CHECKLISTS, checklist, checklistFor, clipAnalysisPrompt, clipPromptArgs, criteria, criteriaFor, findCriterion, TRADES } from '../src/index.ts'

describe('trades', () => {
  test('every trade checklist is complete enough for the app', () => {
    for (const [id, cl] of Object.entries(CHECKLISTS)) {
      assert.equal(cl.trade.id, id)
      assert.ok(cl.trade.name.en && cl.trade.name.si && cl.trade.name.ta, `${id} name in en/si/ta`)
      for (const c of criteriaFor(id)) {
        assert.ok(c.id.startsWith(c.unitId + '.'), `${c.id} sits under ${c.unitId}`)
        if (!c.filmable) continue
        for (const part of ['show', 'why'] as const)
          for (const lang of ['en', 'si', 'ta'] as const) assert.ok(c.prompt?.[part][lang], `${c.id} ${part}.${lang}`)
        assert.ok(c.lookFor.length, `${c.id} look_for`)
      }
    }
  })

  test('criterion and unit ids are unique across trades', () => {
    const ids = criteria.map((c) => c.id)
    assert.equal(new Set(ids).size, ids.length)
    const units = Object.values(CHECKLISTS).flatMap((cl) => cl.units.map((u) => u.id))
    assert.equal(new Set(units).size, units.length)
  })

  test('unknown or missing trade falls back to Cook', () => {
    assert.equal(checklistFor(undefined).trade.id, 'cook')
    assert.equal(checklistFor('plumber').trade.id, 'cook')
    assert.deepEqual(TRADES.map((t) => t.id), ['cook', 'electrician'])
  })

  test('an Electrician criterion gets an Electrician prompt, even with the default checklist passed', () => {
    const criterion = findCriterion('E40S001U03.E3.PC1')!
    const args = clipPromptArgs({ checklist, criteria, criterion, spokenCode: '1234', language: 'ta' })
    assert.equal(args.tradeName, 'Electrician')
    assert.ok(args.criteria.every((c) => c.unitId === 'E40S001U03'))
    const prompt = clipAnalysisPrompt(args)
    assert.match(prompt, /Trade: Electrician, NVQ Level 4/)
    assert.doesNotMatch(prompt, /kitchen/)
  })
})
