import { useState, useCallback, useRef, useEffect } from "react";
import { Button } from "@/exxonim/components/primitives/Button";
import { applyToJob } from "@/exxonim/services/jobsService";
import type { ApiCareerJob } from "@/exxonim/types";
import { FileUploadZone } from "./FileUploadZone";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ACCEPTED_EXTS = ["pdf", "jpg", "jpeg", "png", "webp"];

interface ApplyModalProps {
  job: ApiCareerJob;
  onClose: () => void;
}

function ApplyModal({ job, onClose }: ApplyModalProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [coverNote, setCoverNote] = useState("");
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [academicsFile, setAcademicsFile] = useState<File | null>(null);
  const [coverNoteFile, setCoverNoteFile] = useState<File | null>(null);
  const [cvError, setCvError] = useState("");
  const [academicsError, setAcademicsError] = useState("");
  const [coverNoteError, setCoverNoteError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const cvInputRef = useRef<HTMLInputElement>(null);
  const academicsInputRef = useRef<HTMLInputElement>(null);
  const coverNoteInputRef = useRef<HTMLInputElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const cvId = `apply-cv-${job.id}`;
  const academicsId = `apply-academics-${job.id}`;
  const coverNoteFileId = `apply-cover-note-${job.id}`;

  /* Lock body scroll when modal is open */
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  /* Dialog behaviour: focus the modal on open, close on Escape, trap Tab focus
     inside, and restore focus to the trigger element on close. */
  useEffect(() => {
    const prevActive = document.activeElement as HTMLElement | null;
    const node = modalRef.current;
    node?.focus();
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") { e.preventDefault(); onClose(); return; }
      if (e.key !== "Tab" || !node) return;
      const focusables = node.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      prevActive?.focus?.();
    };
  }, [onClose]);

  const validateFile = useCallback((f: File): string | null => {
    if (f.size > MAX_FILE_SIZE) return "File must be under 5MB.";
    const ext = f.name.split(".").pop()?.toLowerCase();
    if (!ext || !ACCEPTED_EXTS.includes(ext))
      return "Only PDF or image (JPG, PNG, WEBP) files are accepted.";
    return null;
  }, []);

  const handleCvChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setCvError("");
    const f = e.target.files?.[0];
    if (!f) { setCvFile(null); return; }
    const err = validateFile(f);
    if (err) { setCvError(err); setCvFile(null); return; }
    setCvFile(f);
  }, [validateFile]);

  const handleAcademicsChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setAcademicsError("");
    const f = e.target.files?.[0];
    if (!f) { setAcademicsFile(null); return; }
    const err = validateFile(f);
    if (err) { setAcademicsError(err); setAcademicsFile(null); return; }
    setAcademicsFile(f);
  }, [validateFile]);

  const handleCoverNoteFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setCoverNoteError("");
    const f = e.target.files?.[0];
    if (!f) { setCoverNoteFile(null); return; }
    const err = validateFile(f);
    if (err) { setCoverNoteError(err); setCoverNoteFile(null); return; }
    setCoverNoteFile(f);
  }, [validateFile]);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !cvFile) return;
    setIsSubmitting(true);
    setSubmitError("");

    try {
      const formData = new FormData();
      formData.append("name", name.trim());
      formData.append("email", email.trim());
      formData.append("phone", phone.trim());
      formData.append("cover_note", coverNote.trim());
      formData.append("resume", cvFile);
      if (academicsFile) formData.append("academics", academicsFile);
      if (coverNoteFile) formData.append("cover_letter", coverNoteFile);

      await applyToJob(String(job.id), formData);
      setIsSuccess(true);
    } catch (err) {
      const data = (err as { response?: { data?: { error?: string; detail?: string } } })?.response?.data;
      setSubmitError(data?.error || data?.detail || "Something went wrong. Please try again or contact us directly.");
    } finally {
      setIsSubmitting(false);
    }
  }, [name, email, phone, coverNote, cvFile, academicsFile, coverNoteFile, job.id]);

  return (
    <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center pb-safe">
      {/* Backdrop - click does NOT close modal */}
      <div className="absolute inset-0 bg-overlay backdrop-blur-sm" />

      {/* Modal */}
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="apply-modal-title"
        tabIndex={-1}
        className="relative w-full sm:max-w-xl bg-surface-elevated rounded-t-2xl sm:rounded-2xl
                    border border-border-soft max-h-[92vh] sm:max-h-[88vh] overflow-y-auto
                    animate-in slide-in-from-bottom-4 duration-300 pb-env focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header - close ONLY with X */}
        <div className="sticky top-0 z-10 bg-surface-elevated border-b border-border-soft px-5 sm:px-7 py-4 flex items-center justify-between rounded-t-2xl">
          <div className="min-w-0 pr-4">
            <h2 id="apply-modal-title" className="text-base sm:text-lg font-bold text-text">Apply for this role</h2>
            <p className="text-sm text-text-muted mt-0.5 truncate">{job.title}</p>
          </div>
          <Button
            size="icon"
            variant="ghost"
            onClick={onClose}
            aria-label="Close application form"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><path d="M6 18L18 6M6 6l12 12" /></svg>
          </Button>
        </div>

        {isSuccess ? (
          /* Success State */
          <div className="px-5 sm:px-7 py-12 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-accent-soft border border-accent/20 mb-5">
              <svg className="w-8 h-8 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
            </div>
            <h3 className="text-xl font-bold text-text mb-2">Application submitted</h3>
            <p className="text-sm text-text-muted max-w-sm mx-auto leading-relaxed">
              Thank you for applying for {job.title}. The Exxonim team will review your application and follow up.
            </p>
            <Button
              size="standard"
              variant="primary"
              onClick={onClose}
              className="mt-6"
            >
              Done
            </Button>
          </div>
        ) : (
          /* Form */
          <form onSubmit={handleSubmit} className="px-5 sm:px-7 py-5 space-y-5">
            {/* Name + Email side by side on desktop */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-text mb-1.5">
                  Full name <span className="text-accent">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full px-4 py-2.5 rounded-xl border border-border-soft bg-surface text-sm
                             text-text placeholder:text-text-soft focus:outline-none
                              focus:ring-2 focus:ring-accent/20 focus:border-accent/40 transition-colors"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-text mb-1.5">
                  Email address <span className="text-accent">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-4 py-2.5 rounded-xl border border-border-soft bg-surface text-sm
                             text-text placeholder:text-text-soft focus:outline-none
                              focus:ring-2 focus:ring-accent/20 focus:border-accent/40 transition-colors"
                  />
                </div>
              </div>

              {/* Phone */}
              <div>
                <label className="block text-sm font-medium text-text mb-1.5">
                  Phone number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+255 7XX XXX XXX"
                  className="w-full px-4 py-2.5 rounded-xl border border-border-soft bg-surface text-sm
                             text-text placeholder:text-text-soft focus:outline-none
                             focus:ring-2 focus:ring-accent/20 focus:border-accent/40 transition-colors"
              />
            </div>

            {/* CV Upload */}
            <FileUploadZone
              id={cvId}
              label="CV / Resume"
              required
              file={cvFile}
              error={cvError}
              inputRef={cvInputRef}
              onChange={handleCvChange}
              onClear={() => setCvFile(null)}
            />

            {/* Academic Certificates Upload */}
            <FileUploadZone
              id={academicsId}
              label="Academic certificates"
              file={academicsFile}
              error={academicsError}
              inputRef={academicsInputRef}
              onChange={handleAcademicsChange}
              onClear={() => setAcademicsFile(null)}
            />

            {/* Cover Note - textarea OR file upload */}
            <div>
              <label className="block text-sm font-medium text-text mb-1.5">
                Cover note <span className="text-text-soft font-normal">(optional)</span>
              </label>
              <textarea
                value={coverNote}
                onChange={(e) => setCoverNote(e.target.value)}
                placeholder="Tell us briefly why you are interested in this role and what makes you a good fit..."
                rows={3}
                className="w-full px-4 py-2.5 rounded-xl border border-border-soft bg-surface text-sm
                           text-text placeholder:text-text-soft focus:outline-none
                            focus:ring-2 focus:ring-accent/20 focus:border-accent/40 transition-colors resize-y"
              />
              <p className="text-xs text-text-soft mt-1.5 mb-2">Or upload a cover letter file:</p>
              <FileUploadZone
                id={coverNoteFileId}
                label=""
                file={coverNoteFile}
                error={coverNoteError}
                inputRef={coverNoteInputRef}
                onChange={handleCoverNoteFileChange}
                onClear={() => { setCoverNoteFile(null); setCoverNoteError(""); }}
              />
            </div>

            {/* Error */}
            {submitError && (
              <p role="alert" className="text-sm text-accent-hover text-center">{submitError}</p>
            )}

            {/* Submit */}
            <Button
              size="standard"
              variant="primary"
              type="submit"
              isLoading={isSubmitting}
              disabled={!name.trim() || !email.trim() || !cvFile || isSubmitting}
              className="rounded-xl w-full"
            >
              {isSubmitting ? "Uploading..." : "Submit Application"}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

export { ApplyModal };
export type { ApplyModalProps };
