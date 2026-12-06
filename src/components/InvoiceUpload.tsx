import { useRef, useState } from 'react';
import { UploadCloud, FileText, Loader2, CheckCircle2 } from 'lucide-react';

interface Props {
  onFile: (file: File) => Promise<void>;
}

type Phase = 'idle' | 'uploading' | 'ocr' | 'validating' | 'done' | 'error';

const PHASE_LABEL: Record<Exclude<Phase, 'idle'>, string> = {
  uploading: 'Uploading document...',
  ocr: 'Running OCR extraction...',
  validating: 'Validating GST & accounting rules...',
  done: 'Extraction complete',
  error: 'Processing failed',
};

export default function InvoiceUpload({ onFile }: Props) {
  const [dragging, setDragging] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [ocrLines, setOcrLines] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const processFile = async (file: File) => {
    setPhase('uploading');
    setOcrLines([]);
    try {
      await onFile(file);
      setPhase('done');
      setTimeout(() => setPhase('idle'), 2500);
    } catch {
      setPhase('error');
      setOcrLines((prev) => [...prev, 'Error: could not save invoice. Please try again.']);
      setTimeout(() => setPhase('idle'), 4000);
    }
  };

  const busy = phase === 'uploading' || phase === 'ocr' || phase === 'validating';

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
        <UploadCloud className="h-4 w-4 text-sky-600" />
        Smart Invoice Reader
      </h3>
      <p className="text-xs text-gray-500 mt-0.5">Upload a PDF or image — OCR extraction and validation run automatically.</p>

      <div
        role="button"
        tabIndex={0}
        onClick={() => !busy && inputRef.current?.click()}
        onKeyDown={(e) => e.key === 'Enter' && !busy && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          if (!busy) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (busy) return;
          const file = e.dataTransfer.files?.[0];
          if (file) void processFile(file);
        }}
        className={`mt-4 border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors duration-200 ${
          dragging ? 'border-sky-400 bg-sky-50' : 'border-gray-300 hover:border-sky-400 hover:bg-gray-50'
        } ${busy ? 'pointer-events-none opacity-80' : ''}`}
      >
        {busy ? (
          <Loader2 className="h-8 w-8 text-sky-500 animate-spin mx-auto" />
        ) : phase === 'done' ? (
          <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto" />
        ) : (
          <UploadCloud className="h-8 w-8 text-gray-400 mx-auto" />
        )}
        <p className="text-sm font-medium text-gray-700 mt-2">
          {busy ? PHASE_LABEL[phase] : phase === 'done' ? 'Invoice processed successfully' : phase === 'error' ? 'Something went wrong — try again' : 'Drag & drop invoice here, or click to browse'}
        </p>
        <p className="text-xs text-gray-400 mt-1 flex items-center justify-center gap-1">
          <FileText className="h-3 w-3" /> PDF, JPG, PNG up to 10 MB
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void processFile(file);
            e.target.value = '';
          }}
        />
      </div>

      {ocrLines.length > 0 && (
        <div className="mt-3 bg-gray-900 rounded-lg p-3 font-mono text-[11px] leading-5 text-emerald-300 max-h-40 overflow-y-auto">
          {ocrLines.map((line, i) => (
            <div key={i}>&gt; {line}</div>
          ))}
        </div>
      )}
    </div>
  );
}
