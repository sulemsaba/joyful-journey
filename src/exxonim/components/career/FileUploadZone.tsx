import type { ChangeEvent } from "react";

const ACCEPTED_FILE_TYPES = ".pdf,.jpg,.jpeg,.png,.webp";

interface FileUploadZoneProps {
  id: string;
  label: string;
  required?: boolean;
  file: File | null;
  error: string;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onClear: () => void;
}

function FileUploadZone({ id, label, required, file, error, inputRef, onChange, onClear }: FileUploadZoneProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-text mb-1.5">
        {label} {required && <span className="text-accent">*</span>}
      </label>
      <div
        onClick={() => inputRef.current?.click()}
        className={`relative rounded-xl border-2 border-dashed p-4 text-center cursor-pointer
                   transition-colors duration-200 hover:border-accent/40 hover:bg-accent/[0.02]
                   ${file ? "border-accent/30 bg-accent/[0.03]" : "border-border-soft"}`}
      >
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={ACCEPTED_FILE_TYPES}
          onChange={onChange}
          className="hidden"
        />
        {file ? (
          <div className="flex items-center justify-center gap-2">
            <svg className="w-5 h-5 text-accent shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" /></svg>
            <span className="text-sm font-medium text-text truncate max-w-[140px] sm:max-w-xs">{file.name}</span>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onClear(); if (inputRef.current) inputRef.current.value = ""; }}
              className="ml-1 w-6 h-6 rounded-full flex items-center justify-center hover:bg-accent-soft text-text-muted hover:text-accent transition-colors shrink-0"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>
        ) : (
          <>
            <svg className="w-7 h-7 text-text-muted mx-auto mb-1.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
            </svg>
            <p className="text-sm text-text-muted">
              <span className="text-accent font-medium">Click to upload</span>
            </p>
            <p className="text-xs text-text-soft mt-0.5">PDF or image - max 5MB</p>
          </>
        )}
      </div>
      {error && <p className="text-xs text-accent-hover mt-1">{error}</p>}
    </div>
  );
}

export { FileUploadZone };
export type { FileUploadZoneProps };
