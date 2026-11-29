import { useState } from 'react';
import { Camera, Loader2, Trash2, Upload } from 'lucide-react';
import { compressImageFile } from '../utils/imageCompress.ts';

interface PhotoUploadFieldProps {
  id: string;
  label: string;
  hint: string;
  value: string;
  error?: string;
  onChange: (dataUrl: string) => void;
}

export function PhotoUploadField({
  id,
  label,
  hint,
  value,
  error,
  onChange,
}: PhotoUploadFieldProps) {
  const [processing, setProcessing] = useState(false);
  const [localError, setLocalError] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessing(true);
    setLocalError('');
    try {
      const compressed = await compressImageFile(file);
      onChange(compressed);
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : 'Unable to process selected photo.',
      );
    } finally {
      setProcessing(false);
      e.target.value = '';
    }
  };

  return (
    <div>
      <label
        htmlFor={id}
        className="block text-sm font-semibold text-slate-800 mb-1.5"
      >
        {label}
      </label>

      {value ? (
        <div className="relative rounded-xl overflow-hidden border border-slate-300 bg-slate-100">
          <img src={value} alt={label} className="w-full h-44 object-cover" />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/75 to-transparent p-3 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-white">Photo attached</span>
            <div className="flex items-center gap-2">
              <label
                htmlFor={id}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white/95 text-slate-900 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 hover:bg-white"
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Replace</span>
              </label>
              <button
                type="button"
                onClick={() => onChange('')}
                aria-label={`Remove ${label}`}
                className="min-h-[36px] min-w-[36px] rounded-lg bg-red-600 text-white inline-flex items-center justify-center hover:bg-red-700"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <label
          htmlFor={id}
          className={`flex flex-col items-center justify-center min-h-[120px] p-4 rounded-xl border border-dashed cursor-pointer transition-colors ${
            error || localError
              ? 'border-red-400 bg-red-50/60'
              : 'border-slate-300 bg-slate-50 hover:bg-slate-100'
          }`}
        >
          {processing ? (
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Preparing image...</span>
            </div>
          ) : (
            <>
              <Upload className="w-5 h-5 text-slate-600 mb-1.5" aria-hidden="true" />
              <span className="text-sm font-semibold text-slate-800">
                Tap to Upload or Capture Photo
              </span>
              <span className="text-xs text-slate-500 mt-0.5 text-center">
                {hint}
              </span>
            </>
          )}
        </label>
      )}

      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        onChange={handleFileChange}
        className="sr-only"
      />

      {(localError || error) && (
        <p className="mt-1.5 text-xs font-medium text-red-600">
          {localError || error}
        </p>
      )}
    </div>
  );
}
