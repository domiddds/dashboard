import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, RefreshCw, ShieldCheck, Trash2, X } from 'lucide-react';
import {
  deleteOtpRequestForAdmin,
  fetchActiveOtpRequestsForAdmin,
  type MemberOtpEntry,
} from '../utils/otpStore';

interface MemberVerificationModalProps {
  onClose: () => void;
}

function formatRemaining(ms: number): string {
  const secs = Math.max(0, Math.ceil(ms / 1000));
  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function MemberVerificationModal({ onClose }: MemberVerificationModalProps) {
  const [entries, setEntries] = useState<MemberOtpEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadEntries = useCallback(async () => {
    const list = await fetchActiveOtpRequestsForAdmin();
    setEntries(list);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    void loadEntries();
    const pollId = window.setInterval(() => {
      void loadEntries();
    }, 2000);
    const tickId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => {
      window.clearInterval(pollId);
      window.clearInterval(tickId);
    };
  }, [loadEntries]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [onClose]);

  const activeEntries = entries.filter((entry) => entry.expiresAt > nowMs);

  const handleCopy = async (entry: MemberOtpEntry) => {
    try {
      await navigator.clipboard.writeText(entry.code);
      setCopiedId(entry.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === entry.id ? null : prev));
      }, 1500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleRemove = async (id: string) => {
    await deleteOtpRequestForAdmin(id);
    setEntries((prev) => prev.filter((item) => item.id !== id));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Verifikasi Anggota"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3"
    >
      <div
        className="w-full max-w-md max-h-[85dvh] flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        style={{ borderTop: '3px solid var(--theme-accent)' }}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck
              className="w-4 h-4 shrink-0"
              style={{ color: 'var(--theme-accent-text)' }}
            />
            <div className="min-w-0">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                Verifikasi Anggota
              </h2>
              <p className="text-[10.5px] text-slate-500 dark:text-slate-400">
                Kode OTP berlaku 1 menit sejak diminta oleh anggota.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void loadEntries()}
              aria-label="Muat ulang daftar OTP"
              title="Muat ulang"
              className="h-7 w-7 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="h-7 w-7 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Table Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3">
          {isLoading ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              Memuat permintaan OTP...
            </div>
          ) : activeEntries.length === 0 ? (
            <div className="py-10 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
              Belum ada permintaan OTP aktif saat ini.
            </div>
          ) : (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 dark:bg-slate-950/60 text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2 px-3">Nama Anggota</th>
                    <th className="py-2 px-3 text-right">OTP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {activeEntries.map((entry) => {
                    const remainingMs = entry.expiresAt - nowMs;
                    const isUrgent = remainingMs <= 15_000;
                    return (
                      <tr
                        key={entry.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="py-2.5 px-3 align-middle">
                          <div className="font-semibold text-slate-900 dark:text-slate-100 break-words">
                            {entry.memberName}
                          </div>
                          <div
                            className={`text-[10px] font-orbitron mt-0.5 ${
                              isUrgent
                                ? 'text-red-600 dark:text-red-400 font-bold'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {formatRemaining(remainingMs)}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 align-middle text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <span
                              className="font-orbitron text-sm font-bold tracking-[0.2em] px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                              style={{ color: 'var(--theme-accent-text)' }}
                            >
                              {entry.code}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopy(entry)}
                              aria-label={`Salin OTP ${entry.memberName}`}
                              title="Salin OTP"
                              className="h-7 w-7 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                              {copiedId === entry.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleRemove(entry.id)}
                              aria-label={`Hapus OTP ${entry.memberName}`}
                              title="Hapus"
                              className="h-7 w-7 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-red-50 dark:hover:bg-red-950/40 text-slate-500 hover:text-red-600 inline-flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
