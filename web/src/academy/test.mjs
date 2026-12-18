// Run with Node 22.13+ from web:
// node --experimental-strip-types src/academy/test.mjs [--compile]
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { drills, acmProgram } from './acm.ts'
import { lessons } from './lessons.ts'
import { executable, languages, template } from './templates.ts'
import { parseInput, trace } from './trace.ts'

const expected = [
  [1, 2], 49, 3, 7, [1,1,4,2,1,1,0,0], 2, [5,4,3,2,1], [1,2,3,4,5,6,7], 5,
  [[], [3], [2], [2,3], [1], [1,3], [1,2], [1,2,3]], 3, [[1,6],[8,12],[15,18]], 12, true, 4,
]
const variants = [
  ['5 | 10', []], ['0,0', 0], ['abba', 2], ['0,0|0', 3], ['3 3 3', [0,0,0]], ['1 2|3', 2],
  ['2', [2]], ['2 5 1 4', [4,5,2,1]], ['5 3 5 4|2', 5], ['8', [[],[8]]],
  ['4|0-1 1-2', -1], ['3-3 2-3', [[2,3]]], ['0', 0], ['cat car|cab', false], ['0', 0],
]
const invalid = ['a | 2', '-2 0', 'abc1', '0,0', '1.1', '4 1|2', '1 2 3 4 5 6 7 8', 'a', '1|2', '0 0', '2|1-2', '2-1', '-3', 'car |', '1 2 1 2']

const dir = mkdtempSync(join(tmpdir(), 'academy-'))
function compile(lang, program) {
  const cmd = (bin, args, input) => execFileSync(bin, args, { cwd: dir, encoding: 'utf8', timeout: 30000, input })
  if (lang === 'python') return input => cmd('python3', ['-c', program], input)
  if (lang === 'cpp') {
    writeFileSync(join(dir, 'a.cpp'), program)
    cmd('g++', ['-std=c++17', 'a.cpp'])
    return input => cmd('./a.out', [], input)
  }
  writeFileSync(join(dir, 'Main.java'), program)
  cmd('javac', ['Main.java'])
  return input => cmd('java', ['Main'], input)
}

try {
  lessons.forEach((lesson, i) => {
    assert.throws(() => parseInput(i, invalid[i]), lesson.topic)
    for (const [raw, value] of [[lesson.input, expected[i]], variants[i]]) {
      const input = parseInput(i, raw)
      const { frames, answer } = trace(i, input)
      assert.deepEqual(answer, value, lesson.topic + ' ' + raw + ' ' + JSON.stringify(answer))
      for (const lang of Object.keys(languages)) {
        const { marks } = template(i, lang)
        for (const f of frames) assert.ok(f.op in marks, [lesson.topic, lang, f.op].join(' '))
        if (process.argv.includes('--compile') && raw === lesson.input) {
          const out = compile(lang, executable(i, lang, input))()
          assert.deepEqual(JSON.parse(out.trim().toLowerCase()), answer, lesson.topic + ' ' + lang)
        }
      }
    }
    console.log('✓', lesson.topic)
  })
  if (process.argv.includes('--compile')) {
    drills.forEach((lesson, i) => {
      for (const lang of Object.keys(languages)) {
        const run = compile(lang, acmProgram(i, lang))
        for (const [input, expected] of lesson.cases) {
          assert.equal(run(input).trimEnd(), expected, lesson.title + ' ' + lang)
        }
      }
      console.log('✓ ACM', lesson.title)
    })
  }
} finally {
  rmSync(dir, { recursive: true })
}
