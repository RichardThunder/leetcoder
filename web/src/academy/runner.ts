import { api } from '../shared'
import type { Language } from './templates'

export interface Report {
  status: string
  error?: string
  details: { status: string, input: string, expected: string, actual: string, error: string }[]
}

// Explicit custom cases use the editor's isolated runner without recording a
// submission or altering a problem's draft. The first exercise is the default
// context for standalone input/output drills.
export async function runProgram(language: Language, code: string, cases: { stdin: string, stdout?: string }[], id = 1) {
  try {
    return await api<Report>('judge', { id, mode: 'acm', language, code, cases, seconds: 0 })
  } catch (e) {
    return { status: 'ERROR', details: [], error: (e as Error).message } as Report
  }
}
