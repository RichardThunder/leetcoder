import { loader, Editor, DiffEditor } from '@monaco-editor/react'
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api'
import 'monaco-editor/esm/vs/editor/editor.all'
import 'monaco-editor/esm/vs/basic-languages/python/python.contribution'
import 'monaco-editor/esm/vs/basic-languages/cpp/cpp.contribution'
import 'monaco-editor/esm/vs/basic-languages/java/java.contribution'
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker'
import type { Lang } from './shared'

self.MonacoEnvironment = { getWorker: () => new EditorWorker() }
monaco.editor.defineTheme('coal', {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: 'keyword', foreground: 'DFA1FF' },
    { token: 'string', foreground: 'A8DC92' },
    { token: 'number', foreground: 'F9B379' },
    { token: 'comment', foreground: '788298' },
  ],
  colors: {
    'editor.background': '#181a1f',
    'editor.lineHighlightBackground': '#1e2127',
    'editorLineNumber.foreground': '#626774',
    'editor.foreground': '#e2e4eb',
    'editor.selectionBackground': '#374366',
  },
})
loader.config({ monaco })
const vocabulary = {
  python: 'range enumerate sorted reversed defaultdict Counter deque heappush heappop bisect_left bisect_right append extend popleft return while continue break elif else def lambda yield',
  cpp: 'vector stack queue pair tuple deque priority_queue unordered_map unordered_set lower_bound upper_bound push_back emplace_back begin end size return continue break',
  java: 'HashSet HashMap ArrayList ArrayDeque PriorityQueue LinkedList Arrays Collections StringBuilder containsKey getOrDefault computeIfAbsent return continue break',
}
for (const [language, words] of Object.entries(vocabulary)) {
  monaco.languages.registerCompletionItemProvider(language, {
    provideCompletionItems(model, position) {
      const { startColumn, endColumn } = model.getWordUntilPosition(position)
      const range = new monaco.Range(position.lineNumber, startColumn, position.lineNumber, endColumn)
      return { suggestions: words.split(' ').map(label => ({
        label, insertText: label, kind: monaco.languages.CompletionItemKind.Keyword, range,
      })) }
    },
  })
}
export default function Code({
  lang,
  code,
  old,
  onChange,
  dark,
  onRun,
  readonly = false,
}: {
  lang: Lang
  code: string
  old?: string
  onChange: (v: string) => void
  dark: boolean
  onRun: (submit: boolean) => void
  readonly?: boolean
}) {
  const opts = {
    automaticLayout: true,
    minimap: { enabled: false },
    fontSize: 15,
    lineHeight: 24,
    scrollBeyondLastLine: false,
    fontFamily: '"JetBrains Mono", Consolas, "DejaVu Sans Mono", monospace',
    padding: { top: 16 },
    tabSize: 4,
    readOnly: readonly,
    wordWrap: 'on' as const,
    bracketPairColorization: { enabled: true },
    fixedOverflowWidgets: true,
  }
  const theme = dark ? 'coal' : 'vs'
  if (old !== undefined)
    return (
      <DiffEditor
        language={lang}
        original={old}
        modified={code}
        theme={theme}
        options={{ ...opts, readOnly: true, renderSideBySide: false }}
      />
    )
  return (
    <Editor
      theme={theme}
      options={opts}
      value={code}
      language={lang}
      onChange={(v) => onChange(v || '')}
      onMount={(editor) => {
        editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => onRun(false))
        editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter, () =>
          onRun(true)
        )
      }}
    />
  )
}
