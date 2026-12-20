import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronDown, PieChart as PieChartIcon, TrendingUp } from 'lucide-react';
import type { ProjectItem } from '../data/reservedData';

export type ReportTimeframe = 'daily' | 'monthly' | 'yearly';

export interface GraphicReportRow {
  category: 'incoming' | 'finished';
  project: ProjectItem;
}

interface ReportGraphicsViewProps {
  rows: GraphicReportRow[];
  todayWibDateKey: string;
}

interface StageSlice {
  key: string;
  label: string;
  count: number;
  revisionCount?: number;
  color: string;
  description: string;
}

const MONTH_SHORT_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const YEAR_OPTIONS = [2025, 2026, 2027, 2028, 2029, 2030];
const DRUM_ITEM_HEIGHT = 28;

interface SingleDrumSelectProps {
  items: number[];
  selected: number;
  onSelect: (val: number) => void;
  formatItem: (val: number) => string;
  ariaLabel: string;
  buttonWidthClass?: string;
}

function SingleDrumSelect({
  items,
  selected,
  onSelect,
  formatItem,
  ariaLabel,
  buttonWidthClass = 'min-w-[54px]',
}: SingleDrumSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const isProgRef = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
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

  useEffect(() => {
    if (!isOpen) return;
    const el = listRef.current;
    if (!el) return;
    const idx = items.indexOf(selected);
    if (idx >= 0) {
      isProgRef.current = true;
      el.scrollTo({ top: idx * DRUM_ITEM_HEIGHT, behavior: 'auto' });
      window.setTimeout(() => {
        isProgRef.current = false;
      }, 60);
    }
  }, [isOpen, items, selected]);

  const handleScroll = () => {
    if (isProgRef.current) return;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      const el = listRef.current;
      if (!el) return;
      const idx = Math.round(el.scrollTop / DRUM_ITEM_HEIGHT);
      const clamped = Math.max(0, Math.min(items.length - 1, idx));
      const val = items[clamped];
      if (val !== undefined) onSelect(val);
      el.scrollTo({ top: clamped * DRUM_ITEM_HEIGHT, behavior: 'smooth' });
    }, 80);
  };

  return (
    <div ref={wrapRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-label={ariaLabel}
        aria-expanded={isOpen}
        className={`h-8 px-2.5 ${buttonWidthClass} rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:border-slate-400 dark:hover:border-slate-500 inline-flex items-center justify-between gap-1 text-xs font-orbitron font-semibold text-slate-900 dark:text-slate-100 cursor-pointer whitespace-nowrap`}
      >
        <span>{formatItem(selected)}</span>
        <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
      </button>

      {isOpen && (
        <div className="absolute z-50 top-[calc(100%+4px)] right-0 p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl">
          <div className="relative h-[84px] min-w-[60px] overflow-hidden rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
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
                        top: idx * DRUM_ITEM_HEIGHT,
                        behavior: 'smooth',
                      });
                      setIsOpen(false);
                    }}
                    className={`w-full h-[28px] px-2 snap-center flex items-center justify-center font-orbitron text-xs transition-colors cursor-pointer ${
                      active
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
        </div>
      )}
    </div>
  );
}

function extractDdMmYyyy(value: string | undefined): { day: number; month: number; year: number } | null {
  if (!value) return null;
  const trimmed = value.trim();
  const dmy = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/.exec(trimmed);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && year >= 2000) {
      return { day, month, year };
    }
  }
  const ymd = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/.exec(trimmed);
  if (ymd) {
    const year = Number(ymd[1]);
    const month = Number(ymd[2]);
    const day = Number(ymd[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31 && year >= 2000) {
      return { day, month, year };
    }
  }
  return null;
}

function getRowDateParts(row: GraphicReportRow): { day: number; month: number; year: number } | null {
  return (
    extractDdMmYyyy(row.project.surveyDate) ||
    extractDdMmYyyy(row.project.laporanSurveiDate) ||
    extractDdMmYyyy(row.project.completedAt) ||
    extractDdMmYyyy(row.project.dealAt)
  );
}

function getStageTimestampParts(value: string | undefined): { day: number; month: number; year: number } | null {
  return extractDdMmYyyy(value);
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeArcPath(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
): string {
  const safeEnd = endAngle - startAngle >= 359.99 ? startAngle + 359.99 : endAngle;
  const largeArc = safeEnd - startAngle > 180 ? 1 : 0;

  const p1 = polarToCartesian(cx, cy, outerR, startAngle);
  const p2 = polarToCartesian(cx, cy, outerR, safeEnd);
  const p3 = polarToCartesian(cx, cy, innerR, safeEnd);
  const p4 = polarToCartesian(cx, cy, innerR, startAngle);

  return [
    `M ${p1.x} ${p1.y}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${p2.x} ${p2.y}`,
    `L ${p3.x} ${p3.y}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${p4.x} ${p4.y}`,
    'Z',
  ].join(' ');
}

function computeMetricsFromRows(targetRows: GraphicReportRow[]) {
  let laporanSurvei = 0;
  let gambarKasar = 0;
  let revisiGk = 0;
  let prosesEstimasi = 0;
  let revisiPe = 0;
  let selesai = 0;
  let deal = 0;
  let projectsWithGkRev = 0;
  let projectsWithPeRev = 0;

  for (const row of targetRows) {
    const p = row.project;
    if (p.laporanSurveiDate?.trim()) laporanSurvei += 1;
    if (p.gambarKasar.checkedAt?.trim() || p.gambarKasar.revisions.length > 0 || p.gambarKasar.checked) {
      gambarKasar += 1;
    }
    if (p.gambarKasar.revisions.length > 0) {
      revisiGk += p.gambarKasar.revisions.length;
      projectsWithGkRev += 1;
    }
    if (
      p.prosesEstimasi.checkedAt?.trim() ||
      p.prosesEstimasi.revisions.length > 0 ||
      p.prosesEstimasi.checked
    ) {
      prosesEstimasi += 1;
    }
    if (p.prosesEstimasi.revisions.length > 0) {
      revisiPe += p.prosesEstimasi.revisions.length;
      projectsWithPeRev += 1;
    }
    if (row.category === 'finished' || p.completedAt) selesai += 1;
    if (p.isDeal) deal += 1;
  }

  const totalProjects = targetRows.length;

  const slices: StageSlice[] = [
    {
      key: 'laporan',
      label: 'Laporan Survei',
      count: laporanSurvei,
      color: '#0ea5e9',
      description: 'Proyek dengan tanggal laporan survei terisi',
    },
    {
      key: 'gk',
      label: 'Gambar Kasar',
      count: gambarKasar,
      revisionCount: revisiGk,
      color: '#6366f1',
      description: 'Tahap Gambar Kasar selesai / direvisi',
    },
    {
      key: 'pe',
      label: 'Proses Estimasi',
      count: prosesEstimasi,
      revisionCount: revisiPe,
      color: '#f59e0b',
      description: 'Tahap Proses Estimasi selesai / direvisi',
    },
    {
      key: 'selesai',
      label: 'Proyek Selesai',
      count: selesai,
      color: '#14b8a6',
      description: 'Proyek masuk ke daftar Proyek Selesai',
    },
    {
      key: 'deal',
      label: 'Deal',
      count: deal,
      color: '#10b981',
      description: 'Proyek selesai dengan status DEAL',
    },
  ];

  const stageSum = slices.reduce((sum, s) => sum + s.count, 0);

  return {
    totalProjects,
    laporanSurvei,
    gambarKasar,
    revisiGk,
    projectsWithGkRev,
    prosesEstimasi,
    revisiPe,
    projectsWithPeRev,
    selesai,
    deal,
    slices,
    stageSum,
  };
}

export function ReportGraphicsView({ rows, todayWibDateKey }: ReportGraphicsViewProps) {
  const [timeframe, setTimeframe] = useState<ReportTimeframe>('monthly');
  const [activeSliceKey, setActiveSliceKey] = useState<string | null>(null);

  const defaultDay = /^\d{4}-\d{2}-\d{2}$/.test(todayWibDateKey)
    ? todayWibDateKey
    : '2026-12-20';
  const defaultYearNum = Number(defaultDay.slice(0, 4));
  const defaultMonthNumVal = Number(defaultDay.slice(5, 7));
  const defaultDayNumVal = Number(defaultDay.slice(8, 10));

  const [selectedDayNum, setSelectedDayNum] = useState(defaultDayNumVal);
  const [selectedMonthIdx, setSelectedMonthIdx] = useState(defaultMonthNumVal); // 1..12
  const [selectedYearNum, setSelectedYearNum] = useState(
    YEAR_OPTIONS.includes(defaultYearNum) ? defaultYearNum : 2026
  );

  const maxDayInSelectedMonth = new Date(selectedYearNum, selectedMonthIdx, 0).getDate();
  const safeDayNum = Math.min(selectedDayNum, maxDayInSelectedMonth);
  const dayOptions = useMemo(
    () => Array.from({ length: maxDayInSelectedMonth }, (_, i) => i + 1),
    [maxDayInSelectedMonth]
  );
  const monthOptions = useMemo(() => Array.from({ length: 12 }, (_, i) => i + 1), []);

  const selectedDay = `${selectedYearNum}-${String(selectedMonthIdx).padStart(2, '0')}-${String(
    safeDayNum
  ).padStart(2, '0')}`;
  const selectedMonthNum = String(selectedMonthIdx).padStart(2, '0');
  const selectedYear = String(selectedYearNum);

  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      const p = getRowDateParts(row);
      if (!p) return false;
      const yStr = String(p.year);
      const mStr = String(p.month).padStart(2, '0');
      const dStr = String(p.day).padStart(2, '0');

      if (timeframe === 'daily') {
        return `${yStr}-${mStr}-${dStr}` === selectedDay;
      }
      if (timeframe === 'monthly') {
        return yStr === selectedYear && mStr === selectedMonthNum;
      }
      return yStr === selectedYear;
    });
  }, [rows, timeframe, selectedDay, selectedMonthNum, selectedYear]);

  // Filtered metrics for PROGRES / VISUALISASI PROGRES / KPI strip / Time-Series chart
  const metrics = useMemo(() => computeMetricsFromRows(filteredRows), [filteredRows]);

  // All-time metrics for DATA KESELURUHAN (never affected by PROGRES filter)
  const allTimeMetrics = useMemo(() => computeMetricsFromRows(rows), [rows]);

  const pieSegments = useMemo(() => {
    const total = metrics.stageSum;
    if (total === 0) return [];
    let currentAngle = 0;
    return metrics.slices
      .filter((s) => s.count > 0)
      .map((slice) => {
        const sweep = (slice.count / total) * 360;
        const seg = {
          ...slice,
          startAngle: currentAngle,
          endAngle: currentAngle + sweep,
          percent: Math.round((slice.count / total) * 100),
        };
        currentAngle += sweep;
        return seg;
      });
  }, [metrics]);

  const activeSlice = useMemo(
    () => pieSegments.find((s) => s.key === activeSliceKey) ?? null,
    [pieSegments, activeSliceKey]
  );

  // Time-series column data
  const trendBars = useMemo(() => {
    if (timeframe === 'daily') {
      return [
        { label: 'LS', value: metrics.laporanSurvei, deal: 0, color: '#0ea5e9' },
        { label: 'GK', value: metrics.gambarKasar, deal: 0, color: '#6366f1' },
        { label: 'Rev GK', value: metrics.revisiGk, deal: 0, color: '#818cf8' },
        { label: 'PE', value: metrics.prosesEstimasi, deal: 0, color: '#f59e0b' },
        { label: 'Rev PE', value: metrics.revisiPe, deal: 0, color: '#fbbf24' },
        { label: 'Selesai', value: metrics.selesai, deal: 0, color: '#14b8a6' },
        { label: 'Deal', value: metrics.deal, deal: metrics.deal, color: '#10b981' },
      ];
    }

    if (timeframe === 'monthly') {
      const yearNum = Number(selectedYear);
      const monthNum = Number(selectedMonthNum);
      const daysInMonth =
        yearNum > 0 && monthNum >= 1 && monthNum <= 12
          ? new Date(yearNum, monthNum, 0).getDate()
          : 30;
      const buckets = Array.from({ length: daysInMonth }, (_, idx) => ({
        label: String(idx + 1).padStart(2, '0'),
        value: 0,
        deal: 0,
        color: 'var(--theme-accent)',
      }));

      for (const row of filteredRows) {
        const p = getRowDateParts(row);
        if (p && p.day >= 1 && p.day <= daysInMonth) {
          buckets[p.day - 1].value += 1;
        }
        if (row.project.isDeal) {
          const dp = getStageTimestampParts(row.project.dealAt) ?? p;
          if (dp && dp.year === yearNum && dp.month === monthNum && dp.day >= 1 && dp.day <= daysInMonth) {
            buckets[dp.day - 1].deal += 1;
          }
        }
      }
      return buckets;
    }

    // Yearly: Jan - Des
    const buckets = MONTH_SHORT_LABELS.map((label) => ({
      label,
      value: 0,
      deal: 0,
      color: 'var(--theme-accent)',
    }));
    const yearNum = Number(selectedYear);

    for (const row of filteredRows) {
      const p = getRowDateParts(row);
      if (p && p.month >= 1 && p.month <= 12) {
        buckets[p.month - 1].value += 1;
      }
      if (row.project.isDeal) {
        const dp = getStageTimestampParts(row.project.dealAt) ?? p;
        if (dp && dp.year === yearNum && dp.month >= 1 && dp.month <= 12) {
          buckets[dp.month - 1].deal += 1;
        }
      }
    }
    return buckets;
  }, [timeframe, selectedMonthNum, selectedYear, filteredRows, metrics]);

  const maxBarValue = useMemo(
    () => Math.max(1, ...trendBars.map((b) => Math.max(b.value, b.deal))),
    [trendBars]
  );

  const periodLabel = useMemo(() => {
    if (timeframe === 'daily') {
      const p = extractDdMmYyyy(selectedDay);
      return p
        ? `${String(p.day).padStart(2, '0')} ${MONTH_SHORT_LABELS[p.month - 1]} ${p.year}`
        : selectedDay;
    }
    if (timeframe === 'monthly') {
      const mIdx = Number(selectedMonthNum) - 1;
      return mIdx >= 0 && mIdx < 12
        ? `${MONTH_SHORT_LABELS[mIdx]} ${selectedYear}`
        : `${selectedMonthNum}-${selectedYear}`;
    }
    return `Tahun ${selectedYear}`;
  }, [timeframe, selectedDay, selectedMonthNum, selectedYear]);

  const pct = (value: number, denom: number) =>
    denom > 0 ? Math.round((value / denom) * 100) : 0;

  return (
    <div className="space-y-4">
      {/* Timeframe Filter Bar: Harian, Bulanan, Tahunan */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 md:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 mr-1">
            <Calendar className="w-3.5 h-3.5" style={{ color: 'var(--theme-accent-text)' }} />
            <span>Progres:</span>
          </div>

          {(
            [
              ['daily', 'Harian'],
              ['monthly', 'Bulanan'],
              ['yearly', 'Tahunan'],
            ] as const
          ).map(([key, label]) => {
            const active = timeframe === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTimeframe(key);
                  setActiveSliceKey(null);
                }}
                className={`h-8 px-3 rounded-md border text-xs font-semibold cursor-pointer transition-colors ${
                  active
                    ? ''
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
                style={
                  active
                    ? {
                        backgroundColor: 'var(--theme-accent)',
                        color: 'var(--theme-accent-contrast)',
                        borderColor: 'var(--theme-accent)',
                      }
                    : undefined
                }
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Right-aligned drum-scroll boxes: dd (Harian only) | mmm (Harian & Bulan) | yyyy (always most right) */}
        <div className="flex items-center gap-1.5">
          {timeframe === 'daily' && (
            <SingleDrumSelect
              items={dayOptions}
              selected={safeDayNum}
              onSelect={(d) => setSelectedDayNum(d)}
              formatItem={(d) => String(d).padStart(2, '0')}
              ariaLabel="Pilih tanggal"
              buttonWidthClass="min-w-[54px]"
            />
          )}
          {(timeframe === 'daily' || timeframe === 'monthly') && (
            <SingleDrumSelect
              items={monthOptions}
              selected={selectedMonthIdx}
              onSelect={(m) => {
                setSelectedMonthIdx(m);
                const maxD = new Date(selectedYearNum, m, 0).getDate();
                if (selectedDayNum > maxD) setSelectedDayNum(maxD);
              }}
              formatItem={(m) => MONTH_SHORT_LABELS[m - 1] ?? String(m)}
              ariaLabel="Pilih bulan"
              buttonWidthClass="min-w-[60px]"
            />
          )}
          <SingleDrumSelect
            items={YEAR_OPTIONS}
            selected={selectedYearNum}
            onSelect={(y) => {
              setSelectedYearNum(y);
              const maxD = new Date(y, selectedMonthIdx, 0).getDate();
              if (selectedDayNum > maxD) setSelectedDayNum(maxD);
            }}
            formatItem={(y) => String(y)}
            ariaLabel="Pilih tahun"
            buttonWidthClass="min-w-[70px]"
          />
        </div>
      </section>

      {/* Orbitron Stage KPI Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total Proyek
          </div>
          <div
            className="font-orbitron text-2xl font-bold mt-1"
            style={{ color: 'var(--theme-accent-text)' }}
          >
            {metrics.totalProjects}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5 truncate">{periodLabel}</div>
        </div>

        <div className="rounded-xl border border-sky-200/80 dark:border-sky-900/60 bg-sky-50/40 dark:bg-sky-950/20 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-300">
            Laporan Survei
          </div>
          <div className="font-orbitron text-2xl font-bold mt-1 text-sky-600 dark:text-sky-400">
            {metrics.laporanSurvei}
          </div>
          <div className="text-[10px] font-orbitron text-sky-600/80 dark:text-sky-400/80 mt-0.5">
            {pct(metrics.laporanSurvei, metrics.totalProjects)}%
          </div>
        </div>

        <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/20 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
            Gambar Kasar
          </div>
          <div className="font-orbitron text-2xl font-bold mt-1 text-indigo-600 dark:text-indigo-400">
            {metrics.gambarKasar}
          </div>
          <div className="text-[10px] text-indigo-600/90 dark:text-indigo-300/90 mt-0.5">
            Revisi: <span className="font-orbitron font-bold">{metrics.revisiGk}</span>
          </div>
        </div>

        <div className="rounded-xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/20 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            Proses Estimasi
          </div>
          <div className="font-orbitron text-2xl font-bold mt-1 text-amber-600 dark:text-amber-400">
            {metrics.prosesEstimasi}
          </div>
          <div className="text-[10px] text-amber-700/90 dark:text-amber-300/90 mt-0.5">
            Revisi: <span className="font-orbitron font-bold">{metrics.revisiPe}</span>
          </div>
        </div>

        <div className="rounded-xl border border-teal-200/80 dark:border-teal-900/60 bg-teal-50/40 dark:bg-teal-950/20 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-300">
            Proyek Selesai
          </div>
          <div className="font-orbitron text-2xl font-bold mt-1 text-teal-600 dark:text-teal-400">
            {metrics.selesai}
          </div>
          <div className="text-[10px] font-orbitron text-teal-600/80 dark:text-teal-400/80 mt-0.5">
            {pct(metrics.selesai, metrics.totalProjects)}%
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            Deal
          </div>
          <div className="font-orbitron text-2xl font-bold mt-1 text-emerald-600 dark:text-emerald-400">
            {metrics.deal}
          </div>
          <div className="text-[10px] font-orbitron text-emerald-700/80 dark:text-emerald-300/80 mt-0.5">
            {pct(metrics.deal, metrics.selesai)}% konversi
          </div>
        </div>
      </section>

      {/* Main Visual Grid: VISUALISASI PROGRES (filtered) + DATA KESELURUHAN (all-time) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Donut / Pie Chart Card */}
        <section className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 md:p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <PieChartIcon className="w-4 h-4" style={{ color: 'var(--theme-accent-text)' }} />
              <h2 className="font-display text-xs md:text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
                VISUALISASI PROGRES
              </h2>
            </div>
            <span className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400">
              {periodLabel}
            </span>
          </div>

          <div className="flex-1 flex flex-col sm:flex-row items-center justify-center gap-6">
            {/* SVG Interactive Donut */}
            <div className="relative w-52 h-52 sm:w-56 sm:h-56 shrink-0">
              <svg viewBox="0 0 220 220" className="w-full h-full overflow-visible">
                {metrics.stageSum === 0 ? (
                  <circle
                    cx="110"
                    cy="110"
                    r="82"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="30"
                    className="text-slate-200 dark:text-slate-800"
                  />
                ) : (
                  pieSegments.map((seg) => {
                    const isActive = activeSliceKey === seg.key;
                    return (
                      <path
                        key={seg.key}
                        d={describeArcPath(
                          110,
                          110,
                          isActive ? 98 : 90,
                          58,
                          seg.startAngle,
                          seg.endAngle
                        )}
                        fill={seg.color}
                        stroke="currentColor"
                        strokeWidth={pieSegments.length > 1 ? 2.5 : 0}
                        className="text-white dark:text-slate-900 transition-all duration-200 cursor-pointer"
                        opacity={activeSliceKey && !isActive ? 0.45 : 1}
                        onMouseEnter={() => setActiveSliceKey(seg.key)}
                        onMouseLeave={() => setActiveSliceKey(null)}
                        onClick={() =>
                          setActiveSliceKey((prev) => (prev === seg.key ? null : seg.key))
                        }
                      />
                    );
                  })
                )}
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
                <span className="font-orbitron text-3xl font-bold leading-none text-slate-900 dark:text-slate-100">
                  {activeSlice ? activeSlice.count : metrics.totalProjects}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mt-1 leading-tight">
                  {activeSlice ? activeSlice.label : 'Total Proyek'}
                </span>
                {activeSlice && (
                  <span
                    className="font-orbitron text-[11px] font-bold mt-0.5"
                    style={{ color: activeSlice.color }}
                  >
                    {activeSlice.percent}%
                  </span>
                )}
              </div>
            </div>

            {/* Interactive Legend (percentage aligned to RIGHT of main number) */}
            <div className="w-full sm:w-auto flex-1 space-y-2 min-w-[200px]">
              {metrics.slices.map((slice) => {
                const percent = pct(slice.count, metrics.stageSum);
                const isActive = activeSliceKey === slice.key;
                return (
                  <button
                    key={slice.key}
                    type="button"
                    onMouseEnter={() => slice.count > 0 && setActiveSliceKey(slice.key)}
                    onMouseLeave={() => setActiveSliceKey(null)}
                    onClick={() =>
                      slice.count > 0 &&
                      setActiveSliceKey((prev) => (prev === slice.key ? null : slice.key))
                    }
                    className={`w-full rounded-lg border px-2.5 py-2 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'border-slate-400 dark:border-slate-500 bg-slate-100 dark:bg-slate-800'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-3 h-3 rounded-sm shrink-0"
                        style={{ backgroundColor: slice.color }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {slice.label}
                        </div>
                        {slice.revisionCount !== undefined && (
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            Revisi: <span className="font-orbitron font-bold">{slice.revisionCount}</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-orbitron text-sm font-bold text-slate-900 dark:text-slate-100 leading-none">
                        {slice.count}
                      </span>
                      <span
                        className="font-orbitron text-[11px] font-bold w-10 text-right leading-none"
                        style={{ color: slice.color }}
                      >
                        {percent}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* DATA KESELURUHAN (Always All-Time, unaffected by PROGRES filter) */}
        <section className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 md:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xs md:text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
              DATA KESELURUHAN
            </h2>
            <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
              Semua waktu:{' '}
              <span className="font-orbitron font-bold">{allTimeMetrics.totalProjects}</span> proyek
            </span>
          </div>

          <div className="space-y-3.5">
            {allTimeMetrics.slices.map((slice) => {
              const rate = pct(slice.count, allTimeMetrics.totalProjects);
              return (
                <div key={slice.key} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      {slice.label}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-orbitron text-xs font-bold text-slate-900 dark:text-slate-100">
                        {slice.count}/{allTimeMetrics.totalProjects}
                      </span>
                      <span
                        className="font-orbitron text-[11px] font-bold w-10 text-right"
                        style={{ color: slice.color }}
                      >
                        {rate}%
                      </span>
                    </div>
                  </div>
                  <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${rate}%`,
                        backgroundColor: slice.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* All-Time Revision Summary Cards */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-2.5">
            <div className="rounded-lg border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/25 p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                Revisi Gambar Kasar
              </div>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="font-orbitron text-xl font-bold text-indigo-600 dark:text-indigo-400">
                  {allTimeMetrics.revisiGk}
                </span>
                <span className="text-[10.5px] text-slate-600 dark:text-slate-300">
                  pada{' '}
                  <span className="font-orbitron font-bold">{allTimeMetrics.projectsWithGkRev}</span>{' '}
                  proyek
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/25 p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                Revisi Proses Estimasi
              </div>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="font-orbitron text-xl font-bold text-amber-600 dark:text-amber-400">
                  {allTimeMetrics.revisiPe}
                </span>
                <span className="text-[10.5px] text-slate-600 dark:text-slate-300">
                  pada{' '}
                  <span className="font-orbitron font-bold">{allTimeMetrics.projectsWithPeRev}</span>{' '}
                  proyek
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Time-Series Column Chart */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 md:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4" style={{ color: 'var(--theme-accent-text)' }} />
            <h2 className="font-display text-xs md:text-sm font-bold uppercase tracking-wider text-slate-900 dark:text-slate-100">
              {timeframe === 'daily'
                ? `Grafik Tahapan Harian (${periodLabel})`
                : timeframe === 'monthly'
                ? `Aktivitas Harian — ${periodLabel}`
                : `Aktivitas Bulanan — ${periodLabel}`}
            </h2>
          </div>

          {timeframe !== 'daily' && (
            <div className="flex items-center gap-3 text-[10.5px] font-semibold text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-sm"
                  style={{ backgroundColor: 'var(--theme-accent)' }}
                />
                Proyek
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                Deal
              </span>
            </div>
          )}
        </div>

        <div className="overflow-x-auto pb-1">
          <div
            className={`h-52 flex items-end gap-1.5 sm:gap-2 pt-6 px-1 border-b border-slate-200 dark:border-slate-800 ${
              timeframe === 'monthly' ? 'min-w-[640px]' : 'min-w-[320px]'
            }`}
          >
            {trendBars.map((bar) => {
              const barPct = bar.value > 0 ? Math.max(8, Math.round((bar.value / maxBarValue) * 100)) : 0;
              const dealPct = bar.deal > 0 ? Math.max(8, Math.round((bar.deal / maxBarValue) * 100)) : 0;
              return (
                <div
                  key={bar.label}
                  className="flex-1 h-full flex flex-col items-center justify-end gap-1 min-w-0 group"
                >
                  <div className="w-full flex-1 flex items-end justify-center gap-0.5">
                    {timeframe === 'daily' ? (
                      <div className="w-full max-w-[44px] h-full flex flex-col items-center justify-end">
                        {bar.value > 0 && (
                          <span className="font-orbitron text-[10px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                            {bar.value}
                          </span>
                        )}
                        <div
                          className="w-full rounded-t-md transition-all duration-300"
                          style={{
                            height: `${barPct}%`,
                            minHeight: bar.value > 0 ? '6px' : '2px',
                            backgroundColor: bar.value > 0 ? bar.color : 'rgba(148,163,184,0.2)',
                          }}
                        />
                      </div>
                    ) : (
                      <>
                        <div className="w-1/2 max-w-[20px] h-full flex flex-col items-center justify-end">
                          {bar.value > 0 && (
                            <span className="font-orbitron text-[9px] font-bold text-slate-600 dark:text-slate-300 mb-0.5">
                              {bar.value}
                            </span>
                          )}
                          <div
                            className="w-full rounded-t-sm transition-all duration-300"
                            style={{
                              height: `${barPct}%`,
                              minHeight: bar.value > 0 ? '4px' : '2px',
                              backgroundColor:
                                bar.value > 0 ? 'var(--theme-accent)' : 'rgba(148,163,184,0.18)',
                            }}
                          />
                        </div>
                        <div className="w-1/2 max-w-[20px] h-full flex flex-col items-center justify-end">
                          {bar.deal > 0 && (
                            <span className="font-orbitron text-[9px] font-bold text-emerald-600 dark:text-emerald-400 mb-0.5">
                              {bar.deal}
                            </span>
                          )}
                          <div
                            className="w-full rounded-t-sm transition-all duration-300"
                            style={{
                              height: `${dealPct}%`,
                              minHeight: bar.deal > 0 ? '4px' : '0px',
                              backgroundColor: '#10b981',
                            }}
                          />
                        </div>
                      </>
                    )}
                  </div>
                  <span className="font-orbitron text-[9px] sm:text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-full pt-1">
                    {bar.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
