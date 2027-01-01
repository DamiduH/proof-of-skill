#!/usr/bin/env node
// Tries recorded answers on the knowledge test's own prompts, to see how well Gemini writes down and
// marks Sinhala and Tamil. Uses the key in apps/api/.env. Record with any phone voice recorder.
//
//   npm run eval:voice                                                     list the questions
//   npm run eval:voice -- --question electrician-KQ08 --lang si a.m4a b.m4a
import { existsSync, readFileSync } from 'node:fs'
import { basename, extname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { GoogleGenAI } from '@google/genai'
import { CHECKLISTS, DEFAULT_GEMINI_MODEL, t } from '@pos/shared'
import { findQuestion, markPrompt, markSchema, questionsFor, scoreAnswer, TEST_THINKING, transcribePrompt, transcriptSchema } from '@pos/shared/knowledge'

const MIME = { '.m4a': 'audio/m4a', '.mp4': 'audio/m4a', '.webm': 'audio/webm', '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.mp3': 'audio/mp3', '.wav': 'audio/wav', '.aac': 'audio/aac' }
const { values: opt, positionals: files } = parseArgs({
  allowPositionals: true,
  options: { question: { type: 'string' }, lang: { type: 'string', default: 'si' }, model: { type: 'string' } },
})
const die = (message) => { console.error(message); process.exit(1) }

if (!opt.question) {
  for (const trade of Object.keys(CHECKLISTS)) for (const q of questionsFor(trade)) console.log(`${q.id}  ${q.question.en}\n    ${t(q.question, opt.lang)}`)
  process.exit()
}
const question = findQuestion(opt.question)
if (!question) die(`Unknown question ${opt.question}. Run without --question to list them.`)
if (!['si', 'ta', 'en'].includes(opt.lang)) die('--lang must be si, ta or en.')
for (const f of files) if (!existsSync(f) || !MIME[extname(f).toLowerCase()]) die(`Not an audio file I can use: ${f}`)
if (!files.length) die('Give one or more audio files.')
if (existsSync('apps/api/.env')) process.loadEnvFile(resolve('apps/api/.env'))
if (!process.env.GEMINI_API_KEY) die('Set GEMINI_API_KEY in apps/api/.env.')

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
const model = opt.model || process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL
const ask = async (contents, responseJsonSchema) => {
  const res = await ai.models.generateContent({ model, contents, config: { responseMimeType: 'application/json', responseJsonSchema, temperature: 0, thinkingConfig: TEST_THINKING } })
  return JSON.parse(res.text || '{}')
}

console.log(`${question.id} (${model}): ${t(question.question, opt.lang)}`)
for (const f of files) {
  const audio = { inlineData: { mimeType: MIME[extname(f).toLowerCase()], data: readFileSync(f).toString('base64') } }
  const text = { text: transcribePrompt({ question: t(question.question, opt.lang), language: opt.lang }) }
  const { transcript = '' } = await ask([{ role: 'user', parts: [audio, text] }], transcriptSchema)
  const raw = transcript ? await ask(markPrompt({ question: question.question.en, points: question.points, transcript }), markSchema) : null
  const score = scoreAnswer(raw, question, transcript)
  console.log(`\n${basename(f)}\n  heard: ${transcript || '(nothing)'}\n  marks: ${score.marks} of ${score.outOf}`)
  for (const c of score.covered) console.log(`  + ${c.point}  <- "${c.quote}"`)
}
