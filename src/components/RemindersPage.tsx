import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BellRing,
  CheckCircle2,
  Clock,
  Menu,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { ReminderItem } from '../data/reservedData';
import { getWibTimeParts } from '../utils/runningTextSchedule';
import { DrumDatePicker } from './DrumDatePicker';

interface RemindersPageProps {
  reminders: ReminderItem[];
  isAdmin?: boolean;
  onBack: () => void;
  onOpenMenu: () => void;
  onAddReminder: (reminder: Omit<ReminderItem, 'id' | 'createdAt'>) => void;
  onDeleteReminder: (id: string) => void;
  onReactivateReminder: (id: string) => void;
}

const ITEM_HEIGHT = 28;

interface TimeDrumColumnProps {
  items: number[];
  selected: number;
  onSelect: (val: number) => void;
  label: string;
}

function TimeDrumColumn({ items, selected, onSelect, label }: TimeDrumColumnProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const isProgRef = useRef(false);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const idx = items.indexOf(selected);
    if (idx >= 0) {
      isProgRef.current = true;
      el.scrollTo({ top: idx * ITEM_HEIGHT, behavior: 'auto' });
      window.setTimeout(() => {
        isProgRef.current = false;
      }, 60);
    }
  }, [items, selected]);

  const handleScroll = () => {
    if (isProgRef.current) return;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      const el = listRef.current;
      if (!el) return;
      const idx = Math.round(el.scrollTop / ITEM_HEIGHT);
      const clamped = Math.max(0, Math.min(items.length - 1, idx));
      const val = items[clamped];
      if (val !== undefined) onSelect(val);
      el.scrollTo({ top: clamped * ITEM_HEIGHT, behavior: 'smooth' });
    }, 80);
  };

  return (
    <div className="flex flex-col items-center gap-0.5">
      <span className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </span>
      <div className="relative h-[84px] w-11 overflow-hidden rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 right-0 top-[28px] h-[28px] border-y"
          style={{
            backgroundColor: 'var(--theme-accent-soft)',
            borderColor: 'var(--theme-accent-border)',
          }}
        />
        <div
          ref={listRef}
          onScroll={handleScroll}
          className="h-full overflow-y-auto snap-y snap-mandatory py-[28px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item) => {
            const active = item === selected;
            return (
              <button
                key={item}
                type="button"
                onClick={() => {
                  onSelect(item);
                  const idx = items.indexOf(item);
                  listRef.current?.scrollTo({
                    top: idx * ITEM_HEIGHT,
                    behavior: 'smooth',
                  });
                }}
                className={`w-full h-[28px] snap-center flex items-center justify-center font-orbitron text-xs transition-colors cursor-pointer ${
                  active
                    ? 'font-bold text-slate-950 dark:text-white'
                    : 'text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
              >
                {String(item).padStart(2, '0')}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function getDefaultWibDateAndTime(): { date: string; hour: number; minute: number } {
  const parts = getWibTimeParts(new Date());
  const [y, m, d] = parts.dateKey.split('-');
  const hour = parts.hour;
  const minute = parts.minute;
  return {
    date: `${d}-${m}-${y}`,
    hour,
    minute,
  };
}

export function RemindersPage({
  reminders,
  isAdmin = false,
  onBack,
  onOpenMenu,
  onAddReminder,
  onDeleteReminder,
  onReactivateReminder,
}: RemindersPageProps) {
  const initial = useMemo(() => getDefaultWibDateAndTime(), []);
  const [date, setDate] = useState(initial.date);
  const [hour, setHour] = useState(initial.hour);
  const [minute, setMinute] = useState(initial.minute);
  const [isTimeOpen, setIsTimeOpen] = useState(false);
  const [eventText, setEventText] = useState('');
  const [formError, setFormError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const timeWrapperRef = useRef<HTMLDivElement | null>(null);

  const hours = useMemo(() => Array.from({ length: 24 }, (_, i) => i), []);
  const minutes = useMemo(() => Array.from({ length: 60 }, (_, i) => i), []);

  useEffect(() => {
    if (!isTimeOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (timeWrapperRef.current && !timeWrapperRef.current.contains(e.target as Node)) {
        setIsTimeOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsTimeOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isTimeOpen]);

  const formattedTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

  const sortedReminders = useMemo(() => {
    const toKey = (r: ReminderItem) => {
      const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(r.date);
      const iso = m ? `${m[3]}-${m[2]}-${m[1]}` : r.date;
      return `${iso} ${r.time}`;
    };
    return [...reminders].sort((a, b) => {
      if (Boolean(a.stopped) !== Boolean(b.stopped)) return a.stopped ? 1 : -1;
      return toKey(a).localeCompare(toKey(b));
    });
  }, [reminders]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSuccessMsg('');

    if (!date.trim()) {
      setFormError('Pilih tanggal pengingat terlebih dahulu.');
      return;
    }
    if (!eventText.trim()) {
      setFormError('Isi informasi/kegiatan pengingat terlebih dahulu.');
      return;
    }

    onAddReminder({
      date: date.trim(),
      time: formattedTime,
      event: eventText.trim(),
      stopped: false,
      snoozedCount: 0,
      isGlobal: isAdmin,
    });

    setEventText('');
    setIsTimeOpen(false);
    setSuccessMsg(
      isAdmin
        ? `Pengingat dijadwalkan untuk semua Anggota pada ${date} pukul ${formattedTime} WIB.`
        : `Pengingat dijadwalkan pada ${date} pukul ${formattedTime} WIB.`
    );
  };

  return (
    <div
      className="flex-1 min-h-0 flex flex-col bg-slate-50 dark:bg-slate-950 overflow-hidden"
      style={{ borderTop: '3px solid var(--theme-accent)' }}
    >
      {/* Header */}
      <header className="px-3 md:px-6 py-2.5 md:py-3 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Kembali ke Dashboard"
            title="Kembali (Esc)"
            className="h-8 w-8 px-0 lg:w-auto lg:px-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Kembali</span>
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-sm md:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
              PENGINGAT
            </h1>
            <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
              Jadwalkan alarm pengingat real-time (WIB / GMT+7)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Buka menu"
          title="Menu"
          className="h-8 w-8 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 inline-flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
        >
          <Menu className="w-4 h-4" />
        </button>
      </header>

      {/* Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 md:p-6">
        <div className="max-w-3xl mx-auto space-y-5">
          {/* Form */}
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 md:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap pb-2.5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <BellRing className="w-4 h-4" style={{ color: 'var(--theme-accent-text)' }} />
                <h2 className="font-display text-xs md:text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                  Tambah Pengingat Baru
                </h2>
              </div>
              {isAdmin && (
                <span
                  className="text-[10px] font-semibold px-2 py-0.5 rounded"
                  style={{
                    backgroundColor: 'var(--theme-accent-soft)',
                    color: 'var(--theme-accent-text)',
                  }}
                >
                  Otomatis tampil di semua Anggota
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[auto_auto_minmax(0,1fr)] gap-3 items-end">
              {/* Date Drum Scroll (dd-mm-yyyy) */}
              <div className="flex flex-col gap-1">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Date (ddmmyyyy)
                </label>
                <DrumDatePicker
                  value={date}
                  onChange={setDate}
                  ariaLabel="Pilih tanggal pengingat"
                />
              </div>

              {/* Time Drum Scroll (hhmm) */}
              <div ref={timeWrapperRef} className="relative flex flex-col gap-1">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Time (hhmm)
                </label>
                <button
                  type="button"
                  onClick={() => setIsTimeOpen((prev) => !prev)}
                  aria-expanded={isTimeOpen}
                  aria-label="Pilih waktu pengingat"
                  className="h-8 px-2.5 gap-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-400 dark:hover:border-slate-500 inline-flex items-center font-orbitron text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="font-semibold">{formattedTime}</span>
                  <span className="text-[9.5px] font-sans text-slate-400">WIB</span>
                </button>

                {isTimeOpen && (
                  <div className="absolute z-50 top-[calc(100%+4px)] left-0 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl">
                    <div className="flex items-center gap-2">
                      <TimeDrumColumn
                        label="Jam"
                        items={hours}
                        selected={hour}
                        onSelect={setHour}
                      />
                      <span className="font-orbitron text-sm font-bold text-slate-400 pt-4">:</span>
                      <TimeDrumColumn
                        label="Menit"
                        items={minutes}
                        selected={minute}
                        onSelect={setMinute}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Event input */}
              <div className="flex flex-col gap-1 min-w-0">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Event
                </label>
                <input
                  type="text"
                  value={eventText}
                  onChange={(e) => {
                    setEventText(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder="Contoh: Follow up klien PT Nusantara..."
                  className="h-8 w-full px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                />
              </div>
            </div>

            {formError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{formError}</p>
            )}
            {successMsg && (
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                {successMsg}
              </p>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                className="h-8 px-4 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--theme-accent)',
                  color: 'var(--theme-accent-contrast)',
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Simpan Pengingat</span>
              </button>
            </div>
          </form>

          {/* Reminder List */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bell className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent-text)' }} />
                <h2 className="font-display text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                  Daftar Pengingat ({reminders.length})
                </h2>
              </div>
            </div>

            {sortedReminders.length === 0 ? (
              <div className="py-10 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
                Belum ada pengingat yang dijadwalkan.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {sortedReminders.map((item) => (
                  <li
                    key={item.id}
                    className={`px-4 py-3 flex items-center justify-between gap-3 ${
                      item.stopped ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className="font-orbitron text-[11px] font-bold px-2 py-0.5 rounded"
                          style={
                            item.stopped
                              ? undefined
                              : {
                                  backgroundColor: 'var(--theme-accent-soft)',
                                  color: 'var(--theme-accent-text)',
                                }
                          }
                        >
                          {item.date} · {item.time} WIB
                        </span>
                        {item.stopped ? (
                          <span className="text-[10px] font-semibold uppercase text-slate-400">
                            Selesai
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold uppercase text-emerald-600 dark:text-emerald-400">
                            Aktif
                          </span>
                        )}
                        {item.isGlobal && (
                          <span
                            className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded"
                            style={{
                              backgroundColor: 'var(--theme-accent-soft)',
                              color: 'var(--theme-accent-text)',
                            }}
                          >
                            Semua Anggota
                          </span>
                        )}
                        {(item.snoozedCount ?? 0) > 0 && (
                          <span className="text-[10px] text-amber-600 dark:text-amber-400">
                            (Snooze {item.snoozedCount}x)
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-medium text-slate-900 dark:text-slate-100 mt-1 break-words">
                        {item.event}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {item.stopped && (
                        <button
                          type="button"
                          onClick={() => onReactivateReminder(item.id)}
                          title="Aktifkan kembali"
                          aria-label={`Aktifkan kembali ${item.event}`}
                          className="h-7 w-7 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {(!item.isGlobal || isAdmin) && (
                        <button
                          type="button"
                          onClick={() => onDeleteReminder(item.id)}
                          title="Hapus pengingat"
                          aria-label={`Hapus ${item.event}`}
                          className="h-7 w-7 rounded border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-800 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
