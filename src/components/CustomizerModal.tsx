import { useEffect, useState } from 'react';
import { Plus, RotateCcw, Trash2, Upload, X } from 'lucide-react';
import { DEFAULT_RESERVED_DATA, type DashboardReservedData } from '../data/reservedData';
import {
  COMPANY_NAME_TOO_LONG_WARNING,
  isCompanyNameTooLong,
} from '../utils/profileFormat';
import { DAILY_MESSAGE_SLOTS, type CustomHoliday } from '../utils/runningTextSchedule';
import { DrumDatePicker } from './DrumDatePicker';

export type CustomizerTab = 'profile' | 'ongoing' | 'marquee';

interface CustomizerModalProps {
  initialTab: CustomizerTab;
  data: DashboardReservedData;
  isAdmin?: boolean;
  globalHolidays?: CustomHoliday[];
  onSaveGlobalHolidays?: (holidays: CustomHoliday[]) => void;
  onSave: (updated: DashboardReservedData) => void;
  onClose: () => void;
}

const SECTION_TITLES: Record<CustomizerTab, string> = {
  profile: 'Profile',
  ongoing: 'Sedang Berlangsung',
  marquee: 'Running Text',
};

interface HolidayRowDraft {
  id: string;
  dateDdMmYyyy: string; // dd-mm-yyyy for DrumDatePicker
  name: string;
}

function isoToDdMmYyyy(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return '';
  return `${match[3]}-${match[2]}-${match[1]}`;
}

function ddMmYyyyToIso(val: string): string {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(val.trim());
  if (!match) return '';
  return `${match[3]}-${match[2]}-${match[1]}`;
}

function buildInitialDailyMessages(
  existing?: Record<string, string>
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const slot of DAILY_MESSAGE_SLOTS) {
    const saved = existing?.[slot.key];
    result[slot.key] = saved && saved.trim() ? saved : slot.defaultMessage;
  }
  return result;
}

export function CustomizerModal({
  initialTab,
  data,
  isAdmin = false,
  globalHolidays = [],
  onSaveGlobalHolidays,
  onSave,
  onClose,
}: CustomizerModalProps) {
  const [profile, setProfile] = useState(data.profile);
  const [ongoing, setOngoing] = useState(data.ongoing);
  const [dailyMessages, setDailyMessages] = useState<Record<string, string>>(() =>
    buildInitialDailyMessages(data.dailyMessages)
  );
  const [holidayRows, setHolidayRows] = useState<HolidayRowDraft[]>(() => {
    const initialList = isAdmin && globalHolidays.length > 0 ? globalHolidays : data.customHolidays;
    if (initialList.length > 0) {
      return initialList.map((h, idx) => ({
        id: `hol-${idx}-${h.date}`,
        dateDdMmYyyy: isoToDdMmYyyy(h.date),
        name: h.name,
      }));
    }
    return [{ id: `hol-empty-${Date.now()}`, dateDdMmYyyy: '', name: '' }];
  });

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const openPicker = document.querySelector(
          '[role="dialog"] button[aria-expanded="true"][aria-label="Pilih tanggal libur"]'
        );
        if (openPicker) return;
        onClose();
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [onClose]);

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

  const handleAddHolidayRow = () => {
    setHolidayRows((prev) => [
      ...prev,
      { id: `hol-${Date.now()}-${prev.length}`, dateDdMmYyyy: '', name: '' },
    ]);
  };

  const handleUpdateHolidayRow = (
    id: string,
    updates: Partial<Pick<HolidayRowDraft, 'dateDdMmYyyy' | 'name'>>
  ) => {
    setHolidayRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...updates } : row))
    );
  };

  const handleDeleteHolidayRow = (id: string) => {
    setHolidayRows((prev) => {
      const next = prev.filter((row) => row.id !== id);
      return next.length > 0
        ? next
        : [{ id: `hol-empty-${Date.now()}`, dateDdMmYyyy: '', name: '' }];
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    if (initialTab === 'profile') {
      if (isCompanyNameTooLong(profile.companyName)) {
        return;
      }
      onSave({ ...data, profile });
    } else if (initialTab === 'ongoing') {
      onSave({ ...data, ongoing });
    } else if (initialTab === 'marquee') {
      const cleanedDaily: Record<string, string> = {};
      for (const slot of DAILY_MESSAGE_SLOTS) {
        const val = (dailyMessages[slot.key] ?? '').trim();
        if (val && val !== slot.defaultMessage) {
          cleanedDaily[slot.key] = val;
        }
      }

      const parsedHolidays = holidayRows
        .map((row) => ({
          date: ddMmYyyyToIso(row.dateDdMmYyyy),
          name: row.name.trim(),
        }))
        .filter((h) => h.date && h.name);

      if (isAdmin && onSaveGlobalHolidays) {
        onSaveGlobalHolidays(parsedHolidays);
      }
      onSave({
        ...data,
        useAutoRunningText: true,
        dailyMessages: cleanedDaily,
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
      if (isAdmin && onSaveGlobalHolidays) {
        onSaveGlobalHolidays([]);
      }
      onSave({
        ...data,
        useAutoRunningText: true,
        runningTexts: [],
        dailyMessages: {},
        customHolidays: [],
      });
    }
    onClose();
  };

  const title = SECTION_TITLES[initialTab];
  const isMarqueeTab = initialTab === 'marquee';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/50 p-3 sm:p-4 overflow-y-auto"
    >
      <div
        className={`w-full my-auto ${
          isMarqueeTab
            ? 'max-w-5xl max-h-[85dvh] flex flex-col'
            : 'max-w-lg max-h-[85dvh] flex flex-col'
        } rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden`}
      >
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <form
          onSubmit={handleSave}
          className={`p-3.5 sm:p-4 overflow-y-auto ${
            isMarqueeTab ? 'flex flex-col flex-1 min-h-0 gap-3' : 'space-y-3'
          }`}
        >
          {initialTab === 'profile' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Nama Perusahaan
                <input
                  type="text"
                  value={profile.companyName}
                  onChange={(e) => setProfile({ ...profile, companyName: e.target.value })}
                  className={`mt-1 w-full h-8 px-2.5 text-xs rounded-md border bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 ${
                    isCompanyNameTooLong(profile.companyName)
                      ? 'border-red-400 dark:border-red-600'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                />
                {isCompanyNameTooLong(profile.companyName) && (
                  <span className="mt-1 block text-[10.5px] font-medium text-red-600 dark:text-red-400">
                    {COMPANY_NAME_TOO_LONG_WARNING}
                  </span>
                )}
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

          {isMarqueeTab && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 flex-1 min-h-0 overflow-hidden">
              {/* Left Column: Pesan Harian */}
              <div className="flex flex-col min-h-0 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden bg-slate-50/50 dark:bg-slate-950/40">
                <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
                  <h3
                    className="font-display text-xs font-bold tracking-wider uppercase"
                    style={{ color: 'var(--theme-accent)' }}
                  >
                    Pesan Harian
                  </h3>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                    Gunakan <span className="font-mono-tabular font-semibold">&lt;kata&gt;</span> untuk memberi warna tema (contoh: <span className="font-mono-tabular">&lt;sejam&gt;</span>, <span className="font-mono-tabular">&lt;2 jam&gt;</span>).
                  </p>
                </div>
                <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5 max-h-[58vh]">
                  {DAILY_MESSAGE_SLOTS.map((slot) => (
                    <label
                      key={slot.key}
                      className="block rounded-md border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        <span>{slot.label}</span>
                        {slot.hasCountdown && (
                          <span className="font-mono-tabular text-[10px] font-medium text-slate-400">
                            {'{menit}'}
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        value={dailyMessages[slot.key] ?? ''}
                        onChange={(e) =>
                          setDailyMessages((prev) => ({
                            ...prev,
                            [slot.key]: e.target.value,
                          }))
                        }
                        placeholder={slot.defaultMessage}
                        className="mt-1.5 w-full h-8 px-2.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* Right Column: Daftar Hari Libur */}
              <div className="flex flex-col min-h-0 border border-slate-200 dark:border-slate-800 rounded-lg overflow-visible bg-slate-50/50 dark:bg-slate-950/40">
                <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-t-lg flex items-center justify-between gap-2 shrink-0">
                  <div className="min-w-0">
                    <h3
                      className="font-display text-xs font-bold tracking-wider uppercase"
                      style={{ color: 'var(--theme-accent)' }}
                    >
                      Daftar Hari Libur
                    </h3>
                    {isAdmin && (
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
                        Otomatis berlaku untuk semua Anggota
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleAddHolidayRow}
                    className="h-6 px-2 rounded text-[11px] font-semibold inline-flex items-center gap-1 transition-opacity hover:opacity-90 cursor-pointer shrink-0"
                    style={{
                      backgroundColor: 'var(--theme-accent)',
                      color: 'var(--theme-accent-contrast)',
                    }}
                  >
                    <Plus className="w-3 h-3" />
                    <span>Tambah</span>
                  </button>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto p-3 pb-28 space-y-2 max-h-[58vh]">
                  {!isAdmin && globalHolidays.length > 0 && (
                    <div className="mb-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-900/70 p-2.5 space-y-1.5">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Hari Libur dari Admin (Otomatis)
                      </div>
                      <ul className="space-y-1">
                        {globalHolidays.map((h, i) => (
                          <li
                            key={`${h.date}-${i}`}
                            className="flex items-center justify-between gap-2 text-[11px] text-slate-700 dark:text-slate-200"
                          >
                            <span className="font-medium truncate">{h.name}</span>
                            <span className="font-mono-tabular text-[10.5px] text-slate-500 dark:text-slate-400 shrink-0">
                              {isoToDdMmYyyy(h.date) || h.date}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="grid grid-cols-[126px_minmax(0,1fr)_28px] gap-2 px-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <div>Tanggal</div>
                    <div>{isAdmin ? 'Nama Hari Libur' : 'Hari Libur Tambahan Saya'}</div>
                    <div aria-label="Hapus" />
                  </div>

                  {holidayRows.map((row) => (
                    <div
                      key={row.id}
                      className="grid grid-cols-[126px_minmax(0,1fr)_28px] gap-2 items-center rounded-md border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-2"
                    >
                      <div className="shrink-0">
                        <DrumDatePicker
                          value={row.dateDdMmYyyy}
                          onChange={(nextDate) =>
                            handleUpdateHolidayRow(row.id, {
                              dateDdMmYyyy: nextDate,
                            })
                          }
                          align="left"
                          ariaLabel="Pilih tanggal libur"
                        />
                      </div>

                      <input
                        type="text"
                        value={row.name}
                        onChange={(e) =>
                          handleUpdateHolidayRow(row.id, { name: e.target.value })
                        }
                        placeholder="Hari Raya Paskah"
                        aria-label="Nama hari libur"
                        className="w-full h-8 px-2.5 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                      />

                      <button
                        type="button"
                        onClick={() => handleDeleteHolidayRow(row.id)}
                        title="Hapus hari libur"
                        aria-label="Hapus hari libur"
                        className="h-7 w-7 rounded border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-800 inline-flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
            <button
              type="button"
              onClick={handleResetSection}
              className="h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Default</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="submit"
                disabled={initialTab === 'profile' && isCompanyNameTooLong(profile.companyName)}
                className="h-8 px-4 rounded-md text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
