import { UploadCloud, X, File } from 'lucide-react';

export const FileUploader = ({ files = [], onChange, multiple = true, accept = '.pdf,.doc,.docx,.ppt,.pptx,.zip,.png,.jpg,.jpeg' }) => {
  const handleSelect = (e) => {
    const selected = Array.from(e.target.files || []);
    onChange(multiple ? [...files, ...selected] : selected);
  };

  const removeAt = (idx) => {
    onChange(files.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2.5">
      <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500 bg-slate-50/70 dark:bg-slate-800/40 cursor-pointer transition">
        <UploadCloud className="w-7 h-7 text-indigo-500" />
        <div className="text-center">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Click to select files</p>
          <p className="text-xs text-slate-400 mt-0.5">PDF, DOCX, PPTX, ZIP, or Images (max 25MB)</p>
        </div>
        <input type="file" multiple={multiple} accept={accept} onChange={handleSelect} className="hidden" />
      </label>

      {files.length > 0 && (
        <ul className="space-y-1.5">
          {files.map((f, idx) => (
            <li
              key={idx}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            >
              <span className="flex items-center gap-2 truncate text-slate-700 dark:text-slate-200">
                <File className="w-4 h-4 text-indigo-500 shrink-0" />
                <span className="truncate">{f.name}</span>
              </span>
              <button
                type="button"
                onClick={() => removeAt(idx)}
                className="text-slate-400 hover:text-rose-500"
              >
                <X className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
