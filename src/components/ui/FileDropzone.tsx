import { useState, type ChangeEvent, type DragEvent } from 'react';
import { Upload } from 'lucide-react';

interface FileDropzoneProps {
  accept: string;
  multiple?: boolean;
  label: string;
  hint?: string;
  onFiles: (files: File[]) => void;
  disabled?: boolean;
}

export function FileDropzone({
  accept,
  multiple = false,
  label,
  hint,
  onFiles,
  disabled = false,
}: FileDropzoneProps) {
  const [dragging, setDragging] = useState(false);

  const handleDragOver = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    if (!disabled) setDragging(true);
  };

  const handleDragLeave = () => setDragging(false);

  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length > 0) onFiles(multiple ? files : [files[0]]);
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) onFiles(multiple ? files : [files[0]]);
    e.target.value = '';
  };

  return (
    <label
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex flex-col items-center justify-center text-center gap-2.5 py-10 px-6 rounded-xl border-2 border-dashed transition-colors cursor-pointer ${
        dragging
          ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
          : 'border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/50 hover:border-slate-400 dark:hover:border-slate-500'
      } ${disabled ? 'opacity-60 pointer-events-none' : ''}`}
    >
      <div className="w-11 h-11 rounded-xl bg-slate-900 dark:bg-blue-600 text-white flex items-center justify-center">
        <Upload className="w-5 h-5" />
      </div>
      <div className="text-sm font-medium text-slate-800 dark:text-slate-200">{label}</div>
      {hint && <div className="text-xs text-slate-500 dark:text-slate-400">{hint}</div>}
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        onChange={handleChange}
        className="hidden"
      />
    </label>
  );
}
