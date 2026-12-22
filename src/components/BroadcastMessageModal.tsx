import { useState } from 'react';
import { Megaphone, Send, X } from 'lucide-react';

interface BroadcastMessageModalProps {
  onPublish: (text: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  onClose: () => void;
}

export function BroadcastMessageModal({
  onPublish,
  onClose,
}: BroadcastMessageModalProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [isSending, setIsSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = text.trim();
    if (!cleaned) {
      setError('Masukkan pesan pengumuman terlebih dahulu.');
      return;
    }

    setError('');
    setIsSending(true);
    const res = await onPublish(cleaned);
    setIsSending(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Siarkan Pesan Running Text"
      className="fixed inset-0 z-[75] flex items-center justify-center bg-black/50 backdrop-blur-[1px] p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div
          className="px-4 py-3 flex items-center justify-between gap-2"
          style={{
            backgroundColor: 'var(--theme-accent)',
            color: 'var(--theme-accent-contrast)',
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Megaphone className="w-4 h-4 shrink-0" />
            <h2 className="font-display text-sm font-bold tracking-wide truncate">
              Siarkan Running Text (1 Menit)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-black/15 transition-colors cursor-pointer shrink-0"
            style={{ color: 'var(--theme-accent-contrast)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-4 space-y-3">
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Pesan ini akan tampil sebagai running text untuk <span className="font-semibold">semua pengguna</span> (termasuk Admin) selama <span className="font-semibold">1 menit</span>, lalu otomatis kembali ke running text normal.
          </p>

          <div className="space-y-1">
            <label
              htmlFor="broadcast-message-input"
              className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200"
            >
              Isi Pesan
            </label>
            <textarea
              id="broadcast-message-input"
              rows={3}
              maxLength={240}
              autoFocus
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (error) setError('');
              }}
              placeholder="Contoh: Rapat singkat pukul 14.00 WIB di ruang meeting utama."
              className="w-full p-2.5 text-xs md:text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1"
            />
            <div className="flex items-center justify-between text-[10px] text-slate-400">
              <span>Tampil untuk semua akun selama 60 detik</span>
              <span className="font-mono-tabular">{text.length}/240</span>
            </div>
          </div>

          {error && (
            <p className="text-[11px] font-medium text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSending}
              className="h-8 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-opacity hover:opacity-90 disabled:opacity-60 cursor-pointer"
              style={{
                backgroundColor: 'var(--theme-accent)',
                color: 'var(--theme-accent-contrast)',
              }}
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSending ? 'Menyiarkan...' : 'Siarkan (1 Menit)'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
