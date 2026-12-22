import { BellRing, Check, X } from 'lucide-react';
import { getContrastTextForHex, getSoftTintForHex } from '../utils/theme';

interface DeadlineWarningModalProps {
  sectionName: string;
  projectTitle: string;
  accentColor: string;
  recipientLabel?: string; // Shown in Admin preview confirmation mode
  senderName?: string;
  isPreview?: boolean;
  onDismiss: () => void;
}

export function DeadlineWarningModal({
  sectionName,
  projectTitle,
  accentColor,
  recipientLabel,
  senderName,
  isPreview = false,
  onDismiss,
}: DeadlineWarningModalProps) {
  const safeColor = /^#[0-9a-fA-F]{6}$/.test(accentColor.trim())
    ? accentColor.trim()
    : '#2563EB';
  const contrastText = getContrastTextForHex(safeColor);
  const softTint = getSoftTintForHex(safeColor, 0.16);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="PERINGATAN!"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4"
    >
      <div
        className="w-full max-w-sm rounded-2xl border-2 bg-white dark:bg-slate-900 overflow-hidden animate-alarm-blink"
        style={{
          borderColor: safeColor,
          ['--theme-accent' as string]: safeColor,
          ['--theme-accent-soft' as string]: softTint,
        }}
      >
        <div
          className="relative px-4 py-3 flex items-center justify-center gap-2"
          style={{
            backgroundColor: safeColor,
            color: contrastText,
          }}
        >
          <BellRing className="w-5 h-5 animate-bounce shrink-0" />
          <h2 className="font-display text-base font-extrabold tracking-widest uppercase">
            PERINGATAN!
          </h2>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Tutup peringatan"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md flex items-center justify-center hover:bg-black/15 transition-colors cursor-pointer"
            style={{ color: contrastText }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug break-words">
            Perhatikan deadline{' '}
            <span
              className="font-extrabold px-1.5 py-0.5 rounded"
              style={{
                color: safeColor,
                backgroundColor: softTint,
              }}
            >
              {sectionName}
            </span>
            ! Tolong dikerjakan sekarang!
          </p>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 px-3 py-2 text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5">
            <div className="font-semibold text-slate-800 dark:text-slate-100 break-words">
              {projectTitle}
            </div>
            {isPreview && recipientLabel ? (
              <div className="text-[10.5px] text-slate-500 dark:text-slate-400">
                Peringatan dikirim ke <span className="font-semibold">{recipientLabel}</span>
              </div>
            ) : senderName ? (
              <div className="text-[10.5px] text-slate-500 dark:text-slate-400">
                Dari: <span className="font-semibold">{senderName}</span>
              </div>
            ) : null}
          </div>

          <div className="pt-1 flex justify-center">
            <button
              type="button"
              onClick={onDismiss}
              className="h-9 px-5 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90 cursor-pointer"
              style={{
                backgroundColor: safeColor,
                color: contrastText,
              }}
            >
              <Check className="w-3.5 h-3.5" />
              <span>{isPreview ? 'Tutup' : 'OK, Kerjakan'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
