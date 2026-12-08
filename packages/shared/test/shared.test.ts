import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import {
  analysisJsonSchema,
  baseMime,
  checklist,
  clipAnalysisPrompt,
  clipAnalysisRequest,
  clipPromptArgs,
  criteria,
  extFor,
  makeSpokenCode,
  normaliseAnalysis,
  sampleAnalysis,
} from '../src/index.ts'

describe('checklist JSON (owned by the content role)', () => {
  test('criterion ids are unique and nested under their unit', () => {
    const ids = criteria.map((c) => c.id)
    assert.equal(new Set(ids).size, ids.length)
    for (const c of criteria) assert.ok(c.id.startsWith(`${c.unitId}.`), c.id)
  })

  test('every filmable criterion has show/why prompts in English, Sinhala and Tamil', () => {
    for (const c of criteria.filter((x) => x.filmable)) {
      for (const lang of ['en', 'si', 'ta'] as const) {
        assert.ok(c.prompt?.show[lang], `${c.id} show.${lang}`)
        assert.ok(c.prompt?.why[lang], `${c.id} why.${lang}`)
      }
    }
  })

  test('trade is NVQ level 4 cook', () => {
    assert.equal(checklist.trade.nvq_level, 4)
  })
})

describe('spoken code', () => {
  test('4 digits with no repeated neighbours', () => {
    for (let i = 0; i < 500; i++) {
      const code = makeSpokenCode()
      assert.match(code, /^\d{4}$/)
      for (let j = 1; j < 4; j++) assert.notEqual(code[j], code[j - 1], code)
    }
  })

  test('fixes repeats from the random source', () => {
    assert.equal(makeSpokenCode(() => new Uint32Array([1, 1, 1, 1])), '1414')
  })
})

describe('Gemini request', () => {
  test('video part goes before the prompt, with the frozen schema', () => {
    const target = criteria.find((c) => c.filmable)!
    const prompt = clipAnalysisPrompt(clipPromptArgs({ checklist, criteria, criterion: target, spokenCode: '4821', language: 'si' }))
    assert.match(prompt, /4821/)
    assert.match(prompt, /Sinhala/)
    const req = clipAnalysisRequest({ mimeType: 'video/webm', base64: 'AAAA', prompt })
    const parts = req.contents[0]!.parts as { inlineData?: unknown; text?: string }[]
    assert.ok(parts[0]!.inlineData)
    assert.equal(parts[1]!.text, prompt)
    assert.equal(req.config.responseJsonSchema, analysisJsonSchema)
    assert.equal(req.config.temperature, 0.2)
  })

  test('sample analysis passes clean-up unchanged in shape', () => {
    const a = normaliseAnalysis(sampleAnalysis, { spokenCode: sampleAnalysis.quality.spoken_code_heard ?? '' })
    assert.equal(a.schema_version, '1.0')
    assert.equal(a.quality.spoken_code_match, true)
  })
})

describe('limits', () => {
  test('mime and extension helpers', () => {
    assert.equal(baseMime('video/webm;codecs=vp9,opus'), 'video/webm')
    assert.equal(extFor('video/mp4'), 'mp4')
    assert.equal(extFor('video/quicktime'), 'mov')
    assert.equal(extFor('video/webm;codecs=vp8'), 'webm')
  })
})
