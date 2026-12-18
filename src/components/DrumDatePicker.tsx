import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar } from 'lucide-react';

interface DrumDatePickerProps {
  value: string; // dd-mm-yyyy or ''
  onChange: (nextValue: string) => void;
  placeholder?: string;
  align?: 'left' | 'right';
  ariaLabel?: string;
  compact?: boolean;
}

const ITEM_HEIGHT = 28;

function getDaysInMonth(month: number, year: number): number {
  return new Date(year, month, 0).getDate();
}

function parseDdMmYyyy(val: string): { day: number; month: number; year: number } | null {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(val.trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { day, month, year };
}

function formatDdMmYyyy(day: number, month: number, year: number): string {
  return `${String(day).padStart(2, '0')}-${String(month).padStart(2, '0')}-${year}`;
}

interface DrumColumnProps {
  items: number[];
  selected: number;
  onSelect: (val: number) => void;
  formatItem?: (val: number) => string;
  widthClass?: string;
}

function DrumColumn({
  items,
  selected,
  onSelect,
  formatItem = (v) => String(v).padStart(2, '0'),
  widthClass = 'w-10',
}: DrumColumnProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const scrollTimerRef = useRef<number | null>(null);
  const isProgrammaticRef = useRef(false);

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const idx = items.indexOf(selected);
    if (idx >= 0) {
      isProgrammaticRef.current = true;
      el.scrollTo({ top: idx * ITEM_HEIGHT, behavior: 'auto' });
      window.setTimeout(() => {
        isProgrammaticRef.current = false;
      }, 60);
    }
  }, [items, selected]);

  const handleScroll = () => {
    if (isProgrammaticRef.current) return;
    if (scrollTimerRef.current) {
      window.clearTimeout(scrollTimerRef.current);
    }
    scrollTimerRef.current = window.setTimeout(() => {
      const el = listRef.current;
      if (!el) return;
      const idx = Math.round(el.scrollTop / ITEM_HEIGHT);
      const clampedIdx = Math.max(0, Math.min(items.length - 1, idx));
      const targetVal = items[clampedIdx];
      if (targetVal !== undefined) {
        onSelect(targetVal);
      }
      el.scrollTo({ top: clampedIdx * ITEM_HEIGHT, behavior: 'smooth' });
    }, 80);
  };

  return (
    <div
      className={`relative h-[84px] ${widthClass} overflow-hidden rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950`}
    >
      {/* Center selection highlight band */}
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
          const isActive = item === selected;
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
              className={`w-full h-[28px] snap-center flex items-center justify-center font-mono-tabular text-xs transition-colors cursor-pointer ${
                isActive
                  ? 'font-bold text-slate-950 dark:text-white'
                  : 'text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              {formatItem(item)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function DrumDatePicker({
  value,
  onChange,
  placeholder = 'dd-mm-yyyy',
  align = 'left',
  ariaLabel = 'Pilih tanggal',
  compact = false,
}: DrumDatePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const todayWib = useMemo(() => {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).formatToParts(new Date());
    const lookup: Record<string, string> = {};
    for (const p of parts) lookup[p.type] = p.value;
    return {
      day: Number(lookup.day ?? '17'),
      month: Number(lookup.month ?? '12'),
      year: Number(lookup.year ?? '2026'),
    };
  }, []);

  const parsed = parseDdMmYyyy(value);
  const [draftDay, setDraftDay] = useState<number>(parsed?.day ?? todayWib.day);
  const [draftMonth, setDraftMonth] = useState<number>(parsed?.month ?? todayWib.month);
  const [draftYear, setDraftYear] = useState<number>(parsed?.year ?? todayWib.year);

  useEffect(() => {
    const next = parseDdMmYyyy(value);
    if (next) {
      setDraftDay(next.day);
      setDraftMonth(next.month);
      setDraftYear(next.year);
    }
  }, [value]);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isOpen]);

  const maxDay = getDaysInMonth(draftMonth, draftYear);
  const safeDay = Math.min(draftDay, maxDay);

  const days = useMemo(() => Array.from({ length: maxDay }, (_, i) => i + 1), [maxDay]);
  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => i + 1), []);
  const years = useMemo(() => Array.from({ length: 11 }, (_, i) => 2023 + i), []);

  const handleOpenToggle = () => {
    if (!isOpen) {
      if (wrapperRef.current) {
        const rect = wrapperRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        setOpenUpward(spaceBelow < 120 && rect.top > 120);
      }
      if (!value) {
        setDraftDay(todayWib.day);
        setDraftMonth(todayWib.month);
        setDraftYear(todayWib.year);
      }
    }
    setIsOpen((prev) => !prev);
  };

  const commitDate = (d: number, m: number, y: number) => {
    const clamped = Math.min(d, getDaysInMonth(m, y));
    setDraftDay(clamped);
    setDraftMonth(m);
    setDraftYear(y);
    onChange(formatDdMmYyyy(clamped, m, y));
  };

  return (
    <div ref={wrapperRef} className="relative inline-block">
      <button
        type="button"
        onClick={handleOpenToggle}
        aria-label={ariaLabel}
        aria-expanded={isOpen}
        className={`${
          compact ? 'h-6 px-2 gap-1.5 text-[11px]' : 'h-8 px-2.5 gap-2 text-xs'
        } rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-400 dark:hover:border-slate-500 inline-flex items-center font-mono-tabular text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap cursor-pointer`}
      >
        <Calendar
          className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-slate-400 shrink-0`}
        />
        <span className={value ? 'font-medium' : 'text-slate-400 dark:text-slate-500'}>
          {value || placeholder}
        </span>
      </button>

      {isOpen && (
        <div
          className={`absolute z-50 max-w-[calc(100vw-24px)] p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg ${
            openUpward ? 'bottom-[calc(100%+4px)]' : 'top-[calc(100%+4px)]'
          } ${align === 'right' ? 'right-0' : 'left-0'}`}
        >
          <div className="flex items-center gap-1.5">
            <DrumColumn
              items={days}
              selected={safeDay}
              widthClass="w-10"
              onSelect={(d) => commitDate(d, draftMonth, draftYear)}
            />
            <span className="font-mono-tabular text-xs text-slate-400">-</span>
            <DrumColumn
              items={months}
              selected={draftMonth}
              widthClass="w-10"
              onSelect={(m) => commitDate(safeDay, m, draftYear)}
            />
            <span className="font-mono-tabular text-xs text-slate-400">-</span>
            <DrumColumn
              items={years}
              selected={draftYear}
              widthClass="w-13"
              formatItem={(y) => String(y)}
              onSelect={(y) => commitDate(safeDay, draftMonth, y)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
