import { useState } from 'react';
import { RotateCcw, Upload, X } from 'lucide-react';
import { DEFAULT_RESERVED_DATA, type DashboardReservedData } from '../data/reservedData';

export type CustomizerTab = 'profile' | 'ongoing' | 'marquee';

interface CustomizerModalProps {
  initialTab: CustomizerTab;
  data: DashboardReservedData;
  onSave: (updated: DashboardReservedData) => void;
  onClose: () => void;
}

const SECTION_TITLES: Record<CustomizerTab, string> = {
  profile: 'Profile',
  ongoing: 'Sedang Berlangsung',
  marquee: 'Running Text',
};

export function CustomizerModal({
  initialTab,
  data,
  onSave,
  onClose,
}: CustomizerModalProps) {
  const [profile, setProfile] = useState(data.profile);
  const [ongoing, setOngoing] = useState(data.ongoing);
  const [useAutoRunningText, setUseAutoRunningText] = useState(data.useAutoRunningText);
  const [marqueeLines, setMarqueeLines] = useState(data.runningTexts.join('\n'));
  const [holidayLines, setHolidayLines] = useState(
    data.customHolidays.map((h) => `${h.date} | ${h.name}`).join('\n')
  );

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;

      const img = new Image();
      img.onload = () => {
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          setProfile((prev) => ({
            ...prev,
            avatarUrl: canvas.toDataURL('image/jpeg', 0.85),
          }));
        } else {
          setProfile((prev) => ({ ...prev, avatarUrl: result }));
        }
      };
      img.onerror = () => {
        setProfile((prev) => ({ ...prev, avatarUrl: result }));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    if (initialTab === 'profile') {
      onSave({ ...data, profile });
    } else if (initialTab === 'ongoing') {
      onSave({ ...data, ongoing });
    } else if (initialTab === 'marquee') {
      const cleanedLines = marqueeLines
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const parsedHolidays = holidayLines
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const [datePart, ...nameParts] = line.split('|');
          return {
            date: (datePart ?? '').trim(),
            name: nameParts.join('|').trim() || 'Libur Nasional',
          };
        })
        .filter((h) => /^\d{4}-\d{2}-\d{2}$/.test(h.date));

      onSave({
        ...data,
        useAutoRunningText,
        runningTexts: cleanedLines,
        customHolidays: parsedHolidays,
      });
    }
    onClose();
  };

  const handleResetSection = () => {
    if (initialTab === 'profile') {
      onSave({ ...data, profile: DEFAULT_RESERVED_DATA.profile });
    } else if (initialTab === 'ongoing') {
      onSave({ ...data, ongoing: DEFAULT_RESERVED_DATA.ongoing });
    } else if (initialTab === 'marquee') {
      onSave({
        ...data,
        useAutoRunningText: DEFAULT_RESERVED_DATA.useAutoRunningText,
        runningTexts: DEFAULT_RESERVED_DATA.runningTexts,
        customHolidays: DEFAULT_RESERVED_DATA.customHolidays,
      });
    }
    onClose();
  };

  const title = SECTION_TITLES[initialTab];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-8 h-8 rounded-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          {initialTab === 'profile' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Nama Perusahaan
                <input
                  type="text"
                  value={profile.companyName}
                  onChange={(e) => setProfile({ ...profile, companyName: e.target.value })}
                  className="mt-1 w-full h-9 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Nama Lengkap
                <input
                  type="text"
                  value={profile.name}
                  onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  className="mt-1 w-full h-9 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Jabatan
                <input
                  type="text"
                  value={profile.role}
                  onChange={(e) => setProfile({ ...profile, role: e.target.value })}
                  className="mt-1 w-full h-9 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </label>
              <div className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                <span>Foto Profil</span>
                <div className="mt-1 flex items-center gap-2.5 h-9 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                  {profile.avatarUrl && (
                    <img
                      src={profile.avatarUrl}
                      alt={profile.name}
                      className="w-6 h-6 rounded object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                    />
                  )}
                  <label className="flex-1 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer hover:text-slate-900 dark:hover:text-white truncate">
                    <Upload className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Unggah dari perangkat...</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 sm:col-span-2">
                Link Folder Synology
                <input
                  type="text"
                  value={profile.synologyUrl ?? ''}
                  onChange={(e) => setProfile({ ...profile, synologyUrl: e.target.value })}
                  placeholder="https://..."
                  className="mt-1 w-full h-9 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 sm:col-span-2">
                Sales (pisahkan dengan ;)
                <input
                  type="text"
                  value={profile.salesList ?? ''}
                  onChange={(e) => setProfile({ ...profile, salesList: e.target.value })}
                  placeholder="Contoh: Budi; Andi; Siti"
                  className="mt-1 w-full h-9 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>
          )}

          {initialTab === 'ongoing' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 sm:col-span-2">
                Judul Aktivitas Sedang Berlangsung
                <input
                  type="text"
                  value={ongoing.title}
                  onChange={(e) => setOngoing({ ...ongoing, title: e.target.value })}
                  className="mt-1 w-full h-9 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Kode Proyek
                <input
                  type="text"
                  value={ongoing.projectCode}
                  onChange={(e) => setOngoing({ ...ongoing, projectCode: e.target.value })}
                  className="mt-1 w-full h-9 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-tabular"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Penanggung Jawab
                <input
                  type="text"
                  value={ongoing.assignee}
                  onChange={(e) => setOngoing({ ...ongoing, assignee: e.target.value })}
                  className="mt-1 w-full h-9 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 sm:col-span-2">
                Rentang Waktu (WIB)
                <input
                  type="text"
                  value={ongoing.scheduleWindow}
                  onChange={(e) => setOngoing({ ...ongoing, scheduleWindow: e.target.value })}
                  className="mt-1 w-full h-9 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono-tabular"
                />
              </label>
            </div>
          )}

          {initialTab === 'marquee' && (
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useAutoRunningText}
                  onChange={(e) => setUseAutoRunningText(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-700"
                />
                <span>Aktifkan pesan otomatis sesuai jadwal WIB & hari libur</span>
              </label>

              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Teks Tambahan / Kustom (opsional, 1 baris per pengumuman)
                <textarea
                  rows={3}
                  value={marqueeLines}
                  onChange={(e) => setMarqueeLines(e.target.value)}
                  placeholder="Kosongkan untuk hanya menampilkan pesan jadwal otomatis..."
                  className="mt-1 w-full p-3 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Hari Libur / Tanggal Merah Tambahan (YYYY-MM-DD | Nama Hari)
                <textarea
                  rows={2}
                  value={holidayLines}
                  onChange={(e) => setHolidayLines(e.target.value)}
                  placeholder="Contoh: 2026-12-26 | Cuti Bersama Natal"
                  className="mt-1 w-full p-3 text-xs font-mono-tabular rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>
          )}

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleResetSection}
              className="h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Default</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Tutup
              </button>
              <button
                type="submit"
                className="h-8 px-4 rounded-md text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--theme-accent)',
                  color: 'var(--theme-accent-contrast)',
                }}
              >
                Simpan Perubahan
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
