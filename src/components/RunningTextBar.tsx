import { useEffect, useState } from 'react';
import { Info, Megaphone } from 'lucide-react';
import {
  getScheduledRunningTextSegments,
  type CustomHoliday,
  type RunningTextSegment,
} from '../utils/runningTextSchedule';

interface RunningTextBarProps {
  useAutoSchedule: boolean;
  customMessages: string[];
  dailyMessages?: Record<string, string>;
  customHolidays: CustomHoliday[];
  onEditRunningText: () => void;
}

export function RunningTextBar({
  useAutoSchedule,
  customMessages,
  dailyMessages,
  customHolidays,
  onEditRunningText,
}: RunningTextBarProps) {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 5000);
    return () => window.clearInterval(timer);
  }, []);

  const scheduledSegments = getScheduledRunningTextSegments(
    now,
    customHolidays,
    dailyMessages
  );
  const displaySegments: RunningTextSegment[] = [];

  if (useAutoSchedule || customMessages.length === 0) {
    displaySegments.push(...scheduledSegments);
  }

  if (customMessages.length > 0) {
    if (displaySegments.length > 0) {
      displaySegments.push({ text: '   •   ' });
    }
    displaySegments.push({ text: customMessages.join('   •   ') });
  }

  return (
    <section
      aria-label="Informasi Berjalan"
      className="h-9 shrink-0 w-full flex items-center border-b border-slate-200 dark:border-slate-800 overflow-hidden transition-colors duration-200"
      style={{
        backgroundColor: 'var(--theme-accent-soft)',
      }}
    >
      <div
        className="h-full px-3 md:px-4 flex items-center gap-2 shrink-0 border-r border-slate-200/80 dark:border-slate-800 text-xs font-semibold whitespace-nowrap z-10"
        style={{
          backgroundColor: 'var(--theme-accent)',
          color: 'var(--theme-accent-contrast)',
        }}
      >
        <Megaphone className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">INFO</span>
      </div>

      <div className="marquee-wrapper flex-1 min-w-0 h-full flex items-center overflow-hidden relative">
        <div className="animate-marquee-rtl text-xs md:text-sm font-medium text-slate-800 dark:text-slate-100 tracking-wide text-center">
          <span>
            {displaySegments.map((segment, index) =>
              segment.highlight ? (
                <span
                  key={index}
                  className="font-semibold"
                  style={{ color: 'var(--theme-accent-text)' }}
                >
                  {segment.text}
                </span>
              ) : (
                <span key={index}>{segment.text}</span>
              )
            )}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onEditRunningText}
        title="Pengaturan Running Text"
        aria-label="Pengaturan Running Text"
        className="h-full w-9 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-[var(--theme-accent-text)] hover:bg-black/5 dark:hover:bg-white/10 border-l border-slate-200/80 dark:border-slate-800 shrink-0 transition-colors cursor-pointer"
      >
        <Info className="w-4 h-4" />
      </button>
    </section>
  );
}
