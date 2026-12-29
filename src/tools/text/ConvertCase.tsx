import { useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { CopyButton } from '../../components/ui/CopyButton';
import { downloadTextFile } from '../../utils/browser';
import { convertCaseValue, type CaseTransformMode } from '../../utils/text/textNormalization';
import { TextFileUploadButton } from '../../components/text/TextSharedUi';

const TRANSFORMS: { label: string; mode: CaseTransformMode }[] = [
  { label: 'UPPERCASE', mode: 'upper' },
  { label: 'lowercase', mode: 'lower' },
  { label: 'Title Case', mode: 'title' },
  { label: 'Sentence case', mode: 'sentence' },
  { label: 'camelCase', mode: 'camel' },
  { label: 'PascalCase', mode: 'pascal' },
  { label: 'snake_case', mode: 'snake' },
  { label: 'kebab-case', mode: 'kebab' },
  { label: 'Toggle Case', mode: 'toggle' },
];

export default function ConvertCase() {
  const [text, setText] = useState('Welcome to QUANG TOOLBOX online utilities');
  const [fileError, setFileError] = useState('');

  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="case-input" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Your text
          </label>
          <TextFileUploadButton
            onLoaded={(res) => {
              setFileError('');
              setText(res.text);
            }}
            onError={setFileError}
          />
        </div>
        {fileError && (
          <p className="text-xs text-rose-600 dark:text-rose-400">{fileError}</p>
        )}
        <textarea
          id="case-input"
          rows={7}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Enter or paste text to convert..."
          className="w-full p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-slate-900 dark:focus:border-blue-500"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {TRANSFORMS.map((t) => (
          <button
            key={t.label}
            type="button"
            onClick={() => setText((prev) => convertCaseValue(prev, t.mode))}
            className="px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-900 hover:text-white dark:hover:bg-blue-600 hover:border-slate-900 dark:hover:border-blue-600 transition-colors cursor-pointer"
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          {text.length} characters · {text.trim() ? text.trim().split(/\s+/).length : 0} words
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadTextFile('converted-case.txt', text)}
            disabled={!text}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download TXT
          </button>
          <button
            type="button"
            onClick={() => {
              setText('');
              setFileError('');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
          <CopyButton text={text} variant="primary" />
        </div>
      </div>
    </div>
  );
}
